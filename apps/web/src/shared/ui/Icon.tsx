import type { SVGProps } from "react";

export type IconName =
  | "bell"
  | "book"
  | "bookmark"
  | "bolt"
  | "chart"
  | "check"
  | "clock"
  | "eye"
  | "eye-off"
  | "flag"
  | "file"
  | "flame"
  | "grid"
  | "headphones"
  | "home"
  | "lock"
  | "pause"
  | "paw"
  | "play"
  | "progress"
  | "search"
  | "spark"
  | "target"
  | "trophy"
  | "upload"
  | "user"
  | "volume"
  | "words";

const paths: Record<IconName, React.ReactNode> = {
  paw: <><circle cx="6" cy="8" r="2"/><circle cx="9" cy="4" r="2"/><circle cx="15" cy="4" r="2"/><circle cx="18" cy="8" r="2"/><path d="M12 10c-3.5 0-6 2.7-6 5.5S8.1 20 10.5 19c1-.4 2-.4 3 0 2.4 1 4.5-.7 4.5-3.5 0-2.8-2.5-5.5-6-5.5Z"/></>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></>,
  book: <><path d="M4 5.5A3.5 3.5 0 0 1 7.5 2H11v18H7.5A3.5 3.5 0 0 0 4 23z"/><path d="M20 5.5A3.5 3.5 0 0 0 16.5 2H13v18h3.5A3.5 3.5 0 0 1 20 23z"/></>,
  bookmark: <path d="M6 3h12v18l-6-4-6 4z" />,
  bolt: <path d="m13 2-9 12h7l-1 8 9-12h-7z" />,
  chart: <><path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/></>,
  check: <path d="m5 12 4 4L19 6" />,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  eye: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/></>,
  "eye-off": <><path d="m3 3 18 18M10 6.2a12 12 0 0 1 2-.2c6.5 0 10 6 10 6a14 14 0 0 1-3 3.5M6.2 7.8A16 16 0 0 0 2 12s3.5 6 10 6a10.6 10.6 0 0 0 4-.8"/></>,
  flag: <><path d="M5 21V4"/><path d="M5 5h11l-2 4 2 4H5"/></>,
  file: <><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/></>,
  flame: <><path d="M12 22c4 0 7-3 7-7 0-5-4-8-5-12-3 2-3 6-2 8-2-1-3-3-3-5-2 2-4 5-4 9 0 4 3 7 7 7Z"/><path d="M9 17c0 2 1 3 3 3s3-1 3-3-1-3-3-5c0 2-3 3-3 5Z"/></>,
  grid: <><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></>,
  headphones: <><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><path d="M4 14h4v7H6a2 2 0 0 1-2-2zM20 14h-4v7h2a2 2 0 0 0 2-2z"/></>,
  home: <><path d="m3 10 9-7 9 7v11H3z"/><path d="M9 21v-7h6v7"/></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></>,
  pause: <><path d="M9 5v14M15 5v14"/></>,
  play: <path d="m8 5 11 7-11 7z" />,
  progress: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
  spark: <><path d="m12 2 1.5 5.5L19 9l-5.5 1.5L12 16l-1.5-5.5L5 9l5.5-1.5z"/><path d="m19 15 .7 2.3L22 18l-2.3.7L19 21l-.7-2.3L16 18l2.3-.7z"/></>,
  target: <><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></>,
  trophy: <><path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M6 6H3v2a4 4 0 0 0 4 4M18 6h3v2a4 4 0 0 1-4 4M12 13v5M8 21h8M9 18h6"/></>,
  upload: <><path d="M12 16V3M7 8l5-5 5 5"/><path d="M5 14v6h14v-6"/></>,
  user: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
  volume: <><path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M16 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/></>,
  words: <><path d="M4 6h16M4 12h10M4 18h13"/><path d="m17 14 3 3-3 3"/></>,
};

export function Icon({ name, ...props }: { name: IconName } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {paths[name]}
    </svg>
  );
}
