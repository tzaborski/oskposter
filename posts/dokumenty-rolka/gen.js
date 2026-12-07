#!/usr/bin/env node
// Generuje scene.html: dokumenty do urzędu (wzory z oskapi) spadają jeden na drugi,
// przy każdym badge z urzędem, na końcu chip „dopasowane do urzędu”.
// Użycie: node posts/dokumenty-rolka/gen.js   — czasy w sekundach, pętla LOOP s.
const fs = require("fs");
const path = require("path");

const LOOP = 17;
const pct = (t) => `${((t / LOOP) * 100).toFixed(3)}%`;
function kf(name, stops) {
  const body = stops.map(([t, css]) => `  ${(Array.isArray(t) ? t : [t]).map(pct).join(", ")} { ${css} }`).join("\n");
  return `@keyframes ${name} {\n${body}\n}`;
}
const anim = (name) => `animation: ${name} ${LOOP}s infinite;`;
const icon = (name) => fs.readFileSync(path.join(__dirname, "../../assets/icons", `${name}.svg`), "utf8").trim();
const LANDMARK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 18v-7"/><path d="M11.12 2.198a2 2 0 0 1 1.76.006l7.866 3.847c.476.233.31.949-.22.949H3.474c-.53 0-.695-.716-.22-.949z"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M3 22h18"/><path d="M6 18v-7"/></svg>`;

// ---------- Geometria ----------
const A4 = { w: 794, h: 1123 }; // A4 @96 dpi — dokument renderowany 1:1 jak w oskapi, potem skalowany
const DOC = { w: 860 }; // większe niż kadr — widać górę dokumentu
DOC.scale = DOC.w / A4.w;
DOC.h = Math.round(A4.h * DOC.scale);
DOC.x = (1080 - DOC.w) / 2; // wystaje za prawą i dolną krawędź
DOC.y = 390;

// ---------- Oś czasu ----------
const LANDS = [1.0, 3.4, 5.8, 8.2]; // dokumenty 1..4 (0 leży od początku)
const FALL = 0.8; // wjazd z prawego dolnego rogu
const FINAL = 10.0; // chip końcowy
const EXIT = 15.6; // stos się zwija do dokumentu bazowego

// ---------- Dane (fikcyjne) ----------
const BRANCH = `<p><strong>Szkoła Jazdy „Start”</strong><br>ul. Długa 12, 80-001 Gdańsk<br>NIP: 000-000-00-00, REGON: 000000000</p>`;
const people = ["Anna Nowicka", "Jakub Wrona", "Zofia Mazur", "Michał Kaczor", "Oliwia Sowa", "Filip Bąk", "Maja Lis"];
const pesel = (i) => `0${(i * 7 + 2) % 10}2${(i * 3 + 1) % 10}1•••••`;
const signature = (city = "Gdańsk", note = "(podpis kierownika ośrodka szkolenia)") =>
  `<div class="doc-signature-row"><p>${city}, dnia 08.12.2026 r.</p><div class="doc-signature"><div class="doc-signature-name"></div><div class="doc-signature-line">${note}</div></div></div>`;
const table = (head, rows) =>
  `<table><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

