import { BrandLogo } from '@/components/ui/brand-logo';
import { FIGMA } from '@/config/figma-assets';

/** Left half of the login / register pages: the Figma city + people illustration under a navy veil, logo and tagline. */
export function AuthSidePanel() {
  return (
    <div className="relative hidden overflow-hidden bg-sc-primary text-white md:flex md:w-5/12 md:flex-col md:justify-between md:p-12">
      {/* eslint-disable-next-line @next/next/no-img-element -- static illustration exported from the Figma file */}
      <img src={FIGMA.illustration} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-b from-sc-hero/85 via-sc-hero/55 to-sc-hero/90" aria-hidden="true" />
      <BrandLogo variant="light" size="md" className="relative" />
      <div className="relative">
        <p className="font-display text-[34px] leading-tight">Kết nối tài năng<br />Kiến tạo tương lai</p>
        <p className="mt-3 max-w-sm text-[15px] text-white/85">Tìm việc phù hợp, phân tích kỹ năng và định hướng nghề nghiệp cùng Smart Career.</p>
      </div>
    </div>
  );
}
