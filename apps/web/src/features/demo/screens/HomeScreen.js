import { practiceAttemptHref, practiceScreen } from '@/features/practice/attempt-links';
import { escape } from '../view-helpers';

const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeZone: 'UTC' });
const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const count = value => value.toLocaleString('vi-VN');
const score = (exam, value) => exam === 'ielts' ? value.toFixed(1) : count(value);
const goalStatus = { active: 'Đang theo dõi', achieved: 'Đã đạt', expired: 'Đã hết hạn' };

function revealWords(text, startIndex = 0) {
  return text.split(' ').map((word, index) => `<span class="motion-word" style="--word-index:${startIndex + index}">${word}&nbsp;</span>`).join('');
}

function goalCards(summary) {
  return ['toeic', 'ielts'].map(exam => {
    const goal = summary?.goals.find(item => item.exam === exam);
    const name = exam.toUpperCase();
    const unit = exam === 'toeic' ? 'điểm' : 'band';
    const width = goal?.best != null ? Math.max(0, Math.min(100, goal.best / goal.target * 100)) : 0;
    const deadline = goal && date.format(new Date(`${goal.deadline}T00:00:00Z`));
    const description = exam === 'toeic' ? 'Luyện Listening và Reading theo từng Part hoặc làm đề đầy đủ.' : 'Luyện IELTS Reading và Listening theo kỹ năng hoặc từng phần.';
    return `<article class="goal-feature ${exam}-goal"><div>
      <span class="exam-brand-pill">${name}</span>
      <h3>${goal ? `${score(exam, goal.target)} ${unit}` : summary ? 'Chưa đặt mục tiêu' : `Luyện ${name}`}</h3>
      ${goal ? `<p>${goal.best == null ? 'Chưa có điểm phù hợp' : `${score(exam, goal.best)} ${unit} ${goal.deadline < summary.today ? 'tính đến hạn' : 'tốt nhất'}`}</p>
        <p>Hạn <time datetime="${escape(goal.deadline)}">${deadline}</time> · ${goalStatus[goal.status]}</p>
        <div class="big-progress" aria-hidden="true"><i style="width:${width}%"></i></div>`
      : `<p>${summary ? `Đặt mục tiêu ${name} và theo dõi điểm số qua các bài luyện.` : description}</p>`}
    </div><button class="round-action" data-route="${summary && !goal ? 'profile' : exam}">${summary && !goal ? 'Đặt mục tiêu' : `Luyện ${name}`}</button></article>`;
  }).join('');
}

function resumeSection(homeData, icon) {
  const attempts = homeData.activeAttempts;
  return `<section class="story-section continue-section" aria-labelledby="home-continue">
    <div class="section-intro"><span class="soft-label reveal">TIẾP TỤC TỪ NƠI BẠN DỪNG</span>
      <h2 id="home-continue" class="word-reveal">${revealWords('Bài đang làm')}</h2></div>
    ${attempts.length ? `<div class="resume-stack">${attempts.map(attempt => {
      const { id, title, exam, part, expiresAt, selection, answeredQuestions, totalQuestions, isRetry } = attempt;
      const screen = practiceScreen(attempt);
      const skill = screen === 'listening' ? 'Listening' : exam === 'toeic' && part === 0 && !selection?.skill ? '' : 'Reading';
      const scope = selection?.scope === 'mini' ? 'Mini test' : selection?.scope === 'type' ? 'Theo dạng câu' :
        part > 0 ? `${exam === 'ielts' && screen === 'reading' ? 'Passage' : 'Part'} ${part}` : '';
      const tag = [[exam.toUpperCase(), skill].filter(Boolean).join(' '), scope].filter(Boolean).join(' · ');
      const url = practiceAttemptHref(id, screen);
      const percent = totalQuestions > 0 ? Math.min(100, answeredQuestions / totalQuestions * 100) : 0;
      return `<article class="resume-card ${exam}-resume reveal">
        <span class="resume-icon">${icon(screen === 'listening' ? 'headphones' : 'book', 28)}</span>
        <div><span class="tag ${exam}">${tag}</span>
          <h3>${isRetry ? 'Luyện lại câu sai · ' : ''}${escape(title)}</h3>
          <p>Đã lưu ${answeredQuestions}/${totalQuestions} câu${expiresAt ? ` · Hết giờ lúc <time datetime="${escape(expiresAt)}">${dateTime.format(new Date(expiresAt))}</time>` : ''}</p>
          <div class="big-progress" aria-hidden="true"><i style="width:${percent}%"></i></div></div>
        <a class="btn ${exam === 'ielts' ? 'btn-red' : 'btn-primary'}" href="${escape(url)}" aria-label="Tiếp tục ${escape(title)}">Tiếp tục</a>
      </article>`;
    }).join('')}</div>` : `<div class="resume-empty reveal"><p>Bạn chưa có bài đang làm.</p><button class="btn btn-primary" data-route="practice">Chọn bài luyện</button></div>`}
  </section>`;
}

