import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";
import { createCollector } from "./collector.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const profile = resolve(process.env.DAILYENGLISH_STUDY4_PROFILE ?? resolve(root, ".local/study4-profile"));
const importPath = resolve(process.env.DAILYENGLISH_ETL_IMPORT_PATH ?? resolve(root, "etl/imports"));
const apiOrigin = process.env.DAILYENGLISH_STUDY4_API_ORIGIN ?? `http://127.0.0.1:${process.env.DAILYENGLISH_API_PORT ?? "5000"}`;
const workerKey = process.env.DAILYENGLISH_ETL_WORKER_KEY ?? "dailyenglish-local-fixture-worker";
const loginUrl = "https://study4.com/login/?next=/tests/toeic/";
const workers = Number(process.env.DAILYENGLISH_STUDY4_WORKERS ?? "1");
if (![1, 2].includes(workers)) throw new Error("Số luồng thu thập Study4 phải là 1 hoặc 2.");

if (process.argv.includes("--login")) {
  const chrome = process.env.DAILYENGLISH_STUDY4_CHROME_PATH ?? (process.platform === "win32"
    ? [process.env.ProgramFiles, process.env["ProgramFiles(x86)"], process.env.LOCALAPPDATA]
      .filter(Boolean).map(folder => join(folder, "Google", "Chrome", "Application", "chrome.exe")).find(existsSync)
    : process.platform === "darwin" ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : "google-chrome");
  if (!chrome) throw new Error("Chưa tìm thấy Google Chrome. Đặt DAILYENGLISH_STUDY4_CHROME_PATH nếu Chrome nằm ở thư mục khác.");
  console.log("Đăng nhập Study4 trong Chrome. Khi đã quay về Study4, đóng cửa sổ Chrome riêng để bộ thu thập bắt đầu.");
  await new Promise((complete, fail) => {
    const child = spawn(chrome, [`--user-data-dir=${profile}`, "--new-window", loginUrl], { stdio: "ignore" });
    child.once("error", fail);
    child.once("exit", code => code === 0 ? complete() : fail(new Error("Chrome đã thoát trước khi bộ thu thập bắt đầu.")));
  });
}

const context = await chromium.launchPersistentContext(profile, { channel: "chrome", headless: false, chromiumSandbox: true,
  executablePath: process.env.DAILYENGLISH_STUDY4_CHROME_PATH });
const page = context.pages()[0] ?? await context.newPage();
const pages = workers === 2 ? [page, await context.newPage()] : [page];
let closing = false;
let loginPrompted = false;
context.once("close", () => { closing = true; });
process.once("SIGINT", () => { closing = true; });
try {
  function remindLogin() {
    if (!loginPrompted) {
      loginPrompted = true;
      console.log("Phiên Study4 đã hết hạn. Dừng bộ thu thập và chạy lại với --login để đăng nhập trong Chrome thường.");
    }
  }
  console.log("Collector Study4 đang chờ job từ DailyEnglish.");
  await Promise.all(pages.map(async page => {
    const runNext = createCollector({ apiOrigin, workerKey, importPath, page, onLoginRequired: remindLogin });
    let previousError;
    while (!closing) {
      try {
        const result = await runNext();
        previousError = undefined;
        if (result && result.status !== "login-required") {
          loginPrompted = false;
          console.log(`${result.id} · ${result.error ?? (result.discovered ? `Tìm thấy ${result.discovered} đề.` : "Đã chuyển cho Python worker.")}`);
        }
      } catch (error) {
        if (closing) break;
        if (error.message !== previousError) console.error(error.message);
        previousError = error.message;
      }
      await delay(2000);
    }
  }));
} finally {
  await context.close();
}
