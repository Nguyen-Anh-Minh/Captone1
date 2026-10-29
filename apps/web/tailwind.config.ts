import type { Config } from 'tailwindcss';

/** Tokens from docs/DESIGN_SYSTEM.md; colours are CSS variables in src/app/globals.css. */
export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: { 50: 'rgb(var(--primary-50) / <alpha-value>)', 600: 'rgb(var(--primary-600) / <alpha-value>)', 700: 'rgb(var(--primary-700) / <alpha-value>)' },
        success: 'rgb(var(--success) / <alpha-value>)',
        warning: 'rgb(var(--warning) / <alpha-value>)',
        danger: 'rgb(var(--danger) / <alpha-value>)',
        info: 'rgb(var(--info) / <alpha-value>)',
      },
      fontFamily: { sans: ['var(--font-sans)', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
} satisfies Config;
