import Link from "next/link";

type StatusPageProps = {
  eyebrow: string;
  title: string;
  description: string;
  accent?: "toeic" | "ielts" | "violet";
  actions?: Array<{ href: string; label: string }>;
};

export function StatusPage({
  eyebrow,
  title,
  description,
  accent = "toeic",
  actions = [],
}: StatusPageProps) {
  return (
    <section className={`status-page status-page--${accent}`}>
      <span className="eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      <p>{description}</p>
      {actions.length > 0 && (
        <div className="button-row">
          {actions.map((action, index) => (
            <Link className={index === 0 ? "button button--primary" : "button"} href={action.href} key={action.href}>
              {action.label}
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
