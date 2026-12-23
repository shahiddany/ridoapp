import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx}",
    "./src/data/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    fontWeight: {
      thin: "100",
      extralight: "200",
      light: "300",
      normal: "400",
      medium: "500",
      semibold: "600",
      bold: "700",
      extrabold: "800",
      black: "800",
    },
    extend: {
      colors: {
        background: "var(--bg)",
        foreground: "var(--ink)",
        rido: {
          a: "var(--a)",
          g: "var(--g)",
          gd: "var(--gd)",
          gx: "var(--gx)",
          mint: "var(--mint)",
          ink: "var(--ink)",
          mut: "var(--mut)",
          bg: "var(--bg)",
          line: "var(--line)",
          card: "var(--card)",
          gold: "var(--gold)",
          red: "var(--red)",
          seg: "var(--seg)",
          st1: "var(--st1)",
          st2: "var(--st2)",
        },
        brand: {
          DEFAULT: "var(--g)",
          hover: "var(--gd)",
          tint: "var(--mint)",
        },
        ink: {
          DEFAULT: "var(--ink)",
          secondary: "var(--mut)",
          muted: "var(--mut)",
        },
        accent: {
          DEFAULT: "#FFC93C",
          dark: "#8A4B00",
          tint: "#FFF0C2",
        },
        error: {
          DEFAULT: "#C62F3B",
          tint: "#FBE4E6",
        },
        info: {
          DEFAULT: "#0271A9",
          tint: "#DFF1FC",
        },
        role: {
          customer: "#0B6B4F",
          owner: "#0B6B4F",
          driver: "#0271A9",
          pickdrop: "#6D32D9",
          movers: "#B53C0B",
          intercity: "#0B7A71",
          staff: "#1D3B50",
          admin: "#17324A",
        },
        surface: {
          DEFAULT: "var(--card)",
          subtle: "var(--bg)",
          canvas: "var(--bg)",
          border: "var(--line)",
          borderDark: "var(--line)",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "system-ui", "sans-serif"],
        heading: ["var(--font-heading)", "Plus Jakarta Sans", "Inter", "sans-serif"],
        mono: ["var(--font-mono)", "JetBrains Mono", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;
