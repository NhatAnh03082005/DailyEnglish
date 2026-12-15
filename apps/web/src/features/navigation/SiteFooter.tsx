import Link from "next/link";

import { Brand } from "@/shared/ui/Brand";
import { footerGroups, footerTagline } from "./footer-links";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="site-footer-brand">
          <Brand />
          <p>{footerTagline}</p>
        </div>
        {footerGroups.map(({ title, links }) => (
          <nav key={title} className="site-footer-group" aria-label={title}>
            <h2>{title}</h2>
            <ul>
              {links.map(({ label, href }) => (
                <li key={href}><Link href={href}>{label}</Link></li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
    </footer>
  );
}
