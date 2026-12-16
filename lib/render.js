// Renderuje post (posts/<slug>/post.json) do pliku HTML.
// Wszystkie pozycje w px jak w Figmie (x = left, y = top, w = width, h = height).
const fs = require("fs");
const path = require("path");

const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const BoringAvatar = require("boring-avatars").default;

const ROOT = path.resolve(__dirname, "..");
const POSTS_DIR = path.join(ROOT, "posts");
const ICONS_DIR = path.join(ROOT, "assets", "icons");
const TEMPLATE = path.join(ROOT, "templates", "post.html");

const DEFAULT_ELLIPSES = [
  { x: -247, y: 879, size: 665, opacity: 0.15 },
  { x: 620, y: 299, size: 665, opacity: 0.2 },
];

// Paleta avatarów (pastele z grafik). Można nadpisać w post.json: "avatarColors": [...]
const AVATAR_COLORS = ["#EDEADE", "#BDEADB", "#C9B8F5", "#F7C59F", "#FCF7D3"];
let avatarCount = 0;

// Boring Avatars → statyczny SVG. a = { name, seed?, variant?, colors? }
function boringAvatar(a, size, colors) {
  const svg = renderToStaticMarkup(
    React.createElement(BoringAvatar, {
      name: a.seed ?? a.name,
      variant: a.variant ?? "beam",
      size,
      colors: a.colors ?? colors ?? AVATAR_COLORS,
      title: false,
    })
  );
  const id = `av${++avatarCount}`;
  return svg.replace(/_R_[A-Za-z0-9_]*_/g, (m) => `${id}${m}`).replace(/:r[0-9a-z]+:/g, (m) => `${id}${m.replace(/:/g, "")}`);
}

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Tekst: "\n" = nowa linia, **tekst** = kolor akcentu.
const text = (s = "") =>
  esc(s)
    .replace(/\*\*(.+?)\*\*/gs, '<span class="accent">$1</span>')
    .replace(/\n/g, "<br>");

// Tekst bez znaczników ** (np. domyślny opis posta w podglądzie feedu)
const plain = (s = "") => s.replace(/\*\*/g, "").replace(/\n(?!\n)/g, " ").trim();

const px = (v) => (typeof v === "number" ? `${v}px` : v);

