import type { ReactNode } from 'react';
import { Bot } from 'lucide-react';
import { ScBadge, ScMatchBadge, ScStatusBadge } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScChip } from '@/components/sc/chip';
import { ScDonut } from '@/components/sc/donut';
import { ScFab } from '@/components/sc/fab';
import { ScField, ScInput, ScSelect, ScTextarea } from '@/components/sc/field';
import { ScLabeledProgress } from '@/components/sc/progress';
import { ScStepper } from '@/components/sc/stepper';

/**
 * FE-1 — Style Guide theo UI Design Document v1.2, mục 2.1.19 (UI Components Library)
 * và 2.1.20 (Style Guide). Trang đối chiếu trực quan cho cả team (FE-2 tái dùng components/sc).
 */

const COLORS: { name: string; hex: string; usage: string }[] = [
  { name: 'Primary (Dark Blue)', hex: '#153178', usage: 'Nút chính, nền footer, link, chip chọn, progress/donut, nút AI' },
  { name: 'Primary - Hover/Pressed', hex: '#0C2973', usage: 'Trạng thái hover/pressed' },
  { name: 'Light Blue (Surface)', hex: '#D0E7FF', usage: 'Nút disabled, nền nhấn, badge match' },
  { name: 'White', hex: '#FFFFFF', usage: 'Nền trang/thẻ/input, chữ trên nền Primary' },
  { name: 'Border Light Gray', hex: '#E0E0E0', usage: 'Viền card/input/chip, track progress' },
  { name: 'Text Gray (Muted)', hex: '#6F779C', usage: 'Chữ phụ, placeholder, chỉ-dẫn portal, copyright' },
  { name: 'Text Dark', hex: '#000000', usage: 'Tiêu đề và chữ nội dung' },
  { name: 'Success Background', hex: '#CBEAC7', usage: 'Nền badge thành công' },
  { name: 'Success Text', hex: '#5F9864', usage: 'Chữ badge thành công + icon check' },
  { name: 'Error Background', hex: '#F8DBDB', usage: 'Nền badge lỗi' },
  { name: 'Danger / Error Text', hex: '#D04848', usage: 'Chữ nút danger, badge lỗi' },
  { name: 'Danger Border', hex: '#FDEAEA', usage: 'Viền nút danger (hover)' },
];

