import { defineConfig } from "vite";
import { attachLobby } from "./server/lobby.js";

export default defineConfig({
  plugins: [{
    name: "multiplayer-lobby",
    configureServer: attachLobby,
    configurePreviewServer: attachLobby,
  }],
});
