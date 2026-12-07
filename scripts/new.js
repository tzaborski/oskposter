#!/usr/bin/env node
// Tworzy nowy post z szablonu. Użycie: npm run new -- nazwa-posta
const fs = require("fs");
const path = require("path");
const { buildAll, POSTS_DIR } = require("../lib/render");

const slug = (process.argv[2] || "").trim();
if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
  console.error("Podaj nazwę posta (małe litery, cyfry, myślniki), np. npm run new -- grafik-jazd");
  process.exit(1);
}
const dir = path.join(POSTS_DIR, slug);
if (fs.existsSync(dir)) {
  console.error(`Post "${slug}" już istnieje: ${dir}`);
  process.exit(1);
}
fs.mkdirSync(dir, { recursive: true });

const post = {
  title: slug,
  created: new Date().toISOString(),
  headline: "Pierwsza linia nagłówka.\n**Druga linia w kolorze akcentu.**",
  subtitle: "Krótki opis funkcji w dwóch, trzech linijkach.\nWszystko w OSKAdmin.",
  typography: { headlineSize: 47, headlineLine: 57, headlineWeight: 700 },
  layers: [
    { type: "icon", name: "calendar", x: 870, y: 60, size: 150, stroke: 8, opacity: 0.25, rotate: -6 },
    { type: "device", src: "screen.html", x: 49, y: 376, w: 974, h: 759, border: 15, radius: 24, shadow: true },
  ],
  footer: { text: "Podsumowanie w jednym zdaniu. Wszystko w OSKAdmin.", icon: "check-check", y: 1180 },
};
fs.writeFileSync(path.join(dir, "post.json"), JSON.stringify(post, null, 2) + "\n");
fs.writeFileSync(
  path.join(dir, "screen.html"),
  `<div style="display:grid;place-items:center;height:100%;font:500 28px Inter;color:#9a95a0">
  Wstaw tu screenshot (screen.png) albo zbuduj mockup w HTML
</div>
`
);
buildAll([slug]);
console.log(`✓ Utworzono posts/${slug}/ (post.json, screen.html, index.html)`);
