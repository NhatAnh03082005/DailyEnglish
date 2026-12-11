import Link from "next/link";

import { routes } from "@/shared/lib/routes";

type BrandProps = {
  inverse?: boolean;
};

export function Brand({ inverse = false }: BrandProps) {
  return (
    <Link className={`brand${inverse ? " brand--inverse" : ""}`} href={routes.home} aria-label="Về trang chủ DailyEnglish">
      <span className="brand-mark brand__mark" aria-hidden="true">
        D
        <i />
      </span>
      <span>
        Daily<span className="brand__accent brand-sub">English</span>
      </span>
    </Link>
  );
}
