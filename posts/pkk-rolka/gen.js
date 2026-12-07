#!/usr/bin/env node
// Generuje scene.html: drukarka drukuje przegląd Profilu Kandydata na Kierowcę (pola jak w
// PKKProfilePreview z oskweb), potem zoom po sekcjach, na końcu badge'e funkcji PKK.
// Użycie: node posts/pkk-rolka/gen.js   — czasy w sekundach, pętla LOOP s.
const fs = require("fs");
const path = require("path");

const LOOP = 20;
const pct = (t) => `${((t / LOOP) * 100).toFixed(3)}%`;
function kf(name, stops) {
  const body = stops.map(([t, css]) => `  ${(Array.isArray(t) ? t : [t]).map(pct).join(", ")} { ${css} }`).join("\n");
  return `@keyframes ${name} {\n${body}\n}`;
}
const anim = (name) => `animation: ${name} ${LOOP}s infinite;`;
const px = (n) => `${Math.round(n)}px`;

const I = (d, sw = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  user: I('<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>'),
  id: I('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M15 8h2M15 12h2M7 16h10"/>'),
  heart: I('<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"/>'),
  ban: I('<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>'),
  card: I('<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>'),
  download: I('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>', 2.2),
  undo: I('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>', 2.2),
  refresh: I('<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>', 2.2),
  unlock: I('<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>', 2.2),
};

// ---------- Geometria ----------
const SLOT_Y = 470; // szczelina drukarki
const PAPER = { x: 230, w: 620, h: 860 };
// sekcje kartki (y w kartce) — do zoomu
const SECTIONS = {
  personal: { y: 158, h: 196 },
  owned: { y: 372, h: 118 },
  health: { y: 508, h: 118 },
  bans: { y: 644, h: 118 },
};

// ---------- Oś czasu ----------
const PRINT = [0.7, 4.3];
const ZOOMS = [
  { key: "personal", t: 4.8, scale: 1.7 },
  { key: "owned", t: 7.3, scale: 1.6 },
  { key: "health", t: 9.8, scale: 1.6 },
  { key: "bans", t: 12.3, scale: 1.6 },
];
const HOLD = 1.7, MOVE = 0.8;
const OUT = 14.8; // zoom out
const BADGES = 15.8;
const TAKE = 19.2; // kartka odjeżdża w dół, pętla

// ---------- Kartka ----------
const field = (label, value) => `<div class="pk-f"><span>${label}</span><b>${value}</b></div>`;
const table = (head, row) =>
  `<table><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody><tr>${row.map((c) => `<td>${c}</td>`).join("")}</tr></tbody></table>`;
const section = (key, icon, title, body) =>
  `<section class="pk-sec" style="top:${SECTIONS[key].y}px;height:${SECTIONS[key].h}px;${anim(`pk-hl-${key}`)}"><h3>${icon}${title}</h3>${body}</section>`;

const paper = `<div class="pk-paper">
  <div class="pk-head">
    <div class="pk-photo">${ICON.user}</div>
    <div class="pk-who">
      <div class="pk-name">Anna Nowicka</div>
      <div class="pk-num">00381-24561-00002-38472</div>
      <div class="pk-meta">Profil pobrano: 08.12.2026 10:42 · Ostatnia aktualizacja: 08.12.2026</div>
    </div>
    <div class="pk-status">Pobrano</div>
  </div>
  ${section("personal", ICON.user, "Dane osobowe", `<div class="pk-grid">
    ${field("Imię i nazwisko", "Anna Nowicka")}${field("Data urodzenia", "2008-04-17")}
    ${field("PESEL", "08241•••••")}${field("Obywatelstwo", "POLSKA")}
    ${field("Numer kontaktowy", "600 000 000")}${field("Email", "anna@example.com")}
    ${field("Adres", "ul. Długa 12/4, 00-001 Miasto")}${field("Rodzaj wniosku", "Prawo jazdy · kat. B")}
  </div>`)}
  ${section("owned", ICON.card, "Posiadane uprawnienia", table(["Rodzaj", "Kategorie", "Numer", "Data wydania", "Wydany przez"], ["Prawo jazdy", "AM (ważny do 2035-03-02)", "00412/19/1465", "2019-03-02", "Starosta Powiatowy"]))}
  ${section("health", ICON.heart, "Orzeczenia lekarskie", table(["Numer", "Data wydania", "Kolejne badanie", "Rodzaj", "Kat.", "Ograniczenia"], ["LEK/0815/2026", "2026-10-14", "2041-10-14", "Kierowca", "B", "–"]))}
  ${section("bans", ICON.ban, "Zakazy / Cofnięcia", table(["Rodzaj", "Organ", "Data wydania", "Data zakazu", "Kat."], ["Cofnięcie", "Starosta Powiatowy", "2023-05-20", "2023-06-01", "AM"]))}
  <div class="pk-foot">Przegląd Profilu Kandydata na Kierowcę · OSKAdmin</div>
</div>`;