function Section({ id, title, desc, children }: { id: string; title: string; desc?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28">
      <h2 className="text-lg font-extrabold text-sc-ink">{title}</h2>
      {desc && <p className="mt-1 text-[13px] text-sc-muted">{desc}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function StyleGuidePage() {
  return (
    <div className="min-h-screen bg-white pb-24">
      {/* Bìa */}
      <div className="bg-sc-primary py-12 text-white">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-white/70">
            Smart Career &amp; Internship Platform — C1SE.100
          </p>
          <h1 className="mt-2 text-3xl font-extrabold">UI Components Library &amp; Style Guide</h1>
          <p className="mt-2 max-w-2xl text-sm text-white/80">
            Đối chiếu 1:1 với User Interface Design Document v1.2 (mục 2.1.19 – 2.1.20).
            Toàn bộ mã nguồn nằm ở <code className="rounded bg-white/15 px-1.5 py-0.5">frontend/src/components/sc/</code> — FE-2 tái dùng trực tiếp.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-5xl space-y-12 px-4 py-10 sm:px-6">
        {/* a. Color Palette */}
        <Section id="colors" title="a. Bảng màu (Color Palette)" desc="12 màu chuẩn theo mục 2.1.20.a — token ở components/sc/palette.ts.">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {COLORS.map((c) => (
              <ScCard key={c.hex + c.name} className="flex items-center gap-3 p-3">
                <span
                  className="h-12 w-12 shrink-0 rounded-[8px] border border-sc-line"
                  style={{ backgroundColor: c.hex }}
                  aria-hidden="true"
                />
                <span className="min-w-0">
                  <span className="block text-[13px] font-bold text-sc-ink">
                    {c.name} <span className="font-mono text-xs font-medium text-sc-muted">{c.hex}</span>
                  </span>
                  <span className="block text-xs text-sc-muted">{c.usage}</span>
                </span>
              </ScCard>
            ))}
          </div>
        </Section>

        {/* b. Buttons */}
        <Section id="buttons" title="b. Buttons" desc="Radius 4px: Primary (#153178), Outline (viền #153178), Disabled (#D0E7FF, mờ 60%), Danger (#D04848) và Floating AI (tròn, cố định dưới-phải).">
          <div className="flex flex-wrap items-center gap-3">
            <ScButton variant="primary">Đăng nhập</ScButton>
            <ScButton variant="outline">Quay lại</ScButton>
            <ScButton variant="primary" disabled>Không khả dụng</ScButton>
            <ScButton variant="danger">Từ chối ứng viên</ScButton>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-sc-primary text-white">
              <Bot className="h-5 w-5" />
            </span>
            <span className="text-xs text-sc-muted">← Floating Button - AI</span>
          </div>
        </Section>

        {/* c. Chips & Badges */}
        <Section id="chips" title="c. Chips &amp; Badges" desc="Chip radius 16px (viền 0.5px #908C8C / #153178 khi chọn); badge radius 12px: Success, Error, Match (#D0E7FF), Trạng thái đơn.">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <ScChip label="Chip - Không chọn" />
              <ScChip label="Chip - Đã chọn" selected showCheck />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ScBadge kind="success">Hoàn thành</ScBadge>
              <ScBadge kind="error">Thiếu kỹ năng</ScBadge>
              <ScMatchBadge score={93} />
              <ScBadge kind="match" icon={null}>50%</ScBadge>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ScStatusBadge status="SUBMITTED" />
              <ScStatusBadge status="UNDER_REVIEW" />
              <ScStatusBadge status="INTERVIEW" />
              <ScStatusBadge status="ACCEPTED" />
              <ScStatusBadge status="REJECTED" />
            </div>
          </div>
        </Section>

        {/* d. Input */}
        <Section id="inputs" title="d. Input" desc="Viền 0.5px #31318A, radius 4px, placeholder #A2A0A0.">
          <ScCard className="grid max-w-2xl grid-cols-1 gap-4 p-5 sm:grid-cols-2">
            <ScField label="Email" htmlFor="sg-email">
              <ScInput id="sg-email" type="email" placeholder="Nhập email" />
            </ScField>
            <ScField label="Mật khẩu" htmlFor="sg-pass">
              <ScInput id="sg-pass" type="password" placeholder="Nhập mật khẩu" />
            </ScField>
            <ScField label="Địa điểm" htmlFor="sg-select">
              <ScSelect id="sg-select" defaultValue="">
                <option value="">— Chọn —</option>
                <option>Đà Nẵng</option>
                <option>Hà Nội</option>
              </ScSelect>
            </ScField>
            <ScField label="Ghi chú" htmlFor="sg-textarea" className="sm:col-span-2">
              <ScTextarea id="sg-textarea" placeholder="Nhập ghi chú…" />
            </ScField>
          </ScCard>
        </Section>

        {/* e. Cards */}
        <Section id="cards" title="e. Cards" desc="Nền trắng, viền 1px #E0E0E0, radius 8px — Job Card / Skill Card / Candidate Card.">
          <div className="grid max-w-3xl grid-cols-1 gap-3.5 sm:grid-cols-3">
            <ScCard hoverable className="p-4">
              <p className="text-xs font-semibold text-sc-muted">Job Card</p>
              <p className="mt-1 text-sm font-bold text-sc-ink">IT Support</p>
              <p className="text-xs text-sc-muted">FPT Software · Đà Nẵng</p>
              <div className="mt-2"><ScMatchBadge score={93} /></div>
            </ScCard>
            <ScCard hoverable className="p-4">
              <p className="text-xs font-semibold text-sc-muted">Skill / Roadmap Item</p>
              <p className="mt-1 text-sm font-bold text-sc-ink">Bước 2 — SQL cơ bản</p>
              <p className="text-xs text-sc-muted">Ưu tiên cao · 3 tuần</p>
            </ScCard>
            <ScCard hoverable className="p-4">
              <p className="text-xs font-semibold text-sc-muted">Candidate Item</p>
              <p className="mt-1 text-sm font-bold text-sc-ink">Nguyễn Văn A</p>
              <p className="text-xs text-sc-muted">Mạng máy tính · DTU</p>
            </ScCard>
          </div>
        </Section>

        {/* f. Data display */}
        <Section id="data" title="f. Data Display" desc="Progress (track #E0E0E0, fill #153178, radius 8px), Donut (chữ giữa đậm #153178), Stepper 4 bước Đã nộp → Xem → Phỏng vấn → Kết quả.">
          <ScCard className="grid max-w-3xl grid-cols-1 items-center gap-8 p-6 sm:grid-cols-3">
            <ScLabeledProgress label="Mức hoàn thiện hồ sơ" value={88} />
            <div className="flex justify-center">
              <ScDonut value={40} centerLabel="Trung bình" size={110} />
            </div>
            <ScStepper currentStep={3} />
          </ScCard>
        </Section>

        {/* g. Header/Footer bars */}
        <Section id="bars" title="g. Layout bars" desc="Header nền trắng/chữ đen — Footer nền #153178/chữ trắng (mục 2.1.20.d.6).">
          <div className="overflow-hidden rounded-[8px] border border-sc-line">
            <div className="flex items-center justify-between bg-white px-4 py-3 text-[13px] font-semibold text-sc-ink">
              <span>Header — nền trắng, chữ đen</span>
              <span className="text-sc-muted">menu 15px · Đăng nhập · Đăng ký</span>
            </div>
            <div className="flex items-center justify-between bg-sc-primary px-4 py-3 text-[13px] font-semibold text-white">
              <span>Footer — nền #153178, chữ trắng</span>
              <span className="text-white/70">Smart Career &amp; Internship Platform</span>
            </div>
          </div>
        </Section>

        {/* Token reference */}
        <Section id="tokens" title="h. Tra cứu token nhanh" desc="Import từ components/sc/palette.ts — không hardcode màu trong trang.">
          <ScCard className="overflow-x-auto p-5">
            <pre className="text-xs leading-relaxed text-sc-ink">
{`import { scPalette } from '@/components/sc/palette';
// scPalette.primary      → '#153178'
// scPalette.primaryHover → '#0C2973'
// scPalette.surface      → '#D0E7FF'
// scPalette.border       → '#E0E0E0'
// scPalette.textMuted    → '#6F779C'
// Tailwind: bg-sc-primary · text-sc-muted · border-sc-line …`}
            </pre>
          </ScCard>
        </Section>
      </div>

      <ScFab />
    </div>
  );
}
