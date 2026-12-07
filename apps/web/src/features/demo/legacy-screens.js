// Fallback markup for rendering without the signed-in mock runtime.
export function createLegacyScreens({ state, shell, icon, petSvg, studyTop, app, render, go, showToast }) {
  function examTop(title, subtitle) {
    return `<header class="exam-top"><div class="exam-brand"><button class="brand-mark" style="border:0" data-action="exit-exam">D</button><div class="exam-title"><strong>${title}</strong><span>${subtitle}</span></div></div><span class="save-state">${icon('check',15)} Đã lưu 10:42</span><div class="exam-time">${icon('clock',18)} <span id="timer">41:26</span></div><button class="btn btn-sm" data-action="submit-exam">Nộp bài</button></header>`;
  }

  function questionNav(total = 40) {
    return `<aside class="question-nav"><h3>Danh sách câu hỏi</h3><p>12/${total} câu đã trả lời</p><div class="question-grid">${Array.from({length:total},(_,i)=>`<button class="qnum ${i<11?'done':''} ${i===11?'active':''} ${i===7?'flagged':''}">${i+1}</button>`).join('')}</div><div class="nav-legend"><span class="legend-item"><i class="legend-box done"></i>Đã trả lời</span><span class="legend-item"><i class="legend-box flagged"></i>Đánh dấu xem lại</span><span class="legend-item"><i class="legend-box"></i>Chưa trả lời</span></div></aside>`;
  }

  function examReadingPage() {
    return `<div class="exam-shell">${examTop('IELTS Academic Reading · Test 3','Passage 2 · Câu 12–25')}<div class="exam-layout">${questionNav(40)}<main class="exam-content"><div class="exam-workspace">
    <article class="card passage-card"><div class="passage-head"><span class="tag ielts">Reading Passage 2</span><button class="btn btn-sm" data-action="save-word">${icon('bookmark',15)} Từ đã lưu: 3</button></div><div class="passage-body"><h2>The rise of urban farming</h2><p>As cities continue to expand, the distance between where food is grown and where it is consumed has become increasingly significant. A new generation of <span class="word-save" data-action="save-word">entrepreneurs</span> is attempting to shorten that distance by bringing agriculture into the heart of urban areas.</p><p>Vertical farms make use of <span class="word-save" data-action="save-word">stacked</span> growing systems and carefully controlled environments. Supporters argue that these systems use considerably less water than conventional agriculture and can operate throughout the year, regardless of seasonal changes.</p><p>Critics, however, point to the high energy requirements of artificial lighting. Unless the electricity comes from renewable sources, the environmental benefits may be less substantial than they first appear. The economic <span class="word-save" data-action="save-word">viability</span> of large-scale projects also remains uncertain.</p><p>Even so, researchers believe the most promising model may combine several approaches: rooftop gardens, small indoor farms and traditional suppliers working as a connected local network.</p></div></article>
    <article class="card question-card"><div class="question-count">Question 12 of 40</div><div style="display:flex;justify-content:space-between;gap:10px;align-items:start"><h2>Choose the correct heading for paragraph B.</h2><button class="bookmark" data-action="bookmark" aria-label="Đánh dấu">${icon('flag',17)}</button></div><div class="answers"><button class="answer" data-action="answer"><span class="answer-key">A</span><span>A solution with no disadvantages</span></button><button class="answer" data-action="answer"><span class="answer-key">B</span><span>Technology that reduces the use of natural resources</span></button><button class="answer" data-action="answer"><span class="answer-key">C</span><span>Why traditional farms are disappearing</span></button><button class="answer" data-action="answer"><span class="answer-key">D</span><span>The problem of seasonal food production</span></button></div><div class="question-actions"><button class="btn" data-action="previous">Câu trước</button><button class="btn btn-red" data-action="next">Câu tiếp theo</button></div></article>
  </div></main></div></div>`;
  }

  function waveform() {
    const hs = [12,25,17,31,22,34,15,29,36,19,28,13,34,24,31,17,26,38,21,30,14,35,24,18,32,15,28,36,19,25,12,31,22,35,16];
    return hs.map((h,i)=>`<i class="${i<14?'played':''}" style="height:${h}px"></i>`).join('');
  }

  function examListeningPage() {
    const ielts = state.resultMode === 'ielts';
    return `<div class="exam-shell ${ielts?'ielts-exam':''}">${examTop(ielts?'IELTS Listening · Test 04':'ETS TOEIC 2024 · Test 03',ielts?'Listening · Section 2 · Questions 11–20':'Listening · Part 3 · Questions 32–34')}<div class="exam-layout">${questionNav(ielts?40:100)}<main class="exam-content"><div style="max-width:900px;margin:auto">
    <section class="card audio-card"><div class="audio-top"><button class="play-btn" data-action="play-audio">${icon(state.audioPlaying?'pause':'play',21)}</button><div class="waveform">${waveform()}</div><span class="tiny">00:42 / 01:18</span></div><div class="audio-info" style="margin:12px 0 0 62px"><strong>Questions 32–34 refer to the following conversation.</strong><small>Audio chỉ phát một lần trong chế độ mô phỏng.</small></div></section>
    <section class="card question-card" style="min-height:580px"><div class="question-count">Question ${ielts?'11 of 40':'32 of 100'}</div><div style="display:flex;justify-content:space-between;gap:10px;align-items:start"><h2>What are the speakers mainly discussing?</h2><button class="bookmark" data-action="bookmark">${icon('flag',17)}</button></div><div class="answers"><button class="answer" data-action="answer"><span class="answer-key">A</span><span>A change to a meeting schedule</span></button><button class="answer" data-action="answer"><span class="answer-key">B</span><span>A problem with a customer order</span></button><button class="answer" data-action="answer"><span class="answer-key">C</span><span>The launch of a new product</span></button><button class="answer" data-action="answer"><span class="answer-key">D</span><span>Arrangements for a business trip</span></button></div><div class="question-actions"><button class="btn" data-action="previous">Câu trước</button><button class="btn ${ielts?'btn-red':'btn-primary'}" data-action="next">Câu tiếp theo</button></div></section>
  </div></main></div></div>`;
  }

  function resultsPage() {
    const ielts = state.resultMode === 'ielts';
    const breakdown = ielts
      ? [['Reading','Band 6.5',75],['Passage 1','12 / 13',92],['Passage 2','9 / 13',69],['Passage 3','9 / 14',64]]
      : [['Listening','385 / 495',78],['Reading','350 / 495',71],['Part 5','24 / 30',80],['Part 7','41 / 54',76]];
    return shell(`
    <header class="page-head"><div><p class="eyebrow">Kết quả bài làm</p><h1>${ielts?'Cambridge IELTS 19 · Test 3':'ETS TOEIC 2024 · Test 03'}</h1><p>Hoàn thành lúc 10:42 · 03/12/2026 · ${ielts?'58 phút':'1 giờ 46 phút'}</p></div><div class="page-actions"><button class="btn" data-route="mistakes">Xem câu sai</button><button class="btn ${ielts?'btn-red':'btn-primary'}" data-action="retry">Làm lại</button></div></header>
    <section class="card result-hero"><div class="score-ring"><div class="score-value"><strong>${ielts?'6.5':'735'}</strong><span>${ielts?'/ Band 9':'/ 990 điểm'}</span></div></div><div class="result-copy"><span class="tag green">Đạt target</span><h1>${ielts?'Bạn đã đạt mục tiêu Band 6.5! 🎉':'Bạn đã vượt mục tiêu 35 điểm! 🎉'}</h1><p>${ielts?'Kết quả Reading tăng 0.5 band so với bài gần nhất.':'Điểm số tốt hơn lần gần nhất 45 điểm và lập kỷ lục cá nhân mới.'}</p><div class="target-row"><span class="target-chip"><b>Target:</b> ${ielts?'Band 6.5':'700'}</span><span class="target-chip"><b>Đúng:</b> ${ielts?'30/40':'154/200'}</span><span class="target-chip"><b>Top:</b> ${ielts?'22%':'18%'}</span></div></div><div class="reward-stack"><h3>Phần thưởng</h3><div class="reward-line"><span>Hoàn thành</span><b>+20 XP</b></div><div class="reward-line"><span>Đạt target</span><b>+50 XP</b></div>${ielts?'':'<div class="reward-line"><span>Vượt target</span><b>+10 XP</b></div>'}<div class="reward-line"><span>Tiến bộ mới</span><b>+20 XP</b></div><div class="divider" style="margin:10px 0"></div><div class="reward-line"><strong>Tổng nhận</strong><b>+${ielts?'90':'100'} XP</b></div></div></section>
    <section class="grid grid-3"><div class="card breakdown-card span-2"><div class="section-title"><h2>Phân tích điểm</h2><span class="tag ${ielts?'ielts':'toeic'}">${ielts?'Ước tính theo thang IELTS':'Ước tính theo thang TOEIC'}</span></div>${breakdown.map(([n,s,w])=>`<div class="breakdown-row"><strong>${n}</strong><div class="bar-track"><i style="width:${w}%"></i></div><b>${s}</b></div>`).join('')}</div><div class="card card-pad"><div class="section-title"><h2>Gợi ý tiếp theo</h2></div><div class="insight"><span class="insight-icon">${icon('target',18)}</span><div><strong>${ielts?'Ưu tiên Passage 3':'Ưu tiên Part 6'}</strong><p>${ielts?'Tỷ lệ đúng 64%, cần luyện thêm Matching Headings.':'Tỷ lệ đúng 68%, thấp hơn trung bình của bạn 9%.'}</p></div></div><div class="insight"><span class="insight-icon">${icon('book',18)}</span><div><strong>18 từ mới</strong><p>Đã trích từ các câu sai và sẵn sàng để ôn.</p></div></div><button class="btn ${ielts?'btn-red':'btn-primary'}" style="width:100%;margin-top:16px" data-route="${ielts?'vocabulary-ielts':'vocabulary-toeic'}">Học từ trong bài</button></div></section>
    <section class="grid grid-3" style="margin-top:18px"><div class="card stat-card"><span class="tag green">Mạnh nhất</span><div class="stat-number">${ielts?'Passage 1':'Part 2'}</div><div class="stat-label">${ielts?'92% câu đúng · 12/13 câu':'89% câu đúng · 22/25 câu'}</div></div><div class="card stat-card"><span class="tag gold">Cần cải thiện</span><div class="stat-number">${ielts?'Passage 3':'Part 6'}</div><div class="stat-label">${ielts?'64% câu đúng · 9/14 câu':'68% câu đúng · 11/16 câu'}</div></div><div class="card stat-card"><span class="tag violet">Tiến bộ</span><div class="stat-number">${ielts?'+0.5':'+45'}</div><div class="stat-label">So với bài gần nhất</div></div></section>`, `results-page ${ielts?'ielts-theme':'toeic-theme'}`);
  }

  function mistakesPage() {
    const cards = [
      ['Question 127 · Part 5','The manager requested that the report _____ before Friday.','B. be submitted','C. submitted','Sau “request that”, mệnh đề giả định dùng động từ nguyên mẫu: be submitted.'],
      ['Question 146 · Part 6','Which word best completes the sentence about the revised policy?','A. effective','D. effectively','Vị trí sau động từ “become” cần tính từ để mô tả chủ ngữ.'],
      ['Question 181 · Part 7','Why did Ms. Turner contact the supplier?','C. To confirm a delivery date','B. To request a refund','Email nhắc đến việc xác nhận thời điểm lô hàng tới kho.'],
    ];
    return shell(`<header class="page-head"><div><p class="eyebrow">Ôn tập sau bài thi</p><h1>Câu sai cần xem lại</h1><p>46 câu sai · 18 từ đã lưu · Sắp xếp theo Part và dạng lỗi.</p></div><div class="page-actions"><button class="btn" data-action="save-all">${icon('bookmark',17)} Lưu tất cả từ</button><button class="btn btn-primary" data-action="retry-mistakes">Làm lại 46 câu</button></div></header><div class="card toolbar"><div class="tabs">${['Tất cả (46)','Part 1–4 (18)','Part 5–7 (28)','Đã lưu từ (18)'].map((t,i)=>`<button class="tab ${i===0?'active':''}" data-action="tab">${t}</button>`).join('')}</div><div class="select-wrap"><select><option>Theo thứ tự câu</option><option>Theo dạng lỗi</option></select></div></div><section class="grid">${cards.map(([q,title,correct,wrong,ex])=>`<article class="card mistake-card"><div class="mistake-head"><span class="tag toeic">${q}</span><button class="bookmark" data-action="bookmark">${icon('bookmark',16)}</button></div><h3>${title}</h3><div class="answer-review"><div class="review-option wrong"><span>${wrong}</span><b>Bạn chọn</b></div><div class="review-option correct"><span>${correct}</span><b>Đáp án đúng</b></div></div><div class="explanation"><strong>Giải thích:</strong> ${ex} <button class="text-link" data-action="save-word">Lưu từ vựng</button></div></article>`).join('')}</section>`, 'mistakes-page');
  }

  const vocabWords = {
    toeic: [
      ['acquisition','/ˌækwɪˈzɪʃn/','sự mua lại, sự đạt được','Part 7 · ETS 2024','Đã nhớ','toeic'],
      ['reimburse','/ˌriːɪmˈbɜːrs/','hoàn trả chi phí','Part 5 · Business','Đang học','toeic'],
      ['itinerary','/aɪˈtɪnəreri/','lịch trình chuyến đi','Part 3 · Travel','Đã nhớ','toeic'],
      ['prospective','/prəˈspektɪv/','tiềm năng, sắp tới','Part 6 · Hiring','Chưa học','toeic'],
      ['venue','/ˈvenjuː/','địa điểm tổ chức','Part 2 · Events','Thành thạo','toeic'],
    ],
    ielts: [
      ['viability','/ˌvaɪəˈbɪləti/','khả năng tồn tại, tính khả thi','Reading · Passage 2','Đang học','ielts'],
      ['biodiversity','/ˌbaɪoʊdaɪˈvɜːrsəti/','đa dạng sinh học','Academic Reading','Đã nhớ','ielts'],
      ['unprecedented','/ʌnˈpresɪdentɪd/','chưa từng có tiền lệ','Listening · Section 4','Đã nhớ','ielts'],
      ['sustainable','/səˈsteɪnəbl/','bền vững','Reading · Environment','Thành thạo','ielts'],
      ['deteriorate','/dɪˈtɪəriəreɪt/','xấu đi, suy giảm','General Reading','Chưa học','ielts'],
    ],
  };

  function vocabStatusClass(status) {
    if (status === 'Chưa học') return 'status-new';
    if (status === 'Đang học') return 'status-learning';
    if (status === 'Thành thạo') return 'status-mastered';
    return 'status-remembered';
  }

  function vocabPage(type) {
    const toeic = type === 'toeic';
    const exam = toeic ? 'TOEIC' : 'IELTS';
    return shell(`<header class="page-head vocab-library-head"><div><p class="eyebrow">Thư viện cá nhân</p><h1>Từ vựng ${exam}</h1><p>Từ được lưu trực tiếp từ đề thi, transcript và các câu bạn từng trả lời sai.</p></div><div class="page-actions"><button class="btn ${toeic?'btn-primary':'btn-red'} vocab-review-btn" data-route="vocab-due">Ôn từ đến hạn</button></div></header>
    <section class="vocab-summary"><div class="card vocab-main-stat"><div class="vocab-ring"></div><div class="vocab-goal-copy"><span class="tag ${toeic?'toeic':'ielts'}">Mục tiêu tháng</span><h2>386 / 600 từ đã nhớ</h2><p>Còn 214 từ để đạt mục tiêu tháng 12.</p></div></div><div class="card compact-stat"><span class="stat-icon ${toeic?'blue':'red'}">${icon('book',18)}</span><strong>18</strong><span>Đến hạn hôm nay</span></div><div class="card compact-stat"><span class="stat-icon green">${icon('check',18)}</span><strong>126</strong><span>Đã thành thạo</span></div><div class="card compact-stat"><span class="stat-icon gold">${icon('flame',18)}</span><strong>12</strong><span>Ngày học liên tục</span></div></section>
    <div class="card toolbar vocab-toolbar"><div class="tabs"><button class="tab active" data-action="tab">Tất cả</button><button class="tab" data-action="tab">Đến hạn</button><button class="tab" data-action="tab">Từ câu sai</button><button class="tab" data-action="tab">Đã thành thạo</button></div><div class="filters"><div class="select-wrap"><select aria-label="Lọc theo nguồn"><option>Mọi nguồn</option><option>Reading</option><option>Listening</option></select></div><button class="btn btn-sm">${icon('filter',15)} Bộ lọc</button></div></div>
    <section class="card vocab-list-card"><div class="vocab-list-head"><span>Từ vựng</span><span>Nghĩa</span><span>Nguồn</span><span>Chủ đề</span><span>Trạng thái</span></div>${vocabWords[type].map(([word,phonetic,meaning,source,status])=>`<div class="vocab-row"><div class="word-cell"><button class="sound-btn" data-action="sound" aria-label="Nghe phát âm ${word}">${icon('volume',16)}</button><div><strong>${word}</strong><small>${phonetic}</small></div></div><div class="meaning-cell">${meaning}</div><div class="source-cell">${source}</div><span class="tag ${toeic?'toeic':'ielts'}">${exam}</span><select class="state-select ${vocabStatusClass(status)}" aria-label="Trạng thái của ${word}"><option>${status}</option><option>Chưa học</option><option>Đang học</option><option>Đã nhớ</option><option>Thành thạo</option></select></div>`).join('')}</section>`, `vocab-page ${toeic?'toeic-library':'ielts-library'}`);
  }

  function flashcardsPage() {
    return `<main class="study-page">${studyTop(38,'7 / 18')}<div class="flash-stage"><div class="flash-meta">Bộ từ đến hạn · TOEIC & IELTS</div><article class="flashcard ${state.flashFlipped?'flipped':''}" data-action="flip-card" aria-label="Lật flashcard"><div class="flashcard-inner"><div class="flash-face flash-front"><span class="word-type">Verb · TOEIC Part 5</span><h1>reimburse</h1><div class="phonetic">/ˌriːɪmˈbɜːrs/</div><button class="flash-audio" data-action="sound">${icon('volume',22)}</button><span class="flip-hint">${icon('rotate',14)} Chạm để xem nghĩa</span></div><div class="flash-face flash-back"><span class="tag toeic">TOEIC · Business</span><h2>hoàn trả, bồi hoàn chi phí</h2><p class="definition"><b>English:</b> to pay back money to someone who has spent it for an official purpose.</p><div class="context-quote">“Employees will be <b>reimbursed</b> for reasonable travel expenses within five business days.”</div><span class="flip-hint">${icon('rotate',14)} Chạm để xem lại từ</span></div></div></article><div class="flash-controls"><button class="rate-btn again" data-action="rate"><strong>Chưa nhớ</strong><small>Ôn lại sau 1 phút</small></button><button class="rate-btn hard" data-action="rate"><strong>Khó</strong><small>Ôn lại sau 1 ngày</small></button><button class="rate-btn good" data-action="rate"><strong>Đã nhớ</strong><small>Ôn lại sau 3 ngày</small></button><button class="rate-btn easy" data-action="rate"><strong>Rất dễ</strong><small>Ôn lại sau 7 ngày</small></button></div></div></main>`;
  }

  function vocabQuizPage() {
    return `<main class="study-page">${studyTop(60,'9 / 15')}<section class="card quiz-card"><span class="quiz-kicker">Chọn nghĩa đúng</span><h1>“The new policy is expected to be <u>implemented</u> next month.”</h1><p class="quiz-context">Chọn nghĩa phù hợp nhất của từ được gạch chân trong ngữ cảnh trên.</p><div class="quiz-options"><button class="quiz-option" data-action="quiz-answer" data-correct="true"><span class="answer-key">A</span><span>được triển khai, thực hiện</span></button><button class="quiz-option" data-action="quiz-answer"><span class="answer-key">B</span><span>được đề xuất, kiến nghị</span></button><button class="quiz-option" data-action="quiz-answer"><span class="answer-key">C</span><span>được trì hoãn, dời lại</span></button><button class="quiz-option" data-action="quiz-answer"><span class="answer-key">D</span><span>được thay thế, đổi mới</span></button></div><div class="divider"></div><div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><span class="small muted">Chuỗi đúng: <b style="color:var(--green)">6 câu</b></span><button class="btn btn-primary" data-action="next-quiz">Câu tiếp theo</button></div></section></main>`;
  }

  function petPage() {
    const items = [['🎓','Mũ học giả','Đang dùng',false],['👓','Kính tròn','350 XP',false],['🎧','Tai nghe','450 XP',false],['🧣','Khăn đỏ','Đã mở khóa',false],['🏅','Huy hiệu vàng','8 target',false],['🪄','Trượng huyền thoại','Cấp 5',true]];
    return shell(`<header class="page-head"><div><p class="eyebrow" style="color:var(--violet)">Thú cưng đồng hành</p><h1>Lumi của An</h1><p>Học đều, đạt target và làm chủ từ vựng để Lumi tiến hóa.</p></div><div class="page-actions"><span class="top-stat xp">${icon('bolt',17)} 2.480 XP</span><button class="btn btn-violet" data-action="pet-gift">${icon('gift',17)} Tặng quà</button></div></header><section class="grid grid-3"><div class="card pet-stage-card span-2"><div class="pet-room"><span class="floating-item i1">📚</span>${petSvg()}<span class="floating-item i2">✨</span></div><div class="section-title"><div><span class="tag violet">Giai đoạn 4 / 5</span><h2 style="margin-top:8px">Học giả Lumi</h2></div><span class="small muted">680 XP tới Huyền thoại</span></div><div class="h-progress"><i style="width:68%;background:linear-gradient(90deg,var(--violet),#ab75f7)"></i></div><div class="evolution">${[['🥚','Trứng','done'],['🐣','Sơ sinh','done'],['🦉','Trưởng thành','done'],['🎓','Học giả','current'],['⭐','Huyền thoại','']].map(([e,n,c])=>`<div class="evo-stage ${c}"><div class="evo-dot">${e}</div><span>${n}</span></div>`).join('')}</div></div><div class="grid"><div class="card card-pad"><div class="section-title"><h2>Chỉ số tiến hóa</h2></div>${[['Tổng XP','2.480 / 3.160',78],['Từ thành thạo','126 / 180',70],['Target đã đạt','18 / 25',72],['Kỷ lục mới','6 / 10',60]].map(([n,v,w])=>`<div style="margin-bottom:16px"><div style="display:flex;justify-content:space-between;gap:10px;font-size:12px;margin-bottom:7px"><span>${n}</span><b>${v}</b></div><div class="h-progress" style="margin:0"><i style="width:${w}%;background:var(--violet)"></i></div></div>`).join('')}</div><div class="card card-pad"><div class="section-title"><h2>Hôm nay</h2><span class="tag green">2/3</span></div><div class="check small">✅ Học đủ 20 phút</div><div class="check small" style="margin-top:10px">✅ Ôn 15 từ đến hạn</div><div class="check small" style="margin-top:10px">⬜ Hoàn thành một mini test</div></div></div></section><section class="card card-pad" style="margin-top:18px"><div class="section-title"><div><h2>Tủ đồ của Lumi</h2><p class="small muted" style="margin:5px 0 0">Vật phẩm mở khóa bằng thành tích học, không tiêu hao XP.</p></div><div class="tabs"><button class="tab active">Tất cả</button><button class="tab">Đã sở hữu</button></div></div><div class="item-shop">${items.map(([e,n,s,l])=>`<div class="shop-item ${l?'locked':''}"><div class="shop-emoji">${l?'🔒':e}</div><strong>${n}</strong><small>${s}</small></div>`).join('')}</div></section>`);
  }

  function leaderboardPage() {
    const rows = [['4','ML','Minh Long','3.080 XP','8 target'],['5','HT','Hà Trần','2.930 XP','7 target'],['6','PQ','Phương Quỳnh','2.760 XP','8 target'],['18','AN','Bạn','2.480 XP','6 target'],['19','DK','Đăng Khoa','2.420 XP','5 target'],['20','TN','Thu Ngân','2.370 XP','6 target']];
    return shell(`<header class="page-head"><div><p class="eyebrow" style="color:var(--gold)">Thi đua tích cực</p><h1>Bảng xếp hạng tuần</h1><p>Xếp hạng làm mới vào 00:00 thứ Hai. Tổng XP suốt đời vẫn được giữ cho thú cưng.</p></div><span class="tag gold">Còn 3 ngày 14 giờ</span></header><div class="card toolbar"><div class="tabs">${['XP tuần','TOEIC','IELTS','Target đạt','Từ thành thạo','Mức cải thiện'].map((t,i)=>`<button class="tab ${i===0?'active':''}" data-action="tab">${t}</button>`).join('')}</div><div class="select-wrap"><select><option>Tuần này</option><option>Tuần trước</option><option>Tháng này</option></select></div></div><section class="card"><div class="podium"><div class="podium-person"><div class="rank-avatar">TH</div><strong>Tuấn Huy</strong><span>4.120 XP</span><div class="podium-step two">2</div></div><div class="podium-person"><div class="rank-avatar first">KL</div><strong>Khánh Linh</strong><span>4.680 XP</span><div class="podium-step one">1</div></div><div class="podium-person"><div class="rank-avatar">BN</div><strong>Bảo Ngọc</strong><span>3.720 XP</span><div class="podium-step three">3</div></div></div></section><section class="card rank-table" style="margin-top:18px">${rows.map(([rank,initial,name,xp,target])=>`<div class="rank-row ${name==='Bạn'?'me':''}"><b>#${rank}</b><div class="rank-person"><span class="sm-avatar">${initial}</span><strong>${name}</strong></div><span>${xp}</span><span>${target}</span><span class="trend">${rank==='18'?'↑ 6 bậc':'—'}</span></div>`).join('')}</section><div class="card card-pad" style="margin-top:18px;display:flex;align-items:center;justify-content:space-between;gap:16px"><div><strong>Chỉ còn 320 XP để vào Top 15</strong><p class="small muted" style="margin:5px 0 0">Hoàn thành phiên ôn 18 từ và một mini test để rút ngắn khoảng cách.</p></div><button class="btn btn-primary" data-route="practice">Học ngay</button></div>`);
  }

  function profilePage() {
    const history = [['file','toeic','ETS TOEIC 2024 · Test 03','735 điểm','+100 XP','Hôm nay'],['book','ielts','Academic Reading · Passage 2','Band 6.5','+45 XP','Hôm qua'],['book','green','Ôn từ đến hạn · 25 từ','88% đúng','+30 XP','01/12'],['headphones','toeic','TOEIC Listening · Part 3','31/39 đúng','+40 XP','30/11']];
    const overview = [['file','blue','24','Đề đã hoàn thành','+3 tháng này'],['target','green','18','Target đã đạt','72% tỷ lệ đạt'],['book','red','386','Từ đã nhớ','126 từ thành thạo'],['trophy','gold','6','Kỷ lục cá nhân','+2 tháng này']];
    return shell(`<section class="card profile-card profile-card-compact"><div class="profile-avatar">AN</div><div class="profile-info"><div class="profile-name-row"><div><h1>Nguyễn Minh An</h1><p>an.nguyen@example.com · Thành viên từ tháng 8/2026</p></div><button class="btn profile-edit-btn" data-action="edit-profile">Chỉnh sửa hồ sơ</button></div><div class="profile-badges"><span class="tag toeic">TOEIC 785</span><span class="tag ielts">IELTS 6.5</span></div></div></section>
    <section class="profile-goal-layout"><div class="card profile-goals-card"><div class="section-title"><div><span class="profile-section-kicker">Mục tiêu chính</span><h2>Mục tiêu học tập</h2></div><button class="text-link" data-action="edit-goals">Điều chỉnh</button></div><div class="profile-goal-pair"><article class="profile-goal-item toeic-goal"><span class="goal-label">TOEIC</span><strong>785 <small>/ 850 điểm</small></strong><p>Mục tiêu trước 15/02/2027</p><div class="h-progress"><i style="width:92%"></i></div></article><article class="profile-goal-item ielts-goal"><span class="goal-label">IELTS Reading</span><strong>6.5 <small>/ 7.0 band</small></strong><p>Mục tiêu trước 30/03/2027</p><div class="h-progress red"><i style="width:93%"></i></div></article></div></div><aside class="card profile-week-card"><span class="profile-section-kicker">Tuần này</span><div class="profile-week-value">4h 20m</div><p>4h 20m / mục tiêu 5 giờ</p><div class="h-progress"><i style="width:87%;background:var(--green)"></i></div><small>Còn 40 phút để hoàn thành</small></aside></section>
    <section class="card profile-stat-strip">${overview.map(([ic,color,value,label,note])=>`<article class="profile-stat-item"><span class="stat-icon ${color}">${icon(ic,18)}</span><div><strong>${value}</strong><span>${label}</span><small>${note}</small></div></article>`).join('')}</section>
    <section class="card profile-history-card"><div class="section-title profile-history-head"><div><span class="profile-section-kicker">Hoạt động gần đây</span><h2>Lịch sử hoạt động</h2></div><div class="tabs"><button class="tab active" data-action="tab">Tất cả</button><button class="tab" data-action="tab">Luyện đề</button><button class="tab" data-action="tab">Từ vựng</button></div></div>${history.map(([ic,color,name,result,xp,date])=>`<div class="history-row profile-history-row"><div class="profile-history-activity"><span class="activity-icon stat-icon ${color}">${icon(ic,19)}</span><div><strong>${name}</strong><span>${date}</span></div></div><div class="profile-history-result"><b>${result}</b><span class="tag violet">${xp}</span></div><button class="text-link profile-history-detail" data-action="history-detail">Chi tiết</button></div>`).join('')}</section>`, 'profile-progress-page');
  }

  function adminPage() {
    const jobs = [['S4','study4','Study4 · ETS 2024 Collection','Đang xử lý','72%','12 phút trước'],['D','dol','DOL · IELTS Reading Set 19','Chờ duyệt','24 đề','1 giờ trước'],['S4','study4','Study4 · TOEIC Part 5','Hoàn thành','18 đề','Hôm qua'],['D','dol','DOL · General Training','Có lỗi','3/12 đề','02/12']];
    return shell(`<header class="etl-hero"><div><span class="soft-label">ADMIN · ETL ONLY</span><h1>Điều phối dữ liệu đề thi</h1><p>Kết nối nguồn, lưu raw snapshot, chuẩn hóa, loại trùng và theo dõi các ETL job. Các chức năng học tập được quản lý hoàn toàn ở trải nghiệm người dùng.</p></div><button class="btn btn-primary btn-lg" data-action="run-etl">${icon('upload',18)} Khởi chạy ETL</button></header>
    <section class="etl-kpis">${[['clock','3','Job đang chạy'],['check','128','Đề chuẩn hóa hôm nay'],['flag','7','Lỗi cần xử lý'],['chart','98.4%','Tỷ lệ thành công']].map(([ic,v,l])=>`<div><span>${icon(ic,19)}</span><strong>${v}</strong><small>${l}</small></div>`).join('')}</section>
    <section class="etl-source-grid"><article class="card etl-source-card"><span class="source-logo study4">S4</span><div><h2>Study4 Connector</h2><p>TOEIC Reading, Listening, audio, transcript và hình ảnh.</p><span class="tag green"><i class="status-dot"></i>Kết nối ổn định</span></div><button class="btn btn-sm" data-action="run-etl">Chạy import</button></article><article class="card etl-source-card"><span class="source-logo dol">D</span><div><h2>DOL Tự Học Connector</h2><p>IELTS Reading, Listening và bộ đề theo dạng câu hỏi.</p><span class="tag green"><i class="status-dot"></i>Kết nối ổn định</span></div><button class="btn btn-sm" data-action="run-etl">Chạy import</button></article></section>
    <section class="etl-main-grid"><div class="card etl-flow"><div class="section-title"><div><span class="soft-label">JOB #ETL-1203-08</span><h2>Pipeline đang chạy</h2></div><span class="tag toeic">72%</span></div>${[['Kết nối nguồn','Study4 Collection #2024-06','done'],['Tải raw snapshot','HTML, JSON, audio, hình ảnh','done'],['Chuẩn hóa dữ liệu','128/186 đề','current'],['Phát hiện trùng lặp','Đang chờ',''],['Tạo phiên bản staging','Đang chờ','']].map(([n,d,c],i)=>`<div class="flow-step ${c}"><span class="flow-num">${c==='done'?icon('check',15):i+1}</span><div><strong>${n}</strong><span>${d}</span></div></div>`).join('')}</div><div class="card etl-launch-card"><div class="section-title"><h2>Tạo ETL job mới</h2></div><div class="field"><label>Nguồn dữ liệu</label><select><option>Study4</option><option>DOL Tự Học</option></select></div><div class="field"><label>URL đề hoặc collection</label><input placeholder="https://..." /></div><div class="grid grid-2"><label class="check"><input type="checkbox" checked /> Tải media</label><label class="check"><input type="checkbox" checked /> Lưu raw snapshot</label></div><button class="btn btn-primary" style="width:100%;margin-top:18px" data-action="run-etl">Tạo job</button><p class="tiny muted">Dữ liệu chỉ được đưa vào staging; không ghi trực tiếp vào production.</p></div></section>
    <section class="card etl-jobs"><div class="section-title"><div><span class="soft-label">LỊCH SỬ THỰC THI</span><h2>ETL jobs gần đây</h2></div><button class="btn btn-sm" data-action="all-jobs">Tải lại</button></div><div style="overflow:auto"><table class="data-table"><thead><tr><th>Nguồn / Collection</th><th>Trạng thái</th><th>Kết quả</th><th>Cập nhật</th><th></th></tr></thead><tbody>${jobs.map(([logo,cls,name,status,result,time])=>`<tr><td><div class="job-source"><span class="source-logo ${cls}">${logo}</span><strong>${name}</strong></div></td><td><span class="tag ${status==='Hoàn thành'?'green':status==='Có lỗi'?'ielts':status==='Đang xử lý'?'toeic':'gold'}"><i class="status-dot"></i>${status}</span></td><td>${result}</td><td class="muted">${time}</td><td><button class="text-link" data-action="job-detail">Log</button></td></tr>`).join('')}</tbody></table></div></section>`, 'admin-page etl-only');
  }

  function authPage(kind) {
    const register = kind === 'register';
    return `<main class="auth-page"><section class="auth-visual"><button class="brand btn-ghost" data-route="home"><span class="brand-mark">D</span><span>DailyEnglish</span></button><div class="auth-quote"><span class="tag" style="background:rgba(255,255,255,.14);color:#fff;margin-bottom:18px">Học đúng trọng tâm mỗi ngày</span><h1>Từ bài thi đến vốn từ của riêng bạn.</h1><p>Luyện TOEIC và IELTS trong một vòng lặp liền mạch: làm đề, hiểu lỗi sai, lưu từ và thấy rõ tiến bộ.</p></div><div class="auth-proof"><div class="proof-card"><strong>2.800+</strong><span>Đề được kiểm duyệt</span></div><div class="proof-card"><strong>120K+</strong><span>Từ trong ngữ cảnh</span></div><div class="proof-card"><strong>4,9/5</strong><span>Đánh giá người học</span></div></div></section><section class="auth-form-wrap"><form class="auth-form"><div class="mobile-only brand" style="margin-bottom:28px"><span class="brand-mark">D</span><span>DailyEnglish</span></div><h2>${register?'Tạo tài khoản':'Chào mừng trở lại'}</h2><p>${register?'Bắt đầu hành trình học đều và tiến bộ thật.':'Tiếp tục mục tiêu học tập hôm nay của bạn.'}</p><div class="form-stack">${register?'<div class="form-field"><label>Họ và tên</label><input placeholder="Nguyễn Minh An" /></div>':''}<div class="form-field"><label>Email</label><input type="email" placeholder="ban@example.com" /></div><div class="form-field"><label>Mật khẩu</label><input type="password" placeholder="Tối thiểu 8 ký tự" /></div>${register?'<div class="form-field"><label>Mục tiêu chính</label><div class="grid grid-2"><button class="btn btn-primary" type="button">TOEIC</button><button class="btn" type="button">IELTS</button></div></div>':'<div class="form-row"><label class="check"><input type="checkbox" /> Ghi nhớ đăng nhập</label><button class="text-link" type="button" data-action="forgot">Quên mật khẩu?</button></div>'}<button class="btn btn-primary auth-submit" type="submit">${register?'Tạo tài khoản':'Đăng nhập'}</button></div><div class="or">hoặc tiếp tục với</div><div class="social-btns"><button class="btn" type="button" data-action="social">G&nbsp; Google</button><button class="btn" type="button" data-action="social">&nbsp; Apple</button></div><p class="auth-switch">${register?'Đã có tài khoản?':'Chưa có tài khoản?'} <button type="button" data-route="${register?'login':'register'}">${register?'Đăng nhập':'Đăng ký miễn phí'}</button></p></form></section></main>`;
  }

  function markup(r) {
    if (r === 'login' || r === 'register') return authPage(r);
    else if (r === 'exam-reading') return examReadingPage();
    else if (r === 'exam-listening') return examListeningPage();
    else if (r === 'flashcards') return flashcardsPage();
    else if (r === 'vocab-quiz') return vocabQuizPage();
    else if (r === 'results') return resultsPage();
    else if (r === 'mistakes') return mistakesPage();
    else if (r === 'vocabulary-toeic') return vocabPage('toeic');
    else if (r === 'vocabulary-ielts') return vocabPage('ielts');
    else if (r === 'pet') return petPage();
    else if (r === 'leaderboard') return leaderboardPage();
    else if (r === 'profile') return profilePage();
    else if (r === 'admin') return adminPage();

  }

  function click(el, event) {
    const action = el.dataset.action;
    if (action === 'answer') {
      el.parentElement.querySelectorAll('.answer').forEach(a => a.classList.remove('selected')); el.classList.add('selected'); state.answered = true;
    } else if (action === 'next') {
      showToast('Câu trả lời đã được tự động lưu');
    } else if (action === 'previous') {
      showToast('Đã chuyển về câu trước');
    } else if (action === 'play-audio') {
      state.audioPlaying = !state.audioPlaying; render();
    } else if (action === 'submit-exam') {
      if (confirm('Bạn muốn nộp bài và xem kết quả?')) go('results');
    } else if (action === 'exit-exam') {
      if (confirm('Bài làm đã được lưu. Bạn muốn rời khỏi trang?')) go('home');
    } else if (action === 'save-word') {
      showToast('Đã lưu từ vào thư viện cá nhân');
    } else if (action === 'flip-card') {
      if (event.target.closest('[data-action="sound"]')) return;
      state.flashFlipped = !state.flashFlipped;
      app.querySelector('.flashcard')?.classList.toggle('flipped', state.flashFlipped);
    } else if (action === 'rate') {
      showToast('Đã ghi nhận mức độ ghi nhớ · +2 XP');
      state.flashFlipped = false;
      app.querySelector('.flashcard')?.classList.remove('flipped');
    } else if (action === 'quiz-answer') {
      if (state.quizAnswered) return; state.quizAnswered = true;
      app.querySelectorAll('.quiz-option').forEach(o => { if (o.dataset.correct) o.classList.add('correct'); });
      if (!el.dataset.correct) el.classList.add('wrong');
      showToast(el.dataset.correct ? 'Chính xác! Chuỗi đúng +1' : 'Chưa đúng, hãy xem lại đáp án');
    } else if (action === 'next-quiz') {
      state.quizAnswered = false; render();
    } else if (action === 'run-etl') {
      showToast('Đã tạo ETL job mới ở trạng thái chờ');
    } else if (action === 'notify') {
      showToast('Bạn có 3 thông báo học tập mới');
    } else if (['sound','social','forgot','retry','save-all','retry-mistakes','pet-gift','edit-profile','edit-goals','history-detail','all-jobs','job-detail','review-content','review-errors','versions'].includes(action)) {
      showToast('Đã ghi nhận thao tác trong bản prototype');
    }
  }

  function change(event) {
    const wordStatus = event.target.closest('.state-select');
    if (wordStatus) {
      wordStatus.classList.remove('status-new','status-learning','status-remembered','status-mastered');
      wordStatus.classList.add(vocabStatusClass(wordStatus.value));
      showToast(`Đã cập nhật trạng thái: ${wordStatus.value}`);
      return true;
    }
    return false;
  }

  return { markup, click, change };
}
