// Eksport posta do PNG (domyślnie @2x = 2160×2700) przez lokalnego Chrome'a.
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const puppeteer = require("puppeteer-core");
const { ROOT, POSTS_DIR } = require("./render");

const EXPORT_DIR = path.join(ROOT, "export");

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) throw new Error("Nie znaleziono Chrome. Ustaw zmienną CHROME_PATH.");
  return found;
}

let browserPromise = null;
function getBrowser() {
  if (!browserPromise) {
    browserPromise = puppeteer.launch({ executablePath: findChrome(), headless: true });
    browserPromise.then((b) => b.on("disconnected", () => (browserPromise = null)));
  }
  return browserPromise;
}

// Sceny HTML mają własną oś czasu w ramce. Puppeteer obsługuje ją także dla file://.
async function getScene(page) {
  const iframe = await page.$(".post[data-duration] iframe");
  if (!iframe) return null;
  const frame = await iframe.contentFrame();
  await frame.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map(img => img.decode()));
  });
  return frame;
}

async function exportPost(slug, { scale = 2 } = {}) {
  const file = path.join(POSTS_DIR, slug, "index.html");
  if (!fs.existsSync(file)) throw new Error(`Brak posta: ${slug} (uruchom npm run build)`);
  fs.mkdirSync(EXPORT_DIR, { recursive: true });

  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.setViewport({ width: 1080, height: 1350, deviceScaleFactor: scale });
    await page.goto(pathToFileURL(file).href + "?bare&render", { waitUntil: "load", timeout: 60000 });
    // animacje (np. karuzela zrzutów) zatrzymane na pierwszej klatce
    await page.addStyleTag({ content: "*, *::before, *::after { animation-play-state: paused !important; animation-delay: 0s !important; }" });
    await page.evaluate(async () => {
      // post.json "still" → kadr z wybranego momentu animacji
      const still = Number(document.querySelector(".post")?.dataset.still);
      if (still > 0) document.getAnimations().forEach((a) => { a.pause(); a.currentTime = still * 1000; });
      await document.fonts.ready;
      await Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((r) => (i.onload = i.onerror = r)))));
    });
    const el = await page.$(".post");
    const scene = await getScene(page);
    if (scene) await scene.evaluate(t => window.renderFrame(t), await el.evaluate(el => Number(el.dataset.still)));
    const suffix = scale === 1 ? "" : `@${scale}x`;
    const out = path.join(EXPORT_DIR, `${slug}${suffix}.png`);
    await el.screenshot({ path: out, omitBackground: false });
    return out;
  } finally {
    await page.close();
  }
}

// ---------- MP4 ----------
// Render klatka po klatce: wszystkie animacje są zatrzymane, a ich czas ustawiany ręcznie
// (deterministycznie, bez gubienia klatek). Klatki idą strumieniem do ffmpeg (H.264).
// Długość = najdłuższy cykl animacji w poście (pętla zamyka się bez szwu).
function findFfmpeg() {
  const candidates = [process.env.FFMPEG_PATH, "/opt/homebrew/bin/ffmpeg", "/usr/local/bin/ffmpeg", "/usr/bin/ffmpeg"].filter(Boolean);
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) throw new Error("Nie znaleziono ffmpeg (brew install ffmpeg) lub ustaw FFMPEG_PATH.");
  return found;
}

// Ścieżka dźwiękowa sceny: pole "audio" w scene/scene.json (ścieżka względem scene/).
function sceneAudio(slug) {
  const dir = path.join(POSTS_DIR, slug, "scene");
  const config = path.join(dir, "scene.json");
  if (!fs.existsSync(config)) return null;
  const { audio } = JSON.parse(fs.readFileSync(config, "utf8"));
  if (!audio) return null;
  const file = path.join(dir, audio);
  if (!fs.existsSync(file)) throw new Error(`Brak pliku dźwięku: ${path.relative(ROOT, file)}`);
  return file;
}

