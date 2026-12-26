import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: "#07080B",
        panel: "#0D1016",
        surface: "#121620",
        elevated: "#181D29",
        accent: {
          DEFAULT: "#4DA3FF",
          cyan: "#2DD4BF",
          amber: "#F59E0B",
          purple: "#A78BFA",
          danger: "#F87171",
        },
      },
      fontFamily: {
        sans: ["Inter", "Segoe UI", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "Cascadia Code", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        glow: "0 0 28px -8px rgba(77, 163, 255, 0.45)",
        "glow-cyan": "0 0 28px -8px rgba(45, 212, 191, 0.45)",
      },
    },
  },
  plugins: [],
};

export default config;
