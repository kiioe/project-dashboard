/** @type {import('tailwindcss').Config} */
// Tailwind 3, built into the app by Vite (replaces the CDN script that was in index.html).
// Same version line the CDN served, so the look is unchanged. Moving to Tailwind 4 is a separate item.
module.exports = {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: { extend: {} },
  plugins: [],
}