const DOCS = [
  {
    // 0 — wzór ogólny, leży od początku (kadr PNG)
    rotate: -1.5, dx: -6,
    body: `<p class="doc-right">Gdańsk, dnia 08.12.2026 r.</p>
<h1>Informacja o terminie, czasie i miejscu rozpoczęcia pierwszych zajęć wraz z listą uczestników kursu</h1>
${BRANCH}
${table(["Lp.", "Imię", "Nazwisko", "PESEL", "Data pierwszych zajęć", "Miejsce"], people.map((p, i) => [i + 1, p.split(" ")[0], p.split(" ")[1], pesel(i), "12.01.2027", "ul. Długa 12"]))}
${signature()}`,
  },
  {
    rotate: 2.5, dx: 10,
    badge: { side: "left", y: 560, icon: LANDMARK, title: "Gdańsk", text: "wzór zawiadomienia urzędu" },
    body: `<p class="doc-right">Załącznik nr 1</p>
<h1>ZAWIADOMIENIE</h1>
<h2><strong>o zgłoszeniu informacji o terminie, czasie i miejscu prowadzenia pierwszych zajęć teoretycznych wraz z listą uczestników kursu</strong></h2>
<h3>1) Firma Przedsiębiorcy (imię i nazwisko):</h3>
${BRANCH}
<h3>2) Numer ośrodka szkolenia kierowców:</h3>
<div class="doc-boxes">${"00012345".split("").map((d) => `<span>${d}</span>`).join("")}</div>
<h3>4) Lista uczestników kursu:</h3>
${table(["Lp.", "Imię i nazwisko", "Kat.", "PESEL", "Poz. w książce"], people.slice(0, 5).map((p, i) => [i + 1, p, "B", pesel(i), `${41 + i}/2026`]))}
<h3>5) Termin, czas i miejsce prowadzenia pierwszych zajęć:</h3>
${table(["Data", "Czas – godzina od – do", "Miejsce prowadzenia pierwszych zajęć"], [["12.01.2027", "16:00 - 19:00", "ul. Długa 12, Gdańsk"]])}
${signature("Gdańsk", "podpis kierownika ośrodka")}`,
  },
  {
    rotate: -3, dx: -12,
    badge: { side: "right", y: 700, icon: LANDMARK, title: "Lublin", text: "wzór Wydziału Komunikacji" },
    body: `<p class="doc-right"><strong>Urząd Miasta Lublin<br>Wydział Komunikacji</strong></p>
<h2>INFORMACJA O TERMINIE, CZASIE I MIEJSCU ROZPOCZĘCIA PIERWSZYCH ZAJĘĆ WRAZ Z LISTĄ UCZESTNIKÓW – KAT. B 14/2027</h2>
<p class="doc-center">Lublin, dnia 08.12.2026 r.</p>
${table(["Lp.", "Imię", "Nazwisko", "PESEL", "Data pierwszych zajęć", "Miejsce"], people.slice(1).map((p, i) => [i + 1, p.split(" ")[0], p.split(" ")[1], pesel(i + 3), "14.01.2027", "ul. Wałowa 3"]))}
${signature("Lublin")}
`,
  },
  {
    rotate: 1.5, dx: 8,
    badge: { side: "left", y: 640, icon: icon("calendar"), title: "Harmonogram zajęć", text: "prosto z grafiku teorii" },
    body: `<p>Załącznik nr 2</p>
<h1>Informacja o terminie, czasie i miejscu prowadzenia zajęć wraz z listą uczestników kursu</h1>
<h2>Niniejsza informacja stanowi integralną część do zawiadomienia (załącznik nr 1)</h2>
${BRANCH}
${table(["Lp.", "Imię i nazwisko", "Kat.", "Poz. w rejestrze"], people.slice(0, 5).map((p, i) => [i + 1, p.toUpperCase(), "B", `${118 + i}`]))}
<h3>TERMIN, CZAS I MIEJSCE PROWADZENIA CZĘŚCI TEORETYCZNEJ DLA WW. UCZESTNIKÓW ZGŁASZANEGO KURSU:</h3>
${table(["Data zajęć", "Od", "Do", "Kat.", "Miejsce prowadzenia zajęć"], ["12.01", "14.01", "16.01", "19.01", "21.01", "23.01"].map((d) => [`${d}.2027`, "16:00", "19:00", "B", "ul. Długa 12"]))}`,
  },
  {
    rotate: -2, dx: -4,
    badge: { side: "right", y: 780, icon: icon("trending-up"), title: "Raport roczny", text: "bez przepisywania danych" },
    body: `<p class="doc-right">Gdańsk, dnia 08.12.2026 r.</p>
<h1>Informacja o działalności ośrodka szkolenia kierowców za rok 2026</h1>
${BRANCH}
<h3>1) Liczba osób przeszkolonych w poszczególnych kategoriach:</h3>
${table(["Kategoria", "Liczba kursów", "Osoby przeszkolone", "Zdane egzaminy wewnętrzne"], [["A", 6, 41, 39], ["A2", 3, 18, 18], ["B", 24, 212, 205], ["C", 4, 27, 26], ["C+E", 2, 11, 11]])}
<h3>2) Liczba instruktorów i pojazdów:</h3>
${table(["Instruktorzy", "Wykładowcy", "Pojazdy szkoleniowe"], [[9, 2, 11]])}
${signature()}`,
  },
];

