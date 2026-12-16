#!/usr/bin/env node
// Generuje drive/index.html — listę plików do pobrania (MP4, PNG, JPG) z katalogu drive/.
//   npm run drive
// Najpierw kopiuje nowe i zmienione pliki export/*@2x.png i export/*.mp4.
// Katalog drive/ wrzucasz na serwer razem z index.html. Kliknięcie w nazwę pobiera plik
// (atrybut download). Dla nginx patrz README — Content-Disposition: attachment.
const fs = require("fs");
const path = require("path");
const { createdAt, POSTS_DIR } = require("../lib/render");

const DIR = path.join(__dirname, "..", "drive");
const EXPORT = path.join(__dirname, "..", "export");
const EXT = new Set([".mp4", ".mov", ".webm", ".png", ".jpg", ".jpeg"]);
const VIDEO = new Set([".mp4", ".mov", ".webm"]);

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const size = (b) => {
  if (b < 1024) return `${b} B`;
  if (b < 1024 ** 2) return `${(b / 1024).toFixed(0)} KB`;
  if (b < 1024 ** 3) return `${(b / 1024 ** 2).toFixed(1)} MB`;
  return `${(b / 1024 ** 3).toFixed(2)} GB`;
};

const date = (d) =>
  d.toLocaleString("pl-PL", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

const day = (d) => d.toLocaleDateString("pl-PL", { day: "2-digit", month: "2-digit", year: "numeric" });

const plural = (n) =>
  `${n} ${n === 1 ? "plik" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? "pliki" : "plików"}`;

fs.mkdirSync(DIR, { recursive: true });

// Data eksportu zostaje zachowana — według niej wykrywane są zmiany.
let copied = 0;
for (const f of fs.existsSync(EXPORT) ? fs.readdirSync(EXPORT) : []) {
  if (f.startsWith(".") || !/(@2x\.png|\.mp4)$/.test(f)) continue;
  const src = path.join(EXPORT, f);
  const dst = path.join(DIR, f);
  const st = fs.statSync(src);
  const old = fs.existsSync(dst) ? fs.statSync(dst) : null;
  if (old && old.size === st.size && Math.abs(old.mtimeMs - st.mtimeMs) < 1000) continue;
  fs.copyFileSync(src, dst);
  fs.utimesSync(dst, st.atime, st.mtime);
  copied++;
}

// Data projektu, tak jak w galerii: "created" z posts/<slug>/post.json. Plik spoza projektów → data pliku.
const project = (file, mtime) => {
  const slug = file.replace(/(@2x|-4x5)?\.[^.]+$/, "");
  const dir = path.join(POSTS_DIR, slug);
  const json = path.join(dir, "post.json");
  if (!fs.existsSync(json)) return { slug, created: mtime.getTime() };
  return { slug, created: createdAt(JSON.parse(fs.readFileSync(json, "utf8")), dir) };
};

const files = fs
  .readdirSync(DIR)
  .filter((f) => !f.startsWith(".") && EXT.has(path.extname(f).toLowerCase()))
  .map((f) => {
    const st = fs.statSync(path.join(DIR, f));
    return { name: f, size: st.size, ...project(f, st.mtime), video: VIDEO.has(path.extname(f).toLowerCase()) };
  })
  // najnowsze projekty na górze; pliki jednego projektu obok siebie, film przed grafiką
  .sort((a, b) => b.created - a.created || a.slug.localeCompare(b.slug) || b.video - a.video || a.name.localeCompare(b.name));

const MIME = { ".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg" };

const ICON = {
  video: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z" fill="currentColor"/></svg>`,
  image: `<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="2" y="2.5" width="12" height="11" rx="2"/><path d="m2.5 12 3.5-4 2.5 2.5L10.5 8l3 3.5"/></svg>`,
};

const rows = files
  .map((f) => {
    const href = encodeURIComponent(f.name);
    const name = esc(f.name);
    const type = MIME[path.extname(f.name).toLowerCase()];
    const thumb = f.video
      ? `<video src="${href}#t=0.5" preload="metadata" muted playsinline loop></video><span class="play" aria-hidden="true"></span>`
      : `<img src="${href}" loading="lazy" alt="">`;
    return `    <li class="${f.video ? "video" : "image"}">
      <div class="thumb${f.video ? " is-video" : ""}">${thumb}</div>
      <div class="meta">
        <span class="kind">${f.video ? ICON.video : ICON.image}${f.video ? "Film" : "Grafika"}</span>
        <a class="name" href="${href}" download="${name}">${name}</a>
        <span>${size(f.size)} · ${day(new Date(f.created))}</span>
      </div>
      <div class="actions">
        <a class="btn" href="${href}" download="${name}">Pobierz</a>
        <button class="btn btn-save" type="button" data-src="${href}" data-name="${name}" data-type="${type}" hidden>Zapisz w galerii</button>
      </div>
    </li>`;
  })
  .join("\n");

const script = `
// Zapis do galerii telefonu przez arkusz udostępniania (iOS: „Zapisz wideo”, Android: Zdjęcia).
// Najpierw pobiera plik, potem otwiera arkusz. Safari wymaga świeżego dotknięcia — gdy plik ładował
// się dłużej, przycisk prosi o drugie dotknięcie (plik jest już w pamięci, więc arkusz otwiera się od razu).
(function () {
  var probe;
  try { probe = new File([""], "a.mp4", { type: "video/mp4" }); } catch (e) { return; }
  if (!navigator.canShare || !navigator.canShare({ files: [probe] })) return;
  document.querySelectorAll(".btn-save").forEach(function (b) {
    b.hidden = false;
    var file = null, busy = false;
    function share() {
      navigator.share({ files: [file] }).then(function () { b.textContent = "Zapisz w galerii"; })
        .catch(function (e) { b.textContent = e && e.name === "AbortError" ? "Zapisz w galerii" : "Dotknij, aby zapisać"; });
    }
    b.addEventListener("click", function () {
      if (file) return share();
      if (busy) return;
      busy = true; b.disabled = true; b.textContent = "Pobieranie…";
      fetch(b.dataset.src).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        var total = +r.headers.get("content-length") || 0, got = 0, chunks = [], rd = r.body && r.body.getReader();
        if (!rd || !total) return r.blob();
        return (function pump() {
          return rd.read().then(function (x) {
            if (x.done) return new Blob(chunks);
            chunks.push(x.value); got += x.value.length;
            b.textContent = "Pobieranie… " + Math.round(got / total * 100) + "%";
            return pump();
          });
        })();
      }).then(function (blob) {
        file = new File([blob], b.dataset.name, { type: b.dataset.type });
        b.disabled = false; busy = false;
        share();
      }).catch(function () {
        b.disabled = false; busy = false; b.textContent = "Błąd — spróbuj ponownie";
      });
    });
  });
})();

// Podgląd: dotknięcie miniatury odtwarza / zatrzymuje wideo.
document.querySelectorAll(".thumb.is-video").forEach(function (t) {
  var v = t.querySelector("video");
  t.addEventListener("click", function () {
    if (v.paused) { document.querySelectorAll(".thumb video").forEach(function (o) { if (o !== v) { o.pause(); o.parentNode.classList.remove("playing"); } }); v.play(); t.classList.add("playing"); }
    else { v.pause(); t.classList.remove("playing"); }
  });
});
`;

const html = `<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#f6f5fa">
<title>Pliki do pobrania</title>
<style>
  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
  html { -webkit-text-size-adjust: 100%; }
  body { margin: 0; font: 16px/1.4 -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif; background: #f6f5fa; color: #1b1530; }
  main { max-width: 980px; margin: 0 auto; padding: max(20px, env(safe-area-inset-top)) max(14px, env(safe-area-inset-right)) max(40px, env(safe-area-inset-bottom)) max(14px, env(safe-area-inset-left)); }
  h1 { font-size: 24px; margin: 4px 0 4px; }
  p.sub { margin: 0 0 18px; color: #6b6680; font-size: 14px; }
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
  li { display: grid; grid-template-columns: 132px 1fr; grid-template-rows: 1fr auto; grid-template-areas: "thumb meta" "thumb actions"; gap: 10px 14px; background: #fff; border-radius: 16px; padding: 12px; box-shadow: 0 1px 2px rgba(27,21,48,.06); }
  .thumb { grid-area: thumb; position: relative; width: 100%; align-self: start; aspect-ratio: 4 / 5; border-radius: 10px; overflow: hidden; background: #e9e5f5; cursor: pointer; }
  .thumb video, .thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .play { position: absolute; inset: 0; margin: auto; width: 44px; height: 44px; border-radius: 50%; background: rgba(0,0,0,.45); pointer-events: none; }
  .play::after { content: ""; position: absolute; left: 17px; top: 13px; border-style: solid; border-width: 9px 0 9px 14px; border-color: transparent transparent transparent #fff; }
  .thumb.playing .play { display: none; }
  .meta { grid-area: meta; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
  .name { color: #1b1530; font-weight: 600; text-decoration: none; overflow-wrap: anywhere; font-size: 16px; }
  .meta span { color: #6b6680; font-size: 13px; }
  .meta .kind { align-self: flex-start; display: inline-flex; align-items: center; gap: 5px; padding: 3px 9px 3px 7px; border-radius: 99px; font-size: 12px; font-weight: 700; }
  .kind svg { width: 13px; height: 13px; }
  .video .kind { background: #6D47C7; color: #fff; }
  .image .kind { background: #d5f2e6; color: #0b5c43; }
  .actions { grid-area: actions; display: flex; flex-direction: column; gap: 8px; }
  .btn { display: flex; align-items: center; justify-content: center; min-height: 40px; padding: 0 12px; border: 0; border-radius: 10px; font: inherit; font-size: 14px; font-weight: 600; text-decoration: none; background: #6D47C7; color: #fff; cursor: pointer; touch-action: manipulation; }
  .btn:active { transform: scale(.98); }
  .btn[hidden] { display: none; }
  .btn-save { background: #efeaf9; color: #5a37ad; }
  .btn:disabled { opacity: .7; }
  .empty { color: #6b6680; padding: 24px; text-align: center; background: #fff; border-radius: 16px; }
  @media (min-width: 700px) {
    main { max-width: 900px; }
    ul { grid-template-columns: 1fr 1fr; gap: 20px; }
    li { grid-template-columns: 1fr; grid-template-rows: auto 1fr auto; grid-template-areas: "thumb" "meta" "actions"; gap: 12px; }
    .play { width: 60px; height: 60px; }
    .play::after { left: 24px; top: 19px; border-width: 11px 0 11px 17px; }
    .actions { flex-direction: row; }
    .btn { min-height: 34px; border-radius: 8px; font-size: 13px; }
  }
  @media (hover: hover) { .btn:hover { filter: brightness(.95); } .name:hover { color: #6D47C7; text-decoration: underline; } }
</style>
</head>
<body>
<main>
  <h1>Pliki do pobrania</h1>
  <p class="sub">${plural(files.length)} · aktualizacja ${date(new Date())}<br>Oryginały w pełnej jakości, bez kompresji.</p>
${files.length ? `  <ul>\n${rows}\n  </ul>` : `  <div class="empty">Brak plików.</div>`}
</main>
<script>${script}</script>
</body>
</html>
`;

fs.writeFileSync(path.join(DIR, "index.html"), html);

console.log(`✓ drive/index.html — ${plural(files.length)} (skopiowane z export/: ${copied})`);
