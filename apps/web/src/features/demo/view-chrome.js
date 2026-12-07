const icons = {
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5M9 20v-6h6v6"/>',
  file: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/>',
  book: '<path d="M4 5.5A3.5 3.5 0 0 1 7.5 2H11v18H7.5A3.5 3.5 0 0 0 4 23zM20 5.5A3.5 3.5 0 0 0 16.5 2H13v18h3.5A3.5 3.5 0 0 1 20 23z"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H3v2c0 3 2 5 5 5M17 6h4v2c0 3-2 5-5 5"/>',
  paw: '<circle cx="6" cy="8" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="9" cy="4" r="2"/><circle cx="15" cy="4" r="2"/><path d="M12 10c-3.5 0-6 2.7-6 5.5S8.1 20 10.5 19c1-.4 2-.4 3 0 2.4 1 4.5-.7 4.5-3.5S15.5 10 12 10Z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19 13.5v-3l-2-.7-.8-1.8.9-1.9L15 4l-1.9.9-1.8-.8L10.5 2h-3l-.7 2.1-1.8.8L3 4 1 6.1 2 8l-.8 1.8-2.2.7v3l2.2.7L2 16l-1 2 2 2 2-.9 1.8.8.7 2.1h3l.8-2.1 1.8-.8 1.9.9 2.1-2-.9-2 .8-1.8z" transform="translate(2) scale(.83)"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
  flame: '<path d="M12 22c4 0 7-3 7-7 0-5-4-8-5-12-3 2-3 6-2 8-2-1-3-3-3-5-2 2-4 5-4 9 0 4 3 7 7 7Z"/><path d="M9 17c0 2 1 3 3 3s3-1 3-3-1-3-3-5c0 2-3 3-3 5Z"/>',
  bolt: '<path d="m13 2-9 12h7l-1 8 9-12h-7z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  headphones: '<path d="M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  play: '<path d="m9 6 9 6-9 6z"/>',
  pause: '<path d="M8 5h3v14H8zM14 5h3v14h-3z"/>',
  bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  rotate: '<path d="M4 12a8 8 0 1 0 2.3-5.7L4 9"/><path d="M4 4v5h5"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
  volume: '<path d="M4 10v4h4l5 4V6l-5 4zM17 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  gift: '<path d="M3 10h18v11H3zM2 7h20v4H2zM12 7v14M12 7H7a2.5 2.5 0 1 1 2.5-2.5C9.5 6 12 7 12 7Zm0 0h5a2.5 2.5 0 1 0-2.5-2.5C14.5 6 12 7 12 7Z"/>',
  spark: '<path d="m12 2 1.5 5.5L19 9l-5.5 1.5L12 16l-1.5-5.5L5 9l5.5-1.5zM19 15l.7 2.3L22 18l-2.3.7L19 21l-.7-2.3L16 18l2.3-.7z"/>',
  filter: '<path d="M3 5h18M6 12h12M10 19h4"/>',
  flag: '<path d="M5 21V4M5 5h11l-2 4 2 4H5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
};

export function icon(name, size = 20, extra = '') {
  return `<svg class="${extra}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.spark}</svg>`;
}

export function petSvg() {
  return `<svg viewBox="0 0 220 220" aria-label="Lumi, thú cưng học giả">
    <defs><linearGradient id="petBody" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#78a8ff"/><stop offset="1" stop-color="#5e53c8"/></linearGradient></defs>
    <ellipse cx="110" cy="194" rx="62" ry="13" fill="#6573a4" opacity=".15"/>
    <path d="M65 78 50 46l36 17M155 78l15-32-36 17" fill="#5562bc" stroke="#403d93" stroke-width="4" stroke-linejoin="round"/>
    <ellipse cx="110" cy="126" rx="64" ry="68" fill="url(#petBody)" stroke="#403d93" stroke-width="5"/>
    <ellipse cx="110" cy="143" rx="44" ry="42" fill="#eaf1ff" opacity=".96"/>
    <circle cx="84" cy="111" r="21" fill="#fff" stroke="#403d93" stroke-width="4"/><circle cx="136" cy="111" r="21" fill="#fff" stroke="#403d93" stroke-width="4"/>
    <circle cx="87" cy="114" r="8" fill="#172033"/><circle cx="133" cy="114" r="8" fill="#172033"/><circle cx="90" cy="110" r="2.7" fill="#fff"/><circle cx="136" cy="110" r="2.7" fill="#fff"/>
    <path d="m110 122-10 9 10 6 10-6z" fill="#f4a30b" stroke="#9c6300" stroke-width="2"/>
    <path d="M85 156c15 9 35 9 50 0" fill="none" stroke="#9eb3de" stroke-width="4" stroke-linecap="round"/>
    <path d="M58 75 107 45l55 27-52 25z" fill="#29355c" stroke="#172033" stroke-width="4" stroke-linejoin="round"/>
    <path d="M76 84v25c17 11 51 11 68 0V84" fill="#35466f" stroke="#172033" stroke-width="4"/>
    <path d="M161 73v32" stroke="#f4a30b" stroke-width="4"/><circle cx="161" cy="109" r="6" fill="#f4a30b"/>
    <path d="M55 144c-17 6-20 22-8 31 9 7 23 0 30-13M165 144c17 6 20 22 8 31-9 7-23 0-30-13" fill="#6976d8" stroke="#403d93" stroke-width="4"/>
  </svg>`;
}

