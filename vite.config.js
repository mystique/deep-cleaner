import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

const host = process.env.TAURI_DEV_HOST;
const isTauriBuild = process.env.TAURI_ENV_PLATFORM != null;

export default defineConfig({
  plugins: [tailwindcss()],
  base: isTauriBuild ? "./" : "/",
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421
        }
      : undefined
  }
});
