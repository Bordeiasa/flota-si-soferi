/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#070D1A',
          900: '#0F172A',
          850: '#131E35',
          800: '#18243D',
          700: '#1E293B',
          600: '#334155',
          500: '#475569',
        },
        brand: {
          DEFAULT: '#F97316',
          light: '#FB923C',
          dark: '#EA580C',
        },
      },
      boxShadow: {
        card: '0 18px 40px -22px rgba(0,0,0,0.75)',
        glow: '0 0 0 1px rgba(249,115,22,0.35), 0 18px 38px -16px rgba(249,115,22,0.35)',
      },
    },
  },
  plugins: [],
};