export function homePage({ shell, icon, petSvg }, { viewer, backendHome, homeData } = {}) {
  const summary = homeData?.summary;
  const lumi = summary?.lumi;
  const equipped = lumi?.equippedItem;
  const petArt = surface => `<div class="lumi-portrait" ${lumi ? `data-lumi-stage="${lumi.stage.level}"` : ''}>
    ${petSvg(lumi?.stage.level, surface, equipped?.key)}
    ${equipped && equipped.key !== 'scholar-cap' ? `<i class="lumi-accessory" aria-hidden="true">${escape(equipped.icon)}</i>` : ''}
  </div>`;
  const scores = summary?.bestScores;
  const ieltsBest = scores?.ieltsReading == null && scores?.ieltsListening == null ? null :
    Math.max(scores.ieltsReading ?? 0, scores.ieltsListening ?? 0);
  const dueWords = homeData?.dueWords ?? 0;
  const reviewAction = dueWords
    ? `<a class="btn btn-glass btn-lg" data-route="vocab-due" href="/app/vocabulary/flashcards?due=1">Ôn ${count(dueWords)} từ đến hạn</a>`
    : viewer?.isMock ? '<button class="btn btn-glass btn-lg" data-route="vocab-due">Ôn từ đến hạn</button>'
    : '<a class="btn btn-glass btn-lg" data-route="vocab" href="/app/vocabulary">Học từ vựng</a>';
  const features = [
    ['practice','file','Luyện đề','Part, Section, mini test và full test'],
    ['vocab','book','Học từ','Từ trong đề, câu sai và transcript'],
    ['flashcards','rotate','Flashcard','Ôn thông minh theo lịch ghi nhớ'],
    ['vocab-quiz','target','Kiểm tra từ','Chọn nghĩa, nghe và điền từ'],
    ['profile','flag','Câu sai','Mở bài đã nộp để xem giải thích và luyện lại'],
    ['profile','chart','Tiến bộ','Điểm số và lịch sử học tập'],
  ];
  if (viewer) features.splice(5, 0, ['pet','paw','Lumi','Cùng thú cưng tiến hóa qua mỗi mốc'],
    ['leaderboard','trophy','Xếp hạng','Thi đua bằng tiến bộ thực tế']);
  return shell(`
    <section class="scroll-hero">
      <div class="ambient-orb orb-a"></div><div class="ambient-orb orb-b"></div><div class="ambient-orb orb-c"></div>
      <div class="hero-copy-new"><span class="soft-label reveal">✦ ${viewer && backendHome ? `Chào ${escape(viewer.displayName)}` : 'Hôm nay, bạn sẽ tiến thêm một bước'}</span><h1 class="word-reveal">${revealWords('Học mỗi ngày.')}<br>${revealWords('Giỏi lên theo cách của bạn.', 3)}</h1><p class="reveal">DailyEnglish biến mỗi bài thi thành một vòng lặp tiến bộ: làm đề, hiểu lỗi sai, học từ trong ngữ cảnh và quay lại mạnh hơn.</p><div class="hero-actions-new reveal"><a class="btn btn-primary btn-lg" data-route="practice" href="/app/practice">Bắt đầu luyện đề</a>${reviewAction}</div><div class="hero-trust reveal"><span>${icon('check',15)} Tự động lưu tiến độ</span><span>${icon('check',15)} Học tốt trên mọi thiết bị</span></div></div>
      <div class="learning-orbit reveal"><div class="orbit-ring ring-one"></div><div class="orbit-ring ring-two"></div><div class="hero-pet">${petArt('hero')}<span>Lumi${lumi ? ` · ${escape(lumi.stage.name)}` : ''}</span></div>
        ${summary ? `<div class="float-score score-toeic"><small>TOEIC toàn bài tốt nhất</small><strong>${scores.toeicTotal ?? '—'}</strong></div>
        <div class="float-score score-ielts"><small>Band Reading / Listening tốt nhất</small><strong>${ieltsBest == null ? '—' : score('ielts', ieltsBest)}</strong></div>
        <div class="float-score score-words"><small>Từ đã lưu</small><strong>${count(summary.savedWords)}</strong></div>` : ''}
      </div>
      <div class="scroll-cue"><span>Cuộn để khám phá</span><i></i></div>
    </section>

    <section class="story-section today-section">
      <div class="section-intro"><span class="soft-label reveal">${summary ? 'NHỊP HỌC CỦA BẠN' : 'LỘ TRÌNH LUYỆN THI'}</span>
        <h2 class="word-reveal">${revealWords(summary ? 'Mục tiêu học tập' : 'Luyện thi theo mục tiêu của bạn.')}</h2>
        <p class="reveal">${summary ? `${count(summary.weeklyActivities)} hoạt động đã ghi nhận trong tuần này.` : viewer && backendHome ? 'Dữ liệu học tập đang tạm thời chưa tải được. Vui lòng tải lại trang.' : 'Chọn kỳ thi và theo dõi kết quả qua từng bài luyện.'}</p></div>
      <div class="goal-showcase reveal">${goalCards(summary)}</div>
      ${summary ? `<div class="floating-pills reveal"><span>${count(summary.streakDays)} ngày học liên tiếp</span><span>${count(summary.weeklyXp)} XP tuần này</span><span>${count(summary.targetsMet)} bài đạt mục tiêu</span>
        ${homeData.weeklyXpRank != null ? `<a class="btn btn-glass" data-route="leaderboard" href="/app/leaderboard">Hạng XP tuần #${count(homeData.weeklyXpRank)}</a>` : ''}
      </div>` : ''}
    </section>

    <section class="story-section path-section">
      <div class="section-intro centered"><span class="soft-label reveal">HAI HOẠT ĐỘNG CỐT LÕI</span><h2 class="word-reveal">${revealWords('Luyện đề để biết mình ở đâu. Học từ để đi xa hơn.')}</h2></div>
      <div class="learning-paths"><article class="path-card path-test reveal"><span class="path-index">Luyện đề</span><div class="path-icon">${icon('file',32)}</div><h3>Mô phỏng bài thi thật</h3><p>Chọn Part, Section, mini test hoặc full test. Đặt target trước khi bắt đầu và nhận phân tích sau khi nộp.</p><div class="path-mini-ui"><span>Auto-save</span><span>Đồng hồ</span><span>Chấm điểm</span></div><button class="btn btn-primary" data-route="practice">Chọn bài luyện</button></article><article class="path-card path-vocab reveal"><span class="path-index">Học từ</span><div class="path-icon">${icon('book',32)}</div><h3>Ghi nhớ từ trong ngữ cảnh</h3><p>Lưu từ trực tiếp từ câu hỏi, passage và transcript. Ôn bằng flashcard và kiểm tra thật sự.</p><div class="vocab-cloud"><span>reimburse</span><span>viability</span><span>itinerary</span><span>sustainable</span></div><button class="btn btn-violet" data-route="vocab">Mở thư viện từ</button></article></div>
    </section>

    ${homeData ? resumeSection(homeData, icon) : ''}

    <section class="story-section explore-section"><div class="section-intro centered"><span class="soft-label reveal">TẤT CẢ TRONG MỘT KHÔNG GIAN HỌC</span><h2 class="word-reveal">${revealWords('Chọn đúng thứ bạn cần')}<br>${revealWords('ngay lúc này.', 5)}</h2><p class="reveal">Toàn bộ chức năng học tập thuộc về người học — đơn giản, rõ ràng và luôn hướng về tiến bộ.</p></div><div class="feature-rail">${features.map(([to,ic,title,desc],index)=>`<button class="feature-tile reveal" data-route="${to}" style="--tile-index:${index}"><span class="feature-icon">${icon(ic,25)}</span><strong>${title}</strong><small>${desc}</small><i>Khám phá</i></button>`).join('')}</div></section>

    <section class="story-section progress-story"><div class="progress-copy"><span class="soft-label reveal">TIẾN BỘ CÓ THỂ NHÌN THẤY</span><h2 class="word-reveal">${revealWords('Theo dõi điểm số và vốn từ của bạn.')}</h2><p class="reveal">Xem điểm từng bài, các mốc đã đạt và những từ bạn đã thành thạo.</p><a class="btn btn-dark reveal" data-route="profile" href="/app/progress">Xem toàn bộ tiến bộ</a></div><div class="progress-visual reveal"><div class="progress-pet">${petArt('story')}</div>
      ${summary ? `<div class="metric-bubble bubble-one"><strong>${count(summary.completedAttempts)}</strong><span>bài đã nộp</span></div><div class="metric-bubble bubble-two"><strong>${count(summary.masteredWords)}</strong><span>từ thành thạo</span></div><div class="metric-bubble bubble-three"><strong>${count(summary.personalRecords)}</strong><span>kỷ lục cá nhân</span></div>` : ''}
      ${lumi ? `<div class="home-lumi-card">
        <div><strong>Lumi · ${escape(lumi.stage.name)}</strong>${equipped ? `<small>Đang dùng ${escape(equipped.name)}</small>` : ''}</div>
        <a class="btn btn-sm" data-route="pet" href="/app/pet">Tủ đồ Lumi</a>
      </div>` : ''}
    </div></section>

    <section class="home-final-cta reveal"><span>DAILYENGLISH</span><h2>Một phiên học hôm nay.<br>Một phiên bản tốt hơn ngày mai.</h2><p>${dueWords ? `${count(dueWords)} từ đang chờ ôn.` : 'Chọn một bài luyện hoặc mở thư viện từ vựng.'}</p><div><button class="btn btn-primary btn-lg" data-route="practice">Luyện ngay</button><button class="btn btn-glass btn-lg" data-route="vocab">Học từ vựng</button></div></section>`, 'scroll-home');
}
