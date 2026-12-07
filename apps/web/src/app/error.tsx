"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="page"><div className="page-inner">
      <section className="card card-pad">
        <span className="eyebrow">Có lỗi xảy ra</span>
        <h1>Trang chưa thể hiển thị</h1>
        <p>Hãy thử tải lại phần này. Nếu lỗi tiếp tục, kiểm tra log local để xác định nguyên nhân.</p>
        <button className="btn btn-primary" onClick={reset} type="button">Thử lại</button>
      </section>
    </div></main>
  );
}
