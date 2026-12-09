export function petSvg(level?: number, surface: 'demo' | 'closet' | 'profile' | 'hero' | 'story' = 'demo', itemKey?: string) {
  const body = `lumi-body-${surface}`;
  const palette = level === 2 ? ['#a4e5ec', '#507bc8'] : level === 3 ? ['#78a8ff', '#4064c7'] :
    level === 5 ? ['#edce87', '#9a5bc2'] : ['#78a8ff', '#5e53c8'];
  const hat = level == null || itemKey === 'scholar-cap';
  const transform = level === 2 ? 'translate(23 38) scale(.79)' : '';
  if (level === 1) return `<svg viewBox="0 0 220 220" aria-hidden="true">
    <defs><linearGradient id="${body}" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#bacaef"/></linearGradient></defs>
    <ellipse cx="110" cy="194" rx="58" ry="12" fill="#6573a4" opacity=".15"/>
    <path d="M110 34c-30 0-60 49-60 98 0 35 25 57 60 57s60-22 60-57c0-49-30-98-60-98Z" fill="url(#${body})" stroke="#8c9dd3" stroke-width="4"/>
    <path d="m83 88 12 13 12-15 10 17 16-14" fill="none" stroke="#a6b7e5" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="82" cy="133" r="7" fill="#9ba9e0"/><circle cx="137" cy="145" r="9" fill="#c2a8e8"/><circle cx="105" cy="158" r="5" fill="#a6bee8"/>
  </svg>`;
  return `<svg viewBox="0 0 220 220" aria-hidden="true">
    <defs><linearGradient id="${body}" x1="0" x2="1" y1="0" y2="1"><stop stop-color="${palette[0]}"/><stop offset="1" stop-color="${palette[1]}"/></linearGradient></defs>
    <ellipse cx="110" cy="194" rx="62" ry="13" fill="#6573a4" opacity=".15"/>
    ${level === 5 ? '<circle cx="110" cy="114" r="89" fill="#f6cf71" opacity=".18"/><path d="M183 47v28m-14-14h28M39 78v20M29 88h20" stroke="#df9a25" stroke-width="4" stroke-linecap="round"/>' : ''}
    <g transform="${transform}">
    <path d="M65 78 50 46l36 17M155 78l15-32-36 17" fill="#5562bc" stroke="#403d93" stroke-width="4" stroke-linejoin="round"/>
    <ellipse cx="110" cy="126" rx="64" ry="68" fill="url(#${body})" stroke="#403d93" stroke-width="5"/>
    <ellipse cx="110" cy="143" rx="44" ry="42" fill="#eaf1ff" opacity=".96"/>
    <circle cx="84" cy="111" r="21" fill="#fff" stroke="#403d93" stroke-width="4"/><circle cx="136" cy="111" r="21" fill="#fff" stroke="#403d93" stroke-width="4"/>
    <circle cx="87" cy="114" r="8" fill="#172033"/><circle cx="133" cy="114" r="8" fill="#172033"/><circle cx="90" cy="110" r="2.7" fill="#fff"/><circle cx="136" cy="110" r="2.7" fill="#fff"/>
    <path d="m110 122-10 9 10 6 10-6z" fill="#f4a30b" stroke="#9c6300" stroke-width="2"/>
    <path d="M85 156c15 9 35 9 50 0" fill="none" stroke="#9eb3de" stroke-width="4" stroke-linecap="round"/>
    ${hat ? `<path d="M58 75 107 45l55 27-52 25z" fill="#29355c" stroke="#172033" stroke-width="4" stroke-linejoin="round"/>
    <path d="M76 84v25c17 11 51 11 68 0V84" fill="#35466f" stroke="#172033" stroke-width="4"/>
    <path d="M161 73v32" stroke="#f4a30b" stroke-width="4"/><circle cx="161" cy="109" r="6" fill="#f4a30b"/>`
    : level === 4 ? '<path d="M104 69l6-10 6 10 10 6-10 5-6 11-6-11-10-5z" fill="#f5dd91" stroke="#a98034" stroke-width="2"/>' : ''}
    <path d="M55 144c-17 6-20 22-8 31 9 7 23 0 30-13M165 144c17 6 20 22 8 31-9 7-23 0-30-13" fill="#6976d8" stroke="#403d93" stroke-width="4"/>
    </g>
  </svg>`;
}
