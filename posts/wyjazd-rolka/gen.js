#!/usr/bin/env node
// Generuje scene.html: wyjazd na jazdy — dwóch kursantów przeciąganych na jeden termin.
// Użycie: node posts/wyjazd-rolka/gen.js   — czasy w sekundach, pętla LOOP s.
const fs = require("fs");
const path = require("path");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const BoringAvatar = require("boring-avatars").default;

const LOOP = 15;
const pct = (t) => `${((t / LOOP) * 100).toFixed(3)}%`;
function kf(name, stops) {
  const body = stops.map(([t, css]) => `  ${(Array.isArray(t) ? t : [t]).map(pct).join(", ")} { ${css} }`).join("\n");
  return `@keyframes ${name} {\n${body}\n}`;
}
const anim = (name) => `animation: ${name} ${LOOP}s infinite;`;
const px = (n) => `${Math.round(n)}px`;
const pos = (b) => `left:${px(b.x)};top:${px(b.y)};width:${px(b.w)};${b.h ? `height:${px(b.h)};` : ""}`;

let avatarCount = 0;
function avatar(name, size) {
  const svg = renderToStaticMarkup(React.createElement(BoringAvatar, {
    name, variant: "beam", size, colors: ["#EDEADE", "#BDEADB", "#C9B8F5", "#F7C59F", "#FCF7D3"], title: false,
  }));
  const id = `wy${++avatarCount}`;
  return svg.replace(/_R_[A-Za-z0-9_]*_/g, (m) => `${id}${m}`).replace(/:r[0-9a-z]+:/g, (m) => `${id}${m.replace(/:/g, "")}`);
}

const SVG = {
  car: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>`,
  clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>`,
};

// ---------- Geometria ----------
const PANEL = { x: 150, y: 370, w: 780, h: 1000 };
const GUTTER = 96, COL = 400, HEAD = 36, HOUR = 72, START = 7;
const yAt = (h) => HEAD + (h - START) * HOUR;
const colX = (c) => GUTTER + c * COL;
const box = (c, from, to) => ({ x: colX(c) + 12, y: yAt(from) + 4, w: COL - 24, h: yAt(to) - yAt(from) - 8 });
const abs = (b) => ({ ...b, x: b.x + PANEL.x, y: b.y + PANEL.y });

const TILE = abs(box(0, 8, 14)); // Wyjazd Rzeszów 08:00–14:00
const ROWS = [150, 214]; // górna krawędź wiersza miejsca w kafelku
const ROW_H = 52, PAD = 22;
const SHEET = { x: 40, y: 1090, w: 1000, h: 300 }; // szerszy niż terminarz
const CHIP = { w: 300, h: 92, gap: 16 };
const cell = (k) => ({ x: SHEET.x + 34 + (k % 3) * (CHIP.w + CHIP.gap), y: SHEET.y + 62 + Math.floor(k / 3) * (CHIP.h + CHIP.gap) });
// lista w kolejności siatki; drag = który z kolei jest przeciągany na wyjazd
const LIST = [
  { name: "Ola Wiśniewska", sub: "kat. B · 22/30 godz.", drag: 0 },
  { name: "Natalia Wójcik", sub: "kat. B · 14/30 godz." },
  { name: "Kuba Zając", sub: "kat. B · 26/30 godz.", drag: 1 },
  { name: "Bartek Kowalczyk", sub: "kat. B · 9/30 godz." },
  { name: "Julia Zielińska", sub: "kat. B · 28/30 godz." },
  { name: "Szymon Duda", sub: "kat. A · 6/20 godz." },
].map((o, k) => ({ ...o, ...cell(k) }));
const STUDENTS = LIST.filter((o) => o.drag !== undefined).sort((a, b) => a.drag - b.drag);
const OTHERS = LIST.filter((o) => o.drag === undefined);
// przesunięcie karty po tym, jak przeciągnięto `gone` pierwszych kursantów (lista się domyka)
function shift(o, gone) {
  const rest = LIST.filter((x) => !(x.drag !== undefined && x.drag < gone));
  const c = cell(rest.indexOf(o));
  return { x: c.x - o.x, y: c.y - o.y };
}
const REFLOW = 0.45;

// ---------- Oś czasu ----------
const DRAGS = [
  { grab: 1.0, move: [1.4, 2.8], drop: 3.0 },
  { grab: 3.9, move: [4.3, 5.7], drop: 5.9 },
];
const MORPH = 6.7, BADGE = 7.5, RESET = 13.7;

const css = [];
const slotHtml = [];
const dragHtml = [];

