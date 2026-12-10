'use client';

import { useEffect } from 'react';
import { ErrorState } from '@/components/feedback/states';

/**
 * Error boundary of the App Router: a page that throws while rendering shows this message inside the site
 * layout instead of the default Next.js error screen. Details go to the browser console only.
 */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <ErrorState
        title="Trang gặp lỗi khi hiển thị"
        message="Đã có lỗi ngoài ý muốn. Bạn thử tải lại; nếu vẫn lỗi, hãy quay về trang chủ."
        onRetry={reset}
      />
    </div>
  );
}
