import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const api_url = (env.VITE_API_URL || "http://127.0.0.1:5000").replace(/\/$/, "");
  const proxy_target = api_url.endsWith("/api") ? api_url.slice(0, -4) : api_url;

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      proxy: {
        "/api": {
          target: proxy_target,
          changeOrigin: true,
          secure: false,
          configure: (proxy) => {
            proxy.on("error", (err, _req, res) => {
              if (res && !res.headersSent) {
                res.writeHead(502, { "Content-Type": "application/json" });
              }
              if (res && !res.writableEnded) {
                res.end(JSON.stringify({ message: "Backend unavailable. Make sure the API server is running on port 5000." }));
              }
              console.error("[vite-proxy]", err.message);
            });
          },
        },
      },
    },
  };
});
