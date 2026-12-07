#!/usr/bin/env node
// Eksport do PNG lub MP4.
//   npm run export [-- slug ...] [--scale=1]            → export/<slug>@2x.png
//   npm run video  [-- slug ...] [--fps=30] [--scale=2] [--seconds=10] [--loops=2]
//                                                       → export/<slug>.mp4 — rolka 9:16 (1080×1920)
//   npm run video  -- slug --post                       → export/<slug>-4x5.mp4 — wideo 4:5 (1080×1350)
const { buildAll, listSlugs } = require("../lib/render");
const { exportPost, exportVideo, closeBrowser } = require("../lib/export");

(async () => {
  const args = process.argv.slice(2);
  const opt = (name) => {
    const a = args.find((x) => x.startsWith(`--${name}=`));
    return a ? Number(a.split("=")[1]) : undefined;
  };
  const mp4 = args.includes("--mp4");
  const slugs = args.filter((a) => !a.startsWith("--"));
  const targets = slugs.length ? slugs : listSlugs();

  buildAll(targets);
  for (const slug of targets) {
    if (mp4) {
      let last = -1;
      const r = await exportVideo(slug, {
        fps: opt("fps") ?? 30,
        scale: opt("scale") ?? 1,
        duration: opt("seconds"),
        loops: opt("loops") ?? 1,
        format: args.includes("--post") ? "post" : "reel",
        onProgress: (f, total) => {
          const p = Math.floor((f / total) * 10);
          if (p !== last) { last = p; process.stdout.write(`\r  ${slug}: ${Math.round((f / total) * 100)}%   `); }
        },
      });
      console.log(`\r✓ ${slug} → ${r.file} (${r.width}×${r.height}, ${r.seconds.toFixed(2)} s, ${r.frames} klatek @ ${r.fps} fps)`);
    } else {
      const out = await exportPost(slug, { scale: opt("scale") ?? 2 });
      console.log(`✓ ${slug} → ${out}`);
    }
  }
  await closeBrowser();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
