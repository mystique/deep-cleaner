import { defineConfig } from "vite";

const host = process.env.TAURI_DEV_HOST;
const isTauriBuild = process.env.TAURI_ENV_PLATFORM != null;

export default defineConfig({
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