// format: "reel" (domyślnie) = 1080×1920 (9:16) — rolka bez czarnych pasów; w feedzie Instagram
// przycina ją do środka 4:5, czyli dokładnie do projektu. "post" = 1080×1350 (4:5).
async function exportVideo(slug, { fps = 30, scale = 1, duration, loops = 1, format = "reel", onProgress } = {}) {
  const { spawn } = require("child_process");
  const file = path.join(POSTS_DIR, slug, "index.html");
  if (!fs.existsSync(file)) throw new Error(`Brak posta: ${slug} (uruchom npm run build)`);
  fs.mkdirSync(EXPORT_DIR, { recursive: true });
  const reel = format !== "post";
  const H = reel ? 1920 : 1350;
  const out = path.join(EXPORT_DIR, reel ? `${slug}.mp4` : `${slug}-4x5.mp4`);

  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.setViewport({ width: 1080, height: H, deviceScaleFactor: scale });
    await page.goto(pathToFileURL(file).href + (reel ? "?bare&reel&render" : "?bare&render"), { waitUntil: "load", timeout: 60000 });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((r) => (i.onload = i.onerror = r)))));
    });

    // długość cyklu = najdłuższa iteracja animacji
    const scene = await getScene(page);
    const cycle = await page.evaluate(() => {
      const post = document.querySelector(".post[data-duration]");
      if (post) return Number(post.dataset.duration);
      const anims = document.getAnimations();
      anims.forEach((a) => a.pause());
      return Math.max(0, ...anims.map((a) => Number(a.effect.getComputedTiming().duration) || 0)) / 1000;
    });
    const seconds = duration ?? (cycle > 0 ? cycle * loops : 5);
    const total = Math.round(seconds * fps);

    // dźwięk dopełniony ciszą do długości cyklu i zapętlony razem z obrazem
    const RATE = 48000;
    const audio = sceneAudio(slug);
    const audioIn = audio ? ["-i", audio] : [];
    const audioOut = audio ? [
      "-filter_complex", `[1:a]aresample=${RATE},apad=whole_dur=${cycle},atrim=0:${cycle},aloop=loop=-1:size=${Math.round(cycle * RATE)}[a]`,
      "-map", "0:v", "-map", "[a]", "-c:a", "aac", "-b:a", "192k", "-t", String(total / fps),
    ] : [];

    const ff = spawn(findFfmpeg(), [
      "-y", "-loglevel", "error",
      "-f", "image2pipe", "-framerate", String(fps), "-i", "-", ...audioIn,
      // klatki JPEG mają pełny zakres — konwersja do zakresu TV (bt709), którego oczekuje Instagram
      "-vf", "scale=in_range=full:out_range=tv,format=yuv420p",
      "-c:v", "libx264", "-profile:v", "high", "-crf", "17", "-preset", "medium",
      "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
      ...audioOut,
      "-movflags", "+faststart", out,
    ]);
    let ffErr = "";
    ff.stderr.on("data", (d) => (ffErr += d));
    const done = new Promise((res, rej) => {
      ff.on("error", rej);
      ff.on("close", (code) => (code === 0 ? res() : rej(new Error(`ffmpeg: ${ffErr.trim() || code}`))));
    });

    const clip = { x: 0, y: 0, width: 1080, height: H };
    for (let f = 0; f < total; f++) {
      if (scene) await scene.evaluate(t => window.renderFrame(t), (f / fps) % cycle);
      await page.evaluate(async (ms) => {
        document.getAnimations().forEach((a) => { a.pause(); a.currentTime = ms; });
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      }, (f * 1000) / fps);
      const buf = await page.screenshot({ type: "jpeg", quality: 95, clip, optimizeForSpeed: true });
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
      onProgress?.(f + 1, total);
    }
    ff.stdin.end();
    await done;
    return { file: out, seconds, frames: total, fps, width: 1080 * scale, height: H * scale };
  } finally {
    await page.close();
  }
}

async function closeBrowser() {
  if (browserPromise) (await browserPromise).close();
}

module.exports = { exportPost, exportVideo, closeBrowser, EXPORT_DIR };
