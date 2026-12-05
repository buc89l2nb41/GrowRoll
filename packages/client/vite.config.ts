import { defineConfig } from "vite";

export default defineConfig({
  server: {
    port: 5173,
    // Fail instead of quietly moving to 5174 when another copy (e.g. the garden version) has the port.
    strictPort: true,
  },
  build: {
    target: "es2022",
    outDir: "dist",
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ["three"],
        },
      },
    },
  },
});
