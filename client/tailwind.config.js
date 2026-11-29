/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        primary: {
          DEFAULT: '#065F46',
          light: '#059669',
          dark: '#064E3B',
        },
        secondary: {
          bg: '#F0FDF4',
        },
        card: {
          bg: '#F9FAFB',
        },
        error: '#DC2626',
        warning: '#F59E0B',
        success: '#059669',
      },
    },
  },
  plugins: [],
};
