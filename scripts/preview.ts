// Serves the export in `out/` on this checkout's PORT, under `BASE_PATH` when set. Run through `pnpm preview` after `pnpm build`.
import { resolve } from "node:path";
import { loadConfigOrExit } from "./load-config.ts";
import { createStaticServer } from "./static-server.ts";

const { port, basePath } = loadConfigOrExit();
createStaticServer(resolve("out"), basePath).listen(port, () => {
  console.log(`Serving out/ at http://localhost:${port}${basePath}/`);
});
