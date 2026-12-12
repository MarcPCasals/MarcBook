// Servidor de mostra per als emuladors de firebase.demo.json.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { fileURLToPath } from "node:url";

import previewPush from "./functions/preview.js";
const publicKey = previewPush.startPreviewPush();
const folder = fileURLToPath(new URL(".", import.meta.url));
const sdk = process.env.FORUM_FIREBASE_SDK;
const mime = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
  ".webp": "image/webp",
};
const pages = new Set([
  "index.html",
  "forum.css",
  "app.js",
  "store.js",
  "agora.webp",
  "push.js",
  "avisos-sw.js",
  "manifest.webmanifest",
  "agora-192.png",
  "agora-512.png",
]);
createServer(async (req, res) => {
  const path = new URL(req.url, "http://127.0.0.1").pathname;
  if (path === "/Altres/forum/push-key") {
    try {
      const key = await publicKey();
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(key));
    } catch {
      res.writeHead(503, { "Content-Type": "application/json" });
      res.end("{}");
    }
    return;
  }
  const name = path.slice("/Altres/forum/".length) || "index.html";
  let file;
  if (path.startsWith("/Altres/forum/") && pages.has(name))
    file = resolve(folder, name);
  else if (sdk && /^\/sdk\/firebase-(app|auth|firestore)\.js$/.test(path))
    file = resolve(sdk, path.slice(5));
  else if (path === "/") {
    res.writeHead(302, { location: "/Altres/forum/" });
    res.end();
    return;
  }
  if (!file) {
    res.writeHead(404);
    res.end();
    return;
  }
  try {
    let data = await readFile(file);
    if (sdk && file.endsWith(".js"))
      data = data
        .toString()
        .replaceAll("https://www.gstatic.com/firebasejs/12.13.0/", "/sdk/");
    res.writeHead(200, {
      "Content-Type": mime[extname(file)],
      "Cache-Control": "no-store",
    });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
}).listen(5039, "127.0.0.1", () =>
  console.log("Fòrum de mostra: http://127.0.0.1:5039/Altres/forum/"),
);
