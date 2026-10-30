import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './button';

interface PaginationProps {
  page: number;
  size: number;
  total: number;
  onPageChange: (page: number) => void;
}

/** Linear/Stripe style pagination */
export function Pagination({ page, size, total, onPageChange }: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / size));
  if (totalPages <= 1) return null;

  const startItem = (page - 1) * size + 1;
  const endItem = Math.min(page * size, total);

  return (
    <nav
      aria-label="Phân trang"
      className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted"
    >
      <div>
        Hiển thị <span className="font-medium text-main">{startItem}</span> -{' '}
        <span className="font-medium text-main">{endItem}</span> trong tổng số{' '}
        <span className="font-medium text-main">{total}</span>
      </div>

      <div className="flex items-center gap-1.5">
        <Button
          variant="secondary"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          leftIcon={<ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.5} />}
        >
          Trước
        </Button>
        <span className="px-2 font-medium text-main">
          {page} / {totalPages}
        </span>
        <Button
          variant="secondary"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          rightIcon={<ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />}
        >
          Sau
        </Button>
      </div>
    </nav>
  );
}
