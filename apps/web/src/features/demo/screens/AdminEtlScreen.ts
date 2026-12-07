import { jobStatus, type Job } from "../mock/etl/data";
import type { MockData } from "../mock/store";
import { button, escape, type ViewTools } from "../view-helpers";

export function jobLog(job: Job) {
  return `<p>${escape(job.source)} · ${escape(job.url)}</p><ol>
          <li>Trạng thái: ${jobStatus(job)}</li><li>Media: ${job.media ? "Bật" : "Tắt"}</li><li>Raw snapshot: ${job.snapshot ? "Bật" : "Tắt"}</li>
          <li>${job.failure ? "Kịch bản lỗi bộ dữ liệu đầu vào." : "Pipeline giả lập xử lý bộ đề mẫu."}</li></ol>`;
}

const jobStates = ["Đang chờ", "Đang xử lý", "Hoàn thành", "Có lỗi"];
const jobTone = (state: string) => state === "Có lỗi" ? "ielts" : state === "Hoàn thành" ? "green" : "toeic";

export function refreshJobs(root: HTMLElement, data: MockData) {
  const counts = new Map<string, number>();
  for (const job of data.jobs) {
    const state = jobStatus(job);
    counts.set(state, (counts.get(state) ?? 0) + 1);
    const badge = root.querySelector(`[data-job-status="${CSS.escape(job.id)}"]`);
    if (!badge || badge.textContent === state) continue;
    badge.textContent = state;
    badge.className = `tag ${jobTone(state)}`;
    const result = badge.parentElement?.nextElementSibling;
    if (result) result.textContent = state === "Hoàn thành" ? "5 đề mẫu" : "—";
  }
  root.querySelectorAll<HTMLElement>("[data-job-count]").forEach((count) => {
    const value = String(counts.get(count.dataset.jobCount ?? "") ?? 0);
    if (count.textContent !== value) count.textContent = value;
  });
}

export function adminView(data: MockData, tools: ViewTools) {
  const rows = data.jobs.slice().reverse().map((job) => {
    const state = jobStatus(job);
    return `<tr><td>${escape(job.id)} · ${escape(job.source)}</td><td><span class="tag ${jobTone(state)}" data-job-status="${escape(job.id)}">${state}</span></td>
    <td>${state === "Hoàn thành" ? "5 đề mẫu" : "—"}</td><td>${button("Xem log", "job-log", job.id, "text-link")}</td></tr>`;
  }).join("");
  const summary = jobStates.map((name) => `<div><strong data-job-count="${name}">${data.jobs.filter((job) => jobStatus(job) === name).length}</strong><small>${name}</small></div>`).join("");
  return tools.shell(`<header class="etl-hero"><div><span class="soft-label">ADMIN · ETL MẪU</span><h1>Điều phối dữ liệu đề thi</h1><p>Chạy pipeline giả với dữ liệu mẫu để kiểm tra giao diện quản trị.</p></div></header>
    <section class="etl-kpis">${summary}</section>
    <section class="etl-source-grid">${["Study4","DOL Tự Học"].map((source) => `<article class="card etl-source-card"><div><h2>${source}</h2><p>Bộ dữ liệu luyện thi mẫu</p></div>${button("Chạy import mẫu","job-quick",source)}</article>`).join("")}</section>
    <div class="etl-main-grid"><section class="card etl-flow"><h2>Quy trình ETL mẫu</h2><ol class="mock-etl-steps"><li>Thu thập bộ đề mẫu</li><li>Chuẩn hóa câu hỏi và đáp án</li><li>Kiểm tra dữ liệu đầu vào</li><li>Ghi nhận kết quả vào lịch sử job</li></ol></section>
    <section class="card etl-launch-card"><h2>Tạo ETL job mới</h2><form data-mock-form="etl" class="grid grid-2">
      <label class="field">Nguồn dữ liệu<select name="source"><option>Study4</option><option>DOL Tự Học</option></select></label>
      <label class="field">URL minh họa<input type="url" name="url" value="https://example.test/bo-de" required></label>
      <label class="check"><input type="checkbox" name="media" checked> Tải media mẫu</label><label class="check"><input type="checkbox" name="snapshot" checked> Lưu raw snapshot mẫu</label>
      <label class="check"><input type="checkbox" name="failure"> Giả lập job lỗi</label><button type="submit" class="btn btn-primary">Tạo job</button>
    </form></section></div>
    <section class="card etl-jobs"><div class="section-title"><h2>ETL jobs gần đây</h2>${button("Tải lại","job-refresh")}</div>
      <div class="mock-table-scroll"><table class="data-table"><thead><tr><th>Job</th><th>Trạng thái</th><th>Kết quả</th><th>Chi tiết</th></tr></thead><tbody>${rows}</tbody></table></div></section>`, "admin-page etl-only");
}