STUDENTS.forEach((s, i) => {
  const d = DRAGS[i];
  // środek avatara karty → środek avatara w wierszu kafelka
  const dx = TILE.x + PAD + ROW_H / 2 - (s.x + 16 + 30);
  const dy = TILE.y + ROWS[i] + ROW_H / 2 - (s.y + CHIP.h / 2);
  const fill = d.drop + 0.05;

  const pre = shift(s, i); // pozycja po domknięciu listy, zanim karta zostanie chwycona
  const reflowStops = i === 0 ? [] : [
    [[0, DRAGS[i - 1].drop + 0.25], "translate: 0 0; animation-timing-function: cubic-bezier(.4,0,.2,1);"],
  ];
  css.push(kf(`wy-drag${i}`, [
    ...reflowStops,
    [[i === 0 ? 0 : DRAGS[i - 1].drop + 0.25 + REFLOW, d.move[0]], `translate: ${pre.x}px ${pre.y}px; animation-timing-function: cubic-bezier(.45,0,.35,1);`],
    [[d.move[1], RESET], `translate: ${dx}px ${dy}px;`],
    [[RESET + 0.02, LOOP], "translate: 0 0;"],
  ]));
  css.push(kf(`wy-card${i}`, [
    [[0, d.grab], "opacity: 1; scale: 1; rotate: 0deg; box-shadow: 0 10px 24px rgba(60,30,130,.12);"],
    [[d.grab + 0.3, d.move[1]], "opacity: 1; scale: 1.06; rotate: -3deg; box-shadow: 0 30px 60px rgba(60,30,130,.28);"],
    [d.drop, "opacity: 1; scale: .9; rotate: 0deg; box-shadow: 0 10px 24px rgba(60,30,130,.12);"],
    [[d.drop + 0.25, RESET + 0.1], "opacity: 0; scale: .7; rotate: 0deg;"],
    [[RESET + 0.6, LOOP], "opacity: 1; scale: 1; rotate: 0deg; box-shadow: 0 10px 24px rgba(60,30,130,.12);"],
  ]));
  css.push(kf(`wy-touch${i}`, [
    [[0, d.grab - 0.25], "opacity: 0; scale: 1.25;"],
    [[d.grab, d.drop], "opacity: 1; scale: .85;"],
    [[d.drop + 0.25, LOOP], "opacity: 0; scale: 1.15;"],
  ]));
  css.push(kf(`wy-empty${i}`, [
    [[0, fill], "opacity: 1;"],
    [[fill + 0.15, RESET], "opacity: 0;"],
    [[RESET + 0.5, LOOP], "opacity: 1;"],
  ]));
  css.push(kf(`wy-filled${i}`, [
    [[0, fill], "opacity: 0; scale: .6; animation-timing-function: cubic-bezier(.3,1.6,.5,1);"],
    [[fill + 0.35, RESET], "opacity: 1; scale: 1;"],
    [[RESET + 0.3, LOOP], "opacity: 0; scale: 1;"],
  ]));

  slotHtml.push(`<div class="wy-row" style="top:${ROWS[i]}px">
      <div class="wy-row__empty" style="${anim(`wy-empty${i}`)}"><i></i>Wolne miejsce</div>
      <div class="wy-row__filled" style="${anim(`wy-filled${i}`)}"><span class="wy-av">${avatar(s.name, ROW_H)}</span>${s.name}</div>
    </div>`);
  dragHtml.push(`<div class="wy-drag" style="left:${px(s.x)};top:${px(s.y)};${anim(`wy-drag${i}`)}">
    <div class="wy-chip" style="${anim(`wy-card${i}`)}"><span class="wy-av">${avatar(s.name, 60)}</span><div><b>${s.name}</b><span>${s.sub}</span></div></div>
    <div class="wy-touch" style="left:${px(CHIP.w - 120)};top:${px(CHIP.h / 2 - 55)};${anim(`wy-touch${i}`)}"></div>
  </div>`);
});

OTHERS.forEach((o, k) => {
  const t1 = DRAGS[0].drop + 0.25, t2 = DRAGS[1].drop + 0.25;
  const s1 = shift(o, 1), s2 = shift(o, 2);
  const ease = "animation-timing-function: cubic-bezier(.4,0,.2,1);";
  css.push(kf(`wy-list${k}`, [
    [[0, t1], `translate: 0 0; ${ease}`],
    [[t1 + REFLOW, t2], `translate: ${s1.x}px ${s1.y}px; ${ease}`],
    [[t2 + REFLOW, RESET], `translate: ${s2.x}px ${s2.y}px; ${ease}`],
    [[RESET + 0.5, LOOP], "translate: 0 0;"],
  ]));
});

