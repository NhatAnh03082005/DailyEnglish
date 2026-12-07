export const items = [
  { name: "Mũ học giả", emoji: "🎓", xp: 0 },
  { name: "Kính tròn", emoji: "👓", xp: 2000 },
  { name: "Tai nghe", emoji: "🎧", xp: 2450 },
  { name: "Trượng huyền thoại", emoji: "✨", xp: 3160 },
];

export const competitors = [
  { name: "Khánh Linh", xp: 3200, toeic: 860, ielts: 7.0, targets: 10, remembered: 75, improvement: 48 },
  { name: "Tuấn Huy", xp: 2750, toeic: 815, ielts: 7.5, targets: 7, remembered: 82, improvement: 36 },
  { name: "Bảo Ngọc", xp: 2510, toeic: 910, ielts: 6.5, targets: 8, remembered: 60, improvement: 55 },
  { name: "Minh Long", xp: 2320, toeic: 780, ielts: 6.0, targets: 5, remembered: 42, improvement: 30 },
];

export function seedProfile(name: string, xp: number) {
  return { profile: { name, toeic: 850, ielts: 7 }, xp, equipped: "Mũ học giả" };
}
