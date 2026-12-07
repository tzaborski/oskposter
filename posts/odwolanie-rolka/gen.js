#!/usr/bin/env node
// Generuje scene.html (terminarz + animacja odwołania zajęć i wysyłki powiadomień push).
// Użycie: node posts/odwolanie-rolka/gen.js   — czasy poniżej w sekundach, pętla LOOP s.
const fs = require("fs");
const path = require("path");

const LOOP = 21.5;
const pct = (t) => `${((t / LOOP) * 100).toFixed(3)}%`;
// stops: [[t | [t1, t2, ...], "css"], ...]
function kf(name, stops) {
  const body = stops
    .map(([t, css]) => `  ${(Array.isArray(t) ? t : [t]).map(pct).join(", ")} { ${css} }`)
    .join("\n");
  return `@keyframes ${name} {\n${body}\n}`;
}
const anim = (name) => `animation: ${name} ${LOOP}s infinite;`;

// ---------- Geometria (px w scenie 1080×1350) ----------
const PANEL = { x: 130, y: 390, w: 820, h: 1010 };
const GUTTER = 96, COL = 380, HEAD = 150, HOUR = 84, START = 5;
const yAt = (h) => HEAD + (h - START) * HOUR;
const colX = (c) => GUTTER + c * COL;
// kafelek w panelu: kolumna, od, do (godziny dziesiętne)
const box = (c, from, to) => ({ x: colX(c) + 12, y: yAt(from) + 4, w: COL - 24, h: yAt(to) - yAt(from) - 8 });
const abs = (b) => ({ ...b, x: b.x + PANEL.x, y: b.y + PANEL.y });

const TARGET = abs(box(0, 8.5, 10.5)); // Lucjan Pluta — odwoływane zajęcia
const MENU = { x: TARGET.x, y: TARGET.y + TARGET.h + 18, w: 370, pad: 12, item: 88 };
const MODAL = { x: 190, y: 470, w: 700, h: 624 };

// ---------- Oś czasu (s) ----------
const T = {
  hold: 1.2, lift: 2.2, menu: 2.4, tapCancel: 4.0, modal: 4.8,
  tapCheck: 6.6, tapCta: 8.0, done: 8.6, send: 9.4, sent: 14.0,
  close: 16.0, pulse: 16.8, booked: 17.8, reset: 20.6,
};
const SENT = 61;

const SVG = {
  car: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>`,
  pencil: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/></svg>`,
  calX: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18m-7 4-4 4m0-4 4 4"/></svg>`,
  x: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>`,
  chevron: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`,
  check: (cls) => `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path class="${cls}" d="M5 12.5l4.5 4.5L19 7.5"/></svg>`,
  checks: `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 7 17l-5-5"/><path d="m22 10-7.5 7.5L13 16"/></svg>`,
};

const px = (n) => `${Math.round(n)}px`;
const pos = (b) => `left:${px(b.x)};top:${px(b.y)};width:${px(b.w)};${b.h ? `height:${px(b.h)};` : ""}`;

const lesson = (b, name, from, to, cls = "", extra = "") =>
  `<div class="od-tile ${cls}" style="${pos(b)}${extra}">
    <div class="od-tile__name">${name}</div>
    <div class="od-tile__meta">${SVG.car}<span>WR7141Z</span><span>2 godz.</span></div>
    <div class="od-tile__time">${from} - ${to}</div>
  </div>`;
const blocked = (b) => `<div class="od-blocked" style="${pos(b)}"></div>`;

