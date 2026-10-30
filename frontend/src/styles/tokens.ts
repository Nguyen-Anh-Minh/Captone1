/**
 * Design Tokens matching Smart Career Reference Artifacts:
 * - Brand Navy Header & Hero: #162E6B (Deep Royal Navy) / #1B3676 / #0F204E
 * - Primary Action Blue: #1D4ED8 / #2563EB
 * - Canvas Background: #F4F6FB (Clean light background)
 * - Surface / Card: #FFFFFF
 * - Text: #0F172A (Deep Slate), Muted: #64748B
 * - Match Badges: #DCFCE7 bg, #15803D text, #86EFAC border (e.g. 92% Match)
 */

export const tokens = {
  colors: {
    navy: {
      900: '#0F204E',
      800: '#162E6B',
      700: '#1B3676',
      600: '#234494',
    },
    background: '#F4F6FB',
    surface: '#FFFFFF',
    text: {
      main: '#0F172A',
      muted: '#64748B',
      light: '#94A3B8',
      inverse: '#FFFFFF',
    },
    border: '#E2E8F0',
    primary: {
      default: '#162E6B',
      hover: '#0F204E',
      blue: '#2563EB',
      light: '#EFF6FF',
    },
    match: {
      high: {
        text: '#15803D',
        bg: '#DCFCE7',
        border: '#86EFAC',
        label: 'Phù hợp cao',
      },
      mid: {
        text: '#B45309',
        bg: '#FEF3C7',
        border: '#FCD34D',
        label: 'Phù hợp vừa',
      },
      low: {
        text: '#B91C1C',
        bg: '#FEE2E2',
        border: '#FCA5A5',
        label: 'Cần trau dồi',
      },
    },
  },
  radius: {
    control: '8px',
    pill: '9999px',
    card: '14px',
  },
} as const;
