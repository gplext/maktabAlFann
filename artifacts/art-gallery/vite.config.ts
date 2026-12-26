import { createServer, defineConfig, type Plugin } from "vite";
import { writeFile } from "node:fs/promises";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

// Local default: 5173. (PORT is also honoured, for hosted environments.)
const rawPort = process.env.PORT ?? "5173";
const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const basePath = process.env.BASE_PATH ?? "/";

/** After a build: saves the pages' own text in page-text.json for the server (see src/prerender.tsx). */
function pageText(): Plugin {
  const root = path.resolve(import.meta.dirname);
  return {
    name: "page-text",
    apply: "build",
    async closeBundle() {
      const server = await createServer({
        root, configFile: false, logLevel: "error", appType: "custom", plugins: [react()],
        resolve: { alias: { "@": path.join(root, "src") } }, server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true },
      });
      try {
        const { render } = await server.ssrLoadModule("/src/prerender.tsx") as { render: () => Record<string, string> };
        await writeFile(path.join(root, "dist/public/page-text.json"), JSON.stringify(render()));
      } catch (err) {
        // The site works without it, so a deploy never fails because of this.
        console.warn("page-text.json was not made:", err);
      } finally {
        await server.close();
      }
    },
  };
}

export default defineConfig({
  base: basePath,
  plugins: [react(), tailwindcss({ optimize: false }), pageText()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
    },
    dedupe: ["react", "react-dom"],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
    // The server reads it to send a page's own script early (api-server/src/lib/page-data.ts).
    manifest: true,
  },
  server: {
    port,
    strictPort: true,
    host: "0.0.0.0",
    allowedHosts: true,
    fs: { strict: true },
    // Proxy /api to the Express server so the frontend can use relative URLs
    // in dev exactly as it does in production behind a single origin.
    proxy: {
      "/api": {
        target: process.env.API_ORIGIN ?? "http://localhost:8080",
        changeOrigin: true,
      },
      "/pictures": { target: process.env.API_ORIGIN ?? "http://localhost:8080", changeOrigin: true },
    },
  },
  preview: {
    port,
    host: "0.0.0.0",
    allowedHosts: true,
  },
});
