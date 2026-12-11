const origin = "https://study4.com";
const testPath = /^\/tests\/([0-9]{1,12})\/((?:toeic-lr-collection-[1-4]-test|(?:old-format-)?sample-toeic-test)-[0-9]{1,3})\/$/;
const counts = [6, 25, 39, 30, 30, 16, 54];
const oldFormatCounts = [10, 30, 30, 30, 40, 12, 48];
const mediaTypes = {
  "audio/mpeg": { extension: "mp3", limit: 8 * 1024 * 1024 },
  "image/png": { extension: "png", limit: 2 * 1024 * 1024 },
  "image/jpeg": { extension: "jpg", limit: 2 * 1024 * 1024 },
  "image/webp": { extension: "webp", limit: 2 * 1024 * 1024 },
};
const mediaHosts = new Set(["study4.com", "s4-media1.study4.com"]);
const fullAudioId = "full-listening";

export class LoginRequired extends Error {}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function load(page, url) {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 26000 });
      checkPage(page, response);
      return;
    } catch (error) {
      if (attempt || error instanceof LoginRequired || /HTTP 4\d\d/.test(error.message)) throw error;
      await new Promise(resolve => setTimeout(resolve, 1500));
    }
  }
}

function checkPage(page, response) {
  const url = new URL(page.url());
  if (url.pathname.startsWith("/login") && url.origin === origin) throw new LoginRequired();
  assert(response?.ok() && url.origin === origin, `Study4 không trả trang dữ liệu (HTTP ${response?.status() ?? "không rõ"}).`);
}

export async function findTests(page, requestedUrl, prefix) {
  const url = new URL(requestedUrl);
  assert(url.origin === origin && url.pathname === "/tests/toeic/" && prefix, "Trang tìm đề Study4 không hợp lệ.");
  const slugPrefix = prefix.toLowerCase().replaceAll(" ", "-");
  const found = new Set();
  const visited = new Set();
  const pending = [url.href];
  while (pending.length && visited.size < 5 && found.size < 30) {
    const next = pending.shift();
    if (visited.has(next)) continue;
    visited.add(next);
    await load(page, next);
    const hrefs = await page.locator("a[href]").evaluateAll(links => links.map(link => link.href));
    for (const href of hrefs) {
      const link = new URL(href);
      if (link.origin !== origin) continue;
      const match = testPath.exec(link.pathname);
      if (match?.[2].startsWith(slugPrefix) && found.size < 30) found.add(link.origin + link.pathname);
      if (link.pathname === url.pathname && link.searchParams.get("term") === url.searchParams.get("term") &&
          /^[1-9][0-9]?$/.test(link.searchParams.get("page")) && !visited.has(href) && !pending.includes(href)) {
        pending.push(href);
      }
    }
  }
  assert(found.size, "Không tìm thấy đề phù hợp trong bộ Study4.");
  return [...found];
}

export async function captureTest(page, requestedUrl) {
  const url = new URL(requestedUrl);
  const match = testPath.exec(url.pathname);
  assert(url.origin === origin && match && !url.search && !url.hash, "URL đề TOEIC Study4 không hợp lệ.");
  const [, sourceNumber, slug] = match;
  await load(page, url.href);
  const title = (await page.locator("h1").first().textContent({ timeout: 5000 })).trim();
  const answersLink = page.locator(`a[href="${url.pathname}solutions/"]`).first();
  const answersUrl = new URL(await answersLink.getAttribute("href", { timeout: 5000 }), url).href;
  await loadPractice(page, sourceNumber, false);
  const practiceParts = await page.evaluate(readPracticeParts);
  await load(page, answersUrl);
  const answerParts = await page.evaluate(readAnswerParts);
  const { parts, media } = buildTest(practiceParts, answerParts, slug.startsWith("old-format-") ? oldFormatCounts : counts);
  await load(page, new URL(`/tests/${sourceNumber}/start/?layout=`, origin).href);
  const fullPlayer = page.locator('audio:not([id^="partcontent-"] audio)');
  const fullAudioUrl = await fullPlayer.evaluateAll(players => {
    const urls = players.flatMap(player => [player.currentSrc, player.getAttribute("src"),
      ...[...player.querySelectorAll("source[src]")].map(source => source.getAttribute("src"))]);
    return [...new Set(urls.filter(Boolean).map(url => new URL(url, document.baseURI).href))];
  });
  assert(fullAudioUrl.length === 1, "Study4 không trả đúng một nguồn audio Listening toàn bài.");
  const full = mediaUrl(fullAudioUrl[0]);
  assert(!media.some(item => item.url === full.href), "Audio Listening toàn bài trùng với clip luyện tập.");
  media.push({ url: full.href, file: { id: fullAudioId, mime: "audio/mpeg", name: `${fullAudioId}.mp3` } });
  return {
    manifest: { format: "study4-package-v1", kind: "test", slug, title, sourceUrl: url.href, files: media.map(({ file }) => file),
      test: { id: slug, title, exam: "TOEIC", skill: "LR", minutes: 120, parts, fullListeningAudioId: fullAudioId } },
    media,
  };
}

