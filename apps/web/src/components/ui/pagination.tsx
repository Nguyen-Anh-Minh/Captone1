import { Button } from './button';

interface PaginationProps {
  page: number;
  size: number;
  total: number;
  onPageChange: (page: number) => void;
}

/** Previous / next with "page x of y"; matches the Core Page<T> shape. */
export function Pagination({ page, size, total, onPageChange }: PaginationProps) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages === 1) return null;
  return (
    <nav aria-label="Phân trang" className="flex items-center justify-between gap-4 text-sm">
      <Button variant="secondary" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Trước</Button>
      <span className="text-slate-600">Trang {page} / {pages}</span>
      <Button variant="secondary" disabled={page >= pages} onClick={() => onPageChange(page + 1)}>Sau</Button>
    </nav>
  );
}