function style(obj) {
  return Object.entries(obj)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${k}: ${v}`)
    .join("; ");
}

// Ikona SVG z assets/icons (nazwa) albo plik w folderze posta.
// strokePx = grubość linii w px przy danym rozmiarze, jak w Figmie.
function icon(name, size, strokePx, dir) {
  const file = name.endsWith(".svg") ? path.join(dir, name) : path.join(ICONS_DIR, `${name}.svg`);
  let svg = fs.readFileSync(file, "utf8").trim();
  if (strokePx) {
    const vb = /viewBox="[\d.\s-]*?\s([\d.]+)\s[\d.]+"/.exec(svg);
    const vbSize = vb ? parseFloat(vb[1]) : 24;
    const sw = +((strokePx * vbSize) / size).toFixed(3);
    svg = svg.replace("<svg ", `<svg stroke-width="${sw}" `);
  }
  return svg;
}

// Karuzela zrzutów: src = ["a.png", "b.png", ...]. Każdy ekran stoi `hold` s,
// potem przesuwa się w lewo (swipe, `swipe` s). Opcjonalny „palec” pokazuje gest.
let sliderCount = 0;
// Wspólna oś czasu karuzeli: slajd i jest w pełni widoczny od start(i), swipe zaczyna się w swipeAt(i).
function timeline(opts = {}, n) {
  const H = opts.hold ?? 4, S = opts.swipe ?? 0.75;
  const T = n * (H + S);
  return {
    H, S, T,
    start: (i) => i * (H + S),
    swipeAt: (i) => i * (H + S) + H,
    pct: (t) => `${Math.max(0, Math.min(100, (t / T) * 100)).toFixed(3)}%`,
  };
}

// Badge „pop” przy telefonie: pojawiają się po wjeździe slajdu, znikają tuż przed swipe.
// slides.badges = [[{ icon, title, text, side: "left"|"right", x, y }, ...], ...] — lista na każdy slajd.
let badgeCount = 0;
function slideBadges(l, dir) {
  const list = l.slides?.badges;
  if (!list) return "";
  const n = l.src.length;
  const { T, start, swipeAt, pct } = timeline(l.slides, n);
  const ease = "cubic-bezier(0.34, 1.56, 0.64, 1)"; // sprężysty pop
  let out = "";
  list.forEach((items, i) => {
    (items || []).forEach((bd, k) => {
      const id = `bd${++badgeCount}`;
      const tIn = (i === 0 ? 0.35 : start(i) + 0.25) + k * 0.18;
      const tOut = swipeAt(i) - 0.32 + k * 0.04;
      const hide = "opacity: 0; transform: scale(0.6) translateY(10px);";
      const kf = `@keyframes ${id} {
        0% { ${hide} }
        ${pct(tIn)} { ${hide} animation-timing-function: ${ease}; }
        ${pct(tIn + 0.5)} { opacity: 1; transform: scale(1) translateY(0); }
        ${pct(tOut)} { opacity: 1; transform: scale(1) translateY(0); animation-timing-function: ease-in; }
        ${pct(tOut + 0.25)} { opacity: 0; transform: scale(0.85) translateY(0); }
        100% { opacity: 0; }
      }`;
      const right = bd.side !== "right"; // badge po lewej: x = prawa krawędź (przy telefonie)
      const pos = right ? `right: ${px(1080 - bd.x)}` : `left: ${px(bd.x)}`;
      const origin = right ? "right center" : "left center";
      const ic = bd.icon ? `<span class="badge__icon">${icon(bd.icon, 26, 2.2, dir)}</span>` : "";
      const txt = bd.text ? `<span class="badge__text">${text(bd.text)}</span>` : "";
      out += `<style>${kf} .${id} { ${pos}; top: ${px(bd.y)}; transform-origin: ${origin}; animation: ${id} ${T}s linear infinite; }</style>
    <div class="badge ${id}">${ic}<span class="badge__body"><span class="badge__title">${text(bd.title)}</span>${txt}</span></div>`;
    });
  });
  return out;
}

function slider(srcs, opts = {}) {
  const id = `sl${++sliderCount}`;
  const n = srcs.length;
  const { H, S, T, pct } = timeline(opts, n);
  const ease = opts.easing ?? "cubic-bezier(0.25, 0.9, 0.3, 1.04)";

  const track = [], touch = [];
  touch.push(`0% { opacity: 0; left: 70%; transform: translate(-50%, -50%) scale(0.85); }`);
  for (let i = 0; i < n; i++) {
    const b = i * (H + S) + H, c = b + S;
    track.push(`${pct(b)} { transform: translateX(${-i * 100}%); animation-timing-function: ${ease}; }`);
    track.push(`${pct(c)} { transform: translateX(${-(i + 1) * 100}%); }`);
    touch.push(`${pct(b - 0.35)} { opacity: 0; left: 70%; transform: translate(-50%, -50%) scale(0.85); }`);
    touch.push(`${pct(b - 0.1)} { opacity: 1; left: 70%; transform: translate(-50%, -50%) scale(1); animation-timing-function: ${ease}; }`);
    touch.push(`${pct(c - 0.1)} { opacity: 1; left: 26%; transform: translate(-50%, -50%) scale(1); }`);
    touch.push(`${pct(c + 0.15)} { opacity: 0; left: 22%; transform: translate(-50%, -50%) scale(0.9); }`);
  }
  const imgs = [...srcs, srcs[0]].map((src) => `<img src="${esc(src)}" alt="">`).join(""); // klon 1. ekranu = płynna pętla
  const style = `<style>
    @keyframes ${id}-track { 0% { transform: translateX(0); } ${track.join(" ")} }
    @keyframes ${id}-touch { ${touch.join(" ")} 100% { opacity: 0; } }
    .${id} .slider__track { animation: ${id}-track ${T}s linear infinite; }
    .${id} .slider__touch { animation: ${id}-touch ${T}s linear infinite; }
  </style>`;
  const finger = opts.touch === false ? "" : `<div class="slider__touch"></div>`;
  return `${style}<div class="slider ${id}"><div class="slider__track">${imgs}</div>${finger}</div>`;
}

function screenContent(src, dir, opts) {
  if (!src) return "";
  if (Array.isArray(src)) return slider(src, opts);
  if (src.endsWith(".html")) {
    return `<div class="screen">${fs.readFileSync(path.join(dir, src), "utf8")}</div>`;
  }
  return `<img src="${esc(src)}" alt="">`;
}

// Pozycja jak w eksporcie CSS z Figmy: (x, y) to lewy górny róg prostokąta otaczającego
// obrócony element (bez obrysu). CSS obraca wokół środka, więc przeliczamy środek.
function place(l, w, h, b = 0) {
  const x = l.x ?? 0, y = l.y ?? 0;
  if (!l.rotate || w === undefined || h === undefined) return { left: px(x - b), top: px(y - b) };
  const a = (Math.abs(l.rotate) * Math.PI) / 180;
  const bw = w * Math.cos(a) + h * Math.sin(a);
  const bh = w * Math.sin(a) + h * Math.cos(a);
  const r = (n) => Math.round(n * 100) / 100;
  return { left: px(r(x + bw / 2 - w / 2 - b)), top: px(r(y + bh / 2 - h / 2 - b)) };
}

// Obrót 2D (rotate) + opcjonalny efekt 3D: tilt = { x, y, perspective } w stopniach.
function transform(l) {
  const t = [];
  if (l.tilt) {
    t.push(`perspective(${px(l.tilt.perspective ?? 2400)})`);
    if (l.tilt.x) t.push(`rotateX(${l.tilt.x}deg)`);
    if (l.tilt.y) t.push(`rotateY(${l.tilt.y}deg)`);
  }
  if (l.rotate) t.push(`rotate(${l.rotate}deg)`);
  if (l._ss) t.push(`scale(${1 / l._ss})`);
  return t.length ? t.join(" ") : undefined;
}

// Grubość obudowy: warstwy cienia przesunięte w stronę krawędzi, którą widać przy danym tilt.
function depthShadow(l) {
  const d = l.depth, k = l._ss ?? 1;
  if (!d) return undefined;
  const sx = l.tilt?.y ? -Math.sign(l.tilt.y) : 0;
  const sy = l.tilt?.x ? Math.sign(l.tilt.x) : 1;
  // od jaśniejszego (przy ekranie) do ciemniejszego — metalowy bok obudowy
  const [c1, c2] = l.depthColors ?? [[150, 150, 160], [40, 40, 46]];
  const mix = (t) => `rgb(${c1.map((v, k) => Math.round(v + (c2[k] - v) * t)).join(", ")})`;
  const layers = [];
  for (let i = 1; i <= d; i++) layers.push(`${sx * i * k}px ${sy * i * 0.6 * k}px 0 ${mix((i - 1) / Math.max(1, d - 1))}`);
  layers.push(l.shadowCss ?? `${sx * d * 2 * k}px ${(30 + d) * k}px ${60 * k}px rgba(50, 25, 110, 0.30)`);
  return layers.join(", ");
}

// Miękki cień pod kartą z grubością (przesunięty w stronę widocznej krawędzi).
function chipShadow(l) {
  const d = l.depth ?? 0, sx = l.tilt?.y ? -Math.sign(l.tilt.y) : 0;
  return `${sx * d * 2}px ${18 + d * 2}px 40px rgba(60, 30, 130, 0.20), 0 2px 6px rgba(60, 30, 130, 0.08)`;
}

function layerBox(l, extra = {}, size = {}) {
  const w = size.w ?? l.w, h = size.h ?? l.h;
  return {
    ...(l._pos ?? place(l, w, h, size.b)),
    width: w !== undefined ? px(w) : undefined,
    height: h !== undefined ? px(h) : undefined,
    transform: transform(l),
    opacity: l.opacity,
    "z-index": l.z ?? 3,
    ...extra,
    ...(l.style || {}),
  };
}

const ctx = {}; // ustawienia bieżącego posta dla warstw

const LAYERS = {
  // Ramka urządzenia (stroke na zewnątrz, jak w Figmie) + screenshot lub mockup HTML.
  device(l, dir) {
    const badges = !l._ss && Array.isArray(l.src) ? slideBadges(l, dir) : "";
    // Chrome rasteryzuje warstwy 3D w niskiej rozdzielczości — renderujemy je 2× większe
    // i pomniejszamy w transformacji (supersampling), żeby eksport był ostry.
    if (l.tilt && !l._ss) {
      const SS = 2, b0 = l.border ?? 15, w = l.w, h = l.h;
      const p0 = place(l, w, h, b0); // pozycja oryginału → środek zostaje w tym samym miejscu
      const cx = parseFloat(p0.left) + b0 + w / 2, cy = parseFloat(p0.top) + b0 + h / 2;
      const r = (n) => Math.round(n * 100) / 100;
      return LAYERS.device({
        ...l, _ss: SS,
        _pos: { left: px(r(cx - (w * SS) / 2 - b0 * SS)), top: px(r(cy - (h * SS) / 2 - b0 * SS)) },
        w: w * SS, h: h * SS, border: b0 * SS, radius: (l.radius ?? 24) * SS,
      }, dir) + badges;
    }
    const b = l.border ?? 15;
    const r = l.radius ?? 24;
    const box = layerBox(l, {
      "box-sizing": "content-box",
      "border-width": px(b),
      "border-color": l.borderColor,
      "border-radius": px(r + b),
      background: l.background,
      "box-shadow": depthShadow(l),
    }, { b });
    const cls = ["layer", "layer--device", l.shadow ? "shadow" : "", l.gloss ? "gloss" : ""].join(" ").trim();
    let content = screenContent(l.src, dir, l.slides);
    if (l._ss) content = content.replace('<div class="screen">', `<div class="screen" style="zoom:${l._ss}">`);
    return `<div class="${cls}" style="${style(box)}">${content}</div>${badges}`;
  },

  // Obrazek bez ramki (np. screenshot z zaokrąglonymi rogami).
  image(l, dir) {
    return LAYERS.device({ border: 0, ...l }, dir);
  },

  // Ikona: SVG (name) lub emoji.
  icon(l, dir) {
    const size = l.size ?? l.w ?? 120;
    const box = layerBox(l, { color: l.color ?? "var(--accent)", "z-index": l.z ?? 1 }, { w: size, h: size });
    if (l.align) box["align-items"] = box["justify-items"] = l.align;
    if (l.emoji) {
      box["font-size"] = px(l.fontSize ?? size);
      return `<div class="layer layer--icon emoji" style="${style(box)}">${esc(l.emoji)}</div>`;
    }
    return `<div class="layer layer--icon" style="${style(box)}">${icon(l.name, size, l.stroke, dir)}</div>`;
  },

  // Kafelek tła (np. zaokrąglony kwadrat pod ikoną).
  tile(l) {
    const box = layerBox(l, { background: l.color, "border-radius": px(l.radius ?? 19), "z-index": l.z ?? 1 });
    return `<div class="layer layer--tile" style="${style(box)}"></div>`;
  },

  // Biała karta: avatar + podpis.
  // avatarY / labelY = odległość od góry karty; bez nich elementy są wyśrodkowane.
  card(l, dir) {
    const box = layerBox(l, { "z-index": l.z ?? 4 });
    if (l.avatarY !== undefined) Object.assign(box, { "justify-content": "flex-start", "padding-top": px(l.avatarY), gap: 0 });
    const as = l.avatarSize ?? 129;
    const avatar = !l.avatar
      ? ""
      : typeof l.avatar === "object"
        ? `<div class="card__avatar" style="width:${px(as)};height:${px(as)}">${boringAvatar(l.avatar, as, ctx.avatarColors)}</div>`
        : `<img src="${esc(l.avatar)}" alt="" style="width:${px(as)};height:${px(as)}">`;
    const labelTop = l.labelY !== undefined && l.avatarY !== undefined ? `margin-top:${px(l.labelY - l.avatarY - as)}` : "";
    const label = l.label ? `<div class="card__label" style="${labelTop}">${text(l.label)}</div>` : "";
    return `<div class="layer layer--card" style="${style(box)}">${avatar}${label}</div>`;
  },

  // Samodzielny avatar (Boring Avatars): { name, seed?, variant?, colors?, size }
  avatar(l) {
    const size = l.size ?? 129;
    const box = layerBox(l, { "z-index": l.z ?? 4 }, { w: size, h: size });
    return `<div class="layer layer--avatar" style="${style(box)}">${boringAvatar(l, size, ctx.avatarColors)}</div>`;
  },

  // Statyczny badge: emblemat (obrazek) + tytuł, opcjonalnie opis i etykiety (np. kategorie).
  // { type: "chip", src, title, text?, tags?: [], x, y, rotate?, size? (emblemat, domyślnie 56) }
  chip(l) {
    const box = layerBox(l, { "z-index": l.z ?? 6 });
    const s = l.size ?? 56;
    const tags = l.tags?.length ? `<div class="chip__tags">${l.tags.map((t) => (typeof t === "object" ? `<span class="${t.dashed ? "dashed" : ""}">${esc(t.label)}</span>` : `<span>${esc(t)}</span>`)).join("")}</div>` : "";
    // scale = powiększenie całego badge'a (zoom, ostre); depth = grubość karty przy tilt
    const inner = { zoom: l.scale, "box-shadow": l.depth ? depthShadow({ depthColors: [[232, 227, 244], [196, 186, 224]], shadowCss: chipShadow(l), ...l }) : undefined };
    return `<div class="layer chip" style="${style(box)}"><div class="badge badge--static" style="${style(inner)}">
      <img class="chip__emblem" src="${esc(l.src)}" alt="" style="width:${px(s)};height:${px(s)};border-radius:${px(Math.round(s * 0.3))}">
      <div class="badge__body"><div class="badge__title">${text(l.title ?? "")}</div>${l.text ? `<div class="badge__text">${text(l.text)}</div>` : ""}${tags}</div>
    </div></div>`;
  },

  // Dowolny HTML (inline lub plik).
  html(l, dir) {
    const box = layerBox(l);
    const inner = l.file ? fs.readFileSync(path.join(dir, l.file), "utf8") : l.html ?? "";
    return `<div class="layer layer--html" style="${style(box)}">${inner}</div>`;
  },
};

function renderPost(slug) {
  const dir = path.join(POSTS_DIR, slug);
  const post = JSON.parse(fs.readFileSync(path.join(dir, "post.json"), "utf8"));
  if (post.scene) {
    const scene = JSON.parse(fs.readFileSync(path.join(dir, "scene/scene.json"), "utf8"));
    const data = { ...scene, title: post.title, still: post.still ?? 0 };
    return fs.readFileSync(path.join(ROOT, "templates/scene.html"), "utf8")
      .replace(/{{(\w+)}}/g, (_, key) => String(data[key]).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;"));
  }
  const tpl = fs.readFileSync(TEMPLATE, "utf8");

  const t = post.typography || {};
  const vars = style({
    "--headline-size": t.headlineSize && px(t.headlineSize),
    "--headline-line": t.headlineLine && px(t.headlineLine),
    "--headline-weight": t.headlineWeight,
    "--subtitle-size": t.subtitleSize && px(t.subtitleSize),
    "--subtitle-line": t.subtitleLine && px(t.subtitleLine),
    "--subtitle-gap": t.subtitleGap !== undefined ? px(t.subtitleGap) : undefined,
    "--subtitle-width": t.subtitleWidth && px(t.subtitleWidth),
    "--footer-y": post.footer?.y !== undefined ? px(post.footer.y) : undefined,
    background: post.background,
  });

  const ellipses = (post.ellipses || DEFAULT_ELLIPSES)
    .map(
      (e) =>
        `<div class="post__ellipse" style="${style({
          left: px(e.x),
          top: px(e.y),
          width: px(e.size ?? 665),
          height: px(e.size ?? 665),
          opacity: e.opacity,
          background: e.color,
        })}"></div>`
    )
    .join("\n    ");

  ctx.avatarColors = post.avatarColors;
  const layers = (post.layers || [])
    .map((l) => {
      const fn = LAYERS[l.type];
      if (!fn) throw new Error(`[${slug}] Nieznany typ warstwy: ${l.type}`);
      return fn(l, dir);
    })
    .join("\n    ");

  let footer = "";
  if (post.footer?.text) {
    const ic = post.footer.icon ? icon(post.footer.icon, 46, post.footer.stroke ?? 2.5, dir) : "";
    footer = `<div class="post__footer">${ic}<span>${text(post.footer.text)}</span></div>`;
  }

  const subtitle = post.subtitle ? `<p class="post__subtitle">${text(post.subtitle)}</p>` : "";

  return tpl
    .replace(/{{title}}/g, esc(post.title || slug))
    .replace("{{vars}}", vars)
    .replace("{{ellipses}}", ellipses)
    .replace("{{headline}}", text(post.headline))
    .replace("{{subtitle}}", subtitle)
    .replace("{{layers}}", layers)
    .replace("{{footer}}", footer)
    // still: moment animacji (s), który eksport PNG zapisuje jako kadr (domyślnie pierwsza klatka)
    .replace('<div class="post" style=', `<div class="post"${post.still != null ? ` data-still="${Number(post.still)}"` : ""} style=`);
}