// ---------- Panel terminarza ----------
const hours = [];
for (let h = 6; h <= 16; h++) {
  hours.push(`<div class="od-hour" style="top:${px(yAt(h))}"><span>${String(h).padStart(2, "0")}:00</span></div>`);
}
const panel = `<div class="od-panel" style="${pos(PANEL)}">
  ${hours.join("")}
  <div class="od-col" style="left:${px(colX(0))}"></div><div class="od-col" style="left:${px(colX(1))}"></div>
  <div class="od-head" style="left:${px(colX(0))}"><b>7 grudnia</b><span>Poniedziałek</span></div>
  <div class="od-head" style="left:${px(colX(1))}"><b>8 grudnia</b><span>Wtorek</span></div>
  ${blocked(box(0, 5, 6.5))}
  ${lesson(box(0, 6.5, 8.5), "Martyna Kowal", "06:30", "08:30")}
  ${lesson(box(0, 11, 13), "Robert Jarząbek", "11:00", "13:00")}
  ${lesson(box(0, 13, 15), "Mariia Prokop", "13:00", "15:00")}
  ${blocked(box(1, 5, 7))}
  ${lesson(box(1, 7, 9), "Kacper Nowak", "07:00", "09:00")}
  ${lesson(box(1, 9, 11), "Julia Zielińska", "09:00", "11:00")}
  ${blocked(box(1, 11, 13), false)}
  ${lesson(box(1, 13, 15), "Oskar Lis", "13:00", "15:00")}
</div>`;

// ---------- Dotknięcia ----------
// press = moment naciśnięcia, out = puszczenie (long press = dłuższe przytrzymanie)
const taps = [
  { x: TARGET.x + 230, y: TARGET.y + 90, press: T.hold + 0.2, out: T.menu + 0.15 },
  { x: MENU.x + 110, y: MENU.y + MENU.pad + MENU.item * 1.5, press: T.tapCancel, out: T.tapCancel + 0.3 },
  { x: MODAL.x + 44 + 20, y: MODAL.y + 392 + 32, press: T.tapCheck, out: T.tapCheck + 0.3 },
  { x: MODAL.x + 44 + 298 + 16 + 149, y: MODAL.y + 540, press: T.tapCta, out: T.tapCta + 0.3 },
];
const tapCss = taps.map((t, i) => kf(`od-touch${i}`, [
  [[0, t.press - 0.25], "opacity: 0; scale: 1.25;"],
  [t.press, "opacity: 1; scale: .85;"],
  [t.out, "opacity: 1; scale: .85;"],
  [t.out + 0.25, "opacity: 0; scale: 1.15;"],
  [LOOP, "opacity: 0; scale: 1.15;"],
]));
const tapHtml = taps.map((t, i) => `<div class="od-touch" style="left:${px(t.x - 55)};top:${px(t.y - 55)};${anim(`od-touch${i}`)}"></div>`);

// ---------- Powiadomienia push ----------
const N = 8, FLY = 2.2;
const jitter = [-30, 40, -60, 20, 55, -45, 10, -20];
const tilt = [-2, 2.5, -1.5, 3, -2.5, 1.5, -1, 2];
const notifCss = [], notifHtml = [];
for (let i = 0; i < N; i++) {
  const s = T.send + 0.1 + i * ((T.sent - T.send - FLY * 0.6) / (N - 1));
  const dx = jitter[i % jitter.length], r = tilt[i % tilt.length];
  // jeden płynny ruch w górę (bez „wyskoku”); opacity ma własne punkty
  notifCss.push(kf(`od-n${i}`, [
    [[0, s], `opacity: 0; translate: 0 0; rotate: 0deg; animation-timing-function: cubic-bezier(.45,.2,.75,.75);`],
    [s + 0.3, `opacity: 1;`],
    [s + FLY - 0.6, `opacity: 1;`],
    [[s + FLY, LOOP], `opacity: 0; translate: ${dx}px -680px; rotate: ${r}deg;`],
  ]));
  notifHtml.push(`<div class="od-push" style="${anim(`od-n${i}`)}">
    <img class="od-push__icon" src="oskapp.png" alt="">
    <div class="od-push__body"><div class="od-push__app">OSKAdmin<span>teraz</span></div>
      <b>Zwolnił się termin jazdy</b>
      <p>Pon, 7 grudnia · 08:30–10:30. Zarezerwuj, zanim zrobi to ktoś inny.</p></div>
  </div>`);
}

