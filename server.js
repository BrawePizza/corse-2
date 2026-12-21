import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const routes = new Map([
  ["/", "index.html"],
  ["/index.html", "index.html"],
  ["/styles.css", "styles.css"],
  ["/src/app.js", "src/app.js"],
  ["/src/crypto.js", "src/crypto.js"],
  ["/src/storage.js", "src/storage.js"],
  ["/src/validation.js", "src/validation.js"],
  ["/vendor/openpgp.min.mjs", "node_modules/openpgp/dist/openpgp.min.mjs"],
]);
const contentTypes = new Map([
  [".css", "text/css; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".mjs", "text/javascript; charset=utf-8"],
]);
const port = Number(process.env.PORT || 4173);

const server = createServer(async (request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end("Method not allowed");
    return;
  }

  const pathname = new URL(request.url, `http://${request.headers.host || "localhost"}`).pathname;
  const relativePath = routes.get(pathname);
  if (!relativePath) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
    return;
  }

  try {
    const content = await readFile(path.join(root, relativePath));
    response.writeHead(200, {
      "Cache-Control": "no-store",
      "Content-Length": content.byteLength,
      "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'",
      "Content-Type": contentTypes.get(path.extname(relativePath)) || "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    });
    response.end(request.method === "HEAD" ? undefined : content);
  } catch (error) {
    if (error.code === "ENOENT" && pathname === "/vendor/openpgp.min.mjs") {
      response.writeHead(503, { "Content-Type": "text/plain; charset=utf-8" }).end("OpenPGP.js dependency is not installed");
      return;
    }

    console.error("Unable to serve project file.", error.message);
    response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" }).end("Unable to serve project file");
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Криптоателье доступно по адресу http://127.0.0.1:${port}`);
});