export function createShell(options) {
  const escapeAttribute = (value) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

return function shell(content, pageClass = '') {
  const r = options.screen;
  return `<div class="app-shell">
    <header class="topbar">
      <button class="brand btn-ghost" data-route="home" aria-label="Về trang chủ"><span class="brand-mark">D</span><span>Daily<span class="brand-sub">English</span></span></button>
      <nav class="primary-nav" aria-label="Điều hướng chính">
        <button class="primary-link ${['practice','toeic','ielts','exam-reading','exam-listening','results','mistakes'].includes(r)?'active':''}" data-route="practice">Luyện đề</button>
        <button class="primary-link ${['vocab','vocabulary-toeic','vocabulary-ielts','flashcards','vocab-quiz'].includes(r)?'active':''}" data-route="vocab">Từ vựng</button>
        <button class="primary-link ${['pet','leaderboard','profile'].includes(r)?'active':''}" data-route="profile">Tiến bộ</button>
      </nav>
      ${options.viewer ? `
      <div class="top-actions">
        <span class="top-stat streak">${icon('flame',18)}<span>${options.viewer.streak} ngày</span></span>
        <span class="top-stat xp">${icon('bolt',17)}<span>${options.viewer.xp} XP</span></span>
        <button class="icon-btn" data-action="notify" aria-label="Thông báo">${icon('bell',19)}${options.viewer.isMock ? '<i class="notice-dot"></i>' : ''}</button>
        <div class="user-menu-wrap">
          <button class="avatar" data-action="user-menu" aria-label="Mở menu tài khoản">${escapeAttribute(options.viewer.initials)}</button>
          <div class="user-popover">
            <div class="user-popover-head"><span class="sm-avatar">${escapeAttribute(options.viewer.initials)}</span><div><strong>${escapeAttribute(options.viewer.displayName)}</strong><small>${options.viewer.role === 'admin' ? 'Quản trị viên' : 'Học viên'}</small></div></div>
            <button data-route="profile">${icon('user',17)} Hồ sơ & lịch sử</button>
            <button data-route="pet">${icon('paw',17)} Lumi của tôi</button>
            <button data-route="leaderboard">${icon('trophy',17)} Bảng xếp hạng</button>
            <div class="menu-divider"></div>
            ${options.viewer.role === 'admin' ? `<button data-route="admin">${icon('settings',17)} Quản trị ETL</button>` : ''}
            <button data-action="logout">Đăng xuất</button>
          </div>
        </div>
      </div>` : `
      <div class="top-actions guest-actions">
        <a class="btn btn-glass" data-route="login" href="/login">Đăng nhập</a>
        <a class="btn btn-primary" data-route="register" href="/register">Đăng ký</a>
      </div>`}
    </header>
    <main class="page ${pageClass}"><div class="page-inner">${content}</div></main>
    <footer class="site-footer"><button class="brand btn-ghost" data-route="home"><span class="brand-mark">D</span><span>DailyEnglish</span></button><p>Luyện đúng trọng tâm. Tiến bộ mỗi ngày.</p><div><button data-route="toeic">TOEIC</button><button data-route="ielts">IELTS</button><button data-route="vocab">Từ vựng</button>${options.viewer?.role === "admin" ? '<button data-route="admin">ETL</button>' : ''}</div></footer>
    <nav class="mobile-nav">
      <button class="mobile-link ${r === 'home' ? 'active' : ''}" data-route="home">${icon('home',20)}<span>Trang chủ</span></button>
      <button class="mobile-link ${['practice','toeic','ielts'].includes(r) ? 'active' : ''}" data-route="practice">${icon('file',20)}<span>Luyện đề</span></button>
      <button class="mobile-link ${r === 'vocab' || r.startsWith('vocabulary') ? 'active' : ''}" data-route="vocab">${icon('book',20)}<span>Học từ</span></button>
      <button class="mobile-link ${r === 'pet' ? 'active' : ''}" data-route="pet">${icon('paw',20)}<span>Lumi</span></button>
      <button class="mobile-link ${r === 'profile' ? 'active' : ''}" data-route="profile">${icon('user',20)}<span>Hồ sơ</span></button>
    </nav>
  </div>`;
};
}

export function studyTop(progress, count) {
  return `<header class="study-top"><button class="brand btn-ghost" data-route="home"><span class="brand-mark">D</span><span>DailyEnglish</span></button><div class="study-progress"><i style="width:${progress}%"></i></div><span class="study-count">${count}</span><button class="icon-btn" data-route="vocab" data-study-exit aria-label="Đóng phiên học">${icon('close',19)}</button></header>`;
}