// kafelek reaguje, gdy karta jest nad nim
css.push(kf("wy-target", [
  [[0, DRAGS[0].drop - 0.35], "scale: 1; background: #f7f8fa;"],
  [DRAGS[0].drop - 0.1, "scale: 1.02; background: #e2f7f3;"],
  [[DRAGS[0].drop + 0.25, DRAGS[1].drop - 0.35], "scale: 1; background: #f7f8fa;"],
  [DRAGS[1].drop - 0.1, "scale: 1.02; background: #e2f7f3;"],
  [[DRAGS[1].drop + 0.25, LOOP], "scale: 1; background: #f7f8fa;"],
]));
css.push(kf("wy-group", [
  [[0, MORPH], "opacity: 0; scale: .97; animation-timing-function: cubic-bezier(.3,1.5,.5,1);"],
  [[MORPH + 0.45, RESET], "opacity: 1; scale: 1;"],
  [[RESET + 0.4, LOOP], "opacity: 0; scale: 1;"],
]));
const TAGS = ["Dojazd 1 g.", "Ola 2 g.", "Kuba 2 g.", "Powrót 1 g."];
css.push(kf("wy-badge", [
  [[0, BADGE], "opacity: 0; scale: .6; translate: -40px 10px; animation-timing-function: cubic-bezier(.3,1.5,.5,1);"],
  [[BADGE + 0.5, RESET - 0.3], "opacity: 1; scale: 1; translate: 0 0; animation-timing-function: ease-in;"],
  [[RESET, LOOP], "opacity: 0; scale: .92; translate: 0 -20px;"],
]));
TAGS.forEach((_, i) => css.push(kf(`wy-tag${i}`, [
  [[0, BADGE + 0.4 + i * 0.25], "opacity: 0; scale: .5; animation-timing-function: cubic-bezier(.3,1.6,.5,1);"],
  [[BADGE + 0.7 + i * 0.25, LOOP], "opacity: 1; scale: 1;"],
])));

// ---------- Panel terminarza ----------
const hours = [];
for (let h = START; h <= 20; h++) hours.push(`<div class="wy-hour" style="top:${px(yAt(h))}"><span>${String(h).padStart(2, "0")}:00</span></div>`);
const lesson = (b, name, from, to) => `<div class="wy-lesson" style="${pos(b)}"><b>${name}</b><span>${SVG.car}WR7141Z</span><em>${from} - ${to}</em></div>`;
const local = (b) => b; // pozycje w panelu
const panel = `<div class="wy-panel" style="${pos(PANEL)}">
  ${hours.join("")}
  <div class="wy-col" style="left:${px(colX(0))}"></div><div class="wy-col" style="left:${px(colX(1))}"></div>
  ${lesson(local(box(1, 8, 10)), "Oliwia Sowa", "08:00", "10:00")}
  ${lesson(local(box(1, 10, 12)), "Filip Bąk", "10:00", "12:00")}
  <div class="wy-blocked" style="${pos(box(1, 12, 13))}"></div>
  ${lesson(local(box(1, 13, 15)), "Maja Lis", "13:00", "15:00")}
</div>`;

const tile = `<div class="wy-tile" style="${pos(TILE)}">
  <div class="wy-tile__title">Wyjazd Rzeszów</div>
  <div class="wy-tile__time">08:00 - 14:00</div>
  <div class="wy-tile__meta">6 godz. · 2 miejsca</div>
  ${slotHtml.join("\n")}
</div>
<div class="wy-groupTile" style="${pos(TILE)}">
  <div class="wy-tile__title">Wyjazd Rzeszów</div>
  <div class="wy-tile__time">Grupa · 08:00 - 14:00</div>
  <div class="wy-tile__meta">${SVG.car}WR7141Z<span>6 godz.</span></div>
  ${STUDENTS.map((s, i) => `<div class="wy-row" style="top:${ROWS[i]}px"><div class="wy-row__filled" style="opacity:1"><span class="wy-av">${avatar(s.name, ROW_H)}</span>${s.name}</div></div>`).join("\n")}
</div>`;

const badge = `<div class="wy-badge" style="left:${px(TILE.x + TILE.w - 40)};top:${px(TILE.y + 250)}">
  <div class="wy-badge__head"><i>${SVG.clock}</i><div><b>Czas podzielisz na miejscu</b><span>wyjazd 6 godz.</span></div></div>
  <div class="wy-badge__tags">${TAGS.map((t, i) => `<span class="${i === 0 || i === TAGS.length - 1 ? "muted" : ""}" style="${anim(`wy-tag${i}`)}">${t}</span>`).join("")}</div>
</div>`;

