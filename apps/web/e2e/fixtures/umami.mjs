// A stand-in for our Umami (the site's server reaches it through UMAMI_URL). It serves the real tracker, saved from the live service as
// umami-script.js, and keeps what it receives: GET /__log lists the posts (headers and JSON body), DELETE /__log forgets them.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";

const script = readFileSync(new URL("./umami-script.js", import.meta.url));
const received = [];

createServer((request, response) => {
  const { pathname } = new URL(request.url, "http://x");
  if (pathname === "/script.js") return response.writeHead(200, { "content-type": "application/javascript" }).end(script);
  if (pathname === "/__log") {
    if (request.method === "DELETE") received.length = 0;
    return response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(received));
  }
  if (pathname === "/api/send" && request.method === "POST") {
    let body = "";
    request.on("data", (chunk) => (body += chunk));
    request.on("end", () => {
      received.push({ headers: request.headers, body: JSON.parse(body) });
      response.writeHead(200, { "content-type": "application/json", "x-umami-cache": "c1" }).end(JSON.stringify({ cache: "c1", sessionId: "s", visitId: "v" }));
    });
    return;
  }
  response.writeHead(404).end();
}).listen(Number(process.argv[2]), "127.0.0.1");