export async function captureReadingTables(page, requestedUrl) {
  const url = new URL(requestedUrl);
  const match = testPath.exec(url.pathname);
  assert(url.origin === origin && match && !url.search && !url.hash, "URL đề TOEIC Study4 không hợp lệ.");
  await load(page, url.href);
  await loadPractice(page, match[1], true);
  const parts = await page.evaluate(readPracticeParts);
  const distribution = match[2].startsWith("old-format-") ? oldFormatCounts : counts;
  let expected = distribution.slice(0, 5).reduce((sum, count) => sum + count, 1);
  const reading = distribution.slice(-2);
  assert(parts.length === reading.length && parts.every((part, index) => {
    const questions = part.groups.flatMap(group => group.questions);
    return questions.length === reading[index] && questions.every(question => question.number === expected++);
  }), "Study4 chưa trả đủ câu Part 6 và Part 7 để kiểm tra bảng.");
  return parts.flatMap(part => part.groups.filter(group => group.tables.length).map(group => ({
    firstQuestion: group.questions[0].number, lastQuestion: group.questions.at(-1).number,
    documents: group.passages, tables: group.tables,
  })));
}

async function loadPractice(page, sourceNumber, readingTablesOnly) {
  const practice = page.locator(`form[action="/tests/${sourceNumber}/practice/"]`);
  const practiceUrl = await practice.evaluate((form, readingTablesOnly) => {
    const parts = [...form.querySelectorAll('input[type="checkbox"][name="part"]')];
    if (form.method !== "get" || parts.length !== 7) return null;
    const params = new URLSearchParams(new FormData(form));
    params.delete("part");
    for (const option of readingTablesOnly ? parts.slice(-2) : parts) params.append("part", option.value);
    const destination = new URL(form.action);
    destination.search = params;
    return destination.href;
  }, readingTablesOnly, { timeout: 10000 });
  assert(practiceUrl && new URL(practiceUrl).origin === origin, "Study4 không cung cấp đủ 7 Part trên trang đề.");
  await load(page, practiceUrl);
}

function mediaUrl(rawUrl) {
  const url = new URL(rawUrl, origin);
  assert(url.protocol === "https:" && mediaHosts.has(url.hostname) && !url.port && !url.username && !url.password &&
    url.pathname.startsWith("/media/"), "Media Study4 nằm ngoài nguồn hỗ trợ.");
  return url;
}

