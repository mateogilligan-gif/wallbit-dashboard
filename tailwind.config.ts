import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        // Wallbit brand palette (from markets.wallbit.io)
        wb: {
          bg: "#0a0a0a",
          surface: "#111111",
          border: "#1c1c1c",
          "border-light": "#2a2a2a",
          blue: "#0b99ff",
          "blue-dim": "#0b99ff22",
          text: "#f4f4f5",
          muted: "#71717a",
          green: "#22c55e",
          "green-dim": "#22c55e22",
          red: "#f43f5e",
          "red-dim": "#f43f5e22",
          amber: "#f59e0b",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
      },
    },
  },
  plugins: [],
};

export default config;
