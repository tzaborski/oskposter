#!/usr/bin/env node
// Serwer deweloperski: statyczne pliki, auto-build + live reload, eksport @2x.
// Użycie: npm run dev   →  http://localhost:4321
const http = require("http");
const fs = require("fs");
const path = require("path");
const RENDER = require.resolve("../lib/render");
const { ROOT } = require(RENDER);
// Generator ładowany na nowo po zmianie lib/render.js — bez restartu serwera.
const buildAll = (...a) => require(RENDER).buildAll(...a);
const { exportPost, exportVideo } = require("../lib/export");

const PORT = Number(process.env.PORT) || 4321;
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ttf": "font/ttf",
  ".woff2": "font/woff2",
  ".mp4": "video/mp4",
};

// ---------- live reload ----------
const clients = new Set();
function reloadAll() {
  for (const res of clients) res.write("data: reload\n\n");
}
// Nazwane zdarzenie (nie przeładowuje stron) — postęp renderu MP4.
function sendProgress(data) {
  for (const res of clients) res.write(`event: progress\ndata: ${JSON.stringify(data)}\n\n`);
}

function rebuild(reason) {
  try {
    buildAll();
    console.log(`↻ build (${reason})`);
    reloadAll();
  } catch (e) {
    console.error("✗ build:", e.message);
  }
}

let timer = null;
function watch(dir) {
  fs.watch(path.join(ROOT, dir), { recursive: true }, (_evt, file) => {
    if (!file) return;
    if (dir === "lib") delete require.cache[RENDER];
    // pomijamy pliki generowane, żeby nie zapętlić builda
    if (dir === "posts" && (file.endsWith("index.html") || file === "manifest.json")) return;
    clearTimeout(timer);
    timer = setTimeout(() => rebuild(`${dir}/${file}`), 80);
  });
}

// ---------- HTTP ----------
function send(res, code, body, type = "text/plain; charset=utf-8") {
  res.writeHead(code, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname === "/__events") {
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", Connection: "keep-alive" });
    res.write(": ok\n\n");
    clients.add(res);
    req.on("close", () => clients.delete(res));
    return;
  }

  if (url.pathname === "/api/posts") {
    const manifest = buildAll().map((p) => {
      const f = path.join(ROOT, p.export);
      const v = path.join(ROOT, "export", `${p.slug}.mp4`);
      const html = fs.readFileSync(path.join(ROOT, p.url), "utf8");
      return {
        ...p,
        exported: fs.existsSync(f) ? fs.statSync(f).mtimeMs : null,
        animated: html.includes("@keyframes") || html.includes("data-duration="),
        video: `export/${p.slug}.mp4`,
        videoExported: fs.existsSync(v) ? fs.statSync(v).mtimeMs : null,
      };
    });
    return send(res, 200, JSON.stringify(manifest), MIME[".json"]);
  }

  if (url.pathname === "/api/export" && req.method === "POST") {
    const slug = url.searchParams.get("slug") || "";
    const scale = Number(url.searchParams.get("scale")) || 2;
    if (!/^[a-z0-9-]+$/.test(slug)) return send(res, 400, "Zły slug");
    try {
      buildAll([slug]);
      if (url.searchParams.get("format") === "mp4") {
        const r = await exportVideo(slug, {
          fps: Number(url.searchParams.get("fps")) || 30,
          scale: Number(url.searchParams.get("scale")) || 1,
          format: url.searchParams.get("ratio") === "4x5" ? "post" : "reel",
          onProgress: (f, total) => { if (f % 10 === 0 || f === total) sendProgress({ slug, f, total }); },
        });
        console.log(`✓ mp4 ${slug} → ${path.relative(ROOT, r.file)} (${r.seconds.toFixed(1)} s)`);
        return send(res, 200, JSON.stringify({ file: path.relative(ROOT, r.file), seconds: r.seconds, width: r.width, height: r.height }), MIME[".json"]);
      }
      const out = await exportPost(slug, { scale });
      console.log(`✓ export ${slug} → ${path.relative(ROOT, out)}`);
      return send(res, 200, JSON.stringify({ file: path.relative(ROOT, out) }), MIME[".json"]);
    } catch (e) {
      console.error("✗ export:", e.message);
      return send(res, 500, JSON.stringify({ error: e.message }), MIME[".json"]);
    }
  }

  // pliki statyczne
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith("/")) rel += "index.html";
  const file = path.normalize(path.join(ROOT, rel));
  if (!file.startsWith(ROOT + path.sep) || file.includes(`${path.sep}node_modules${path.sep}`)) {
    return send(res, 403, "Forbidden");
  }
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, "Not found");
    send(res, 200, data, MIME[path.extname(file).toLowerCase()] || "application/octet-stream");
  });
});

buildAll();
["posts", "templates", "assets", "lib"].forEach(watch);
for (const f of ["index.html", "preview.html", "profile.json"]) {
  if (fs.existsSync(path.join(ROOT, f))) fs.watch(path.join(ROOT, f), () => reloadAll());
}

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Poster dev server → http://localhost:${PORT}`);
});
