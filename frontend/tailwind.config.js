/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        mono: ["'JetBrains Mono'", "monospace"],
        display: ["'Space Grotesk'", "sans-serif"],
      },
      colors: {
        void: "#080b0f",
        panel: "#0d1117",
        surface: "#161b22",
        border: "#21262d",
        accent: "#00ff9d",
        warn: "#f7b731",
        danger: "#ff4757",
        muted: "#7d8590",
        text: "#e6edf3",
      },
      animation: {
        "pulse-slow": "pulse 3s ease-in-out infinite",
        scanline: "scanline 8s linear infinite",
      },
      keyframes: {
        scanline: {
          "0%": { transform: "translateY(-100%)" },
          "100%": { transform: "translateY(100vh)" },
        },
      },
    },
  },
  plugins: [],
};
