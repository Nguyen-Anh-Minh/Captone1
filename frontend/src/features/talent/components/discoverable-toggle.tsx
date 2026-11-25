'use client';

import { useToast } from '@/components/feedback/toast';
import { useSetDiscoverable } from '../api/talent-api';

/** Opt-in for talent search. Employers see an anonymous code and skill fit until the student applies or accepts. */
export function DiscoverableToggle({ value, hasParsedCv }: { value: boolean; hasParsedCv: boolean }) {
  const toast = useToast();
  const set = useSetDiscoverable();

  function change(on: boolean) {
    set.mutate(on, {
      onSuccess: () => toast(on ? 'Nhà tuyển dụng đã có thể tìm thấy bạn (ẩn danh).' : 'Đã tắt chế độ cho phép tìm thấy.', 'success'),
      onError: (e) => toast(e.message, 'danger'),
    });
  }

  return (
    <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <input
        type="checkbox"
        className="mt-1 h-4 w-4"
        checked={value}
        disabled={set.isPending || (!value && !hasParsedCv)}
        onChange={(e) => change(e.target.checked)}
      />
      <span className="text-sm">
        <span className="font-semibold text-slate-900">Cho phép nhà tuyển dụng tìm thấy tôi</span>
        <span className="mt-1 block text-slate-600">
          Họ chỉ thấy mã ẩn danh, mức phù hợp kỹ năng và level đã đánh giá; không thấy tên, email hay file CV.
          Danh tính chỉ hiện khi bạn nhận lời mời hoặc tự ứng tuyển. Có thể tắt bất cứ lúc nào.
        </span>
        {!hasParsedCv && <span className="mt-1 block text-amber-700">Cần có CV đã phân tích để bật.</span>}
      </span>
    </label>
  );
}
