import Link from 'next/link';

export default function HomePage() {
  return (
    <section className="rounded-xl bg-white p-8 shadow-sm">
      <h1 className="text-3xl font-bold text-slate-900">Tìm kỳ thực tập phù hợp với bạn</h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        Tải CV lên, xem mức độ phù hợp với từng vị trí và biết cần học thêm gì.
      </p>
      <Link href="/jobs" className="mt-6 inline-block rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700">
        Xem việc làm
      </Link>
    </section>
  );
}
