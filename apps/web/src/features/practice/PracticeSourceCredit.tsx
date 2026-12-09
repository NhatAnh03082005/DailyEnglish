import type { PracticeSource } from "@/shared/api/generated/model";

export function PracticeSourceCredit({ source }: { source: PracticeSource | undefined }) {
  if (!source) return null;
  return <p className="meta-item">
    Nguồn <a className="text-link" href={source.url}>{source.name}</a>
    {" · "}<a className="text-link" href={source.licenseUrl}>{source.license}</a>
    {" · "}{source.changes}
  </p>;
}