// ---------- Keyframes ----------
const css = [
  kf("od-dim", [
    [[0, T.lift - 0.1], "opacity: 0;"],
    [[T.menu, T.modal - 0.1], "opacity: 1;"],
    [[T.modal + 0.3, LOOP], "opacity: 0;"],
  ]),
  kf("od-target", [
    [[0, T.hold + 0.1], "opacity: 1; scale: 1; box-shadow: 0 0 0 rgba(30,80,160,0);"],
    [T.hold + 0.3, "scale: .97; box-shadow: 0 0 0 rgba(30,80,160,0); animation-timing-function: cubic-bezier(.3,1.6,.5,1);"],
    [[T.lift, T.modal - 0.15], "opacity: 1; scale: 1.05; box-shadow: 0 26px 50px rgba(30,80,160,.35);"],
    [[T.modal + 0.15, T.done], "opacity: 1; scale: 1; box-shadow: 0 0 0 rgba(30,80,160,0);"],
    [[T.done + 0.3, T.reset], "opacity: 0; scale: 1;"],
    [[T.reset + 0.5, LOOP], "opacity: 1; scale: 1; box-shadow: 0 0 0 rgba(30,80,160,0);"],
  ]),
  kf("od-free", [
    [[0, T.done], "opacity: 0; scale: 1;"],
    [[T.done + 0.3, T.pulse], "opacity: 1; scale: 1;"],
    [T.pulse + 0.3, "opacity: 1; scale: 1.04;"],
    [[T.pulse + 0.6, T.booked], "opacity: 1; scale: 1;"],
    [[T.booked + 0.25, LOOP], "opacity: 0; scale: 1;"],
  ]),
  kf("od-booked", [
    [[0, T.booked - 0.05], "opacity: 0; scale: .85;"],
    [T.booked + 0.25, "opacity: 1; scale: 1.04;"],
    [[T.booked + 0.45, T.reset], "opacity: 1; scale: 1;"],
    [[T.reset + 0.5, LOOP], "opacity: 0; scale: 1;"],
  ]),
  kf("od-badge", [
    [[0, T.booked + 0.3], "opacity: 0; scale: .6; translate: -40px 20px; animation-timing-function: cubic-bezier(.3,1.5,.5,1);"],
    [[T.booked + 0.75, T.reset - 0.1], "opacity: 1; scale: 1; translate: 0 0; animation-timing-function: ease-in;"],
    [[T.reset + 0.2, LOOP], "opacity: 0; scale: .9; translate: 0 -20px;"],
  ]),
  kf("od-menu", [
    [[0, T.menu - 0.05], "opacity: 0; scale: .9; translate: 0 -14px; animation-timing-function: cubic-bezier(.3,1.4,.5,1);"],
    [[T.menu + 0.25, T.modal - 0.2], "opacity: 1; scale: 1; translate: 0 0;"],
    [[T.modal + 0.05, LOOP], "opacity: 0; scale: .96; translate: 0 0;"],
  ]),
  kf("od-menu-hit", [
    [[0, T.tapCancel - 0.05], "background: rgba(229,72,77,0);"],
    [[T.tapCancel + 0.05, T.modal], "background: rgba(229,72,77,.12);"],
    [[T.modal + 0.1, LOOP], "background: rgba(229,72,77,0);"],
  ]),
  kf("od-veil", [
    [[0, T.modal - 0.1], "opacity: 0;"],
    [[T.modal + 0.3, T.close], "opacity: 1;"],
    [[T.close + 0.4, LOOP], "opacity: 0;"],
  ]),
  kf("od-modal", [
    [[0, T.modal], "opacity: 0; scale: .88; translate: 0 40px; animation-timing-function: cubic-bezier(.3,1.4,.5,1);"],
    [[T.modal + 0.4, T.close], "opacity: 1; scale: 1; translate: 0 0; animation-timing-function: ease-in;"],
    [[T.close + 0.4, LOOP], "opacity: 0; scale: .94; translate: 0 0;"],
  ]),
  kf("od-form", [
    [[0, T.done - 0.1], "opacity: 1; scale: 1;"],
    [[T.done + 0.15, LOOP], "opacity: 0; scale: .97;"],
  ]),
  kf("od-done", [
    [[0, T.done], "opacity: 0; scale: 1.03;"],
    [[T.done + 0.3, LOOP], "opacity: 1; scale: 1;"],
  ]),
  kf("od-checkbox", [
    [[0, T.tapCheck], "background: #fff; border-color: #cfc8e2;"],
    [[T.tapCheck + 0.12, LOOP], "background: var(--accent); border-color: var(--accent);"],
  ]),
  kf("od-checkmark", [
    [[0, T.tapCheck + 0.05], "stroke-dashoffset: 40;"],
    [[T.tapCheck + 0.3, LOOP], "stroke-dashoffset: 0;"],
  ]),
  kf("od-cta", [
    [[0, T.tapCta - 0.05], "scale: 1; filter: brightness(1);"],
    [T.tapCta + 0.08, "scale: .94; filter: brightness(.9);"],
    [[T.tapCta + 0.35, LOOP], "scale: 1; filter: brightness(1);"],
  ]),
  kf("od-donecheck", [
    [[0, T.done + 0.2], "stroke-dashoffset: 40;"],
    [[T.done + 0.6, LOOP], "stroke-dashoffset: 0;"],
  ]),
  kf("od-progress", [
    [[0, T.send], "scale: 0 1; animation-timing-function: cubic-bezier(.4,.1,.6,1);"],
    [[T.sent, LOOP], "scale: 1 1;"],
  ]),
  kf("od-count", [
    [[0, T.send], "--od-sent: 0; animation-timing-function: cubic-bezier(.4,.1,.6,1);"],
    [[T.sent, LOOP], `--od-sent: ${SENT};`],
  ]),
  kf("od-sending", [
    [[0, T.sent], "opacity: 1;"],
    [[T.sent + 0.2, LOOP], "opacity: 0;"],
  ]),
  kf("od-sentmsg", [
    [[0, T.sent + 0.1], "opacity: 0; translate: 0 8px;"],
    [[T.sent + 0.35, LOOP], "opacity: 1; translate: 0 0;"],
  ]),
  ...tapCss,
  ...notifCss,
].join("\n");

