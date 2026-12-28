import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";

const promoHtml = path.resolve(__dirname, "promo.html");
const input: Record<string, string> = {
  main: path.resolve(__dirname, "index.html"),
};
if (fs.existsSync(promoHtml)) {
  input.promo = promoHtml;
}

export default defineConfig({
  base: process.env.VITE_BASE_PATH || "/",
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: "sq-palma/react",
        replacement: path.resolve(__dirname, "../../packages/sq-palma/src/react/index.ts"),
      },
      {
        find: "sq-palma/element",
        replacement: path.resolve(__dirname, "../../packages/sq-palma/src/register.ts"),
      },
      {
        find: "sq-palma/vue",
        replacement: path.resolve(__dirname, "../../packages/sq-palma/src/vue/index.ts"),
      },
      {
        find: "sq-palma/react-native",
        replacement: path.resolve(__dirname, "../../packages/sq-palma/src/react-native/index.ts"),
      },
      {
        find: "sq-palma",
        replacement: path.resolve(__dirname, "../../packages/sq-palma/src/index.ts"),
      },
    ],
  },
  build: {
    rollupOptions: {
      input,
    },
  },
  server: {
    port: 5173,
    host: "127.0.0.1",
  },
});