// ---------- Kamera ----------
const FOCUS_Y = 690; // gdzie na ekranie ląduje środek sekcji
const cam = (key, s) => {
  const sec = SECTIONS[key];
  const cx = PAPER.x + PAPER.w / 2, cy = SLOT_Y + sec.y + sec.h / 2;
  return `transform: translate(${(540 - s * cx).toFixed(1)}px, ${(FOCUS_Y - s * cy).toFixed(1)}px) scale(${s});`;
};
const ease = "animation-timing-function: cubic-bezier(.65,0,.35,1);";
const camStops = [[[0, ZOOMS[0].t], `transform: translate(0px, 0px) scale(1); ${ease}`]];
ZOOMS.forEach((z, i) => {
  camStops.push([[z.t + MOVE, (ZOOMS[i + 1]?.t ?? OUT)], `${cam(z.key, z.scale)} ${ease}`]);
});
camStops.push([[OUT + MOVE, LOOP], "transform: translate(0px, 0px) scale(1);"]);

const css = [
  kf("pk-cam", camStops),
  // druk od góry: kartka „rozwija się” ze szczeliny (z przystankami jak przy druku), na końcu odjeżdża w dół
  kf("pk-print", [
    [[0, PRINT[0]], "clip-path: inset(0 0 100% 0);"],
    ...[0.25, 0.5, 0.75].flatMap((f, k) => {
      const t = PRINT[0] + (PRINT[1] - PRINT[0]) * f;
      return [[t - 0.12, `clip-path: inset(0 0 ${((1 - f) * 100).toFixed(1)}% 0);`], [t + 0.08, `clip-path: inset(0 0 ${((1 - f) * 100).toFixed(1)}% 0);`]];
    }),
    [[PRINT[1], LOOP - 0.01], "clip-path: inset(0 0 0% 0);"],
    [LOOP, "clip-path: inset(0 0 100% 0);"],
  ]),
  kf("pk-feed", [
    [[0, TAKE], "translate: 0 0; animation-timing-function: cubic-bezier(.5,0,.8,.4);"],
    [[TAKE + 0.6, LOOP - 0.01], "translate: 0 1000px;"],
    [LOOP, "translate: 0 0;"],
  ]),
  kf("pk-shake", [
    [[0, PRINT[0]], "translate: 0 0;"],
    ...Array.from({ length: 18 }, (_, i) => [PRINT[0] + ((PRINT[1] - PRINT[0]) * (i + 0.5)) / 18, `translate: 0 ${i % 2 ? 1.5 : -1.5}px;`]),
    [[PRINT[1], LOOP], "translate: 0 0;"],
  ]),
  kf("pk-led", [
    [[0, PRINT[0]], "background: #22c55e; box-shadow: 0 0 10px rgba(34,197,94,.7);"],
    ...Array.from({ length: 8 }, (_, i) => [PRINT[0] + ((PRINT[1] - PRINT[0]) * (i + 1)) / 9, i % 2 ? "background: #22c55e; box-shadow: 0 0 10px rgba(34,197,94,.7);" : "background: #a7f3d0; box-shadow: none;"]),
    [[PRINT[1], LOOP], "background: #22c55e; box-shadow: 0 0 10px rgba(34,197,94,.7);"],
  ]),
  kf("pk-screen", [
    [[0, PRINT[0] - 0.01], "content: 'Gotowa';"],
    [[PRINT[0], PRINT[1] - 0.01], "content: 'Pobieranie…';"],
    [[PRINT[1], LOOP], "content: 'Gotowa';"],
  ]),
  // nagłówek posta znika na czas zoomu
  kf("pk-header", [
    [[0, ZOOMS[0].t], "opacity: 1;"],
    [[ZOOMS[0].t + 0.4, OUT], "opacity: 0;"],
    [[OUT + 0.6, LOOP], "opacity: 1;"],
  ]),
  ...ZOOMS.map((z, i) => kf(`pk-hl-${z.key}`, [
    [[0, z.t + MOVE * 0.6], "box-shadow: 0 0 0 0 rgba(109,71,199,0); background: rgba(109,71,199,0);"],
    [[z.t + MOVE, (ZOOMS[i + 1]?.t ?? OUT)], "box-shadow: 0 0 0 2px rgba(109,71,199,.55); background: rgba(109,71,199,.04);"],
    [[(ZOOMS[i + 1]?.t ?? OUT) + 0.4, LOOP], "box-shadow: 0 0 0 0 rgba(109,71,199,0); background: rgba(109,71,199,0);"],
  ])),
];

