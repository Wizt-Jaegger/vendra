import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: "./",
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      workbox: {
        clientsClaim: true,
        skipWaiting: true,
      },
      manifest: {
        name: "Vendra — Punto de Venta",
        short_name: "Vendra",
        description: "Punto de venta y administración de inventario de marca blanca",
        theme_color: "#1e1f29",
        background_color: "#1e1f29",
        display: "standalone",
      },
    }),
  ],
});
