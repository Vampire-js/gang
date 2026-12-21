import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
import { attachLobby } from "./server/lobby.js";

export default defineConfig({
  build: {
    rolldownOptions: {
      input: ["index.html", "intro.html"],
    },
  },
  plugins: [{
    name: "intro-overlay",
    transformIndexHtml: {
      order: "pre",
      handler(html, context) {
        const isIntro = context.path === "/intro.html";
        if (!isIntro && context.path !== "/index.html" && context.path !== "/") return;
        // Keep the game in the same document so the soundtrack never restarts.
        const read = file => readFileSync(new URL(file, import.meta.url), "utf8");
        const game = isIntro ? read("./index.html") : html;
        const intro = isIntro ? html : read("./intro.html");
        return game.replace("<body>", () => `<body>\n${intro}`);
      },
    },
  }, {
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
