export function initialsFor(name: string) {
  const words = name.split(/\s+/);
  return [words[0], words.length > 1 ? words.at(-1) : undefined]
    .filter(Boolean).map(word => Array.from(word ?? "")[0]).join("").toLocaleUpperCase("vi");
}
