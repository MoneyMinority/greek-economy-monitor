import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { dataSummary } from "./data-summary.ts";

// `npm run build`        -> dist/ for hosting under BASE_PATH (default /greek-economy/)
// `npm run build:single` -> dist-single/index.html, one file that opens with a double click
export default defineConfig(({ mode, command, isPreview }) => {
  const single = mode === "single";
  return {
    base: single ? "./" : command === "serve" && !isPreview ? "/" : (process.env.BASE_PATH ?? "/greek-economy/"),
    plugins: [dataSummary(fileURLToPath(new URL("../data", import.meta.url))), react(), tailwindcss(), ...(single ? [viteSingleFile()] : [])],
    resolve: { alias: { "@data": fileURLToPath(new URL("../data/processed", import.meta.url)) } },
    server: { fs: { allow: [".."] } },
    build: { outDir: single ? "dist-single" : "dist", chunkSizeWarningLimit: 1500, assetsInlineLimit: single ? 1e8 : 4096 },
  };
});
