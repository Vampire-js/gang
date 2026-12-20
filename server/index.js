import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import sirv from "sirv";
import { attachLobby } from "./lobby.js";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const httpServer = createServer(sirv(dist, { etag: true }));
attachLobby({ httpServer });

const port = Number(process.env.PORT ?? 8080);
httpServer.listen(port, "0.0.0.0", () => {
  console.log(`gang listening on port ${httpServer.address().port}`);
});
