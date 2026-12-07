import Link from "next/link";

export default function NotFoundPage() {
  return (
    <main className="page">
      <div className="page-inner">
        <section className="card card-pad">
          <p className="eyebrow">404</p>
          <h1>Không tìm thấy trang</h1>
          <Link className="btn btn-primary" href="/">Về trang chủ</Link>
        </section>
      </div>
    </main>
  );
}