function listSlugs() {
  if (!fs.existsSync(POSTS_DIR)) return [];
  return fs
    .readdirSync(POSTS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(POSTS_DIR, d.name, "post.json")))
    .map((d) => d.name)
    .sort();
}

// Data dodania posta: pole "created" w post.json (ISO), a bez niego — data utworzenia pliku.
function createdAt(post, dir) {
  const t = Date.parse(post.created);
  if (!Number.isNaN(t)) return t;
  const st = fs.statSync(path.join(dir, "post.json"));
  return st.birthtimeMs || st.mtimeMs;
}

// Generuje posts/<slug>/index.html dla wszystkich (lub wybranych) postów + posts/manifest.json.
function buildAll(only) {
  const slugs = listSlugs();
  const manifest = [];
  for (const slug of slugs) {
    const dir = path.join(POSTS_DIR, slug);
    const post = JSON.parse(fs.readFileSync(path.join(dir, "post.json"), "utf8"));
    if (!only || only.includes(slug)) {
      fs.writeFileSync(path.join(dir, "index.html"), renderPost(slug));
    }
    manifest.push({
      slug,
      title: post.title || slug,
      caption: post.caption ?? plain(`${post.headline || ""}\n\n${post.subtitle || ""}`),
      url: `posts/${slug}/index.html`,
      export: `export/${slug}@2x.png`,
      created: createdAt(post, dir),
      updated: fs.statSync(path.join(dir, "post.json")).mtimeMs,
    });
  }
  // Najnowsze na górze (jak na profilu); przy równej dacie — alfabetycznie.
  manifest.sort((a, b) => b.created - a.created || a.slug.localeCompare(b.slug));
  fs.writeFileSync(path.join(POSTS_DIR, "manifest.json"), JSON.stringify(manifest, null, 2));
  return manifest;
}

module.exports = { renderPost, buildAll, listSlugs, createdAt, ROOT, POSTS_DIR };
