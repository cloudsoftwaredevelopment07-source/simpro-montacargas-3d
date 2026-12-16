/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        industrial: {
          bg: '#090E1A',
          panel: '#111827',
          border: '#1F2937',
          yellow: '#F59E0B',
          emerald: '#10B981',
          danger: '#EF4444',
        },
      },
    },
  },
  plugins: [],
};