// ---------- Badge'e funkcji ----------
const FEATURES = [
  { icon: ICON.download, title: "Pobranie", color: "#22c55e", x: 80, y: 770, r: -3 },
  { icon: ICON.undo, title: "Zwrot", color: "#f59e0b", x: 610, y: 820, r: 2.5 },
  { icon: ICON.refresh, title: "Aktualizacja", color: "#3b82f6", x: 110, y: 960, r: 2 },
  { icon: ICON.unlock, title: "Uwolnienie PKK", color: "#ec4899", x: 470, y: 1020, r: -2 },
];
FEATURES.forEach((f, i) => css.push(kf(`pk-b${i}`, [
  [[0, BADGES + i * 0.3], "opacity: 0; scale: .5; translate: 0 50px; animation-timing-function: cubic-bezier(.3,1.5,.5,1);"],
  [[BADGES + i * 0.3 + 0.5, TAKE - 0.2], "opacity: 1; scale: 1; translate: 0 0; animation-timing-function: ease-in;"],
  [[TAKE + 0.2, LOOP], "opacity: 0; scale: .9; translate: 0 -30px;"],
])));
const badges = FEATURES.map((f, i) => `<div class="pk-badge" style="left:${px(f.x)};top:${px(f.y)};rotate:${f.r}deg;${anim(`pk-b${i}`)}"><i style="background:${f.color};box-shadow:0 10px 22px ${f.color}66">${f.icon}</i>${f.title}</div>`).join("\n");

