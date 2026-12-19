/** Display formats from DESIGN_SYSTEM §7: dates dd/MM/yyyy, money in VNĐ with thousands separators. */

const DATE = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
const DATE_TIME = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
const NUMBER = new Intl.NumberFormat('vi-VN');

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  return DATE.format(new Date(value));
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return '—';
  return DATE_TIME.format(new Date(value));
}

export function formatNumber(value: number | string | null | undefined): string {
  if (value == null || value === '') return '0';
  return NUMBER.format(Number(value));
}

export function formatSalaryRange(min: number | null, max: number | null): string {
  if (min == null && max == null) return 'Thoả thuận';
  if (min != null && max != null) return `${NUMBER.format(min)} – ${NUMBER.format(max)} VNĐ`;
  return min != null ? `Từ ${NUMBER.format(min)} VNĐ` : `Đến ${NUMBER.format(max!)} VNĐ`;
}

/** First letter of the last word of a Vietnamese name ("Lê Minh Quân" -> "Q"), for avatars. */
export function initialOf(fullName: string | null | undefined): string {
  const last = fullName?.trim().split(/\s+/).pop();
  return last ? last.charAt(0).toUpperCase() : '?';
}

/** Money typed in a form: digits grouped with dots as the user types ("70000000" → "70.000.000"); '' stays ''. */
export function groupThousands(digits: string): string {
  const d = digits.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  return d.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** The digits only, as stored and sent to the API ("70.000.000" → "70000000"). */
export function onlyDigits(text: string): string {
  return text.replace(/\D/g, '');
}
