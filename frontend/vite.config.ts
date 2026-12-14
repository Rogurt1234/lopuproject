import { defineConfig, loadEnv, type ProxyOptions } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { buildPortal } from "./scripts/build-portal.mjs";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const target =
    process.env.VITE_API_PROXY_TARGET ||
    env.VITE_API_PROXY_TARGET ||
    "http://127.0.0.1:3001";
  const apiProxy: ProxyOptions = {
    target,
    changeOrigin: false,
    configure(proxy) {
      proxy.on("error", (_error, _request, response) => {
        if (
          !("writeHead" in response) ||
          response.headersSent ||
          response.writableEnded
        )
          return;
        response.writeHead(502, {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        });
        response.end(
          JSON.stringify({
            error: {
              code: "BACKEND_UNREACHABLE",
              message: "Backend ei vasta – käivita npm run dev:all",
            },
          }),
        );
      });
    },
  };
  return {
    plugins: [
      react(),
      {
        // The captive portal is not part of the app: one self-contained page next to it (scripts/build-portal.mjs).
        name: "hommik-captive-portal",
        apply: "build",
        async writeBundle(options) {
          await buildPortal(process.cwd(), options.dir ?? "dist");
        },
      },
    ],
    // One copy of React and TanStack Query, even if the API client is ever linked instead of copied.
    resolve: {
      dedupe: ["react", "react-dom", "@tanstack/react-query"],
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    // The manifest lets scripts/bundle-report.mjs measure each entry's initial JavaScript.
    build: { manifest: true },
    server: {
      port: 5173,
      strictPort: true,
      proxy: { "/api": apiProxy, "/health": apiProxy },
    },
    preview: {
      port: 5173,
      strictPort: true,
      proxy: { "/api": apiProxy, "/health": apiProxy },
    },
  };
});