function readPracticeParts() {
  const text = node => node?.textContent?.replace(/\s+/g, " ").trim() || "";
  const imageUrl = node => node.getAttribute("data-src") || node.getAttribute("src");
  function paragraphs(document) {
    const clone = document.cloneNode(true);
    for (const element of clone.querySelectorAll("br")) element.replaceWith("\n");
    for (const element of clone.querySelectorAll("p, div, li, tr")) element.append("\n");
    for (const element of clone.querySelectorAll("td, th")) element.append(" ");
    return (clone.textContent || "").split("\n").map(line => line.trim()).filter(Boolean).join("\n");
  }
  function passageLayout(nodes) {
    // Keep the plain text used by existing attempts and vocabulary indexing; table offsets refer to that same text.
    const passages = [];
    const tables = [];
    for (const node of nodes) {
      const document = paragraphs(node);
      if (!document) continue;
      const documentIndex = passages.length;
      passages.push(document);
      let next = 0;
      for (const table of node.querySelectorAll("table")) {
        if (table.parentElement?.closest("table")) continue;
        const flat = paragraphs(table);
        if (!flat) continue;
        const start = document.indexOf(flat, next);
        if (start === -1) throw new Error("Không khớp vị trí bảng với nội dung đoạn đọc Study4.");
        const rows = [...table.rows].map(row => [...row.cells].map(cell => ({
          text: paragraphs(cell), header: cell.tagName === "TH", columnSpan: cell.colSpan,
          rowSpan: cell.rowSpan || row.parentElement.rows.length - row.sectionRowIndex,
        }))).filter(row => row.length);
        if (!rows.length) continue;
        tables.push({ documentIndex, start, length: flat.length, rows, ...(text(table.caption) ? { caption: text(table.caption) } : {}) });
        next = start + flat.length;
      }
    }
    return { passages, tables };
  }
  return [...document.querySelectorAll('[id^="partcontent-"]')].map(section => {
    const groups = new Map();
    for (const item of section.querySelectorAll(".question-item-wrapper")) {
      const parent = item.closest(".question-group-wrapper, .question-twocols");
      const wrapper = parent?.closest(".question-group-wrapper") || parent || item;
      if (!groups.has(wrapper)) {
        const passage = [...wrapper.querySelectorAll(".context-content.text-highlightable")];
        groups.set(wrapper, {
          questions: [], ...passageLayout(passage),
          image: [...wrapper.querySelectorAll(".context-wrapper img")].map(imageUrl).filter(Boolean),
          audio: wrapper.querySelector("audio > source[src]")?.getAttribute("src") || wrapper.querySelector("audio[src]")?.getAttribute("src"),
        });
      }
      const group = groups.get(wrapper);
      group.questions.push(...[...item.querySelectorAll(".question-wrapper")].map(question => ({
        number: Number(text(question.querySelector(".question-number"))),
        prompt: text(question.querySelector(".question-text")),
        choices: [...question.querySelectorAll(".question-answers input[type=radio]")].map(input => ({
          key: input.value, text: text(input.labels?.[0]).replace(/^[A-D]\.\s*/, "") || input.value,
        })),
      })));
    }
    return { id: section.id, groups: [...groups.values()] };
  });
}

function readAnswerParts() {
  const clean = value => (value || "").replace(/\s+/g, " ").trim();
  return [...document.querySelectorAll('[id^="partcontent-"]')].map(section => ({
    id: section.id,
    items: [...section.querySelectorAll(".question-wrapper")].map(question => {
      const wrapper = question.closest(".question-item-wrapper");
      const group = question.closest(".question-group-wrapper");
      const transcript = wrapper?.querySelector('.context-transcript [id^="transcript-"]') ||
        group?.querySelector('.context-transcript [id^="transcript-"]');
      const lines = [...(transcript?.querySelectorAll("p") || [])].map(line => clean(line.textContent)).filter(Boolean);
      return {
        number: Number(clean(question.querySelector(".question-number")?.textContent)),
        key: /:\s*([A-D])\s*$/.exec(clean(question.querySelector(".question-content .text-success")?.textContent))?.[1],
        explanation: clean(question.querySelector(".question-explanation")?.textContent),
        transcript: lines.length ? lines : [clean(transcript?.textContent)].filter(Boolean),
      };
    }),
  }));
}

