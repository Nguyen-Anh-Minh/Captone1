/**
 * Bổ sung FE-1: Design tokens trích 1:1 từ UI Design Document v1.2 — mục 2.1.20 Style Guide.
 * Toàn bộ thư viện components/sc/* và các trang redesign đọc từ đây.
 * LƯU Ý: không đụng tokens.ts gốc (bản navy cũ) — trang auth vẫn dùng bản gốc.
 */
export const scPalette = {
  primary: '#153178', // 1. Primary (Dark Blue)
  primaryHover: '#0C2973', // 2. Primary - Hover/Pressed
  surface: '#D0E7FF', // 3. Light Blue (Surface) — disabled bg, match badge bg
  white: '#FFFFFF', // 4. White
  border: '#E0E0E0', // 5. Border Light Gray
  textMuted: '#6F779C', // 6. Text Gray (Muted)
  textDark: '#000000', // 7. Text Dark
  successBg: '#CBEAC7', // 8. Success Background
  successText: '#5F9864', // 9. Success Text
  errorBg: '#F8DBDB', // 10. Error Background
  dangerText: '#D04848', // 11. Danger/Error Text
  dangerBorder: '#FDEAEA', // 12. Danger Border
  chipText: '#908C8C', // Chip unselected (mục c.1)
  inputBorder: '#31318A', // Input border 0.5px (mục d.1)
  placeholder: '#A2A0A0', // Input placeholder (mục d.1)
} as const;

/** Bán kính chuẩn theo doc: nút 4px — badge 12px — chip 16px — card 8px — progress 8px. */
export const scRadius = {
  button: '4px',
  badge: '12px',
  chip: '16px',
  card: '8px',
  progress: '8px',
  circle: '50%',
} as const;

/** Điểm.match giả lập deterministic từ id (JobSummary không có score — hiển thị demo). */
export function matchScoreOf(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return 40 + (h % 59); // 40–98%
}
