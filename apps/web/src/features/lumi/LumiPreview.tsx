import Link from "next/link";
import { petSvg } from "./lumi-art";
import type { LumiSummary } from "@/shared/api/generated/model";
import { routes } from "@/shared/lib/routes";

export function LumiPortrait({ lumi, surface }: { lumi: LumiSummary; surface: "closet" | "profile" }) {
  const item = lumi.equippedItem;
  return <div className="lumi-portrait" data-lumi-stage={lumi.stage.level}>
    <div dangerouslySetInnerHTML={{ __html: petSvg(lumi.stage.level, surface, item?.key) }} />
    {item && item.key !== "scholar-cap" && <span className="lumi-accessory" aria-hidden="true">{item.icon}</span>}
  </div>;
}

export function LumiPreview({ lumi }: { lumi: LumiSummary }) {
  return <section className="card lumi-profile-card" aria-label="Lumi của bạn">
    <LumiPortrait lumi={lumi} surface="profile" />
    <div><h2>Lumi · {lumi.stage.name}</h2>
      <p>{lumi.equippedItem ? `Đang dùng ${lumi.equippedItem.name}` : "Chưa trang bị vật phẩm"}</p>
      {lumi.nextStage && <p>Mốc tiếp theo · {lumi.nextStage.name}</p>}
    </div>
    <Link className="btn" href={routes.pet}>Tủ đồ Lumi</Link>
  </section>;
}
