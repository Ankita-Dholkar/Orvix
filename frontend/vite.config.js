import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const headers = { "Cross-Origin-Opener-Policy": "same-origin-allow-popups" };

export default defineConfig({
  server: { headers },
  preview: { headers },
  cacheDir: "node_modules/.vite-frontend",
  plugins: [react(), tailwindcss()],
  // Tailwind runs through Vite. Avoid inheriting a parent PostCSS config.
  css: {
    postcss: { plugins: [] },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
