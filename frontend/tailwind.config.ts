import type { Config } from "tailwindcss";

// Soft 3D pastel ("clay") design system. Colours are plain hex tokens; the
// depth effects (layered shadows, inner highlights, gradients) live in the
// .clay* classes in app/globals.css so they are defined once.
const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#342D37",          // charcoal - ALL text on pastel surfaces
        "ink-soft": "#5E5563",   // secondary text
        surface: "#FFFCF6",      // warm ivory
        canvas: "#F0EFFA",       // pale page background
        blush: { DEFAULT: "#F3A1CA", deep: "#E98AB9" },
        lilac: "#DCC8F5",
        mint: "#B9EAD8",
        powder: "#B9DDF5",
        butter: "#F8E6A5",
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans Variable"', "ui-sans-serif", "system-ui", "sans-serif"],
      },
      borderRadius: { card: "28px", panel: "36px" },
      boxShadow: {
        clay: "var(--shadow-clay)",
        "clay-sm": "var(--shadow-clay-sm)",
        inset: "var(--shadow-inset)",
      },
    },
  },
  plugins: [],
};

export default config;
