import type { Config } from "tailwindcss";

/**
 * CFRSI brand palette, sampled from the official banner.
 *  brand    primary blue (logo / "30" mark): actions, links, focus, active navigation
 *  emerald  CFRSI green: success, progress, "done" states. Remapped so every emerald-* class site-wide uses it
 *  navy     deep navy of the wordmark: dark surfaces and headings
 *  cfrsi.*  supporting accents from the banner: indigo bar, peach and mint squares, sky
 */
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: {
    colors: {
      ink: "#111827", muted: "#64748b", canvas: "#f7f8fa",
      brand: { DEFAULT: "#1679bb", 50: "#f3f7fa", 100: "#e5eff6", 200: "#c4ddee", 300: "#98c4e1", 400: "#5da5d5", 500: "#2c92d5", 600: "#1679bb", 700: "#126196", 800: "#0e4d78", 900: "#0b3c5d", 950: "#082c43" },
      emerald: { DEFAULT: "#278b43", 50: "#f4f9f5", 100: "#e7f3eb", 200: "#cae8d2", 300: "#a3d7b1", 400: "#6ec486", 500: "#3fb360", 600: "#278b43", 700: "#1f6f36", 800: "#19592b", 900: "#144622", 950: "#0e3218" },
      navy: "#14203f",
      cfrsi: { blue: "#1679bb", indigo: "#5260ab", green: "#278b43", peach: "#f1ce98", mint: "#82cdab", sky: "#5aa3ce", navy: "#14203f" },
    },
    boxShadow: { soft: "0 8px 30px rgba(15,23,42,.06)" }
  }},
  plugins: []
};
export default config;
