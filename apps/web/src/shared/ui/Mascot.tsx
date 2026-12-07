export function Mascot() {
  return (
    <svg className="mascot" viewBox="0 0 220 220" role="img" aria-label="Lumi, cú học giả của DailyEnglish">
      <defs>
        <linearGradient id="pet-body" x1="0" x2="1" y1="0" y2="1">
          <stop stopColor="#78a8ff" />
          <stop offset="1" stopColor="#5e53c8" />
        </linearGradient>
      </defs>
      <ellipse cx="110" cy="194" rx="62" ry="13" fill="#6573a4" opacity=".15" />
      <path d="M65 78 50 46l36 17M155 78l15-32-36 17" fill="#5562bc" stroke="#403d93" strokeWidth="4" strokeLinejoin="round" />
      <ellipse cx="110" cy="126" rx="64" ry="68" fill="url(#pet-body)" stroke="#403d93" strokeWidth="5" />
      <ellipse cx="110" cy="143" rx="44" ry="42" fill="#eaf1ff" opacity=".96" />
      <circle cx="84" cy="111" r="21" fill="#fff" stroke="#403d93" strokeWidth="4" />
      <circle cx="136" cy="111" r="21" fill="#fff" stroke="#403d93" strokeWidth="4" />
      <circle cx="87" cy="114" r="8" fill="#172033" />
      <circle cx="133" cy="114" r="8" fill="#172033" />
      <circle cx="90" cy="110" r="2.7" fill="#fff" />
      <circle cx="136" cy="110" r="2.7" fill="#fff" />
      <path d="m110 122-10 9 10 6 10-6z" fill="#f4a30b" stroke="#9c6300" strokeWidth="2" />
      <path d="M85 156c15 9 35 9 50 0" fill="none" stroke="#9eb3de" strokeWidth="4" strokeLinecap="round" />
      <path d="M58 75 107 45l55 27-52 25z" fill="#29355c" stroke="#172033" strokeWidth="4" strokeLinejoin="round" />
      <path d="M76 84v25c17 11 51 11 68 0V84" fill="#35466f" stroke="#172033" strokeWidth="4" />
      <path d="M161 73v32" stroke="#f4a30b" strokeWidth="4" />
      <circle cx="161" cy="109" r="6" fill="#f4a30b" />
      <path d="M55 144c-17 6-20 22-8 31 9 7 23 0 30-13M165 144c17 6 20 22 8 31-9 7-23 0-30-13" fill="#6976d8" stroke="#403d93" strokeWidth="4" />
    </svg>
  );
}
