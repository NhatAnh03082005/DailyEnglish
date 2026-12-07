export type Job = { id: string; source: string; url: string; startedAt: number; failure?: boolean; media: boolean; snapshot: boolean };

export function seedJobs(now: number): Job[] {
  return [
    { id: "ETL-MẪU-01", source: "Study4", url: "https://example.test/toeic", startedAt: now - 480_000, media: true, snapshot: true },
    { id: "ETL-MẪU-02", source: "DOL Tự Học", url: "https://example.test/ielts", startedAt: now - 600_000, failure: true, media: false, snapshot: true },
  ];
}

export function jobStatus(job: Job) {
  const elapsed = Date.now() - job.startedAt;
  return elapsed < 4000 ? "Đang chờ" : elapsed < 10000 ? "Đang xử lý" : job.failure ? "Có lỗi" : "Hoàn thành";
}
