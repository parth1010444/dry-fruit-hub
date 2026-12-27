import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: { colors: { cream: "#f7f4ed", ink: "#252b20", forest: "#314d3a", sage: "#e7eadf", gold: "#b88c4e" }, fontFamily: { sans: ["Arial", "sans-serif"] } } },
  plugins: [],
};
export default config;
