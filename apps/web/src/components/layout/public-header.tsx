import Link from 'next/link';

export function PublicHeader() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <nav className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3 text-sm">
        <Link href="/" className="font-bold text-primary-600">SMART CAREER</Link>
        <Link href="/jobs" className="text-slate-700 hover:text-primary-600">Việc làm</Link>
        <span className="flex-1" />
        <Link href="/login" className="text-slate-700 hover:text-primary-600">Đăng nhập</Link>
        <Link href="/register" className="rounded-md bg-primary-600 px-3 py-1.5 text-white hover:bg-primary-700">Đăng ký</Link>
      </nav>
    </header>
  );
}
