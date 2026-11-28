/** @type {import('tailwindcss').Config} */
export default {
  content: ['./popup.html', './exam.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          900: '#0F172A',
          800: '#1E293B',
          700: '#1E3A8A',
        },
        royal: {
          600: '#2563EB',
          700: '#1D4ED8',
        },
        cyanAccent: {
          500: '#06B6D4',
          600: '#0891B2',
        },
      },
    },
  },
  plugins: [],
};
