import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

declare const process: { env: Record<string, string | undefined> };
const api = { "/api": { target: "http://127.0.0.1:" + (process.env.NEXUS_API_PORT ?? "8000"), changeOrigin: true } };

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "NEXUS LIFE OS",
        short_name: "NEXUS",
        description: "Il tuo sistema operativo personale",
        lang: "it",
        theme_color: "#0f0f10",
        background_color: "#0f0f10",
        display: "standalone",
        id: "/",
        start_url: "/today",
        orientation: "portrait",
        icons: [
          { src: "pwa-192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
        ],
      },
      workbox: { importScripts: ["push-sw.js"], navigateFallbackDenylist: [/^\/api/] },
    }),
  ],
  // host: true = raggiungibile dalla LAN (iPhone). Il proxy evita problemi di CORS.
  server: { host: true, port: 5173, proxy: api },
  preview: { host: true, port: 4173, proxy: api },
});