const style = `
@property --od-sent { syntax: "<integer>"; inherits: false; initial-value: 0; }
.od-panel { position: absolute; overflow: hidden; isolation: isolate; background: #fff; border-radius: 36px; font-family: var(--display);
  box-shadow: 0 2px 4px rgba(40,20,90,.06), 0 30px 70px rgba(60,30,130,.16); }
.od-hour { position: absolute; left: 0; right: 0; height: 0; border-top: 2px dashed #ecebf0; }
.od-hour span { position: absolute; left: 0; width: ${GUTTER - 16}px; top: -13px; text-align: right; font: 500 20px/26px var(--display); color: #a19caa; background: #fff; }
.od-col { position: absolute; top: 0; bottom: 0; width: 0; border-left: 2px solid #f0eff3; }
.od-head { position: absolute; top: 0; width: ${COL}px; height: ${HEAD}px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; background: #fff; border-bottom: 2px solid #f0eff3; z-index: 2; }
.od-head b { font-size: 42px; font-weight: 600; letter-spacing: -0.02em; color: #1d1b20; }
.od-head span { font-size: 28px; font-weight: 500; color: #85808c; }
.od-blocked { position: absolute; border-radius: 22px; display: grid; place-items: center;
  background: repeating-linear-gradient(135deg, #e6e6ea 0 14px, #eeeef1 14px 28px); }
.od-tile { position: absolute; border-radius: 22px; padding: 16px 22px; background: #4191fb; color: #fff; font-family: var(--display); }
.od-tile__name { font-size: 28px; line-height: 34px; font-weight: 600; letter-spacing: -0.01em; white-space: nowrap; }
.od-tile__meta { display: flex; align-items: center; gap: 12px; margin-top: 6px; font-size: 21px; line-height: 26px; font-weight: 500; color: rgba(255,255,255,.88); }
.od-tile__meta svg { width: 24px; height: 24px; }
.od-tile__meta span + span { margin-left: 6px; }
.od-tile__time { display: inline-block; margin-top: 12px; padding: 5px 16px; border-radius: 14px; background: rgba(255,255,255,.16); font-size: 26px; line-height: 34px; font-weight: 600; }
.od-dim { position: absolute; border-radius: 36px; background: rgba(246,241,252,.6); opacity: 0; ${anim("od-dim")} }
.od-target { transform-origin: 50% 50%; ${anim("od-target")} }
.od-free { position: absolute; border: 5px dashed #3d8bfd; border-radius: 22px; background: #f7f8fa; color: #3d8bfd;
  display: flex; flex-direction: column; align-items: center; justify-content: center; font-family: var(--display); opacity: 0; ${anim("od-free")} }
.od-free b { font-size: 34px; line-height: 40px; font-weight: 600; }
.od-free span { font-size: 25px; font-weight: 500; }
.od-booked { opacity: 0; ${anim("od-booked")} }
.od-badge { position: absolute; display: flex; align-items: center; gap: 18px; padding: 18px 26px 18px 18px; background: #fff; border-radius: 26px; rotate: 3deg;
  box-shadow: 0 24px 50px rgba(60,30,130,.2), 0 4px 10px rgba(60,30,130,.08); font-family: var(--display); opacity: 0; ${anim("od-badge")} }
.od-badge i { width: 60px; height: 60px; border-radius: 18px; background: #22c55e; display: grid; place-items: center; box-shadow: 0 8px 18px rgba(34,197,94,.35); }
.od-badge i svg { width: 34px; height: 34px; }
.od-badge b { display: block; font-size: 25px; font-weight: 600; color: var(--ink); }
.od-badge span { font-size: 21px; font-weight: 500; color: var(--muted); }
.od-menu { position: absolute; padding: ${MENU.pad}px; background: #fff; border-radius: 28px; transform-origin: 30% 0;
  box-shadow: 0 24px 50px rgba(60,30,130,.2), 0 4px 10px rgba(60,30,130,.08); opacity: 0; ${anim("od-menu")} }
.od-menu div { display: flex; align-items: center; gap: 20px; height: ${MENU.item}px; padding: 0 24px; border-radius: 18px; font: 500 33px var(--display); color: #1d1b20; }
.od-menu svg { width: 36px; height: 36px; }
.od-menu .od-menu__cancel { color: #e5484d; ${anim("od-menu-hit")} }
.od-veil { position: absolute; left: 0; right: 0; top: ${PANEL.y - 60}px; bottom: 0;
  -webkit-mask-image: linear-gradient(transparent, #000 60px); mask-image: linear-gradient(transparent, #000 60px); background: rgba(246,241,252,.55); backdrop-filter: blur(4px); opacity: 0; ${anim("od-veil")} }
.od-pushes { position: absolute; inset: 0; }
.od-push { position: absolute; left: 240px; top: 500px; width: 600px; display: flex; gap: 20px; padding: 22px 26px 22px 22px;
  background: rgba(255,255,255,.94); border-radius: 30px; font-family: var(--display);
  box-shadow: 0 24px 50px rgba(60,30,130,.22), 0 4px 10px rgba(60,30,130,.08); opacity: 0; }
.od-push__icon { flex: none; width: 64px; height: 64px; border-radius: 15px; box-shadow: 0 2px 6px rgba(60,30,10,.15); }
.od-push__body { flex: 1; min-width: 0; }
.od-push__app { display: flex; justify-content: space-between; font-size: 19px; font-weight: 600; color: #85808c; letter-spacing: .02em; text-transform: uppercase; }
.od-push__app span { text-transform: none; font-weight: 500; letter-spacing: 0; }
.od-push b { display: block; margin-top: 4px; font-size: 25px; line-height: 30px; font-weight: 600; color: var(--ink); }
.od-push p { margin-top: 2px; font-size: 21px; line-height: 27px; font-weight: 500; color: #4b4651; }
.od-modal { position: absolute; background: #fff; border-radius: 40px; font-family: var(--display); color: var(--ink);
  box-shadow: 0 40px 90px rgba(60,30,130,.25), 0 6px 16px rgba(60,30,130,.1); opacity: 0; ${anim("od-modal")} }
.od-form, .od-done { position: absolute; inset: 0; }
.od-form { ${anim("od-form")} }
.od-form > * { position: absolute; left: 44px; right: 44px; }
.od-form__title { top: 44px; height: 48px; display: flex; justify-content: space-between; align-items: center; font-size: 38px; font-weight: 600; letter-spacing: -0.02em; }
.od-form__title svg { width: 34px; height: 34px; color: #a19caa; }
.od-info { top: 120px; height: 96px; display: flex; flex-direction: column; justify-content: center; padding-left: 30px; border-radius: 20px; background: #f3f6fc; overflow: hidden; }
.od-info::before { content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 8px; background: #4191fb; }
.od-info b { font-size: 26px; font-weight: 600; }
.od-info span { font-size: 21px; font-weight: 500; color: var(--muted); margin-top: 2px; }
.od-label { top: 246px; font-size: 21px; line-height: 28px; font-weight: 500; color: var(--muted); }
.od-select { top: 286px; height: 76px; display: flex; align-items: center; justify-content: space-between; padding: 0 24px; border: 2px solid #e3dff0; border-radius: 18px; font-size: 25px; font-weight: 500; }
.od-select svg { width: 28px; height: 28px; color: #85808c; }
.od-check { top: 392px; height: 64px; display: flex; align-items: center; gap: 20px; font-size: 24px; line-height: 31px; font-weight: 500; }
.od-check i { flex: none; width: 40px; height: 40px; border-radius: 11px; border: 2.5px solid #cfc8e2; display: grid; place-items: center; ${anim("od-checkbox")} }
.od-check i svg { width: 28px; height: 28px; }
.od-check i path { stroke-dasharray: 40; stroke-dashoffset: 40; ${anim("od-checkmark")} }
.od-buttons { top: 500px; height: 80px; display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.od-buttons div { display: grid; place-items: center; border-radius: 22px; font-size: 28px; font-weight: 600; }
.od-buttons .od-ghost { border: 2px solid #e3dff0; color: #4b4651; }
.od-buttons .od-cta { background: #e5484d; color: #fff; box-shadow: 0 14px 30px rgba(229,72,77,.35); ${anim("od-cta")} }
.od-done { display: flex; flex-direction: column; align-items: center; text-align: center; opacity: 0; ${anim("od-done")} }
.od-done__icon { margin-top: 56px; width: 112px; height: 112px; border-radius: 50%; background: #22c55e; display: grid; place-items: center; box-shadow: 0 12px 28px rgba(34,197,94,.4); }
.od-done__icon svg { width: 62px; height: 62px; }
.od-done__icon path { stroke-dasharray: 40; stroke-dashoffset: 40; ${anim("od-donecheck")} }
.od-done h3 { margin-top: 28px; font-size: 40px; line-height: 48px; font-weight: 600; letter-spacing: -0.02em; }
.od-done__status { position: relative; margin-top: 10px; height: 32px; width: 100%; font-size: 24px; line-height: 32px; font-weight: 500; color: var(--muted); }
.od-done__status span { position: absolute; inset: 0; }
.od-done__status span:first-child { ${anim("od-sending")} }
.od-done__status span:last-child { color: #16a34a; opacity: 0; ${anim("od-sentmsg")} }
.od-count { margin-top: 22px; font-size: 96px; line-height: 100px; font-weight: 700; letter-spacing: -0.03em; color: var(--accent); counter-reset: od var(--od-sent); ${anim("od-count")} }
.od-count::after { content: counter(od); }
.od-count__label { font-size: 24px; font-weight: 500; color: var(--muted); }
.od-bar { margin-top: 30px; width: 520px; height: 16px; border-radius: 8px; background: #efeaf8; overflow: hidden; }
.od-bar i { display: block; height: 100%; border-radius: 8px; background: linear-gradient(90deg, #8a64e8, var(--accent)); transform-origin: 0 50%; scale: 0 1; ${anim("od-progress")} }
.od-touch { position: absolute; width: 110px; height: 110px; border-radius: 50%; z-index: 20;
  background: radial-gradient(circle, rgba(255,255,255,.75) 0%, rgba(255,255,255,.45) 60%, rgba(255,255,255,.25) 100%);
  border: 2px solid rgba(255,255,255,.95); box-shadow: 0 6px 18px rgba(30,20,60,.28); opacity: 0; }
`;

