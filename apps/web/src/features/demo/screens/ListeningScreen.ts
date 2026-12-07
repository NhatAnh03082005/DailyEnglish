import { button, escape, type ViewTools } from "../view-helpers";

export function listeningPanel(transcript: string, tools: ViewTools) {
  return `<section class="card audio-card"><div class="section-title"><h2>Audio mẫu</h2>${button(tools.icon("play") + " Phát", "audio")}</div><details><summary>Xem transcript</summary><p>${escape(transcript)}</p></details></section>`;
}
