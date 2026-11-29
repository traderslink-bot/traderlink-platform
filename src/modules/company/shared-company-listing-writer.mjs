import { chmodSync, lstatSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, isAbsolute } from "node:path";

export async function startSharedListingWriter(path, store) {
  if (!isAbsolute(path)) throw Error("Listing socket must have an absolute path");
  const directory = lstatSync(dirname(path));
  if (!directory.isDirectory() || directory.uid !== process.getuid() || (directory.mode & 0o777) !== 0o700) {
    throw Error("Listing socket requires a private runtime directory");
  }
  const server = createServer(async (request, response) => {
    const reply = (code, body = {}) => {
      response.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      response.end(JSON.stringify(body));
    };
    if (request.method !== "POST" || !["/publish", "/official-action"].includes(request.url)) return reply(404);
    if (request.headers["content-type"] !== "application/json") return reply(415);
    try {
      let size = 0;
      const buffers = [];
      for await (const chunk of request.iterator({ destroyOnReturn: false })) {
        size += chunk.length;
        if (size > 8_000_000) {
          response.setHeader("Connection", "close");
          return reply(413);
        }
        buffers.push(chunk);
      }
      const payload = JSON.parse(Buffer.concat(buffers).toString("utf8"));
      const changed = request.url === "/publish" ? store.publish(payload.snapshot, payload.upload, payload.arcaEtfs) :
        store.recordOfficialAction(payload);
      return reply(200, { changed });
    } catch {
      return reply(422);
    }
  });
  server.requestTimeout = 15_000;
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(path, () => { server.off("error", reject); resolve(); });
  });
  chmodSync(path, 0o600);
  return server;
}
