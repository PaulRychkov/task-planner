const scaled = (px) => `calc(${px}px * var(--fs, 1))`
const scaledVar = (name) => `calc(var(${name}) * var(--fs, 1))`

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  future: { hoverOnlyWhenSupported: true },
  theme: {
    extend: {
      colors: {
        ink: '#1E293B',
        ink2: '#475569',
        muted: '#64748B',
        canvas: '#F8FAFC',
        surface: '#FFFFFF',
        accent: '#007D9C',
        bright: '#00ADD8',
        light: '#5DC9E2',
        tint: '#E6F7FB',
        'tint-press': '#DBF4FA',
        hairline: '#E2E8F0',
        fill: '#F1F5F9',
        danger: '#EF4444',
        success: '#10B981',
        primary: '#00ADD8',
        'primary-dark': '#007D9C',
        'primary-light': '#5DC9E2',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      fontSize: {
        caption: [scaled(12), '1.34'],
        secondary: [scaledVar('--text-secondary'), '1.45'],
        body: [scaledVar('--text-body'), '1.5'],
        section: [scaled(16), '1.5'],
        title: [scaled(20), '1.4'],
        big: [scaled(28), '1.29'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(30,41,59,.10), 0 0 1px rgba(30,41,59,.10)',
        float: '0 1px 2px rgba(30,41,59,.06), 0 8px 24px rgba(30,41,59,.12)',
      },
      minHeight: {
        control: '48px',
        'control-md': '36px',
      },
      keyframes: {
        'sheet-in': { from: { transform: 'translateY(24px)', opacity: '0' }, to: { transform: 'none', opacity: '1' } },
        'panel-in': { from: { transform: 'translateX(24px)', opacity: '0' }, to: { transform: 'none', opacity: '1' } },
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
      },
      animation: {
        'sheet-in': 'sheet-in 300ms cubic-bezier(0.2,0,0,1)',
        'panel-in': 'panel-in 300ms cubic-bezier(0.2,0,0,1)',
        'fade-in': 'fade-in 150ms cubic-bezier(0.2,0,0,1)',
      },
    },
  },
  plugins: [],
}