// ---------- CSS dokumentu (powłoka z oskapi, zawężona do .doc) ----------
const docCss = `
.dk-doc { position: absolute; left: ${DOC.x}px; top: ${DOC.y}px; width: ${DOC.w}px; height: ${DOC.h}px; background: #fff; border-radius: 6px; overflow: hidden;
  box-shadow: 0 1px 2px rgba(40,20,90,.12), 0 18px 40px rgba(60,30,130,.16); }
.dk-page { width: ${A4.w}px; height: ${A4.h}px; padding: 57px; transform: scale(${DOC.scale.toFixed(5)}); transform-origin: 0 0;
  font-family: Arial, Helvetica, sans-serif; font-size: 11pt; line-height: 1.4; color: #000; }
.dk-page h1 { font-size: 15pt; font-weight: 700; text-align: center; margin: 0 0 12pt; }
.dk-page h2 { font-size: 12pt; font-weight: 400; text-align: center; margin: 0 0 12pt; }
.dk-page h3 { font-size: 11pt; font-weight: 700; margin: 14pt 0 6pt; }
.dk-page p { margin: 0 0 10pt; }
.dk-page table { width: 100%; border-collapse: collapse; margin: 0 0 12pt; font-size: 10pt; }
.dk-page th, .dk-page td { border: 1px solid #000; padding: 3pt 6pt; }
.dk-page th { font-weight: 700; text-align: center; }
.dk-page .doc-center { text-align: center; }
.dk-page .doc-right { text-align: right; }
.dk-page .doc-boxes { display: flex; gap: 3pt; margin: 0 0 10pt; }
.dk-page .doc-boxes span { display: flex; align-items: center; justify-content: center; width: 28pt; height: 28pt; border: 1px solid #000; font-weight: 700; }
.dk-page .doc-signature-row { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 30pt; }
.dk-page .doc-signature { margin-left: auto; width: 70mm; text-align: center; }
.dk-page .doc-signature-name { min-height: 16pt; }
.dk-page .doc-signature-line { margin-top: 2pt; padding-top: 3pt; border-top: 1px dashed #000; font-size: 9pt; }
.dk-page .doc-notes { list-style: none; padding: 0; margin-top: 18pt; font-size: 9pt; }
`;

// ---------- Keyframes ----------
const css = [];
const docsHtml = DOCS.map((d, i) => {
  const rest = `translate: ${d.dx}px 0; rotate: ${d.rotate}deg;`;
  let a = "";
  if (i > 0) {
    const t = LANDS[i - 1];
    const from = `translate: 1000px 1100px; rotate: ${18 + i * 3}deg;`;
    css.push(kf(`dk-doc${i}`, [
      [[0, t - FALL], `opacity: 1; ${from} scale: 1; animation-timing-function: cubic-bezier(.3,.6,.4,1);`],
      [t, `opacity: 1; ${rest} scale: 1.015; animation-timing-function: ease-out;`],
      [[t + 0.25, EXIT + (DOCS.length - 1 - i) * 0.12], `opacity: 1; ${rest} scale: 1; animation-timing-function: cubic-bezier(.5,0,.8,.4);`],
      [[EXIT + 0.6 + (DOCS.length - 1 - i) * 0.12, LOOP], `opacity: 1; ${from} scale: 1;`],
    ]));
    a = anim(`dk-doc${i}`);
  }
  return `<div class="dk-doc" style="${rest}${a}"><div class="dk-page">${d.body}</div></div>`;
});

// badge przy dokumencie: od wylądowania do wylądowania następnego (ostatni do FINAL)
const badgesHtml = DOCS.map((d, i) => {
  if (!d.badge) return "";
  const b = d.badge;
  const t = LANDS[i - 1] + 0.3;
  const end = (LANDS[i] ?? FINAL) - 0.35;
  const left = b.side === "left";
  const off = left ? -50 : 50;
  css.push(kf(`dk-b${i}`, [
    [[0, t], `opacity: 0; translate: ${off}px 0; scale: .7; animation-timing-function: cubic-bezier(.3,1.4,.5,1);`],
    [[t + 0.45, end], `opacity: 1; translate: 0 0; scale: 1; animation-timing-function: ease-in;`],
    [[end + 0.3, LOOP], `opacity: 0; translate: 0 -24px; scale: .94;`],
  ]));
  const posCss = left ? "left:40px" : "right:40px";
  return `<div class="badge dk-badge" style="${posCss};top:${b.y}px;transform-origin:${left ? "0" : "100%"} 50%;rotate:${left ? -2 : 2}deg;${anim(`dk-b${i}`)}">
    <div class="badge__icon">${b.icon}</div>
    <div class="badge__body"><div class="badge__title">${b.title}</div><div class="badge__text">${b.text}</div></div>
  </div>`;
});

