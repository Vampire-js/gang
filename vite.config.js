import { defineConfig } from "vite";
import { attachLobby } from "./server/lobby.js";

export default defineConfig({
  plugins: [{
    name: "multiplayer-lobby",
    configureServer: attachLobby,
    configurePreviewServer: attachLobby,
  }],
  optimizeDeps: {
    rolldownOptions: {
      output: { minify: true },
      plugins: [{
        name: "compact-phaser",
        generateBundle(_, bundle) {
          // Vite inlines the map, and generates a fallback if it's missing.
          const map = bundle["phaser.js.map"];
          if (map) map.source = JSON.stringify({ version: 3, sources: [], names: [], mappings: "" });
        },
      }],
    },
  },
  server: {
  host: true,
  allowedHosts: true,
  }
});
