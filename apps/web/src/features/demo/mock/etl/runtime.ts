import type { DemoScreen } from "../../demo-routes";
import { adminView, jobLog, refreshJobs } from "../../screens/AdminEtlScreen";
import type { ViewTools } from "../../view-helpers";
import type { MockHost } from "../host";
import type { Job } from "./data";

export function createEtlMock(host: MockHost) {
  const { root, screen, viewer, store, redraw, showToast, dialog } = host;

  function newJob(source: string, url: string, failure = false, media = true, snapshot = true) {
    const job: Job = { id: `ETL-${crypto.randomUUID().slice(0, 6).toUpperCase()}`, source, url,
      startedAt: Date.now(), failure, media, snapshot };
    store.update((data) => { data.jobs.push(job); });
    redraw();
    showToast(`Đã tạo ${job.id}. Job mẫu sẽ xử lý trong khoảng 10 giây.`);
  }

  function click(element: HTMLElement) {
    if (viewer.role !== "admin") return false;
    const action = element.dataset.mock;
    const value = element.dataset.value ?? "";
    switch (action) {
      case "job-quick":
        newJob(value, "https://example.test/bo-de-mau");
        return true;
      case "job-refresh":
        refreshJobs(root, store.read());
        showToast("Đã cập nhật trạng thái ETL");
        return true;
      case "job-log": {
        const job = store.read().jobs.find(({ id }) => id === value);
        if (job) dialog(`Log ${job.id}`, jobLog(job));
        return true;
      }
      default:
        return false;
    }
  }

  function submit(form: FormData) {
    if (viewer.role !== "admin") return;
    newJob(String(form.get("source")), String(form.get("url")), form.has("failure"), form.has("media"), form.has("snapshot"));
  }

  function tick() {
    if (screen === "admin") refreshJobs(root, store.read());
  }

  return {
    click, submit, tick,
    view(to: DemoScreen, tools: ViewTools) {
      if (to === "admin" && viewer.role === "admin") return adminView(store.read(), tools);
    },
  };
}