css.push(kf("dk-final", [
  [[0, FINAL], "opacity: 0; translate: 0 60px; scale: .6; animation-timing-function: cubic-bezier(.3,1.5,.5,1);"],
  [[FINAL + 0.55, EXIT], "opacity: 1; translate: 0 0; scale: 1; animation-timing-function: ease-in;"],
  [[EXIT + 0.4, LOOP], "opacity: 0; translate: 0 30px; scale: .92;"],
]));
css.push(kf("dk-check", [
  [[0, FINAL + 0.35], "stroke-dashoffset: 40;"],
  [[FINAL + 0.75, LOOP], "stroke-dashoffset: 0;"],
]));
const tags = ["Gdańsk", "Lublin", "Twój urząd"];
const finalHtml = `<div class="dk-final">
  <div class="dk-final__check"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>
  <div><div class="dk-final__title">Wzory akceptowane przez urzędy</div>
  <div class="dk-final__tags">${tags.map((t, i) => `<span class="${i === tags.length - 1 ? "dashed" : ""}" style="${anim(`dk-tag${i}`)}">${t}</span>`).join("")}</div></div>
</div>`;

const style = `${docCss}
.dk-badge { z-index: 8; padding: 14px 26px 14px 14px; gap: 16px; border-radius: 24px; }
.dk-badge .badge__icon { width: 58px; height: 58px; border-radius: 17px; }
.dk-badge .badge__icon svg { width: 30px; height: 30px; stroke-width: 2; }
.dk-badge .badge__title { font-size: 27px; }
.dk-badge .badge__text { font-size: 20px; }
.dk-final { position: absolute; left: 40px; width: max-content; white-space: nowrap; top: 1110px; z-index: 9;
  display: flex; align-items: center; gap: 24px; padding: 26px 34px 26px 26px; background: #fff; border-radius: 32px;
  box-shadow: 0 30px 70px rgba(60,30,130,.25), 0 6px 16px rgba(60,30,130,.1); font-family: var(--display); opacity: 0; ${anim("dk-final")} }
.dk-final__check { flex: none; width: 92px; height: 92px; border-radius: 50%; background: #22c55e; display: grid; place-items: center; box-shadow: 0 12px 28px rgba(34,197,94,.4); }
.dk-final__check svg { width: 52px; height: 52px; }
.dk-final__check path { stroke-dasharray: 40; stroke-dashoffset: 40; ${anim("dk-check")} }
.dk-final__title { font-size: 34px; line-height: 40px; font-weight: 600; letter-spacing: -0.01em; color: var(--ink); }
.dk-final__tags { display: flex; gap: 8px; margin-top: 12px; }
.dk-final__tags span { font: 600 19px/1 var(--display); padding: 9px 13px; border-radius: 10px; border: 1.5px solid #e4e1ea; color: #4a4552; background: #faf9fc; }
.dk-final__tags span.dashed { border-style: dashed; border-color: #c4bfcc; background: transparent; color: var(--muted); }
`;

// tagi wskakują po kolei
const tagCss = tags.map((_, i) => kf(`dk-tag${i}`, [
  [[0, FINAL + 0.5 + i * 0.15], "opacity: 0; scale: .5; animation-timing-function: cubic-bezier(.3,1.6,.5,1);"],
  [[FINAL + 0.8 + i * 0.15, LOOP], "opacity: 1; scale: 1;"],
]));

const html = `<!-- Wygenerowane przez gen.js — nie edytuj ręcznie. Pętla ${LOOP} s. -->
<style>${style}
${[...css, ...tagCss].join("\n")}
</style>
${docsHtml.join("\n")}
${badgesHtml.join("\n")}
${finalHtml}
`;
fs.writeFileSync(path.join(__dirname, "scene.html"), html);
console.log(`✓ scene.html (pętla ${LOOP} s)`);
