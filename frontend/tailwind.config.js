/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Deep charcoal base
        ink: {
          950: "#0c0e0d",
          900: "#121513",
          850: "#171b18",
          800: "#1d2220",
          700: "#2a302c",
          600: "#3a423d",
        },
        // Restrained green accent
        accent: {
          300: "#7fd6a4",
          400: "#4ecb8a",
          500: "#2fbf74",
          600: "#24a362",
          700: "#1d854f",
        },
        // Soft neutral text
        mist: {
          100: "#eef2ef",
          300: "#c3ccc6",
          400: "#9aa69e",
          500: "#72807a",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "Consolas", "monospace"],
      },
      fontSize: {
        // typography scale
        "2xs": ["0.6875rem", { lineHeight: "1rem" }],
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1.125rem",
      },
      transitionDuration: {
        fast: "120ms",
        base: "200ms",
      },
      keyframes: {
        "fade-in": { from: { opacity: 0 }, to: { opacity: 1 } },
        "slide-up": {
          from: { opacity: 0, transform: "translateY(8px)" },
          to: { opacity: 1, transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-in": "fade-in 200ms ease-out",
        "slide-up": "slide-up 240ms ease-out",
      },
    },
  },
  plugins: [],
};
