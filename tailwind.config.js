/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0fdf4',
          100: '#dcfce7',
          500: '#22c55e',
          600: '#16a34a',
          700: '#15803d',
        },
        linkedin: {
          blue: '#0a66c2',
          hover: '#004182',
          bg: '#f3f2ef',
          darkBg: '#1b1f23',
        },
        x: {
          black: '#000000',
          dark: '#16181c',
          blue: '#1d9bf0',
        },
        paper: {
          yellow: '#fefce8',
          line: '#e2e8f0',
          ink: '#1e293b',
          border: '#fde047',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
        hand: ['Caveat', 'cursive'],
        serif: ['Merriweather', 'serif'],
      }
    },
  },
  plugins: [],
}
