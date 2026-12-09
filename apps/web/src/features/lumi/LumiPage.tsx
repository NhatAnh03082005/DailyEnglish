"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { StudyPage, StudyStatus } from "@/features/vocabulary/StudyPage";
import { useStudyRequest } from "@/features/vocabulary/use-study-request";
import { equipLumiItem, getLumi } from "@/shared/api/generated/dailyEnglish";
import type { LumiState, LumiStats } from "@/shared/api/generated/model";
import { routes } from "@/shared/lib/routes";
import { LumiPortrait } from "./LumiPreview";

type Viewer = Parameters<typeof StudyPage>[0]["viewer"];
const format = (value: number) => value.toLocaleString("vi-VN");
const metrics = [
  ["xp", "XP"],
  ["masteredWords", "từ thành thạo"],
  ["targetsMet", "bài đạt mục tiêu có thưởng XP"],
  ["personalRecords", "kỷ lục cá nhân"],
] as const;

function itemRequirement(requirements: LumiStats) {
  return metrics.filter(([key]) => requirements[key] > 0)
    .map(([key, label]) => `${format(requirements[key])} ${label}`).join(" · ");
}

export function LumiPage({ viewer }: { viewer: Viewer }) {
  const router = useRouter();
  const load = useStudyRequest<LumiState>(getLumi, 200);
  const [updated, setUpdated] = useState<LumiState>();
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [pending, setPending] = useState<string | null>();
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean }>();
  const saving = useRef(false);
  const state = updated ?? load.data;

  async function equip(itemKey: string | null, itemName: string) {
    if (saving.current) return;
    saving.current = true;
    setPending(itemKey);
    setFeedback(undefined);
    try {
      const reply = await equipLumiItem({ itemKey }, { signal: AbortSignal.timeout(10000) });
      if (reply.status === 401) router.replace(`${routes.login}?returnTo=${encodeURIComponent(routes.pet)}`);
      else if (reply.status === 200) {
        setUpdated(reply.data);
        setFeedback({ text: itemKey ? `Đã trang bị ${itemName}.` : `Đã tháo ${itemName}.` });
      } else {
        setFeedback({ text: reply.status === 409 ? "Bạn chưa mở khóa vật phẩm này." : "Chưa lưu được trang bị. Vui lòng thử lại.", error: true });
      }
    } catch {
      setFeedback({ text: "Chưa xác nhận được trang bị. Vui lòng thử lại.", error: true });
    } finally {
      setPending(undefined);
      saving.current = false;
    }
  }

  const lumi = state?.summary;
  return <StudyPage viewer={viewer} active="pet" pageClass="lumi-page" xp={state?.stats.xp}>
    <header className="page-head"><div><p className="eyebrow">Thú cưng đồng hành</p><h1>Lumi của bạn</h1>
      {state && <p>{format(state.stats.xp)} XP · {state.wardrobe.filter(slot => slot.unlocked).length}/{state.wardrobe.length} vật phẩm đã mở khóa</p>}
    </div>{state && <a className="btn btn-violet" href="#lumi-closet">Tủ đồ</a>}</header>
    {!state || !lumi ? <StudyStatus error={load.error} retry={load.retry} /> : <>
      <div className="grid grid-2 lumi-stage-grid">
        <section className="card pet-stage-card" aria-label="Giai đoạn hiện tại">
          <div className="pet-room"><LumiPortrait lumi={lumi} surface="closet" /></div>
          <div className="section-title"><h2>Lumi · {lumi.stage.name}</h2>
            {lumi.equippedItem && <span className="tag violet"><span aria-hidden="true">{lumi.equippedItem.icon}</span> {lumi.equippedItem.name}</span>}
          </div>
          <ol className="evolution" aria-label="Các giai đoạn tiến hóa">
            {state.stages.map(stage => <li key={stage.level} aria-current={stage.level === lumi.stage.level ? "step" : undefined}
              className={`evo-stage ${stage.level === lumi.stage.level ? "current" : stage.level < lumi.stage.level ? "done" : ""}`}>
              <span className="evo-dot" aria-hidden="true">{stage.level}</span><span>{stage.name}</span>
            </li>)}
          </ol>
        </section>
        <section className="card card-pad lumi-metrics">
          <h2>Chỉ số tiến hóa</h2>
          <p>{lumi.nextStage ? `Mốc tiếp theo · ${lumi.nextStage.name}` : "Lumi đã đạt giai đoạn cao nhất."}</p>
          <dl>{metrics.map(([key, label]) => {
            const required = lumi.nextStage?.requirements[key] ?? 0;
            return <div key={key}><dt>{label}</dt>
              <dd>{format(state.stats[key])}{required > 0 && <span> / {format(required)}</span>}</dd>
              {required > 0 && <progress aria-label={label} max={required} value={Math.min(required, state.stats[key])} />}
            </div>;
          })}</dl>
        </section>
      </div>
      <section id="lumi-closet" className="card card-pad" aria-labelledby="lumi-closet-title">
        <div className="section-title"><h2 id="lumi-closet-title">Tủ đồ của Lumi</h2>
          <div className="tabs" aria-label="Lọc vật phẩm">
            <button type="button" className={`tab${ownedOnly ? "" : " active"}`} aria-pressed={!ownedOnly} onClick={() => setOwnedOnly(false)}>Tất cả</button>
            <button type="button" className={`tab${ownedOnly ? " active" : ""}`} aria-pressed={ownedOnly} onClick={() => setOwnedOnly(true)}>Đã sở hữu</button>
          </div>
        </div>
        {feedback && <p role={feedback.error ? "alert" : "status"}>{feedback.text}</p>}
        <div className="item-shop">
          {state.wardrobe.filter(slot => !ownedOnly || slot.unlocked).map(({ item, unlocked }) => {
            const equipped = lumi.equippedItem?.key === item.key;
            return <article className={`shop-item${unlocked ? "" : " locked"}${equipped ? " lumi-equipped" : ""}`} aria-label={item.name} key={item.key}>
              <span className="shop-emoji" aria-hidden="true">{item.icon}</span>
              <strong>{item.name}</strong>
              {unlocked ? <>
                {equipped && <small>Đang dùng</small>}
                <button className="text-link" type="button" disabled={pending !== undefined}
                  aria-label={`${equipped ? "Tháo" : "Trang bị"} ${item.name}`} onClick={() => void equip(equipped ? null : item.key, item.name)}>
                  {pending === (equipped ? null : item.key) ? "Đang lưu…" : equipped ? "Tháo" : "Trang bị"}
                </button>
              </> : <small>Khóa · {itemRequirement(item.requirements)}</small>}
            </article>;
          })}
        </div>
      </section>
    </>}
  </StudyPage>;
}
