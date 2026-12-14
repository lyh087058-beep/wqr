/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        'wqr-orange': '#FF7A00',
        'wqr-orange-hover': '#E06B00',
        'wqr-blue': '#4FC3F7',
        'wqr-bg': '#0A0E14',
        'wqr-surface': '#131A24',
        'wqr-text': '#F5F7FA',
        'wqr-muted': '#8B95A5',
      },
    },
  },
  plugins: [],
};
