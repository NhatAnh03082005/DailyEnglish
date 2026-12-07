import { items } from "../mock/profile/data";
import type { MockData } from "../mock/store";
import { button, escape, heading, progress, type ViewTools } from "../view-helpers";

export function petView(data: MockData, owned: boolean, tools: ViewTools) {
  const equipped = items.find((item) => item.name === data.equipped);
  return tools.shell(heading("Thú cưng đồng hành","Lumi của bạn", `${data.xp.toLocaleString("vi-VN")} XP · Đang dùng ${escape(data.equipped)}`,button("Tủ đồ","pet-closet","","btn btn-violet"))
    + `<section class="grid grid-2"><div class="card pet-stage-card"><div class="pet-room">${tools.petSvg()}</div><div class="section-title"><h2>${data.xp >= 3160 ? "Lumi Huyền thoại" : "Lumi Học giả"}</h2>${equipped ? `<span class="tag violet">${equipped.emoji} ${equipped.name}</span>` : ""}</div>${progress(data.xp / 3160 * 100)}</div>
    <div class="card card-pad"><h2>Chỉ số tiến hóa</h2><p>${data.xp.toLocaleString("vi-VN")} / 3.160 XP</p><p>Học và làm bài để mở thêm vật phẩm.</p></div></section>
    <section id="lumi-closet" class="card card-pad"><div class="section-title"><h2>Tủ đồ của Lumi</h2><div class="tabs">${button("Tất cả","pet-filter","all",`tab ${!owned?"active":""}`)}${button("Đã sở hữu","pet-filter","owned",`tab ${owned?"active":""}`)}</div></div>
    <div class="item-shop">${items.filter((item)=>!owned || item.xp <= data.xp).map((item)=>`<div class="shop-item ${item.xp > data.xp?"locked":""}"><div class="shop-emoji">${item.emoji}</div><strong>${item.name}</strong><small>${item.xp > data.xp ? `Mở tại ${item.xp} XP` : item.name === data.equipped ? "Đang dùng" : button("Trang bị","equip",item.name,"text-link")}</small></div>`).join("")}</div></section>`);
}
