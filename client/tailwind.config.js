// Color values live in src/styles/index.css as CSS variables. Tailwind's default palette is
// deliberately not included, so only MedAssist design tokens can be used.
const TOKENS = [
  'primary',
  'primary-container',
  'primary-fixed',
  'primary-fixed-dim',
  'secondary',
  'secondary-container',
  'secondary-fixed',
  'secondary-fixed-dim',
  'tertiary',
  'tertiary-container',
  'tertiary-fixed',
  'tertiary-fixed-dim',
  'error',
  'error-container',
  'surface',
  'surface-bright',
  'surface-container',
  'surface-container-high',
  'surface-container-highest',
  'surface-container-low',
  'surface-container-lowest',
  'surface-dim',
  'surface-tint',
  'surface-variant',
  'inverse-on-surface',
  'inverse-primary',
  'inverse-surface',
  'outline',
  'outline-variant',
  'on-background',
  'on-error',
  'on-error-container',
  'on-primary',
  'on-primary-container',
  'on-primary-fixed',
  'on-primary-fixed-variant',
  'on-secondary',
  'on-secondary-container',
  'on-secondary-fixed',
  'on-secondary-fixed-variant',
  'on-surface',
  'on-surface-variant',
  'on-tertiary',
  'on-tertiary-container',
  'on-tertiary-fixed',
  'on-tertiary-fixed-variant',
  'background',
];

const colors = Object.fromEntries(
  TOKENS.map((name) => [name, `rgb(var(--color-${name}) / <alpha-value>)`])
);

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    colors: { transparent: 'transparent', current: 'currentColor', ...colors },
    fontFamily: {
      sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
    },
    extend: {
      boxShadow: {
        card: '0 1px 2px 0 rgb(var(--color-on-surface) / 0.05)',
        raised: '0 4px 12px -2px rgb(var(--color-on-surface) / 0.10)',
        modal: '0 16px 40px -8px rgb(var(--color-on-surface) / 0.25)',
      },
    },
  },
  plugins: [],
};
