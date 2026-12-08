// A small static file server for the export in `out/`. `pnpm preview` and the e2e server share it.
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { extname, join, normalize, sep } from "node:path";

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".map": "application/json; charset=utf-8",
};

/** The file a request path names under `root`, or null: a file, a folder's index or `<path>.html`. */
function findFile(root: string, requestPath: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(requestPath);
  } catch {
    return null;
  }
  const path = normalize(join(root, decoded));
  if (path !== root && !path.startsWith(root + sep)) return null;
  const candidates = [path, join(path, "index.html"), `${path}.html`];
  return candidates.find((file) => existsSync(file) && statSync(file).isFile()) ?? null;
}

/** The request path below `basePath` (`/` for the base itself), or null when it is outside it. */
function stripBasePath(pathname: string, basePath: string): string | null {
  if (basePath === "") return pathname;
  if (pathname === basePath) return "/";
  return pathname.startsWith(`${basePath}/`) ? pathname.slice(basePath.length) : null;
}

/**
 * An HTTP server that serves the export in `root`, answering an unknown path with its 404.html.
 * With a `basePath` (`/name`, no trailing slash) the export is served under it, as a host with
 * a repository sub-path does, and every path outside it is a 404.
 */
export function createStaticServer(root: string, basePath = ""): Server {
  return createServer((request, response) => {
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }
    const { pathname } = new URL(request.url ?? "/", "http://localhost");
    const below = stripBasePath(pathname, basePath);
    const file = below === null ? null : findFile(root, below);
    const served = file ?? findFile(root, "/404.html");
    if (served === null) {
      response.writeHead(404, { "Content-Type": CONTENT_TYPES[".txt"] }).end("Not found");
      return;
    }
    response.writeHead(file === null ? 404 : 200, {
      "Content-Type": CONTENT_TYPES[extname(served)] ?? "application/octet-stream",
    });
    response.end(request.method === "HEAD" ? undefined : readFileSync(served));
  });
}