const SHEET_OUT = DRAGS[1].drop + 0.25 + REFLOW; // lista domknięta → kontener zjeżdża
css.push(kf("wy-sheetbox", [
  [[0, SHEET_OUT], "translate: 0 0; animation-timing-function: cubic-bezier(.5,0,.75,0);"],
  [[SHEET_OUT + 0.6, RESET - 0.7], "translate: 0 340px; animation-timing-function: cubic-bezier(.2,.8,.3,1);"],
  [[RESET - 0.1, LOOP], "translate: 0 0;"],
]));
// drugi badge: potwierdzenie przybycia
const BADGE2 = BADGE + 0.25; // razem z badge’em „Czas podzielisz na miejscu”
css.push(kf("wy-badge2", [
  [[0, BADGE2], "opacity: 0; scale: .6; translate: 40px 10px; animation-timing-function: cubic-bezier(.3,1.5,.5,1);"],
  [[BADGE2 + 0.5, RESET - 0.3], "opacity: 1; scale: 1; translate: 0 0; animation-timing-function: ease-in;"],
  [[RESET, LOOP], "opacity: 0; scale: .92; translate: 0 -20px;"],
]));
const userCheck = fs.readFileSync(path.join(__dirname, "../../assets/icons/user-check.svg"), "utf8").trim();
const badge2 = `<div class="wy-badge wy-badge--2" style="left:${px(TILE.x - 60)};top:${px(TILE.y + TILE.h + 40)}">
  <div class="wy-badge__head"><i>${userCheck}</i><div><b>Z opcją potwierdzenia przybycia</b></div></div>
</div>`;
const sheet = `<div class="wy-sheetbox" style="${anim("wy-sheetbox")}"><div class="wy-sheet" style="${pos(SHEET)}"><div class="wy-sheet__title">Kursanci</div>
</div>
${OTHERS.map((o, k) => `<div class="wy-chip wy-chip--static" style="${pos({ ...o, w: CHIP.w, h: CHIP.h })}${anim(`wy-list${k}`)}"><span class="wy-av">${avatar(o.name, 60)}</span><div><b>${o.name}</b><span>${o.sub}</span></div></div>`).join("\n")}</div>`;

