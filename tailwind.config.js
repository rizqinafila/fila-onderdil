/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        primary: {
          50: 'var(--color-primary-50)',
          700: 'var(--color-primary-700)',
          800: 'var(--color-primary-800)',
        },
        accent: {
          50: 'var(--color-accent-50)',
          600: 'var(--color-accent-600)',
          700: 'var(--color-accent-700)',
        },
        success: {
          50: 'var(--color-success-50)',
          700: 'var(--color-success-700)',
        },
        warning: {
          50: 'var(--color-warning-50)',
          700: 'var(--color-warning-700)',
        },
        danger: {
          50: 'var(--color-danger-50)',
          700: 'var(--color-danger-700)',
        },
        surface: 'var(--color-surface)',
        bg: 'var(--color-bg)',
        border: 'var(--color-border)',
        text: {
          DEFAULT: 'var(--color-text)',
          muted: 'var(--color-text-muted)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      borderRadius: {
        xl: '12px',
      },
      boxShadow: {
        soft: '0 2px 10px -2px rgba(17, 24, 39, 0.08), 0 1px 3px 0 rgba(17, 24, 39, 0.04)',
      },
    },
  },
  plugins: [],
};

