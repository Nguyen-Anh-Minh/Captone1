import type { Config } from 'tailwindcss';

export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: '#F4F6FB',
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
          DEFAULT: '#162E6B',
          hover: '#0F204E',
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
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: {
        card: '14px',
        control: '8px',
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
