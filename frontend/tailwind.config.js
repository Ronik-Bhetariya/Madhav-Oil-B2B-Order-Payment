/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#eef3fb',
          100: '#d5e2f5',
          200: '#abc6eb',
          300: '#7aa3db',
          400: '#4a7fc8',
          500: '#1e5bb0',
          600: '#0b3a82',
          700: '#092e68',
          800: '#072454',
          900: '#051a3d',
          950: '#031028',
        },
        brand: {
          orange: '#F36F21',
          'orange-dark': '#D4550A',
          blue: '#0B3A82',
          'blue-dark': '#072454',
        },
      },
      fontFamily: {
        sans: ['Source Sans 3', 'Segoe UI', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(5, 26, 61, 0.06), 0 8px 24px rgba(5, 26, 61, 0.06)',
      },
    },
  },
  plugins: [],
};
