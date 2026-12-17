// Pulpit biura w sześciu wersjach: 3 style × jasny / ciemny → scene/references/<styl>-<tryb>.png (1206×2622).
// Układ jak w posts/biuro-i-instruktor/gen-office.js, kolory z aplikacji (oskadminapp: src/theme.css, src/features/settings/families.ts).
// Użycie: node posts/personalizacja/gen-screens.js
const fs = require("fs"), path = require("path"), { pathToFileURL } = require("url");
const puppeteer = require("puppeteer-core"), React = require("react"), { renderToStaticMarkup } = require("react-dom/server");
const DIR = path.join(__dirname, "scene/references"), ICONS = path.join(DIR, "assets/tabs");
const avatar = (name, size, kind) => {
  const B = require("boring-avatars").default;
  const colors = kind === "staff" ? ["#0F2A5C", "#2A85FF", "#9ED0FF", "#4C5FD5", "#1FA9A0", "#8E6CEF", "#5BD1E6"] : ["#CABDFF", "#FFBC99", "#FFD88D", "#EFEFEF", "#B1E5FC"];
  const svg = renderToStaticMarkup(React.createElement(B, { name, size, colors, variant: kind === "staff" ? "marble" : "beam" }));
  const initials = kind === "staff" ? `<b style="font-size:${Math.round(size * .32)}px">${name.split(" ").map((s) => s[0]).join("")}</b>` : "";
  return `<span class="av" style="width:${size}px;height:${size}px">${svg}${initials}</span>`;
};
const NOW = 13 + 35 / 60;
const STAFF = [
  ["Marek Adamczyk", [[8, 10], [10, 12], [13, 15, "Maja Kamińska"], [15, 17]]],
  ["Joanna Baran", [[7, 9], [9, 11], [12, 14, "Lena Kozłowska"], [14.5, 16.5]]],
  ["Paweł Duda", [[9, 10.5], [11, 13], [14, 16], [16, 18]]],
  ["Ewa Górska", [[8, 9.5], [10, 12], [12, 13.5], [15, 17]]],
  ["Rafał Król", [[7.5, 9.5], [11, 13], [13.5, 15.5, "Antoni Woźniak"]]],
];
const hm = (h) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;
const running = STAFF.flatMap(([name, day]) => day.filter(([a, b]) => a <= NOW && NOW < b).map(([a, b, student]) => ({ name, a, b, student }))).sort((x, y) => x.b - y.b);
const minutes = STAFF.reduce((s, [, d]) => s + d.reduce((q, [a, b]) => q + (b - a) * 60, 0), 0);
// krzywa dnia: ilu instruktorów jeździ, co kwadrans
const W = 338, H = 92, pts = [];
for (let h = 7; h <= 18; h += .25) pts.push([((h - 7) / 11) * W, H - 6 - (STAFF.filter(([, d]) => d.some(([a, b]) => a <= h && h < b)).length / 5) * (H - 14), h]);
const curve = (list) => list.reduce((d, [x, y], i) => { if (!i) return `M${x} ${y}`; const [px, py] = list[i - 1], m = (px + x) / 2; return `${d}C${m} ${py} ${m} ${y} ${x} ${y}`; }, "");
const done = pts.filter((p) => p[2] <= NOW), last = done[done.length - 1];
const lessons = [["Wójcik", "Jakub", "14:00"], ["Dąbrowski", "Filip", "14:30"], ["Szymańska", "Hanna", "15:00"], ["Lewandowska", "Zuzanna", "15:00"], ["Jankowski", "Oskar", "16:00"]];
const icon = (d, size, color, extra = "") => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${d}${extra}</svg>`;
const CHATS = '<path d="M18 14C18 18.4183 14.4183 22 10 22C8.76449 22 7.5944 21.7199 6.54976 21.2198C6.19071 21.0479 5.78393 20.9876 5.39939 21.0904L4.17335 21.4185C3.20701 21.677 2.32295 20.793 2.58151 19.8267L2.90955 18.6006C3.01245 18.2161 2.95209 17.8093 2.7802 17.4502C2.28008 16.4056 2 15.2355 2 14C2 9.58172 5.58172 6 10 6C14.4183 6 18 9.58172 18 14Z"/><path d="M18 14.5018C18.0665 14.4741 18.1324 14.4453 18.1977 14.4155C18.5598 14.2501 18.9661 14.1882 19.3506 14.2911L19.8267 14.4185C20.793 14.677 21.677 13.793 21.4185 12.8267L21.2911 12.3506C21.1882 11.9661 21.2501 11.5598 21.4155 11.1977C21.7908 10.376 22 9.46242 22 8.5C22 4.91015 19.0899 2 15.5 2C12.7977 2 10.4806 3.64899 9.5 5.9956"/><path d="M6.51828 14H6.52728M10.009 14H10.018M13.5 14H13.509" stroke-width="2"/>';
const BELL = '<path d="M12.02 2.90991C8.70997 2.90991 6.01997 5.59991 6.01997 8.90991V11.7999C6.01997 12.4099 5.75997 13.3399 5.44997 13.8599L4.29997 15.7699C3.58997 16.9499 4.07997 18.2599 5.37997 18.6999C9.68997 20.1399 14.34 20.1399 18.65 18.6999C19.86 18.2999 20.39 16.8699 19.73 15.7699L18.58 13.8599C18.28 13.3399 18.02 12.4099 18.02 11.7999V8.90991C18.02 5.60991 15.32 2.90991 12.02 2.90991Z"/><path d="M13.87 3.19994C13.56 3.10994 13.24 3.03994 12.91 2.99994C11.95 2.87994 11.03 2.94994 10.17 3.19994C10.46 2.45994 11.18 1.93994 12.02 1.93994C12.86 1.93994 13.58 2.45994 13.87 3.19994Z"/><path d="M15.02 19.0601C15.02 20.7101 13.67 22.0601 12.02 22.0601C11.2 22.0601 10.44 21.7201 9.90002 21.1801C9.36002 20.6401 9.02002 19.8801 9.02002 19.0601"/>';
const DANGER = '<path stroke="none" fill="#ff9d34" fill-rule="evenodd" d="M2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12ZM12 20C7.58172 20 4 16.4183 4 12C4 7.58172 7.58172 4 12 4C16.4183 4 20 7.58172 20 12C20 16.4183 16.4183 20 12 20ZM12 6C12.5523 6 13 6.44772 13 7V13C13 13.5523 12.5523 14 12 14C11.4477 14 11 13.5523 11 13V7C11 6.44772 11.4477 6 12 6ZM12 16C11.4477 16 11 16.4477 11 17C11 17.5523 11.4477 18 12 18C12.5523 18 13 17.5523 13 17C13 16.4477 12.5523 16 12 16Z"/>';
const USERS = '<circle cx="9" cy="6" r="4"/><path d="M15 9C16.6569 9 18 7.65685 18 6C18 4.34315 16.6569 3 15 3"/><ellipse cx="9" cy="17" rx="7" ry="4"/><path d="M18 14C19.7542 14.3847 21 15.3589 21 16.5C21 17.5293 19.9863 18.4229 18.5 18.8704"/>';
const SORT = '<path d="M18 8L6 8M10.125 12L6 8L10.125 4"/><path d="M6 16L18 16M13.875 20L18 16L13.875 12"/>';
const tab = (file, label, on) => `<div class="tab${on ? " on" : ""}">${fs.readFileSync(path.join(ICONS, file + ".svg"), "utf8")}<span>${label}</span></div>`;

// bg, fg, card, muted (tekst), line, accent, tab (aktywna karta), bar (pasek kart)
const THEMES = {
  "domyslny-dark": ["#08090a", "#f4f4f4", "#111315", "#9a9fa5", "#212428", "#2a85ff", "#6db6ff", "#1a1c1fe8"],
  "domyslny-light": ["#f4f4f4", "#101010", "#fdfdfd", "#686868", "#e2e2e2", "#2a85ff", "#005ac7", "#ffffffec"],
  "indygo-dark": ["#010102", "#f7f8f8", "#0f1011", "#8a8f98", "#23252a", "#5e6ad2", "#8f9af5", "#18191ae8"],
  "indygo-light": ["#ffffff", "#08090a", "#ffffff", "#6b6f76", "#ebebec", "#5e6ad2", "#5e6ad2", "#ffffffec"],
  "lawenda-dark": ["#11081d", "#f5f2fa", "#1f122e", "#b1a4c5", "#342646", "#ab6ff0", "#c596fa", "#291b3ae8"],
  "lawenda-light": ["#f5ebff", "#1e162a", "#fefbff", "#715f8a", "#e1d7f3", "#8f48d7", "#7d33c2", "#fefbffec"],
};
const page = ([bg, fg, card, muted, line, accent, active, bar], light) => `<!doctype html><html lang="pl"><meta charset="utf-8"><style>
@font-face{font-family:DM;font-weight:500;src:url(assets/DMSans-Medium.ttf)}@font-face{font-family:DM;font-weight:600;src:url(assets/DMSans-SemiBold.ttf)}@font-face{font-family:DM;font-weight:700;src:url(assets/DMSans-Bold.ttf)}
*{box-sizing:border-box;margin:0}body{width:402px;height:874px;overflow:hidden;position:relative;background:${bg};color:${fg};font:500 16px/24px DM}
.map{position:absolute;inset:0 0 auto;width:402px;height:560px}.map img{width:100%;height:100%;opacity:${light ? .16 : .3}${light ? ";filter:invert(1)" : ""}}.map:after{content:"";position:absolute;inset:0;background:linear-gradient(${bg}d9,${bg}33 35%,${bg})}
.status{position:absolute;top:22px;left:0;right:0;height:22px;padding:0 36px 0 52px;display:flex;align-items:center;font:600 17px/22px -apple-system,"SF Pro Text"}.status svg{margin-left:auto}
main{position:absolute;top:78px;left:16px;right:16px;display:flex;flex-direction:column;gap:24px}
.row{display:flex;align-items:center}.m{color:${muted}}.k{font-size:12px;line-height:16px;font-weight:600;letter-spacing:.6px;text-transform:uppercase;color:${muted}}
.glass{width:48px;height:48px;border-radius:50%;display:grid;place-items:center;background:${card}b0;box-shadow:inset 0 0 0 1px ${light ? "#0000000f" : "#ffffff1c"}}
.me{width:48px;height:48px;border-radius:16px;background:${accent};color:#fff;display:grid;place-items:center;font-weight:700;font-size:18px}
.card{background:${card};border-radius:24px;box-shadow:0 0 0 1px ${light ? "#0000000d" : "#ffffff1a"};padding:16px;display:flex;flex-direction:column;gap:16px}
.av{position:relative;display:block;flex:none;border-radius:50%;overflow:hidden}.av svg{display:block}.av b{position:absolute;inset:0;display:grid;place-items:center;color:#fff;letter-spacing:.3px;text-shadow:0 1px 2px #0f2a5c73}
.live{margin:0 -16px}.live>div{padding:12px 16px;display:grid;gap:10px}.live>div+div{border-top:1px solid ${line}}.bar{height:4px;border-radius:9px;background:${line}}.bar i{display:block;height:100%;border-radius:9px;background:${accent}}
.bottom{position:absolute;left:0;right:0;bottom:0;height:130px;background:linear-gradient(${bg}00,${bg}e0 70%)}
.tabs{position:absolute;left:21px;right:21px;bottom:21px;height:62px;border-radius:31px;background:${bar};box-shadow:inset 0 0 0 1px ${light ? "#00000012" : "#ffffff24"},0 8px 30px ${light ? "#0002" : "#0008"};display:flex;padding:4px}.tab{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;border-radius:27px;font:500 10px/12px DM}.tab svg{width:25px;height:25px}.tab.on{background:${light ? "#0000000f" : "#ffffff24"};color:${active}}
</style><body><div class="map"><img src="assets/page-map@2x.png"></div>
<div class="status">13:35<svg width="78" height="14" viewBox="0 0 78 14" fill="${fg}"><rect y="9" width="3.2" height="4.5" rx="1"/><rect x="5" y="6.5" width="3.2" height="7" rx="1"/><rect x="10" y="3.5" width="3.2" height="10" rx="1"/><rect x="15" y=".5" width="3.2" height="13" rx="1"/><g fill="none" stroke="${fg}" stroke-width="2.1"><path d="M26 5.2a10.5 10.5 0 0 1 15 0"/><path d="M28.8 8.2a6.6 6.6 0 0 1 9.4 0"/></g><path d="M33.5 13.2l-2.4-2.5a3.4 3.4 0 0 1 4.8 0z"/><rect x="50" y=".6" width="24" height="12.8" rx="4" opacity=".4"/><path d="M54 .6h16v12.8H54a4 4 0 0 1-4-4V4.600a4 4 0 0 1 4-4z"/><path d="M75.500 5v4c1-.3 1.700-1 1.700-2s-.7-1.700-1.700-2z" opacity=".5"/></svg></div>
<main>
<div class="row" style="gap:16px"><div class="me">A</div><div style="flex:1"><div style="font-size:18px;font-weight:700;letter-spacing:-.4px">Witaj Anna 👋</div><div class="m">OSK Demo</div></div><div class="row" style="gap:4px"><div class="glass">${icon(CHATS, 24, muted)}</div><div class="glass">${icon(BELL, 24, muted)}</div></div></div>
<div style="display:grid;gap:16px"><div class="row" style="align-items:flex-end"><div style="flex:1"><div class="k" style="margin-bottom:4px">Piątek</div><div style="font-size:28px;line-height:36px;font-weight:700;letter-spacing:-.4px">4 grudnia</div></div><div style="font-size:24px;line-height:32px;font-weight:700;letter-spacing:-.5px">${Math.floor(minutes / 60)}<span style="font-size:16px;font-weight:500">g </span>${minutes % 60}<span style="font-size:16px;font-weight:500">m</span></div></div>
<div class="row" style="align-items:stretch">${[[icon(DANGER, 24, "none"), 3, "Wymaga uwagi"], [icon(USERS, 24, accent), STAFF.length, "Aktywnych instruktorów"]].map(([i, n, l]) => `<div style="flex:1"><div class="row" style="gap:8px;font-size:28px;line-height:36px;font-weight:700">${i}${n}</div><div class="m" style="font-size:14px;line-height:20px;margin-top:4px">${l}</div></div>`).join('<div style="width:1px;background:${line};margin:8px 12px"></div>')}</div></div>
<div style="display:grid;gap:8px"><div class="row k" style="gap:8px;padding:0 4px"><i style="width:8px;height:8px;border-radius:50%;background:#00a656;box-shadow:0 0 0 2px #00a65655"></i>Na żywo</div>
<div class="card"><div class="row" style="gap:8px;align-items:baseline"><span style="font-size:28px;line-height:36px;font-weight:600">${running.length}</span><span class="m">instruktorów ma teraz zajęcia</span></div>
<div><svg width="${W}" height="${H}" style="display:block;overflow:visible"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="${accent}" stop-opacity=".34"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></linearGradient></defs><path d="${curve(pts)}" fill="none" stroke="${muted}" stroke-opacity=".5" stroke-width="1.5" stroke-dasharray="4 4"/><path d="${curve(done)}L${last[0]} ${H}L0 ${H}Z" fill="url(#g)"/><path d="${curve(done)}" fill="none" stroke="${accent}" stroke-width="2.5" stroke-linecap="round"/></svg><div class="row m" style="justify-content:space-between;font-size:12px;line-height:16px;padding:4px 4px 0"><span>7:00</span><span>18:00</span></div></div>
<div style="display:grid;gap:4px"><div class="k">Teraz na zajęciach</div><div class="live" style="margin-bottom:-12px">${running.map((r) => `<div><div class="row" style="gap:12px">${avatar(r.name, 32, "staff")}<div style="flex:1"><div style="font-weight:600">${r.name}</div><div class="m" style="font-size:14px;line-height:20px">${r.student}</div></div><span style="font-size:14px;font-weight:600">do ${hm(r.b)}</span></div><div class="bar"><i style="width:${((NOW - r.a) / (r.b - r.a)) * 100}%"></i></div></div>`).join("")}</div></div></div></div>
<div class="card"><div class="row"><span style="flex:1;font-weight:600;letter-spacing:-.4px">Najbliższe zajęcia</span>${icon(SORT, 18, fg)}</div><div class="row" style="gap:24px">${lessons.map(([l, f, t]) => `<div style="width:76px;flex:none;display:grid;justify-items:center;gap:8px;text-align:center;font-size:12px;line-height:16px">${avatar(`${f} ${l}`, 48)}<div><b style="font-weight:600">${l}</b><div class="m" style="font-size:11px">${f}</div></div><div class="m">dziś<div style="font-size:14px;font-weight:700;color:${fg}">${t}</div></div></div>`).join("")}</div></div>
</main><div class="bottom"></div>
<div class="tabs">${tab("index-solid", "Pulpit", 1)}${tab("schedule-line", "Terminarz")}${tab("students-line", "Kursanci")}${tab("osk-line", "OSK")}${tab("profile-line", "Profil")}</div></body></html>`;
(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
  const tab = await browser.newPage(), file = path.join(DIR, "screen.html");
  await tab.setViewport({ width: 402, height: 874, deviceScaleFactor: 3 });
  for (const [name, tokens] of Object.entries(THEMES)) {
    fs.writeFileSync(file, page(tokens, name.endsWith("light")));
    await tab.goto(pathToFileURL(file).href, { waitUntil: "load" });
    await tab.evaluate(() => document.fonts.ready.then(() => 1));
    await tab.screenshot({ path: path.join(DIR, name + ".png") });
  }
  fs.unlinkSync(file);
  await browser.close();
})();
