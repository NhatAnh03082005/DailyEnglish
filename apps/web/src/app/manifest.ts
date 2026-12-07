import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DailyEnglish",
    short_name: "DailyEnglish",
    description: "Luyện TOEIC, IELTS và học từ vựng trong ngữ cảnh.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f8ff",
    theme_color: "#1D4ED8",
    lang: "vi",
  };
}
