/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0B0F19',
        surface: '#151C2C',
        raised: '#1C2538',
        line: '#2A364F',
        muted: '#94A3B8',
        lime: '#A3E635',
      },
      fontFamily: {
        display: ['Chivo', 'system-ui', 'sans-serif'],
        body: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
