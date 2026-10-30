import Link from 'next/link';
import { ArrowLeft, FileQuestion } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#EAE8E0] text-muted">
        <FileQuestion className="h-7 w-7 text-primary" strokeWidth={1.5} />
      </div>
      <span className="font-mono text-sm font-semibold text-primary uppercase tracking-wider">
        Mã lỗi 404
      </span>
      <h1 className="mt-1 font-serif text-3xl font-medium text-main">
        Không tìm thấy trang yêu cầu
      </h1>
      <p className="mt-2 text-sm text-muted max-w-md leading-relaxed">
        Trang bạn đang truy cập có thể đã được chuyển sang đường dẫn mới hoặc tạm thời không khả dụng.
      </p>
      <div className="mt-6">
        <Link href="/">
          <Button variant="primary" leftIcon={<ArrowLeft className="h-4 w-4" strokeWidth={1.5} />}>
            Quay về trang chủ
          </Button>
        </Link>
      </div>
    </main>
  );
}