export function buildTest(practiceParts, answerParts, expectedCounts = counts) {
  assert(practiceParts.length === expectedCounts.length && answerParts.length === expectedCounts.length, "Nguồn thiếu Part hoặc cần đăng nhập Study4.");
  const media = new Map();
  let nextQuestion = 1;
  function asset(rawUrl, type, id) {
    const url = mediaUrl(rawUrl);
    if (!media.has(url.href)) media.set(url.href, { url: url.href, file: { id, mime: type, name: `${id}.${mediaTypes[type].extension}` } });
    const entry = media.get(url.href);
    assert(entry.file.mime === type, "Kiểu media Study4 không khớp.");
    return entry.file.id;
  }
  const answers = new Map(answerParts.map(({ id, items }) => [id, items]));
  const parts = practiceParts.map(({ id, groups }, index) => {
    const part = index + 1;
    const answerItems = answers.get(id);
    const questions = groups.flatMap(group => group.questions);
    assert(questions.length === expectedCounts[index] && answerItems?.length === questions.length,
      `Part ${part} thiếu câu hỏi hoặc đáp án.`);
    const byNumber = new Map(answerItems.map(item => [item.number, item]));
    return { part, title: `Part ${part}`, groups: groups.map(group => {
      const first = group.questions[0]?.number;
      const last = group.questions.at(-1)?.number;
      const groupId = `q-${first}`;
      const title = first === last ? `Câu ${first}` : `Câu ${first}–${last}`;
      const items = group.questions.map(({ number, prompt, choices }) => {
        const answer = byNumber.get(number);
        assert(number === nextQuestion++ && choices.length === (part === 2 ? 3 : 4) &&
          choices.some(({ key }) => key === answer?.key), `Part ${part}: câu hỏi hoặc đáp án không khớp ở câu ${number}.`);
        assert(prompt || part <= 2 || part === 6, `Câu ${number} thiếu nội dung.`);
        return { type: "MCQ", prompt: prompt || (part === 1 ? "Chọn câu mô tả đúng bức ảnh." :
          part === 2 ? "Chọn câu đáp phù hợp với nội dung nghe." : `Chọn đáp án cho chỗ trống ${number} trong đoạn đọc.`),
          choices, answer: answer.key, reason: answer.explanation || `Đáp án theo Study4: ${answer.key}.` };
      });
      if (part <= 4) {
        assert(group.audio && group.image.length <= 1 && (part !== 1 || group.image.length === 1), `Thiếu hoặc không hỗ trợ media ở ${title}.`);
        const script = [...new Set(group.questions.flatMap(question => byNumber.get(question.number).transcript))];
        const clip = { audioId: asset(group.audio, "audio/mpeg", `audio-${first}`), script };
        if (group.image.length) {
          const type = /\.jpe?g$/i.test(new URL(group.image[0], origin).pathname) ? "image/jpeg" : "image/png";
          clip.imageId = asset(group.image[0], type, `image-${first}`);
        }
        return { id: groupId, title, clip, items };
      }
      assert(group.image.length === 0, `Đoạn đọc ở ${title} chứa ảnh chưa được hỗ trợ.`);
      assert(part === 5 || group.passages.length > 0, `Thiếu đoạn đọc ở ${title}.`);
      return { id: groupId, title, ...(group.passages.length ? { documents: group.passages } : {}),
        ...(group.tables?.length ? { tables: group.tables } : {}), items };
    }) };
  });
  return { parts, media: [...media.values()] };
}

export async function fetchMedia({ url, file }) {
  const full = file.id === fullAudioId;
  const limit = full ? 128 * 1024 * 1024 : mediaTypes[file.mime].limit;
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(full ? 180000 : 60000) });
  assert(response.ok && response.body,
    `Không tải được media Study4 ${file.id} (HTTP ${response.status}).`);
  assert(Number(response.headers.get("content-length")) <= limit,
    `Media Study4 ${file.id} vượt giới hạn (${response.headers.get("content-length")} byte).`);
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    assert(size <= limit, `Media Study4 vượt giới hạn ở ${file.id}.`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export function resolveMediaFile(file, bytes) {
  let mime;
  if (file.mime === "audio/mpeg") {
    if (bytes.subarray(0, 3).toString() === "ID3" || (bytes[0] === 255 && (bytes[1] & 224) === 224)) mime = file.mime;
  } else if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    mime = "image/png";
  } else if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) {
    mime = "image/jpeg";
  } else if (bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP") {
    mime = "image/webp";
  }
  assert(mime, `Media Study4 sai định dạng ở ${file.id}.`);
  return { id: file.id, mime, name: `${file.id}.${mediaTypes[mime].extension}` };
}
