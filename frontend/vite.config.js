import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const api_url = (env.VITE_API_URL || "http://localhost:5000").replace(/\/$/, "");
  const proxy_target = api_url.endsWith("/api") ? api_url.slice(0, -4) : api_url;

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      proxy: {
        "/api": { target: proxy_target, changeOrigin: true },
      },
    },
  };
});
