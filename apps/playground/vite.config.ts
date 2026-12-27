import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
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
  server: {
    port: 5173,
    host: "127.0.0.1",
  },
});
