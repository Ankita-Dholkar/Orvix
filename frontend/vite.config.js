import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import { mkdir, copyFile } from "node:fs/promises";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const headers = { "Cross-Origin-Opener-Policy": "same-origin-allow-popups" };

export default defineConfig({
  server: { headers },
  preview: { headers },
  cacheDir: "node_modules/.vite-frontend",
  plugins: [
    react(),
    tailwindcss(),
    {
      // Render serves direct visits and OAuth returns before React Router runs.
      name: "static-route-entries",
      apply: "build",
      async writeBundle({ dir }) {
        const routes = ["login", "agents", "agents/new", "integrations", "pricing"];
        await Promise.all(routes.map(async route => {
          const folder = path.join(dir, route);
          await mkdir(folder, { recursive: true });
          await copyFile(path.join(dir, "index.html"), path.join(folder, "index.html"));
        }));
      },
    },
  ],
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
