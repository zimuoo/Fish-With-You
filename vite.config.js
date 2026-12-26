import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  clearScreen: false,
  build: {
    target: "safari15",
  },
  server: {
    port: 5173,
    strictPort: true,
  },
});
