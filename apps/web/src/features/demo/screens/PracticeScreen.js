import { createPracticeCatalog } from '../mock/practice/catalog.js';
import { createAttempt, listPracticeTests, setPracticeBookmark } from '@/shared/api/generated/dailyEnglish';
import { practiceAttemptHref, practiceScreen, practiceTestTitle } from '@/features/practice/attempt-links';

const catalogPageSize = 16;

const questionTypes = {
  reading: [
    ['multiple-choice', 'Multiple Choice'],
    ['true-false-not-given', 'True / False / Not Given'],
    ['matching-headings', 'Matching Headings'],
    ['completion', 'Sentence Completion'],
  ],
  listening: [
    ['multiple-choice', 'Multiple Choice'],
    ['matching', 'Matching'],
    ['form-completion', 'Form Completion'],
    ['note-completion', 'Note Completion'],
  ],
};

function practicePagination(page, lastPage) {
  if (lastPage < 2) return '';

  const start = Math.max(1, Math.min(page - 1, lastPage - 2));
  const nearby = Array.from({ length: Math.min(3, lastPage) }, (_, index) => start + index);
  const pages = [...new Set([1, ...nearby, lastPage])];
  const pageButton = number => `<button type="button" class="practice-page-number" data-action="practice-page" data-value="${number}" aria-label="Trang ${number}" ${number === page ? 'aria-current="page"' : ''}>${number}</button>`;
  const buttons = pages.map((number, index) => {
    const previous = pages[index - 1];
    if (number - previous === 2) return pageButton(previous + 1) + pageButton(number);
    if (number - previous > 2) return `<span class="practice-page-gap" aria-hidden="true">…</span>${pageButton(number)}`;
    return pageButton(number);
  }).join('');

  return `<nav class="practice-pagination" aria-label="Phân trang thư viện đề">
    <button type="button" class="practice-page-arrow practice-page-previous" data-action="practice-page" data-value="${page - 1}" aria-label="Trang trước" ${page === 1 ? 'disabled' : ''}></button>
    ${buttons}
    <button type="button" class="practice-page-arrow" data-action="practice-page" data-value="${page + 1}" aria-label="Trang sau" ${page === lastPage ? 'disabled' : ''}></button>
  </nav>`;
}

