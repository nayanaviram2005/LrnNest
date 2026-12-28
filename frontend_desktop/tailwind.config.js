import plugin from 'tailwindcss/plugin';

/** @type {import('tailwindcss').Config} */
// LrnNest pixel theme: plum ink, violet action colour, square corners, hard shadows.
// Colour names are remapped here so every existing screen picks the theme up.
const ink = '#221a3a';
const violet = {
  50: '#f1eeff', 100: '#e4dfff', 200: '#cbc2ff', 300: '#ab9cff', 400: '#8a74f5',
  500: '#6f57ea', 600: '#5b43d6', 700: '#4932b4', 800: '#3a2890', 900: '#2d2070',
};
// Greys come from CSS variables (see index.css) so dark mode can flip them.
const plum = Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900]
  .map((n) => [n, `rgb(var(--g${n}) / <alpha-value>)`]));

// In dark mode, pale tinted boxes become deep ones and their dark text turns light.
const nightTints = plugin(({ addBase, theme }) => {
  const mix = (color, share) => `color-mix(in srgb, ${color} ${share}%, var(--surface))`;
  ['primary', 'blue', 'indigo', 'purple', 'pink', 'red', 'green', 'emerald', 'yellow', 'amber', 'orange', 'teal', 'cyan'].forEach((hue) => {
    const shade = (n) => theme(`colors.${hue}.${n}`);
    const bg = (n) => `.dark .bg-${hue}-${n}`;
    addBase({
      [bg(50)]: { backgroundColor: mix(shade(500), 16) },
      [bg(100)]: { backgroundColor: mix(shade(500), 28) },
      [`.dark .hover\\:bg-${hue}-50:hover`]: { backgroundColor: mix(shade(500), 22) },
      [`.dark .hover\\:bg-${hue}-100:hover`]: { backgroundColor: mix(shade(500), 34) },
      [`.dark .text-${hue}-600, .dark .text-${hue}-700, .dark .text-${hue}-800, .dark .text-${hue}-900`]: { color: shade(300) },
      [`.dark .text-${hue}-500`]: { color: shade(400) },
      [`.dark .border-${hue}-100, .dark .border-${hue}-200`]: { borderColor: mix(shade(500), 45) },
      [`.dark [class*="from-${hue}-50"], .dark [class*="from-${hue}-100"]`]: { backgroundImage: 'none', backgroundColor: mix(shade(500), 16) },
    });
  });
});
const block = (n) => `${n}px ${n}px 0 0 var(--shadow)`;

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    borderRadius: Object.fromEntries(['none', 'sm', 'DEFAULT', 'md', 'lg', 'xl', '2xl', '3xl', 'full'].map((k) => [k, '0'])),
    boxShadow: {
      sm: block(2), DEFAULT: block(3), md: block(4), lg: block(5), xl: block(6), '2xl': block(8),
      inner: 'inset 0 3px 0 0 var(--shadow)', none: 'none',
    },
    extend: {
      borderWidth: { DEFAULT: '2px' },
      fontFamily: {
        sans: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
        pixel: ['"Pixelify Sans"', 'system-ui', 'sans-serif'],
        tag: ['Silkscreen', 'monospace'],
      },
      colors: {
        white: '#fffdf8',
        gray: plum, neutral: plum,
        purple: violet, pink: violet,
        primary: violet, blue: violet, indigo: violet,
        ink,
        mango: '#ffc145', mint: '#39c98a', coral: '#ff6f61', sky2: '#62c6f2',
      },
    },
  },
  plugins: [nightTints],
}