const style = `
.wy-panel { position: absolute; overflow: hidden; isolation: isolate; background: #fff; border-radius: 36px; font-family: var(--display);
  box-shadow: 0 2px 4px rgba(40,20,90,.06), 0 30px 70px rgba(60,30,130,.16); }
.wy-hour { position: absolute; left: 0; right: 0; height: 0; border-top: 2px dashed #ecebf0; }
.wy-hour span { position: absolute; left: 0; width: ${GUTTER - 16}px; top: -13px; text-align: right; font: 500 20px/26px var(--display); color: #a19caa; background: #fff; }
.wy-col { position: absolute; top: 0; bottom: 0; width: 0; border-left: 2px solid #f0eff3; }
.wy-blocked { position: absolute; border-radius: 22px; background: repeating-linear-gradient(135deg, #e6e6ea 0 14px, #eeeef1 14px 28px); }
.wy-lesson { position: absolute; border-radius: 22px; padding: 14px 20px; background: #13b8a6; color: #fff; display: flex; flex-direction: column; gap: 4px; }
.wy-lesson b { font-size: 26px; font-weight: 600; white-space: nowrap; }
.wy-lesson span { display: flex; align-items: center; gap: 10px; font-size: 20px; font-weight: 500; opacity: .88; }
.wy-lesson svg { width: 22px; height: 22px; }
.wy-lesson em { font-style: normal; font-size: 22px; font-weight: 600; }
.wy-tile, .wy-groupTile { position: absolute; border-radius: 26px; font-family: var(--display); }
.wy-tile { border: 5px dashed #10b09e; background: #f7f8fa; color: #0b9a8a; ${anim("wy-target")} }
.wy-groupTile { color: #fff; background: linear-gradient(160deg, #13b8a6 0%, #2cc4b2 55%, #7ddccf 100%); box-shadow: 0 20px 40px rgba(16,150,135,.25); opacity: 0; ${anim("wy-group")} }
.wy-tile__title { position: absolute; left: ${PAD}px; right: ${PAD}px; top: 18px; font-size: 32px; line-height: 38px; font-weight: 600; letter-spacing: -0.01em; }
.wy-tile__time { position: absolute; left: ${PAD}px; top: 58px; font-size: 30px; line-height: 38px; font-weight: 600; }
.wy-tile__meta { position: absolute; left: ${PAD}px; top: 102px; display: flex; align-items: center; gap: 10px; font-size: 22px; line-height: 28px; font-weight: 500; opacity: .85; }
.wy-tile__meta svg { width: 26px; height: 26px; }
.wy-tile__meta span { margin-left: 14px; }
.wy-tile .wy-tile__title, .wy-tile .wy-tile__time, .wy-tile .wy-tile__meta { margin: -5px; }
.wy-tile .wy-row { margin-left: -5px; margin-top: -5px; }
.wy-row { position: absolute; left: ${PAD}px; right: ${PAD}px; height: ${ROW_H}px; }
.wy-row__empty, .wy-row__filled { position: absolute; inset: 0; display: flex; align-items: center; gap: 18px; font-size: 27px; font-weight: 600; white-space: nowrap; transform-origin: ${ROW_H / 2}px 50%; }
.wy-row__empty i { width: ${ROW_H - 8}px; height: ${ROW_H - 8}px; margin: 4px; border-radius: 50%; border: 4px dashed currentColor; }
.wy-av { flex: none; display: block; border-radius: 50%; line-height: 0; box-shadow: 0 0 0 3px rgba(255,255,255,.9); }
.wy-av svg { display: block; }
.wy-sheetbox { position: absolute; left: 0; top: 0; }
.wy-sheet { position: absolute; background: #fff; border-radius: 34px 34px 0 0; box-shadow: 0 -16px 40px rgba(60,30,130,.14); font-family: var(--display); }
.wy-sheet__title { position: absolute; left: 34px; top: 20px; font-size: 24px; font-weight: 600; color: var(--muted); }
.wy-drag { position: absolute; width: ${CHIP.w}px; height: ${CHIP.h}px; z-index: 6; }
.wy-chip { position: absolute; inset: 0; display: flex; align-items: center; gap: 16px; padding: 0 16px; background: #fff; border: 2px solid #ece8f5; border-radius: 24px; font-family: var(--display); }
.wy-chip--static { inset: auto; box-shadow: 0 10px 24px rgba(60,30,130,.12); }
.wy-chip b { display: block; font-size: 24px; font-weight: 600; color: var(--ink); white-space: nowrap; }
.wy-chip div > span { font-size: 18px; font-weight: 500; color: var(--muted); }
.wy-touch { position: absolute; width: 110px; height: 110px; border-radius: 50%;
  background: radial-gradient(circle, rgba(255,255,255,.75) 0%, rgba(255,255,255,.45) 60%, rgba(255,255,255,.25) 100%);
  border: 2px solid rgba(255,255,255,.95); box-shadow: 0 6px 18px rgba(30,20,60,.28); opacity: 0; }
.wy-badge { position: absolute; z-index: 7; padding: 18px 22px; background: #fff; border-radius: 26px; rotate: 2deg; font-family: var(--display);
  box-shadow: 0 24px 50px rgba(60,30,130,.2), 0 4px 10px rgba(60,30,130,.08); opacity: 0; ${anim("wy-badge")} }
.wy-badge--2 { rotate: -2deg; ${anim("wy-badge2")} }
.wy-badge__head { display: flex; align-items: center; gap: 16px; }
.wy-badge__head i { width: 56px; height: 56px; border-radius: 17px; background: #efe9fb; color: var(--accent); display: grid; place-items: center; }
.wy-badge__head svg { width: 30px; height: 30px; }
.wy-badge__head b { display: block; font-size: 26px; font-weight: 600; color: var(--ink); }
.wy-badge__head span { font-size: 19px; font-weight: 500; color: var(--muted); }
.wy-badge__tags { display: flex; gap: 8px; margin-top: 14px; }
.wy-badge__tags span { font: 600 19px/1 var(--display); padding: 10px 13px; border-radius: 10px; background: #ddf5f0; color: #0b9a8a; white-space: nowrap; }
.wy-badge__tags span.muted { background: #f4f3f7; color: #625d68; }
`;

const html = `<!-- Wygenerowane przez gen.js — nie edytuj ręcznie. Pętla ${LOOP} s. -->
<style>${style}
${css.join("\n")}
</style>
${panel}
${tile}
${badge}
${badge2}
${sheet}
${dragHtml.join("\n")}
`;
fs.writeFileSync(path.join(__dirname, "scene.html"), html);
console.log(`✓ scene.html (pętla ${LOOP} s)`);
