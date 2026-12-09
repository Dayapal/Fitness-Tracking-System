import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const workspaceDirectory = fileURLToPath(new URL("../", import.meta.url));

export default defineConfig(({ mode }) => {
  const { API_PORT = "3001" } = loadEnv(mode, workspaceDirectory, "API_");

  return {
    plugins: [react(), tailwindcss()],
    optimizeDeps: {
      // Discover dependencies behind lazy routes before an authenticated page can reload.
      include: [
        "@radix-ui/react-dialog",
        "@repmetrics/shared > zod",
        "@tanstack/react-query",
        "chart.js",
        "react-chartjs-2",
        "react-hook-form",
        "zustand",
        "zustand/vanilla",
      ],
    },
    server: {
      host: "127.0.0.1",
      port: 5178,
      strictPort: true,
      proxy: { "/api": `http://127.0.0.1:${API_PORT}` },
    },
  };
});