const html = `<!-- Wygenerowane przez gen.js — nie edytuj ręcznie. Pętla ${LOOP} s. -->
<style>${style}
${css}
</style>
${panel}
<div class="od-dim" style="${pos(PANEL)}"></div>
${lesson(TARGET, "Lucjan Pluta", "08:30", "10:30", "od-target")}
<div class="od-free" style="${pos(TARGET)}"><b>2 godz.</b><span>08:30 - 10:30</span></div>
${lesson(TARGET, "Natalia Wójcik", "08:30", "10:30", "od-booked")}
<div class="od-badge" style="left:${px(TARGET.x + TARGET.w - 30)};top:${px(TARGET.y - 70)}"><i>${SVG.checks}</i><div><b>Termin znów zajęty</b><span>Natalia zarezerwowała w aplikacji</span></div></div>
<div class="od-menu" style="${pos(MENU)}">
  <div>${SVG.pencil}Edytuj</div>
  <div class="od-menu__cancel">${SVG.calX}Odwołaj</div>
</div>
<div class="od-veil"></div>
<div class="od-pushes">
${notifHtml.join("\n")}
</div>
<div class="od-modal" style="${pos(MODAL)}">
  <div class="od-form">
    <div class="od-form__title">Odwołaj zajęcia${SVG.x}</div>
    <div class="od-info"><b>Lucjan Pluta</b><span>Pon, 7 grudnia · 08:30–10:30 · Artur Chmiel</span></div>
    <div class="od-label">Powód odwołania</div>
    <div class="od-select">Kursant odwołał po czasie${SVG.chevron}</div>
    <div class="od-check"><i>${SVG.check("")}</i>Wyślij powiadomienie do kursantów o wolnym terminie</div>
    <div class="od-buttons"><div class="od-ghost">Anuluj</div><div class="od-cta">Odwołaj</div></div>
  </div>
  <div class="od-done">
    <div class="od-done__icon">${SVG.check("")}</div>
    <h3>Zajęcia odwołane</h3>
    <div class="od-done__status"><span>Wysyłam powiadomienia o wolnym terminie…</span><span>Powiadomienia wysłane</span></div>
    <div class="od-count"></div>
    <div class="od-count__label">powiadomionych kursantów</div>
    <div class="od-bar"><i></i></div>
  </div>
</div>
${tapHtml.join("\n")}
`;

fs.writeFileSync(path.join(__dirname, "scene.html"), html);
console.log(`✓ scene.html (pętla ${LOOP} s)`);
