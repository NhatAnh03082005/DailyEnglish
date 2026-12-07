function revealWords(text, startIndex = 0) {
  return text.split(' ').map((word, index) => `<span class="motion-word" style="--word-index:${startIndex + index}">${word}&nbsp;</span>`).join('');
}

export function homePage({ shell, icon, petSvg }) {
  const features = [
    ['practice','file','Luyện đề','Part, Section, mini test và full test'],
    ['vocab','book','Học từ','Từ trong đề, câu sai và transcript'],
    ['flashcards','rotate','Flashcard','Ôn thông minh theo lịch ghi nhớ'],
    ['vocab-quiz','target','Kiểm tra từ','Chọn nghĩa, nghe và điền từ'],
    ['mistakes','flag','Câu sai','Xem giải thích và luyện lại'],
    ['pet','paw','Lumi','Cùng thú cưng tiến hóa qua mỗi mốc'],
    ['leaderboard','trophy','Xếp hạng','Thi đua bằng tiến bộ thực tế'],
    ['profile','chart','Tiến bộ','Điểm số và lịch sử học tập'],
  ];
  return shell(`
    <section class="scroll-hero">
      <div class="ambient-orb orb-a"></div><div class="ambient-orb orb-b"></div><div class="ambient-orb orb-c"></div>
      <div class="hero-copy-new"><span class="soft-label reveal">✦ Hôm nay, bạn sẽ tiến thêm một bước</span><h1 class="word-reveal">${revealWords('Học mỗi ngày.')}<br>${revealWords('Giỏi lên theo cách của bạn.', 3)}</h1><p class="reveal">DailyEnglish biến mỗi bài thi thành một vòng lặp tiến bộ: làm đề, hiểu lỗi sai, học từ trong ngữ cảnh và quay lại mạnh hơn.</p><div class="hero-actions-new reveal"><button class="btn btn-primary btn-lg" data-route="practice">Bắt đầu luyện đề</button><button class="btn btn-glass btn-lg" data-route="vocab-due">Ôn từ đến hạn</button></div><div class="hero-trust reveal"><span>${icon('check',15)} 2.846 đề đã kiểm duyệt</span><span>${icon('check',15)} Tự động lưu tiến độ</span><span>${icon('check',15)} Học tốt trên mọi thiết bị</span></div></div>
      <div class="learning-orbit reveal"><div class="orbit-ring ring-one"></div><div class="orbit-ring ring-two"></div><div class="hero-pet">${petSvg()}<span>Lumi · Học giả</span></div><div class="float-score score-toeic"><small>TOEIC tốt nhất</small><strong>785</strong><b>+35</b></div><div class="float-score score-ielts"><small>IELTS Reading</small><strong>6.5</strong><b>+0.5</b></div><div class="float-score score-words"><small>Từ đã nhớ</small><strong>386</strong><b>+42</b></div></div>
      <div class="scroll-cue"><span>Cuộn để khám phá</span><i></i></div>
    </section>

    <section class="story-section today-section">
      <div class="section-intro"><span class="soft-label reveal">NHỊP HỌC HÔM NAY</span><h2 class="word-reveal">${revealWords('Mỗi mục tiêu nhỏ đều đưa bạn tới một cột mốc lớn.')}</h2><p class="reveal">Bạn đã học 36 phút. Chỉ cần thêm một phiên ngắn để hoàn thành mục tiêu ngày.</p></div>
      <div class="goal-showcase reveal"><article class="goal-feature toeic-goal"><div><span class="exam-brand-pill">TOEIC</span><h3>Tiến tới mốc 850</h3><p>785 hiện tại · còn 65 điểm</p><div class="big-progress"><i style="width:78%"></i></div></div><button class="round-action" data-route="toeic">Luyện TOEIC</button></article><article class="goal-feature ielts-goal"><div><span class="exam-brand-pill">IELTS</span><h3>Chạm Band 7.0</h3><p>6.5 hiện tại · còn 0.5 band</p><div class="big-progress"><i style="width:72%"></i></div></div><button class="round-action" data-route="ielts">Luyện IELTS</button></article></div>
      <div class="floating-pills reveal"><span>12 ngày liên tục</span><span>4 giờ 20 phút tuần này</span><span>Top 18 XP tuần</span><span>18 target đã đạt</span></div>
    </section>

    <section class="story-section path-section">
      <div class="section-intro centered"><span class="soft-label reveal">HAI HOẠT ĐỘNG CỐT LÕI</span><h2 class="word-reveal">${revealWords('Luyện đề để biết mình ở đâu. Học từ để đi xa hơn.')}</h2></div>
      <div class="learning-paths"><article class="path-card path-test reveal"><span class="path-index">Luyện đề</span><div class="path-icon">${icon('file',32)}</div><h3>Mô phỏng bài thi thật</h3><p>Chọn Part, Section, mini test hoặc full test. Đặt target trước khi bắt đầu và nhận phân tích sau khi nộp.</p><div class="path-mini-ui"><span>Auto-save</span><span>Đồng hồ</span><span>Chấm điểm</span></div><button class="btn btn-primary" data-route="practice">Chọn bài luyện</button></article><article class="path-card path-vocab reveal"><span class="path-index">Học từ</span><div class="path-icon">${icon('book',32)}</div><h3>Ghi nhớ từ trong ngữ cảnh</h3><p>Lưu từ trực tiếp từ câu hỏi, passage và transcript. Ôn bằng flashcard và kiểm tra thật sự.</p><div class="vocab-cloud"><span>reimburse</span><span>viability</span><span>itinerary</span><span>sustainable</span></div><button class="btn btn-violet" data-route="vocab">Mở thư viện từ</button></article></div>
    </section>

    <section class="story-section continue-section"><div class="section-intro"><span class="soft-label reveal">TIẾP TỤC TỪ NƠI BẠN DỪNG</span><h2 class="word-reveal">${revealWords('Không mất nhịp. Mọi câu trả lời đều đã được lưu.')}</h2></div><div class="resume-stack"><article class="resume-card toeic-resume reveal"><span class="resume-icon">${icon('headphones',28)}</span><div><span class="tag toeic">TOEIC Listening</span><h3>ETS 2024 · Test 03 · Part 3</h3><p>19/39 câu · còn khoảng 14 phút</p><div class="big-progress"><i style="width:49%"></i></div></div><button class="btn btn-primary" data-route="exam-listening">Tiếp tục</button></article><article class="resume-card ielts-resume reveal"><span class="resume-icon">${icon('book',28)}</span><div><span class="tag ielts">IELTS Reading</span><h3>Academic · Passage 2</h3><p>Target 6.5 · còn 18 phút</p><div class="big-progress"><i style="width:64%"></i></div></div><button class="btn btn-red" data-route="exam-reading">Tiếp tục</button></article></div></section>

    <section class="story-section explore-section"><div class="section-intro centered"><span class="soft-label reveal">TẤT CẢ TRONG MỘT KHÔNG GIAN HỌC</span><h2 class="word-reveal">${revealWords('Chọn đúng thứ bạn cần')}<br>${revealWords('ngay lúc này.', 5)}</h2><p class="reveal">Toàn bộ chức năng học tập thuộc về người học — đơn giản, rõ ràng và luôn hướng về tiến bộ.</p></div><div class="feature-rail">${features.map(([to,ic,title,desc],index)=>`<button class="feature-tile reveal" data-route="${to}" style="--tile-index:${index}"><span class="feature-icon">${icon(ic,25)}</span><strong>${title}</strong><small>${desc}</small><i>Khám phá</i></button>`).join('')}</div></section>

    <section class="story-section progress-story"><div class="progress-copy"><span class="soft-label reveal">TIẾN BỘ CÓ THỂ NHÌN THẤY</span><h2 class="word-reveal">${revealWords('Điểm số, vốn từ và Lumi cùng lớn lên với bạn.')}</h2><p class="reveal">Phần thưởng chỉ đến từ việc học thật: hoàn thành bài, đạt target, sửa được câu sai và nhớ lại từ sau nhiều ngày.</p><button class="btn btn-dark reveal" data-route="profile">Xem toàn bộ tiến bộ</button></div><div class="progress-visual reveal"><div class="progress-pet">${petSvg()}</div><div class="metric-bubble bubble-one"><strong>+45</strong><span>điểm TOEIC</span></div><div class="metric-bubble bubble-two"><strong>126</strong><span>từ thành thạo</span></div><div class="metric-bubble bubble-three"><strong>#18</strong><span>XP tuần</span></div><div class="level-track"><span>Học giả Lumi</span><b>68% tới Huyền thoại</b><div class="big-progress"><i style="width:68%;background:var(--violet)"></i></div></div></div></section>

    <section class="home-final-cta reveal"><span>DAILYENGLISH</span><h2>Một phiên học hôm nay.<br>Một phiên bản tốt hơn ngày mai.</h2><p>18 từ đang chờ ôn và một target mới đang chờ bạn chinh phục.</p><div><button class="btn btn-primary btn-lg" data-route="practice">Luyện ngay</button><button class="btn btn-glass btn-lg" data-route="vocab">Học từ vựng</button></div></section>`, 'scroll-home');
}
