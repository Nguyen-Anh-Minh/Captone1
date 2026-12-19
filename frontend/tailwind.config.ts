import type { Config } from 'tailwindcss';

export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: '#F6F9FF',
        surface: '#FFFFFF',
        main: '#0F172A',
        muted: '#64748B',
        border: '#E2E8F0',
        // Semantic colours (DESIGN_SYSTEM §2, same values as globals.css): used by Button danger, Field errors…
        success: '#15803D',
        warning: '#B45309',
        danger: '#B91C1C',
        info: '#2563EB',
        navy: {
          900: '#0F204E',
          800: '#162E6B',
          700: '#1B3676',
          600: '#234494',
        },
        primary: {
          DEFAULT: '#153178', // = sc.primary (Figma); trước là #162E6B
          hover: '#0C2973',
          blue: '#2563EB',
          'blue-hover': '#1D4ED8',
          light: '#EFF6FF',
          50: '#EFF6FF',
          600: '#2563EB',
          700: '#1D4ED8',
        },
        match: {
          high: '#15803D',
          'high-bg': '#DCFCE7',
          'high-border': '#86EFAC',
          mid: '#B45309',
          'mid-bg': '#FEF3C7',
          'mid-border': '#FCD34D',
          low: '#B91C1C',
          'low-bg': '#FEE2E2',
          'low-border': '#FCA5A5',
        },
        // Bổ sung FE-1 (thêm mới, KHÔNG đổi token gốc ở trên): bảng màu đúng
        // UI Design Document v1.2 — mục 2.1.20 Style Guide (C1SE.100).
        // Dùng cho thư viện components/sc/* và các trang redesign.
        sc: {
          primary: '#153178', // Primary (Dark Blue)
          'primary-hover': '#0C2973', // Primary hover/pressed
          surface: '#D0E7FF', // Light Blue (surface, disabled bg, match badge bg)
          line: '#E0E0E0', // Border light gray
          muted: '#6F779C', // Text gray (muted)
          ink: '#000000', // Text dark
          'success-bg': '#CBEAC7',
          'success-text': '#5F9864',
          'error-bg': '#F8DBDB',
          'danger-text': '#D04848',
          'danger-border': '#FDEAEA',
          'chip-text': '#908C8C', // Chip unselected text/border
          'input-line': '#31318A', // Input border 0.5px
          placeholder: '#A2A0A0',
          // Figma CareerIgnite (bản nhóm): viền nút/ô nhập, lớp phủ ảnh hero
          outline: '#381E72',
          hero: '#03194A',
          page: '#F6F9FF', // nền các trang trong (Figma 5. Việc làm)
          'match-bg': '#FAF4C8', // nhãn "50% phù hợp" (Figma Đơn ứng tuyển)
          'match-text': '#7A6A0E',
          'info-bg': '#E3EBFF', // nhãn "Đang xử lý"
          title: '#31318A', // tên việc trong thẻ việc làm
          bar: '#234088', // thanh tiến độ
          // Tông nhận diện (DESIGN_SYSTEM §2.1): chỉ để tô ô chữ viết tắt/avatar, không mang nghĩa trạng thái.
          'tone-blue-bg': '#D0E7FF', 'tone-blue-text': '#153178',
          'tone-indigo-bg': '#E3EBFF', 'tone-indigo-text': '#31318A',
          'tone-teal-bg': '#D5F2EE', 'tone-teal-text': '#1F6B62',
          'tone-violet-bg': '#EBE3FA', 'tone-violet-text': '#4E2A84',
          'tone-amber-bg': '#FAF4C8', 'tone-amber-text': '#7A6A0E',
          'tone-rose-bg': '#FBE4EC', 'tone-rose-text': '#9B2C55',
          'tone-green-bg': '#DDF1DA', 'tone-green-text': '#2F6B36',
          'tone-orange-bg': '#FDE9D7', 'tone-orange-text': '#8A4513',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', '-apple-system', 'sans-serif'],
        // Tiêu đề lớn của Figma (hero trang chủ)
        display: ['"Dela Gothic One"', 'var(--font-sans)', 'sans-serif'],
      },
      borderRadius: {
        card: '16px',
        control: '10px',
      },
      // Motion tokens (Candidate Portal, docs/UI_UX_DESIGN_SYSTEM.md §18). Additive: existing classes unchanged.
      transitionTimingFunction: {
        'sc-out': 'cubic-bezier(0.22, 1, 0.36, 1)', // entrances, indicators
        'sc-std': 'cubic-bezier(0.4, 0, 0.2, 1)', // state changes
      },
      transitionDuration: { instant: '110ms', fast: '160ms', std: '220ms', smooth: '300ms' },
      keyframes: {
        'fade-up': { '0%': { opacity: '0', transform: 'translateY(6px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        'pop-in': { '0%': { opacity: '0', transform: 'translateY(-4px) scale(0.97)' }, '100%': { opacity: '1', transform: 'translateY(0) scale(1)' } },
        'fade-in': { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        /** CV scan line moving down and up over the preview (cv-onboarding). */
        'scan-line': { '0%, 100%': { top: '4%' }, '50%': { top: '92%' } },
      },
      animation: {
        'fade-up': 'fade-up 280ms ease-out both',
        'pop-in': 'pop-in 180ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'fade-in': 'fade-in 220ms cubic-bezier(0.4, 0, 0.2, 1) both',
        'page-in': 'fade-up 260ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'scan-line': 'scan-line 2.6s ease-in-out infinite',
      },
      boxShadow: {
        subtle: '0 1px 3px 0 rgb(15 23 42 / 0.05), 0 1px 2px -1px rgb(15 23 42 / 0.05)',
        card: '0 4px 6px -1px rgb(15 23 42 / 0.06), 0 2px 4px -2px rgb(15 23 42 / 0.06)',
        popover: '0 10px 15px -3px rgb(15 23 42 / 0.08), 0 4px 6px -4px rgb(15 23 42 / 0.08)',
        modal: '0 20px 25px -5px rgb(15 23 42 / 0.1), 0 8px 10px -6px rgb(15 23 42 / 0.1)',
      },
    },
  },
  plugins: [],
} satisfies Config;