const style = `
.post__header { ${anim("pk-header")} }
.pk-cam { position: absolute; left: 0; top: 0; width: 1080px; height: 1350px; transform-origin: 0 0; ${anim("pk-cam")} }
.pk-printer { position: absolute; left: 150px; top: 300px; width: 780px; height: 190px; z-index: 3; ${anim("pk-shake")} }
.pk-printer__lid { position: absolute; left: 70px; right: 70px; top: 0; height: 40px; border-radius: 18px 18px 0 0; background: linear-gradient(#d9d4e4, #cbc4da); }
.pk-printer__body { position: absolute; left: 0; right: 0; top: 30px; height: 140px; border-radius: 30px; background: linear-gradient(180deg, #fbfaff 0%, #ece8f5 100%);
  box-shadow: 0 30px 60px rgba(60,30,130,.18), 0 4px 10px rgba(60,30,130,.08), inset 0 2px 0 #fff; }
.pk-printer__slot { position: absolute; left: 70px; right: 70px; top: ${SLOT_Y - 300 - 16}px; height: 16px; border-radius: 8px; background: #2c2836; box-shadow: inset 0 3px 6px rgba(0,0,0,.5); }
.pk-printer__screen { position: absolute; right: 60px; top: 62px; width: 190px; height: 56px; border-radius: 12px; background: #1f1b2b; color: #b9f5d0;
  display: grid; place-items: center; font: 600 20px var(--display); letter-spacing: .02em; }
.pk-printer__screen::after { content: 'Gotowa'; ${anim("pk-screen")} }
.pk-printer__led { position: absolute; right: 274px; top: 82px; width: 16px; height: 16px; border-radius: 50%; ${anim("pk-led")} }
.pk-printer__brand { position: absolute; left: 60px; top: 70px; font: 700 26px var(--display); color: #b6aecb; letter-spacing: -0.01em; }
.pk-tray { position: absolute; left: ${PAPER.x}px; top: ${SLOT_Y}px; width: ${PAPER.w}px; height: 1100px; overflow: hidden; z-index: 2; }
.pk-feed { position: absolute; left: 0; top: 0; width: ${PAPER.w}px; height: ${PAPER.h}px; ${anim("pk-feed")} }
.pk-paper { position: absolute; inset: 0; ${anim("pk-print")} background: #fff; border-radius: 0 0 10px 10px; padding: 26px 30px; font-family: var(--text); color: #1d1b20;
  box-shadow: 0 2px 4px rgba(40,20,90,.08), 0 24px 50px rgba(60,30,130,.14);
  background-image: linear-gradient(180deg, rgba(0,0,0,.06), transparent 18px); }
.pk-head { display: flex; gap: 18px; align-items: center; height: 110px; }
.pk-photo { flex: none; width: 82px; height: 102px; border-radius: 41px; background: #eeebf4; color: #b6aecb; display: grid; place-items: center; }
.pk-photo svg { width: 46px; height: 46px; }
.pk-name { font: 700 28px/1.1 var(--display); letter-spacing: -0.02em; }
.pk-num { margin-top: 4px; font: 700 18px ui-monospace, "SF Mono", Menlo, monospace; color: #4b4651; }
.pk-meta { margin-top: 4px; font-size: 12px; font-weight: 600; color: #85808c; }
.pk-status { margin-left: auto; align-self: flex-start; margin-top: 8px; padding: 6px 12px; border-radius: 99px; background: #dcfce7; color: #15803d; font: 700 14px var(--display); }
.pk-sec { position: absolute; left: 18px; right: 18px; padding: 12px 12px 0; border-radius: 14px; }
.pk-sec h3 { display: flex; align-items: center; gap: 8px; font: 700 17px var(--display); margin-bottom: 10px; }
.pk-sec h3 svg { width: 20px; height: 20px; color: var(--accent); }
.pk-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 9px 16px; }
.pk-f span { display: block; font-size: 11px; font-weight: 600; color: #8d8894; }
.pk-f b { font-size: 15px; font-weight: 700; }
.pk-sec table { width: 100%; border-collapse: collapse; font-size: 12px; }
.pk-sec th { text-align: left; font-weight: 600; color: #8d8894; padding: 6px 8px; background: #f6f5f9; }
.pk-sec td { padding: 8px; font-weight: 600; border-bottom: 1px solid #eeecf2; }
.pk-foot { position: absolute; left: 30px; right: 30px; bottom: 26px; padding-top: 12px; border-top: 1px dashed #d9d5e2; font-size: 11px; font-weight: 600; color: #a19caa; text-align: center; }
.pk-badge { position: absolute; z-index: 8; display: flex; align-items: center; gap: 22px; padding: 20px 38px 20px 20px; background: #fff; border-radius: 32px; white-space: nowrap;
  font: 600 42px var(--display); letter-spacing: -0.01em; color: var(--ink); box-shadow: 0 24px 50px rgba(60,30,130,.2), 0 4px 10px rgba(60,30,130,.08); opacity: 0; }
.pk-badge i { width: 84px; height: 84px; border-radius: 24px; color: #fff; display: grid; place-items: center; }
.pk-badge svg { width: 46px; height: 46px; }
`;

const html = `<!-- Wygenerowane przez gen.js — nie edytuj ręcznie. Pętla ${LOOP} s. -->
<style>${style}
${css.join("\n")}
</style>
<div class="pk-cam">
  <div class="pk-tray"><div class="pk-feed">${paper}</div></div>
  <div class="pk-printer">
    <div class="pk-printer__lid"></div>
    <div class="pk-printer__body"></div>
    <div class="pk-printer__brand">PKK</div>
    <div class="pk-printer__led"></div>
    <div class="pk-printer__screen"></div>
    <div class="pk-printer__slot"></div>
  </div>
</div>
${badges}
`;
fs.writeFileSync(path.join(__dirname, "scene.html"), html);
console.log(`✓ scene.html (pętla ${LOOP} s)`);