export function createPracticeScreen({ state, app, modalRoot, mock, shell, icon, render, go, navigatePath, practiceApi }) {
    const escapeAttribute = (value) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const practiceTests = createPracticeCatalog(Boolean(mock));
  const requests = new AbortController();
  function scopeFilter() {
    if (!practiceApi) return null;
    const exam = state.practiceMode;
    const skill = state.practiceSkill;
    const option = state.practiceOption;
    if (exam === 'toeic') {
      if (option === 'part') return { exam, part: Number(state.practicePart) };
      if (option === 'full') return { exam, scope: 'full' };
      if (option === 'skill') return { exam, scope: 'skill', skill };
      return { exam, scope: 'mini', skill, questionCount: Number(state.practiceQuestions),
        ...(state.practiceMiniPart !== 'all' ? { part: Number(state.practiceMiniPart) } : {}) };
    }
    const ielts = { exam, skill, ...(skill === 'reading' ? { track: state.practiceTrack } : {}) };
    if (option === 'mini') return state.practiceQuestionType
      ? { ...ielts, scope: 'type', questionType: state.practiceQuestionType }
      : { ...ielts, scope: 'mini', questionCount: Number(state.practiceQuestions) };
    return { ...ielts, ...(option === 'section' ? { part: Number(state.practiceSection) } : {}) };
  }
  function apiFilter() {
    const scope = scopeFilter();
    if (!scope) return null;
    const q = state.practiceSearch.trim();
    return { ...scope, ...(q ? { q } : {}),
      ...(state.practiceStatus !== 'all' ? { status: state.practiceStatus } : {}),
      ...(state.practiceSort !== 'catalog' ? { sort: state.practiceSort } : {}),
      ...(state.practicePage > 1 ? { page: state.practicePage } : {}) };
  }
  const catalogs = new Map();
  const catalogUrl = filter => `/app/practice?${new URLSearchParams(filter)}`;
  const catalogKey = () => { const filter = apiFilter(); return filter && catalogUrl(filter); };
  const login = filter => navigatePath(`/login?returnTo=${encodeURIComponent(catalogUrl(filter))}`);
  const attemptUrl = (id, test) => practiceAttemptHref(id, practiceScreen(test));
  let apiSelection;
  let searchTimer;
  let bookmarkNotice = '';
  const pendingBookmarks = new Set();

  function redraw() {
    if (requests.signal.aborted) return;
    const search = document.activeElement?.matches('[data-action="practice-search"]') ? document.activeElement : null;
    const position = search && [search.selectionStart, search.selectionEnd];
    render(true);
    if (position) {
      const input = app.querySelector('[data-action="practice-search"]');
      input?.focus({ preventScroll: true });
      input?.setSelectionRange(...position);
    }
  }

  async function loadCatalog(filter) {
    const key = catalogUrl(filter);
    const loading = { status: 'loading' };
    catalogs.set(key, loading);
    try {
      const response = await listPracticeTests({ page: 1, ...filter }, { signal: requests.signal });
      if (catalogs.get(key) !== loading) return;
      if (response.status === 401 && !requests.signal.aborted && catalogKey() === key) login(filter);
      if (response.status !== 200) throw Error('Could not load the practice catalog');
      const total = Number(response.headers.get('X-Total-Count') ?? response.data.length);
      const lastPage = Math.max(1, Math.ceil(total / catalogPageSize));
      catalogs.set(key, { status: 'ready', tests: response.data, total, lastPage });
    } catch {
      if (catalogs.get(key) === loading) catalogs.set(key, { status: 'error' });
    } finally {
      if (catalogKey() === key && catalogs.get(key)?.status !== 'loading') redraw();
    }
  }

  async function toggleBookmark(button) {
    const id = button.dataset.testId;
    if (pendingBookmarks.has(id)) return;
    const saved = button.getAttribute('aria-pressed') !== 'true';
    pendingBookmarks.add(id);
    button.disabled = true;
    try {
      const response = await setPracticeBookmark(id, { saved }, { signal: requests.signal });
      if (response.status === 401) { login(apiFilter()); return; }
      if (response.status !== 204) throw Error('bookmark');
      bookmarkNotice = saved ? 'Đã lưu đề.' : 'Đã bỏ lưu đề.';
      catalogs.clear();
    } catch {
      bookmarkNotice = 'Chưa cập nhật được đề đã lưu. Hãy thử lại.';
    } finally {
      pendingBookmarks.delete(id);
      redraw();
    }
  }

  function apiTestCard(test) {
    const ielts = test.exam === 'ielts';
    const scope = test.selection?.scope;
    const typeName = test.selection?.questionType && questionTypes[test.skill ?? 'reading']
      .find(([value]) => value === test.selection.questionType)?.[1];
    const category = scope === 'full' ? 'Full Test' : scope === 'skill' ? (test.selection.skill === 'reading' ? 'Reading' : 'Listening')
      : scope === 'mini' ? 'Mini test' : scope === 'type' ? typeName ?? 'Theo dạng câu'
      : !ielts || test.skill === 'listening' ? (test.part ? `Part ${test.part}` : 'Listening · 40 câu')
      : test.part ? `${test.track === 'general' ? 'Section' : 'Passage'} ${test.part}` : 'Reading · 40 câu';
    const status = test.status === 'completed' ? 'done' : test.status === 'in_progress' ? 'progress' : 'new';
    const label = { done: 'Đã hoàn thành', progress: 'Đang làm', new: 'Chưa làm' }[status];
    const action = { done: 'Làm lại', progress: 'Tiếp tục', new: 'Chọn bài' }[status];
    const display = practiceTestTitle(test.title, test.exam);
    const title = escapeAttribute(display.title);
    const formatNote = display.oldFormat ? '<span class="practice-format-note">(Old format)</span>' : '';
    const lastResult = test.latestAttemptId
      ? `<div class="recent-result"><span>Kết quả gần nhất</span><a href="/app/attempts/${test.latestAttemptId}/results?source=api"><strong>${test.latestCorrect}/${test.latestTotal} câu đúng</strong></a></div>`
      : '';
    const source = test.source;
    const credit = source?.url.startsWith('https://') && source.licenseUrl.startsWith('https://')
      ? `<p><a class="text-link" href="${escapeAttribute(source.url)}">${escapeAttribute(source.name)}</a> · <a class="text-link" href="${escapeAttribute(source.licenseUrl)}">${escapeAttribute(source.license)}</a><br>${escapeAttribute(source.changes)}</p>`
      : '';
    const sizes = test.availableQuestionCounts?.filter(count => ielts ? count < 40 : [10, 25, 50].includes(count)) ?? [];
    const availability = sizes.length ? `Có thể chọn ${sizes.join(', ')} câu với phạm vi này.` :
      `Không đủ nhóm câu cho bộ lọc này${test.availableQuestionCounts?.length ? ` (tối đa ${test.availableQuestionCounts.at(-1)} câu)` : ''}.`;
    return `<article class="card test-card unified-test-card" data-search="${title.toLocaleLowerCase('vi')}"><div class="test-card-head"><span class="test-type ${test.exam}">${icon('file',22)}</span>
      <button type="button" class="bookmark ${test.bookmarked?'saved':''}" data-action="api-bookmark" data-test-id="${test.id}" aria-label="${test.bookmarked?'Bỏ lưu đề':'Lưu đề'}" aria-pressed="${Boolean(test.bookmarked)}" ${pendingBookmarks.has(test.id)?'disabled':''}>${icon('bookmark',17)}</button></div><h3>${title}</h3>${formatNote}${test.questionCount ?
      `<div class="test-meta"><span class="meta-item">${icon('file',14)}${test.questionCount} câu</span><span class="meta-item">${icon('clock',14)}${test.suggestedMinutes} phút</span></div><span class="attempt-status ${status}">${label}</span>`
      : `<p>${availability}</p>`}${lastResult}${credit}<div class="test-card-foot"><span class="practice-kind">${category}</span>${test.questionCount ?
      `<button class="btn ${ielts?'btn-red':'btn-primary'} btn-sm" data-action="api-open-target" data-test-id="${test.id}">${action}</button>` : ''}</div></article>`;
  }

  async function startAttempt(button, input, duration) {
    const selection = apiSelection;
    const panel = button.closest('.setup-modal');
    button.disabled = true;
    panel.querySelector('[role="alert"]')?.remove();
    try {
      const target = selection.targetOptions
        ? { target: { kind: selection.targetOptions.kind, value: input.valueAsNumber } }
        : { targetCorrect: input.valueAsNumber };
      const response = await createAttempt({
        testId: selection.id, ...target, mode: state.setupMode, selection: selection.selection,
        timeLimitMinutes: selection.selection?.scope === 'full' || state.setupMode === 'simulation' || duration === 'Không giới hạn'
          ? null : Number.parseInt(duration, 10),
      }, { signal: requests.signal });
      if (response.status === 201) {
        navigatePath(attemptUrl(response.data.id, response.data.test));
        return;
      }
      if (response.status === 401) {
        login(apiFilter());
        return;
      }
      throw Error(response.status === 400 && response.data?.message ? response.data.message : 'Chưa bắt đầu được bài. Kiểm tra kết nối rồi thử lại.');
    } catch (error) {
      const message = document.createElement('p');
      message.setAttribute('role', 'alert');
      message.textContent = error instanceof Error ? error.message : 'Chưa bắt đầu được bài. Hãy thử lại.';
      panel.querySelector('.modal-actions').before(message);
      button.disabled = false;
    }
  }

  function miniSize(ielts, choices) {
    if (practiceApi || !mock) return choices.map(q => `<option value="${q}" ${state.practiceQuestions===String(q)?'selected':''}>${q} câu</option>`).join('');
    const count = mock.sampleSize(ielts ? 'ielts' : 'toeic', state.practiceSkill);
    return `<option value="${count}">${count} câu mẫu</option>`;
  }

  function refinementChoices(label, action, selected, options) {
    return `<div class="refinement-row" role="group" aria-label="${label}">
      <span class="refinement-label" aria-hidden="true">${label}</span>
      <div class="refinement-pills">${options.map(([value, title]) => {
        const active = selected === String(value);
        return `<button type="button" class="${active ? 'active' : ''}" aria-pressed="${active}" data-action="${action}" data-value="${value}">${title}</button>`;
      }).join('')}</div></div>`;
  }

  function refinementSelect(label, key, options) {
    const id = `practice-refinement-${key}`;
    return `<div class="field refinement-row">
      <label class="refinement-label" for="${id}">${label}</label>
      <select id="${id}" data-practice-filter="${key}">${options}</select>
    </div>`;
  }

  function practiceRefinement(ielts) {
    const option = state.practiceOption;
    if (option === 'full' && !(ielts && practiceApi)) return `<div class="practice-refinement-note">${icon('lock',17)} ${practiceApi ? 'Đề mẫu gồm 100 câu Listening và 100 câu Reading' : mock ? 'Đề mẫu rút gọn để kiểm thử' : 'Cấu trúc và thời gian thi được giữ theo chuẩn'} ${ielts?'IELTS':'TOEIC'}.</div>`;
    const toeicParts = [1,2,3,4,5,6,7];
    if (!ielts && option === 'part') return refinementChoices('Chọn Part', 'practice-part', state.practicePart,
      toeicParts.map(part => [part, `Part ${part}`]));
    const skill = state.practiceSkill;
    const skills = refinementChoices('Chọn kỹ năng', 'practice-skill', skill, [['listening','Listening'],['reading','Reading']]);
    if (!ielts && practiceApi && (option === 'skill' || option === 'mini')) {
      const parts = skill === 'listening' ? [1,2,3,4] : [5,6,7];
      return skills + (option === 'mini'
        ? refinementChoices('Chọn Part', 'practice-mini-part', state.practiceMiniPart, [['all','Tất cả Part'], ...parts.map(part => [part, `Part ${part}`])])
          + refinementChoices('Số câu', 'practice-question-count', state.practiceQuestions, [10,25,50].map(count => [count, `${count} câu`]))
        : '');
    }
    if (!ielts && option === 'mini') {
      return refinementSelect('Chọn kỹ năng', 'practiceSkill',
        `<option value="reading" ${skill === 'reading' ? 'selected' : ''}>Reading</option><option value="listening" ${skill === 'listening' ? 'selected' : ''}>Listening</option>`)
        + refinementSelect('Chọn Part', 'practicePart', toeicParts.map(part =>
          `<option value="${part}" ${state.practicePart === String(part) ? 'selected' : ''}>Part ${part}</option>`).join(''))
        + refinementSelect('Số câu', 'practiceQuestions', miniSize(false, [10,25,50]));
    }
    const tracks = skill === 'reading'
      ? refinementChoices('Loại bài đọc', 'practice-track', state.practiceTrack, [['academic','Academic'],['general','General Training']])
      : '';
    const ieltsChoices = `${skills}${tracks}`;
    if (option === 'section' && practiceApi) {
      const listening = skill === 'listening';
      const kind = listening ? 'Part' : state.practiceTrack === 'general' ? 'Section' : 'Passage';
      const parts = listening ? [1,2,3,4] : [1,2,3];
      const sections = refinementChoices(listening ? 'Chọn đoạn nghe' : 'Chọn đoạn đọc', 'ielts-section', state.practiceSection,
        parts.map(part => [part, `${kind} ${part}`]));
      return ieltsChoices + sections;
    }
    if (option === 'full' || option === 'section') return ieltsChoices;
    if (practiceApi) {
      const tests = catalogs.get(catalogKey())?.tests ?? [];
      const defaults = skill === 'reading' ? [13,14,26,27] : [10,20,30];
      const sizes = [...new Set([...(tests.flatMap(test => test.availableQuestionCounts ?? []).filter(count => count < 40)),
        ...defaults, Number(state.practiceQuestions)])].sort((a,b) => a-b);
      const types = refinementSelect('Dạng câu', 'practiceQuestionType', `<option value="">Tất cả dạng câu</option>${questionTypes[skill].map(([value,label]) =>
        `<option value="${value}" ${state.practiceQuestionType === value ? 'selected' : ''}>${label}</option>`).join('')}`);
      const count = state.practiceQuestionType ? '' : refinementSelect('Số câu', 'practiceQuestions', miniSize(true, sizes));
      return ieltsChoices + types + count;
    }
    return ieltsChoices + refinementSelect('Số câu', 'practiceQuestions', miniSize(true, [10,12,15,20]));
  }

  function syncPracticeSearch() {
    if (practiceApi) return;
    const query = state.practiceSearch.trim().toLocaleLowerCase('vi');
    let visible = 0;
    app.querySelectorAll('.unified-test-card').forEach(card => {
      const matched = !query || card.dataset.search.includes(query);
      card.classList.toggle('hidden', !matched);
      if (matched) visible += 1;
    });
    const count = app.querySelector('[data-role="result-count"]');
    if (count) count.textContent = String(visible);
    const key = catalogKey();
    app.querySelector('[data-role="practice-empty"]')?.classList.toggle('hidden', visible > 0 || (key !== null && catalogs.get(key)?.status !== 'ready'));
  }

  function filteredPracticeTests() {
    const ielts = state.practiceMode === 'ielts';
    let tests = practiceTests[state.practiceMode].map(test => mock ? mock.catalog(test) : test).filter(test => {
      if (test.group !== state.practiceOption) return false;
      if (!ielts && state.practiceOption === 'part' && test.part !== state.practicePart) return false;
      if (!ielts && state.practiceOption === 'mini' && (test.skill !== state.practiceSkill || test.part !== state.practicePart || (!mock && test.questions !== Number(state.practiceQuestions)))) return false;
      if (ielts && ['section','mini'].includes(state.practiceOption) && test.skill !== state.practiceSkill) return false;
      if (ielts && ['section','mini'].includes(state.practiceOption) && state.practiceSkill === 'reading' && test.track !== state.practiceTrack) return false;
      if (ielts && state.practiceOption === 'mini' && !mock && test.questions !== Number(state.practiceQuestions)) return false;
      if (state.practiceStatus !== 'all' && test.status !== state.practiceStatus) return false;
      return true;
    });
    if (state.practiceSort === 'popular') tests.sort((a,b)=>b.rating-a.rating);
    if (state.practiceSort === 'saved') tests.sort((a,b)=>Number(Boolean(b.saved))-Number(Boolean(a.saved)));
    return tests;
  }

  function practiceTestCard(test, type) {
    if (mock) test = { ...test, questions: mock.sampleSize(type, test.runner), time: '5 phút' };
    const status = test.status === 'done' ? 'Đã hoàn thành' : test.status === 'progress' ? `Đang làm · ${test.progress}` : 'Chưa làm';
    const action = test.status === 'done' ? 'Làm lại' : test.status === 'progress' ? 'Tiếp tục' : 'Chọn bài';
    const recent = test.status === 'done' ? `<div class="recent-result"><span>Kết quả gần nhất</span><strong>${test.result}</strong></div>` : test.status === 'progress' ? `<div class="recent-result progress"><span>Tiến độ hiện tại</span><strong>${test.progress}</strong></div>` : `<div class="recent-result empty"><span>Sẵn sàng bắt đầu</span><strong>Chưa có kết quả</strong></div>`;
    return `<article class="card test-card unified-test-card" data-search="${test.title.toLowerCase()}" data-status="${test.status}"><div class="test-card-head"><span class="test-type ${type}">${icon(test.runner==='listening'?'headphones':'file',22)}</span><button class="bookmark ${test.saved?'saved':''}" data-action="bookmark" aria-label="Lưu đề" aria-pressed="${Boolean(test.saved)}">${icon('bookmark',17)}</button></div><h3>${test.title}</h3><div class="test-meta"><span class="meta-item">${icon('file',14)}${test.questions} câu</span><span class="meta-item">${icon('clock',14)}${test.time}</span><span class="meta-item">★ ${test.rating}</span></div><span class="attempt-status ${test.status}">${status}</span>${recent}<div class="test-card-foot"><span class="practice-kind">${test.group==='full'?'Toàn bài':test.group==='part'?`Part ${test.part}`:'Mini test'}</span><button class="btn btn-sm ${type==='toeic'?'btn-primary':'btn-red'}" data-action="open-target" data-exam="${test.title}" data-runner="${test.runner}" data-questions="${test.questions}" data-time="${test.time}" data-exam-mode="${type}" data-kind="${test.group}">${action}</button></div></article>`;
  }

  function libraryPage(type) {
    state.practiceMode = type;
    return practicePage();
  }

  function practicePage() {
    const filter = apiFilter();
    const key = filter && catalogUrl(filter);
    const real = filter !== null;
    if (real && !catalogs.has(key) && app) void loadCatalog(filter);
    const catalog = catalogs.get(key);
    const label = filter?.exam === 'ielts' ? `IELTS ${filter.skill === 'listening' ? 'Listening' : 'Reading'}`
      : filter?.scope ? 'TOEIC' : `Part ${filter?.part}`;
    const ielts = state.practiceMode === 'ielts';
    const options = ielts ? [
      ['full','Toàn kỹ năng','Bài thi đầy đủ theo cấu trúc IELTS','clock'],
      ['section','Theo Section / Passage','Listening hoặc Reading theo nhu cầu','book'],
      ['mini','Mini test','Bài ngắn theo kỹ năng và dạng câu','bolt'],
    ] : [
      ['full','Toàn bài','Full test 200 câu theo chuẩn TOEIC','clock'],
      ['part','Theo Part','Chọn riêng Part 1 đến Part 7','grid'],
      ...(practiceApi ? [['skill','Theo kỹ năng','Listening hoặc Reading · 100 câu','headphones']] : []),
      ['mini','Mini test','Chọn kỹ năng, Part và số câu','bolt'],
    ];
    const tests = real ? (catalog?.tests ?? []) : filteredPracticeTests();
    const lastPage = catalog?.lastPage ?? 1;
    const page = Math.min(state.practicePage, lastPage);
    const sorts = real ? [['catalog','Theo bộ đề'],['newest','Mới nhất'],['title','Tên A–Z'],['saved','Đã lưu trước']]
      : [['newest','Mới nhất'],['popular','Đánh giá cao'],['saved','Đã lưu trước']];
    return shell(`
    <header class="page-head combined-practice-head"><div><p class="eyebrow">Luyện đề</p><h1>Bạn muốn luyện gì hôm nay?</h1></div><button class="btn" data-route="profile">${icon('clock',17)} Lịch sử làm bài</button></header>
    <div class="mode-switch combined-mode-switch"><button data-mode="toeic" data-action="practice-mode" class="${!ielts?'active':''}">TOEIC</button><button data-mode="ielts" data-action="practice-mode" class="${ielts?'active':''}">IELTS</button></div>
    <section class="practice-grid combined-practice-grid">${options.map(([key,title,desc,ic])=>`<button type="button" class="card practice-option compact-option ${ielts?'ielts':''} ${state.practiceOption===key?'selected':''}" data-action="practice-option" data-option="${key}"><span class="option-check"></span><span class="option-icon">${icon(ic,21)}</span><span><h3>${title}</h3><p>${desc}</p></span></button>`).join('')}</section>
    <section class="card practice-controls" aria-label="Bộ lọc luyện đề">
      ${ielts || state.practiceOption !== 'full' ? `<div class="refinement-card ${ielts?'ielts-refinement':''}"><div class="practice-refinement">${practiceRefinement(ielts)}</div></div>` : ''}
      <div class="practice-filters"><label class="practice-search">${icon('search',18)}<input maxlength="120" value="${escapeAttribute(state.practiceSearch)}" data-action="practice-search" aria-label="Tìm tên đề" placeholder="Tìm tên đề..." /></label>
      <div class="field"><select aria-label="Trạng thái" data-practice-filter="practiceStatus">${[['all','Tất cả trạng thái'],['new','Chưa làm'],[real?'in_progress':'progress','Đang làm'],[real?'completed':'done','Đã hoàn thành']].map(([v,l])=>
        `<option value="${v}" ${state.practiceStatus===v?'selected':''}>${l}</option>`).join('')}</select></div>
      <div class="field"><select aria-label="Sắp xếp" data-practice-filter="practiceSort">${sorts.map(([v,l])=>
        `<option value="${v}" ${state.practiceSort===v?'selected':''}>${l}</option>`).join('')}</select></div>
      </div>
    </section>
    <div class="practice-library-head"><p><span data-role="result-count">${catalog?.total ?? tests.length}</span> đề phù hợp với lựa chọn hiện tại.</p></div>
    ${bookmarkNotice?`<p role="status">${bookmarkNotice}</p>`:''}
    ${catalog?.status === 'loading' ? `<p role="status">Đang tải thư viện ${label}…</p>` : ''}
    ${catalog?.status === 'error' ? `<div class="card card-pad" role="alert">Chưa tải được đề ${label}. <button type="button" class="btn" data-action="api-retry">Thử lại</button></div>` : ''}
    <section class="grid practice-test-grid">${tests.map(test=>real ? apiTestCard(test) : practiceTestCard(test,state.practiceMode)).join('')}</section>
    ${practicePagination(page, lastPage)}
    <div class="card practice-empty ${tests.length || (real && catalog?.status !== 'ready')?'hidden':''}" data-role="practice-empty">${icon('search',24)}<h3>Chưa có đề phù hợp</h3><p>Hãy thử đổi Part, kỹ năng hoặc bộ lọc.</p></div>`, ielts ? 'combined-practice practice-ielts' : 'combined-practice');
  }

  function targetModal(exam = 'TOEIC Full Test', runner = '', questions = '40', suggestedTime = '60 phút', examMode = 'toeic', kind = 'full', setupMode = state.setupMode) {
    const display = practiceTestTitle(exam, examMode);
    const formatNote = display.oldFormat ? '<span class="practice-format-note">(Old format)</span>' : '';
    exam = escapeAttribute(exam);
    const ielts = examMode === 'ielts';
    const targetRunner = runner || (ielts ? 'reading' : 'listening');
    const total = Number(questions) || 40;
    const options = apiSelection?.targetOptions;
    const isBand = options?.kind === 'ielts-band';
    const unit = isBand ? 'band' : options ? 'điểm' : 'câu đúng';
    const minimum = options?.minimum ?? 1;
    const maximum = options?.maximum ?? total;
    const step = options?.step ?? 1;
    const target = options?.suggested ?? Math.ceil(total * .8);
    const targetHint = options ? `Thang ${minimum}–${maximum} ${unit}, bước ${step}.` : 'Gợi ý 80% số câu của bài.';
    const simulation = setupMode === 'simulation';
    const splitClock = apiSelection?.selection?.scope === 'full' && !ielts;
    const fixedDuration = splitClock || simulation;
    state.setupMode = setupMode;
    modalRoot.innerHTML = `<div class="modal-backdrop" data-action="close-modal"><section class="modal setup-modal ${ielts?'ielts-setup':''}" role="dialog" aria-modal="true" aria-labelledby="setup-title" data-action="modal-body"><div class="modal-head"><div><p class="eyebrow">Thiết lập trước bài</p><h2 id="setup-title">Chuẩn bị bài luyện</h2><p>${escapeAttribute(display.title)}</p>${formatNote}</div><button class="modal-close" data-action="close-modal" aria-label="Đóng">${icon('close',18)}</button></div>
    <div class="setup-summary"><div><span>Phạm vi</span><strong>${total} câu</strong></div><div><span>Thời gian đề xuất</span><strong>${suggestedTime}</strong></div><div><span>Hình thức</span><strong>${({full:'Toàn bài',part:'Theo phần',section:'Theo phần',skill:'Theo kỹ năng',type:'Theo dạng câu'})[kind] ?? 'Mini test'}</strong></div></div>
    <div class="setup-section"><label>Chế độ làm bài</label><div class="setup-mode-switch"><button class="${simulation?'active':''}" data-action="modal-practice-mode" data-value="simulation" data-exam="${exam}" data-runner="${targetRunner}" data-questions="${total}" data-time="${suggestedTime}" data-exam-mode="${examMode}" data-kind="${kind}"><strong>Mô phỏng thi thật</strong><span>Giữ đúng thời gian của đề</span></button><button class="${!simulation?'active':''}" data-action="modal-practice-mode" data-value="practice" data-exam="${exam}" data-runner="${targetRunner}" data-questions="${total}" data-time="${suggestedTime}" data-exam-mode="${examMode}" data-kind="${kind}"><strong>Luyện tập</strong><span>${splitClock?'Bấm giờ riêng từng phần':'Được tùy chỉnh thời gian'}</span></button></div></div>
    <div class="setup-fields"><div class="field"><label>Thời gian</label><select aria-label="Thời gian" ${fixedDuration?'disabled':''}><option>${splitClock?'Listening 50 phút · Reading 70 phút':suggestedTime}</option>${fixedDuration?'':'<option>Không giới hạn</option><option>15 phút</option><option>30 phút</option><option>60 phút</option>'}</select><small>${splitClock?'Giờ Reading bắt đầu sau khi xác nhận hoàn thành Listening.':simulation?'Thời gian được khóa trong chế độ mô phỏng.':'Bạn có thể chọn nhịp luyện phù hợp.'}</small></div><div class="field"><label>Target của bạn</label><div class="target-count"><input type="number" aria-label="Target của bạn" aria-describedby="target-range" required min="${minimum}" max="${maximum}" step="${step}" value="${target}" /><span>/ ${maximum} ${unit}</span></div><small id="target-range">${targetHint}</small></div></div>
    <div class="setup-lock-note">${icon('lock',17)} <span><strong>Target được khóa khi bắt đầu.</strong> Bạn vẫn có thể quay lại để đổi bài trước khi bắt đầu.</span></div>
    <div class="modal-actions"><button class="btn" data-action="close-modal">Quay lại</button><button class="btn ${ielts?'btn-red':'btn-primary'}" data-action="start-exam" data-title="${exam}" data-type="${targetRunner}" data-exam-mode="${examMode}">Bắt đầu làm bài</button></div></section></div>`;
  }

  function click(el) {
    const action = el.dataset.action;
    if (action === 'practice-mode') {
      state.practiceMode = el.dataset.mode;
      state.practiceOption = 'full';
      state.practicePart = '5';
      state.practiceSkill = 'reading';
      state.practiceTrack = 'academic';
      state.practiceQuestions = state.practiceMode === 'toeic' ? '25' : '12';
      state.practiceMiniPart = 'all';
      state.practiceQuestionType = '';
      state.practiceStatus = 'all';
      state.practiceSearch = '';
      updatePracticeView();
    } else if (action === 'practice-option') {
      state.practiceOption = el.dataset.option;
      if (state.practiceMode === 'toeic') {
        if (state.practiceOption !== 'part') state.practicePart = '5';
        state.practiceSkill = 'reading';
        state.practiceQuestions = '25';
      } else {
        state.practiceQuestions = practiceApi ? (state.practiceSkill === 'reading' ? '13' : '10') : '12';
        state.practiceQuestionType = '';
      }
      updatePracticeView();
    } else if (action === 'practice-part') {
      state.practicePart = el.dataset.value;
      updatePracticeView();
    } else if (action === 'practice-skill') {
      if (state.practiceSkill === el.dataset.value && state.practiceMode === 'toeic') return true;
      state.practiceSkill = el.dataset.value;
      state.practiceQuestionType = '';
      if (state.practiceMode === 'toeic') state.practiceMiniPart = 'all';
      else if (practiceApi) state.practiceQuestions = state.practiceSkill === 'reading' ? '13' : '10';
      if (state.practiceSkill === 'reading' && state.practiceSection === '4') state.practiceSection = '1';
      updatePracticeView();
    } else if (action === 'practice-mini-part' || action === 'practice-question-count') {
      const key = action === 'practice-mini-part' ? 'practiceMiniPart' : 'practiceQuestions';
      if (state[key] === el.dataset.value) return true;
      state[key] = el.dataset.value;
      updatePracticeView();
    } else if (action === 'practice-track') {
      state.practiceTrack = el.dataset.value; updatePracticeView();
    } else if (action === 'ielts-section') {
      state.practiceSection = el.dataset.value; updatePracticeView();
    } else if (action === 'practice-page') {
      const page = Number(el.dataset.value);
      if (page === state.practicePage) return true;
      state.practicePage = page;
      const filter = apiFilter();
      if (filter) {
        app.querySelector('.practice-library-head')?.scrollIntoView({ block: 'start' });
        navigatePath(catalogUrl(filter));
      }
    } else if (action === 'api-retry') {
      const filter = apiFilter();
      if (filter) void loadCatalog(filter);
      render(true);
    } else if (action === 'api-bookmark') {
      void toggleBookmark(el);
    } else if (action === 'api-open-target') {
      apiSelection = catalogs.get(catalogKey())?.tests?.find(test => test.id === el.dataset.testId);
      if (!apiSelection) return true;
      if (apiSelection.activeAttemptId) {
        navigatePath(attemptUrl(apiSelection.activeAttemptId, apiSelection));
        return true;
      }
      targetModal(apiSelection.title, practiceScreen(apiSelection), apiSelection.questionCount,
        `${apiSelection.suggestedMinutes} phút`, apiSelection.exam,
        apiSelection.selection?.scope ?? (apiSelection.part ? 'part' : 'full'), 'simulation');
    } else if (action === 'open-target') {
      apiSelection = undefined;
      state.setupMode = 'simulation';
      targetModal(el.dataset.exam, el.dataset.runner, el.dataset.questions, el.dataset.time, el.dataset.examMode, el.dataset.kind);
    } else if (action === 'modal-practice-mode') {
      const target = modalRoot.querySelector('.target-count input').value;
      const time = modalRoot.querySelector('.setup-fields select').value;
      targetModal(el.dataset.exam, el.dataset.runner, el.dataset.questions, el.dataset.time, el.dataset.examMode, el.dataset.kind, el.dataset.value);
      modalRoot.querySelector('.target-count input').value = target;
      if (el.dataset.value === 'practice' && [...modalRoot.querySelector('.setup-fields select').options].some(option => option.value === time)) {
        modalRoot.querySelector('.setup-fields select').value = time;
      }
      modalRoot.querySelector('.setup-mode-switch .active')?.focus({ preventScroll: true });
    } else if (action === 'start-exam') {
      state.resultMode = el.dataset.examMode || (el.dataset.type === 'reading' ? 'ielts' : 'toeic');
      const modal = el.closest('.setup-modal');
      const targetInput = modal.querySelector('.target-count input');
      if (!targetInput.checkValidity() || !targetInput.value) {
        targetInput.required = true;
        targetInput.reportValidity();
        return true;
      }
      if (apiSelection) {
        void startAttempt(el, targetInput, modal.querySelector('.setup-fields select').value);
        return true;
      }
      state.attemptTarget = targetInput.value;
      state.attemptTime = modal.querySelector('.setup-fields select').value;
      state.attemptTitle = el.dataset.title;
      modalRoot.innerHTML = ''; go(el.dataset.type === 'listening' ? 'exam-listening' : 'exam-reading');
    } else {
      return false;
    }
    return true;
  }

  function updatePracticeView() {
    state.practicePage = 1;
    const filter = apiFilter();
    if (filter) {
      const url = catalogUrl(filter);
      if (window.location.pathname + window.location.search !== url) {
        navigatePath(url);
        return;
      }
    }
    render();
  }

  function change(event) {
    const filter = event.target.closest('[data-practice-filter]');
    if (!filter) return;
    const key = filter.dataset.practiceFilter;
    state[key] = filter.type === 'checkbox' ? filter.checked : filter.value;
    if (practiceApi && ['practiceSkill', 'practiceMiniPart', 'practiceQuestions', 'practiceQuestionType'].includes(key)) {
      if (key === 'practiceSkill') state.practiceMiniPart = 'all';
      updatePracticeView();
      return;
    }
    if (practiceApi) {
      refreshFilters();
      app.querySelector('[data-practice-filter="' + key + '"]')?.focus({ preventScroll: true });
      return;
    }
    if (mock && state.practiceMode === 'toeic' && state.practiceOption === 'mini') {
      if (key === 'practiceSkill') state.practicePart = state.practiceSkill === 'listening' ? '1' : '5';
      if (key === 'practicePart') state.practiceSkill = Number(state.practicePart) < 5 ? 'listening' : 'reading';
    }
    render(true);
    app.querySelector('[data-practice-filter="' + key + '"]')?.focus({ preventScroll: true });
  }

  function search(event) {
    const search = event.target.closest('[data-action="practice-search"]');
    if (!search) return;
    state.practiceSearch = search.value;
    if (practiceApi) {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(refreshFilters, 220);
    } else syncPracticeSearch();
  }

  function refreshFilters() {
    clearTimeout(searchTimer);
    state.practicePage = 1;
    const filter = apiFilter();
    if (!filter || requests.signal.aborted) return;
    window.history.replaceState(null, '', catalogUrl(filter));
    redraw();
  }

  return { practicePage, libraryPage, syncPracticeSearch, click, change, search, dispose: () => {
    clearTimeout(searchTimer);
    requests.abort();
  } };
}
