import type { Metadata } from "next";

import { siteConfig } from "@/shared/config/site";

type PublicMetadataInput = {
  title: string;
  description: string;
  path?: string;
};

export function createPublicMetadata({
  title,
  description,
  path = "/",
}: PublicMetadataInput): Metadata {
  const canonical =
    siteConfig.isIndexable && siteConfig.siteUrl
      ? new URL(path, siteConfig.siteUrl).toString()
      : undefined;

  return {
    title,
    description,
    alternates: canonical ? { canonical } : undefined,
    robots: siteConfig.isIndexable
      ? { index: true, follow: true }
      : { index: false, follow: false },
    openGraph: {
      type: "website",
      siteName: siteConfig.name,
      title,
      description,
      url: canonical,
      locale: "vi_VN",
    },
  };
}

export const privateMetadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
};
