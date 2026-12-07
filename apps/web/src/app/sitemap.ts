import type { MetadataRoute } from "next";

import { siteConfig } from "@/shared/config/site";

export default function sitemap(): MetadataRoute.Sitemap {
  if (!siteConfig.isIndexable || !siteConfig.siteUrl) return [];

  return [
    {
      url: siteConfig.siteUrl,
      lastModified: new Date("2026-12-06T00:00:00+07:00"),
      changeFrequency: "weekly",
      priority: 1,
    },
  ];
}
