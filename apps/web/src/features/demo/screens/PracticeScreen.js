import { createPracticeCatalog } from '../mock/practice/catalog.js';
import { createAttempt, listPracticeTests } from '@/shared/api/generated/dailyEnglish';

export function createPracticeScreen({ state, app, modalRoot, mock, shell, icon, render, go, navigatePath, practiceApi }) {
    const escapeAttribute = (value) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const practiceTests = createPracticeCatalog(Boolean(mock));
  const requests = new AbortController();
  const fromApi = () => practiceApi && state.practiceMode === 'toeic' && state.practiceOption === 'part' && state.practicePart === '5';
  let realTests;
  let catalogState = 'idle';
  let apiSelection;

  async function loadPartFive() {
    catalogState = 'loading';
    try {
      const response = await listPracticeTests({ exam: 'toeic', part: 5 }, { signal: requests.signal });
      if (response.status === 401) {
        navigatePath('/login?returnTo=%2Fapp%2Fpractice%3Fexam%3Dtoeic%26part%3D5');
        catalogState = 'error';
        return;
      }
      if (response.status !== 200) throw Error('Could not load Part 5 catalog');
      realTests = response.data;
      catalogState = 'ready';
    } catch {
      catalogState = 'error';
    } finally {
      if (!requests.signal.aborted && fromApi()) render(true);
    }
  }

  function apiTestCard(test) {
    const status = test.status === 'completed' ? 'done' : test.status === 'in_progress' ? 'progress' : 'new';
    const label = { done: 'Đã hoàn thành', progress: 'Đang làm', new: 'Chưa làm' }[status];
    const action = { done: 'Làm lại', progress: 'Tiếp tục', new: 'Chọn bài' }[status];
    const title = escapeAttribute(test.title);
    const lastResult = test.latestAttemptId
      ? `<div class="recent-result"><span>Kết quả gần nhất</span><a href="/app/attempts/${test.latestAttemptId}/results?source=api"><strong>${test.latestCorrect}/${test.latestTotal} câu đúng</strong></a></div>`
      : '';
    return `<article class="card test-card unified-test-card" data-search="${title.toLocaleLowerCase('vi')}"><div class="test-card-head"><span class="test-type toeic">${icon('file',22)}</span></div><h3>${title}</h3><div class="test-meta"><span class="meta-item">${icon('file',14)}${test.questionCount} câu</span><span class="meta-item">${icon('clock',14)}${test.suggestedMinutes} phút</span></div><span class="attempt-status ${status}">${label}</span>${lastResult}<div class="test-card-foot"><span class="practice-kind">Part 5</span><button class="btn btn-primary btn-sm" data-action="api-open-target" data-test-id="${test.id}">${action}</button></div></article>`;
  }

  async function startPartFive(button, input, duration) {
    const selection = apiSelection;
    const panel = button.closest('.setup-modal');
    button.disabled = true;
    panel.querySelector('[role="alert"]')?.remove();
    try {
      const response = await createAttempt({
        testId: selection.id, targetCorrect: input.valueAsNumber, mode: state.setupMode,
        timeLimitMinutes: state.setupMode === 'simulation' || duration === 'Không giới hạn' ? null : Number.parseInt(duration, 10),
      }, { signal: requests.signal });
      if (response.status === 201) {
        navigatePath(`/app/attempts/${response.data.id}/reading?source=api`);
        return;
      }
      if (response.status === 401) {
        navigatePath('/login?returnTo=%2Fapp%2Fpractice%3Fexam%3Dtoeic%26part%3D5');
        return;
      }
      throw Error('Could not start Part 5');
    } catch {
      const message = document.createElement('p');
      message.setAttribute('role', 'alert');
      message.textContent = 'Chưa bắt đầu được bài. Kiểm tra kết nối rồi thử lại.';
      panel.querySelector('.modal-actions').before(message);
      button.disabled = false;
    }
  }

  function miniSize(ielts, choices) {
    if (!mock) return choices.map(q => `<option value="${q}" ${state.practiceQuestions===String(q)?'selected':''}>${q} câu</option>`).join('');
    const count = mock.sampleSize(ielts ? 'ielts' : 'toeic', state.practiceSkill);
    return `<option value="${count}">${count} câu mẫu</option>`;
  }

  function practiceRefinement(ielts) {
    const option = state.practiceOption;
    if (option === 'full') return `<div class="practice-refinement-note">${icon('lock',17)} ${mock ? 'Đề mẫu rút gọn để kiểm thử' : 'Cấu trúc và thời gian thi được giữ theo chuẩn'} ${ielts?'IELTS':'TOEIC'}.</div>`;
    if (!ielts && option === 'part') return `<div class="practice-refinement"><span>Chọn Part</span><div class="refinement-pills">${[1,2,3,4,5,6,7].map(p=>`<button class="${state.practicePart===String(p)?'active':''}" data-action="practice-part" data-value="${p}">Part ${p}</button>`).join('')}</div></div>`;
    if (!ielts && option === 'mini') return `<div class="practice-refinement refinement-fields"><div class="field"><label>Kỹ năng</label><select data-practice-filter="practiceSkill"><option value="reading" ${state.practiceSkill==='reading'?'selected':''}>Reading</option><option value="listening" ${state.practiceSkill==='listening'?'selected':''}>Listening</option></select></div><div class="field"><label>Part</label><select data-practice-filter="practicePart">${[1,2,3,4,5,6,7].map(p=>`<option value="${p}" ${state.practicePart===String(p)?'selected':''}>Part ${p}</option>`).join('')}</select></div><div class="field"><label>Số câu</label><select data-practice-filter="practiceQuestions">${miniSize(false, [10,25,50])}</select></div></div>`;
    const skillPills = `<div class="practice-refinement"><span>Chọn kỹ năng</span><div class="refinement-pills"><button class="${state.practiceSkill==='listening'?'active':''}" data-action="practice-skill" data-value="listening">Listening</button><button class="${state.practiceSkill==='reading'?'active':''}" data-action="practice-skill" data-value="reading">Reading</button></div>${state.practiceSkill==='reading'?`<div class="refinement-pills secondary"><button class="${state.practiceTrack==='academic'?'active':''}" data-action="practice-track" data-value="academic">Academic</button><button class="${state.practiceTrack==='general'?'active':''}" data-action="practice-track" data-value="general">General Training</button></div>`:''}</div>`;
    if (option === 'section') return skillPills;
    return `${skillPills}<div class="practice-refinement refinement-fields compact"><div class="field"><label>Số câu</label><select data-practice-filter="practiceQuestions">${miniSize(true, [10,12,15,20])}</select></div></div>`;
  }

  function syncPracticeSearch() {
    const query = state.practiceSearch.trim().toLocaleLowerCase('vi');
    let visible = 0;
    app.querySelectorAll('.unified-test-card').forEach(card => {
      const matched = !query || card.dataset.search.includes(query);
      card.classList.toggle('hidden', !matched);
      if (matched) visible += 1;
    });
    const count = app.querySelector('[data-role="result-count"]');
    if (count) count.textContent = String(visible);
    app.querySelector('[data-role="practice-empty"]')?.classList.toggle('hidden', visible > 0 || (fromApi() && catalogState !== 'ready'));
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
      if (state.practiceCollection !== 'all' && test.collection !== state.practiceCollection) return false;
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
    const real = fromApi();
    if (real && catalogState === 'idle' && app) void loadPartFive();
    const ielts = state.practiceMode === 'ielts';
    const options = ielts ? [
      ['full','Toàn kỹ năng','Bài thi đầy đủ theo cấu trúc IELTS','clock'],
      ['section','Theo Section / Passage','Listening hoặc Reading theo nhu cầu','book'],
      ['mini','Mini test','Bài ngắn theo kỹ năng và dạng câu','bolt'],
    ] : [
      ['full','Toàn bài','Full test 200 câu theo chuẩn TOEIC','clock'],
      ['part','Theo Part','Chọn riêng Part 1 đến Part 7','grid'],
      ['mini','Mini test','Chọn kỹ năng, Part và số câu','bolt'],
    ];
    const tests = real ? (realTests ?? []).filter(test => state.practiceStatus === 'all'
      || ({completed:'done', in_progress:'progress', new:'new'})[test.status] === state.practiceStatus) : filteredPracticeTests();
    const collections = real ? [['all','Tất cả bộ đề']] : ielts ? [['all','Tất cả bộ đề'],['cambridge','Cambridge'],['general','General Training'],['skills','Bộ luyện kỹ năng']] : [['all','Tất cả bộ đề'],['ets','ETS'],['ybm','YBM'],['skills','Bộ luyện kỹ năng']];
    return shell(`
    <header class="page-head combined-practice-head"><div><p class="eyebrow">Luyện đề</p><h1>Bạn muốn luyện gì hôm nay?</h1><p>Chọn kỳ thi, kiểu luyện và một đề phù hợp. Thời gian cùng target chỉ được thiết lập sau khi bạn chọn bài.</p></div><button class="btn" data-route="profile">${icon('clock',17)} Lịch sử làm bài</button></header>
    <div class="mode-switch combined-mode-switch"><button data-mode="toeic" data-action="practice-mode" class="${!ielts?'active':''}">TOEIC</button><button data-mode="ielts" data-action="practice-mode" class="${ielts?'active':''}">IELTS</button></div>
    <section class="practice-grid combined-practice-grid">${options.map(([key,title,desc,ic])=>`<button type="button" class="card practice-option compact-option ${ielts?'ielts':''} ${state.practiceOption===key?'selected':''}" data-action="practice-option" data-option="${key}"><span class="option-check"></span><span class="option-icon">${icon(ic,21)}</span><span><h3>${title}</h3><p>${desc}</p></span></button>`).join('')}</section>
    <section class="card refinement-card ${ielts?'ielts-refinement':''}">${practiceRefinement(ielts)}</section>
    <section class="practice-library-head"><div><p class="eyebrow" style="color:${ielts?'var(--ielts)':'var(--toeic)'}">Thư viện đề</p><h2>Tìm bài phù hợp</h2><p><span data-role="result-count">${tests.length}</span> đề phù hợp với lựa chọn hiện tại.</p></div></section>
    <section class="card practice-filters"><label class="practice-search">${icon('search',18)}<input value="${escapeAttribute(state.practiceSearch)}" data-action="practice-search" aria-label="Tìm tên đề" placeholder="Tìm tên đề..." /></label><div class="field"><label>Bộ đề</label><select data-practice-filter="practiceCollection">${collections.map(([v,l])=>`<option value="${v}" ${state.practiceCollection===v?'selected':''}>${l}</option>`).join('')}</select></div><div class="field"><label>Trạng thái</label><select data-practice-filter="practiceStatus"><option value="all" ${state.practiceStatus==='all'?'selected':''}>Tất cả trạng thái</option><option value="new" ${state.practiceStatus==='new'?'selected':''}>Chưa làm</option><option value="progress" ${state.practiceStatus==='progress'?'selected':''}>Đang làm</option><option value="done" ${state.practiceStatus==='done'?'selected':''}>Đã hoàn thành</option></select></div><div class="field"><label>Sắp xếp</label><select data-practice-filter="practiceSort"><option value="newest" ${state.practiceSort==='newest'?'selected':''}>Mới nhất</option><option value="popular" ${state.practiceSort==='popular'?'selected':''}>Đánh giá cao</option><option value="saved" ${state.practiceSort==='saved'?'selected':''}>Đã lưu trước</option></select></div></section>
    ${real && catalogState === 'loading' ? '<p role="status">Đang tải thư viện Part 5…</p>' : ''}
    ${real && catalogState === 'error' ? '<div class="card card-pad" role="alert">Chưa tải được đề Part 5. <button type="button" class="btn" data-action="api-retry">Thử lại</button></div>' : ''}
    <section class="grid grid-3 practice-test-grid">${tests.map(test=>real ? apiTestCard(test) : practiceTestCard(test,state.practiceMode)).join('')}</section>
    <div class="card practice-empty ${tests.length?'hidden':''}" data-role="practice-empty">${icon('search',24)}<h3>Chưa có đề phù hợp</h3><p>Hãy thử đổi Part, kỹ năng hoặc bộ lọc.</p></div>`, 'combined-practice');
  }

  function targetModal(exam = 'TOEIC Full Test', runner = '', questions = '40', suggestedTime = '60 phút', examMode = 'toeic', kind = 'full', setupMode = state.setupMode) {
    exam = escapeAttribute(exam);
    const ielts = examMode === 'ielts';
    const targetRunner = runner || (ielts ? 'reading' : 'listening');
    const total = Number(questions) || 40;
    const target = Math.ceil(total * .8);
    const simulation = setupMode === 'simulation';
    state.setupMode = setupMode;
    modalRoot.innerHTML = `<div class="modal-backdrop" data-action="close-modal"><section class="modal setup-modal ${ielts?'ielts-setup':''}" role="dialog" aria-modal="true" aria-labelledby="setup-title" data-action="modal-body"><div class="modal-head"><div><p class="eyebrow">Thiết lập trước bài</p><h2 id="setup-title">Chuẩn bị bài luyện</h2><p>${exam}</p></div><button class="modal-close" data-action="close-modal" aria-label="Đóng">${icon('close',18)}</button></div>
    <div class="setup-summary"><div><span>Phạm vi</span><strong>${total} câu</strong></div><div><span>Thời gian đề xuất</span><strong>${suggestedTime}</strong></div><div><span>Hình thức</span><strong>${kind==='full'?'Toàn bài':kind==='part'||kind==='section'?'Theo phần':'Mini test'}</strong></div></div>
    <div class="setup-section"><label>Chế độ làm bài</label><div class="setup-mode-switch"><button class="${simulation?'active':''}" data-action="modal-practice-mode" data-value="simulation" data-exam="${exam}" data-runner="${targetRunner}" data-questions="${total}" data-time="${suggestedTime}" data-exam-mode="${examMode}" data-kind="${kind}"><strong>Mô phỏng thi thật</strong><span>Giữ đúng thời gian của đề</span></button><button class="${!simulation?'active':''}" data-action="modal-practice-mode" data-value="practice" data-exam="${exam}" data-runner="${targetRunner}" data-questions="${total}" data-time="${suggestedTime}" data-exam-mode="${examMode}" data-kind="${kind}"><strong>Luyện tập</strong><span>Được tùy chỉnh thời gian</span></button></div></div>
    <div class="setup-fields"><div class="field"><label>Thời gian</label><select aria-label="Thời gian" ${simulation?'disabled':''}><option>${suggestedTime}${simulation?' · theo cấu hình đề':''}</option>${simulation?'':'<option>Không giới hạn</option><option>15 phút</option><option>30 phút</option><option>60 phút</option>'}</select><small>${simulation?'Thời gian được khóa trong chế độ mô phỏng.':'Bạn có thể chọn nhịp luyện phù hợp.'}</small></div><div class="field"><label>Target của bạn</label><div class="target-count"><input type="number" aria-label="Target của bạn" required min="1" max="${total}" value="${target}" /><span>/ ${total} câu đúng</span></div><small>Gợi ý 80% số câu của bài.</small></div></div>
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
      state.practiceCollection = 'all';
      state.practiceStatus = 'all';
      state.practiceSearch = '';
      render();
    } else if (action === 'practice-option') {
      state.practiceOption = el.dataset.option;
      if (state.practiceMode === 'toeic') {
        state.practicePart = '5';
        state.practiceSkill = 'reading';
        state.practiceQuestions = '25';
      } else {
        state.practiceSkill = 'reading';
        state.practiceTrack = 'academic';
        state.practiceQuestions = '12';
      }
      render();
    } else if (action === 'practice-part') {
      state.practicePart = el.dataset.value; state.practiceCollection = 'all'; render();
    } else if (action === 'practice-skill') {
      state.practiceSkill = el.dataset.value; render();
    } else if (action === 'practice-track') {
      state.practiceTrack = el.dataset.value; render();
    } else if (action === 'api-retry') {
      void loadPartFive();
      render(true);
    } else if (action === 'api-open-target') {
      apiSelection = realTests?.find(test => test.id === el.dataset.testId);
      if (!apiSelection) return true;
      if (apiSelection.activeAttemptId) {
        navigatePath(`/app/attempts/${apiSelection.activeAttemptId}/reading?source=api`);
        return true;
      }
      targetModal(apiSelection.title, 'reading', apiSelection.questionCount, `${apiSelection.suggestedMinutes} phút`, 'toeic', 'part', 'simulation');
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
        void startPartFive(el, targetInput, modal.querySelector('.setup-fields select').value);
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

  function change(event) {
    const filter = event.target.closest('[data-practice-filter]');
    if (!filter) return;
    const key = filter.dataset.practiceFilter;
    state[key] = filter.value;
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
    syncPracticeSearch();
  }

  return { practicePage, libraryPage, syncPracticeSearch, click, change, search, dispose: () => requests.abort() };
}
