import { mkdir, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { join } from "node:path";
import { captureTest, fetchMedia, findTests, LoginRequired, resolveMediaFile } from "./study4.mjs";

const worker = "/api/internal/etl/study4";
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export function createCollector({ apiOrigin, workerKey, importPath, page, onLoginRequired,
  discover = findTests, capture = captureTest, download = fetchMedia }) {
  const origin = new URL(apiOrigin);
  if (origin.protocol !== "http:" || !["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname) ||
      origin.href !== origin.origin + "/") throw new Error("API của collector phải nằm trên máy local.");

  async function post(path, body) {
    const response = await fetch(origin.origin + worker + path, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(10000),
      headers: { "X-ETL-Worker-Key": workerKey, "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`API DailyEnglish trả HTTP ${response.status}.`);
    return response.status === 204 ? null : response.json();
  }

  return async function runNext() {
    const job = await post("/claim");
    if (!job) return null;
    const { id, leaseToken, fixture, sourceUrl, titlePrefix } = job;
    if (!uuid.test(id) || !uuid.test(leaseToken)) throw new Error("API trả mã job Study4 không hợp lệ.");
    let result = { leaseToken };
    let loginRequired = false;
    try {
      if (fixture === "study4-crawl-batch") result.urls = await discover(page, sourceUrl, titlePrefix);
      else if (fixture === "study4-crawl-test") {
        await saveTest(join(importPath, "study4-crawl", id, leaseToken), await capture(page, sourceUrl), download);
      } else throw new Error("Loại job Study4 chưa được hỗ trợ.");
    } catch (error) {
      loginRequired = error instanceof LoginRequired;
      result = { leaseToken, ...(loginRequired ? { loginRequired } : { error: safeMessage(error) }) };
    }
    await post(`/${id}/capture`, result);
    if (loginRequired) await onLoginRequired?.();
    return { id, status: loginRequired ? "login-required" : result.error ? "failed" : "sent", error: result.error,
      discovered: result.urls?.length };
  };
}

function safeMessage(error) {
  // Framework errors can contain page HTML, URLs with parameters, or local paths.
  if (error?.name === "TimeoutError") return "Study4 phản hồi chậm hoặc thiếu thành phần cần đọc (hết thời gian chờ).";
  if (error instanceof Error) {
    const network = /net::(ERR_[A-Z_]+)/.exec(error.message)?.[1];
    if (network) return `Không tải được trang Study4 (${network}).`;
  }
  return error instanceof Error && !error.stack?.includes("playwright") && !error.message.includes("\n")
    ? error.message.slice(0, 500)
    : "Không đọc được Study4. Kiểm tra phiên đăng nhập và màn luyện tập trong Chrome.";
}

async function saveTest(folder, { manifest, media }, download) {
  const output = join(folder, "media");
  await mkdir(output, { recursive: true });
  const files = [];
  const limit = 192 * 1024 * 1024 - 65536;
  let bytes = 0;
  let cursor = 0;
  const next = async () => {
    while (cursor < media.length) {
      const index = cursor++;
      const item = media[index];
      const downloaded = await download(item);
      const content = item.file.id === "full-listening" ? await normalizeFullListening(downloaded) : downloaded;
      const file = resolveMediaFile(item.file, content);
      bytes += content.length;
      if (bytes > limit) throw new Error("Gói Study4 vượt giới hạn snapshot 192 MiB.");
      await writeFile(join(output, file.name), content);
      files[index] = file;
    }
  };
  const results = await Promise.allSettled([next(), next(), next()]);
  const failure = results.find(result => result.status === "rejected");
  if (failure) throw failure.reason;
  const data = JSON.stringify({ ...manifest, files });
  if (bytes + Buffer.byteLength(data) > limit) throw new Error("Gói Study4 vượt giới hạn snapshot 192 MiB.");
  await writeFile(join(folder, "study4-import-test.json"), data);
}

async function normalizeFullListening(bytes) {
  if (bytes.subarray(0, 3).toString() === "ID3" || (bytes[0] === 255 && (bytes[1] & 224) === 224)) return bytes;
  if (bytes.subarray(0, 12).every(byte => byte === 0)) {
    const offset = bytes.findIndex(byte => byte !== 0);
    if (offset < 0) throw new Error(`Study4 trả tệp audio toàn bài rỗng dữ liệu (${bytes.length} byte).`);
    return await normalizeFullListening(bytes.subarray(offset));
  }
  const prefix = bytes.subarray(0, 4).toString();
  const format = prefix === "RIFF" && bytes.subarray(8, 12).toString() === "WAVE" ? "wav" :
    bytes.subarray(4, 8).toString() === "ftyp" ? "mov" : prefix === "fLaC" ? "flac" : prefix === "OggS" ? "ogg" : null;
  if (!format) throw new Error(`Study4 trả audio toàn bài ở định dạng chưa hỗ trợ (header ${bytes.subarray(0, 12).toString("hex")}).`);

  const encoder = spawn("ffmpeg", ["-nostdin", "-v", "error", "-protocol_whitelist", "pipe", "-f", format, "-i", "pipe:0",
    "-map", "0:a:0", "-c:a", "libmp3lame", "-b:a", "128k", "-f", "mp3", "pipe:1"],
  { windowsHide: true, stdio: ["pipe", "pipe", "ignore"], signal: AbortSignal.timeout(120000) });
  const completion = new Promise(resolve => {
    encoder.once("error", () => resolve(false));
    encoder.once("close", code => resolve(code === 0));
  });
  encoder.stdin.on("error", () => {});
  encoder.stdin.end(bytes);
  const chunks = [];
  let length = 0;
  try {
    for await (const chunk of encoder.stdout) {
      length += chunk.length;
      if (length > 128 * 1024 * 1024) throw new Error("Audio Study4 sau chuyển đổi vượt 128 MiB.");
      chunks.push(chunk);
    }
  } finally {
    if (encoder.stdout.errored) encoder.kill();
  }
  if (!await completion || !length) throw new Error(`Không chuyển được audio toàn bài Study4 từ ${format} sang MP3. Kiểm tra FFmpeg.`);
  return Buffer.concat(chunks, length);
}
