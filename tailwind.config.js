/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class', // Enable class-based dark mode
  theme: {
    extend: {
      width: {
        '70': '280px', // Custom width for sidebar
      },
      margin: {
        '70': '280px', // Custom margin for main content
      },
    },
  },
  plugins: [],
}