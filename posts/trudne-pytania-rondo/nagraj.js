#!/usr/bin/env node
// Nagrywa lektora (ElevenLabs) i składa ścieżkę rolki na podstawie scene/lektor.js.
// Użycie: node posts/trudne-pytania-rondo/nagraj.js
// Nagrywa generate-audio.mjs z oskapp-landing (tam jest klucz); niezmienione fragmenty pomija, więc
// samo przesunięcie startów nic nie kosztuje.
// Tworzy: scene/audio/*.mp3 (fragmenty), timings.js (czasy słów), lektor.mp3 (cała ścieżka), transkrypcja.md.
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const VOICE = "ozf4fnQ34uFcOcKX71uX";
const TTS = path.resolve(__dirname, "../../../oskapp-landing/wyklady/tools/generate-audio.mjs");
const SCENE = path.join(__dirname, "scene");
const AUDIO = path.join(SCENE, "audio");

global.window = {};
require(path.join(SCENE, "lektor.js"));
const { duration, segments } = window.LEKTOR;
const entries = Object.entries(segments);

fs.writeFileSync(path.join(SCENE, "dialogues.json"), JSON.stringify(entries.map(([id, s]) => ({ id, text: s.say || s.text })), null, 1) + "\n");
// Generator usuwa z audio/ pliki mp3 spoza listy fragmentów, więc miks powstaje po nim.
execFileSync("node", [TTS, SCENE], { stdio: "inherit", env: { ...process.env, ELEVENLABS_VOICE_ID: VOICE } });

const { clips } = JSON.parse(fs.readFileSync(path.join(AUDIO, "manifest.json"), "utf8"));
const timings = Object.fromEntries(entries.map(([id]) => [id, { duration: clips[id].duration, words: clips[id].words }]));
fs.writeFileSync(path.join(AUDIO, "timings.js"), `// Wygenerowane przez nagraj.js — nie edytuj ręcznie.\nwindow.LEKTOR_AUDIO = ${JSON.stringify(timings)};\n`);

// Kolejne fragmenty nie mogą na siebie nachodzić
let prev = 0;
const ends = {};
for (const [id, s] of entries) {
  ends[id] = s.start + (s.length ?? clips[id].duration);
  if (s.start < prev) throw new Error(`„${id}” zaczyna się przed końcem poprzedniego fragmentu (${prev.toFixed(2)} s)`);
  prev = ends[id];
}
if (prev > duration) throw new Error(`Lektor kończy się w ${prev.toFixed(2)} s, a rolka trwa ${duration} s`);

// ---------- Miks ----------
const parts = entries.flatMap(([id, s]) => {
  const file = path.join(AUDIO, clips[id].file);
  if (!s.length) return [{ file, from: 0, to: clips[id].duration, at: s.start }];
  // odliczanie: cięcie w ciszy 0,25 s przed słowem, początek słowa równo z cyfrą na ekranie
  const step = s.length / clips[id].words.length, LEAD = 0.25;
  const cuts = clips[id].words.map((w, i) => (i ? w[1] - LEAD : 0));
  return cuts.map((from, i) => ({ file, from, to: cuts[i + 1] ?? clips[id].duration, at: s.start + i * step - (i ? LEAD - 0.05 : 0) }));
});
const filter = parts.map((p, i) => `[${i}:a]atrim=${p.from}:${p.to},asetpts=PTS-STARTPTS,adelay=${Math.round(p.at * 1000)}:all=1[p${i}]`).join(";")
  + `;${parts.map((_, i) => `[p${i}]`).join("")}amix=inputs=${parts.length}:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,apad=whole_dur=${duration},atrim=0:${duration}[out]`;
execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...parts.flatMap((p) => ["-i", p.file]), "-filter_complex", filter, "-map", "[out]", "-ar", "44100", "-b:a", "160k", path.join(AUDIO, "lektor.mp3")]);

// ---------- Długość sceny i transkrypcja ----------
const sceneFile = path.join(SCENE, "scene.json");
fs.writeFileSync(sceneFile, JSON.stringify({ ...JSON.parse(fs.readFileSync(sceneFile, "utf8")), duration }) + "\n");

const f = (n) => n.toFixed(1).replace(".", ",");
fs.writeFileSync(path.join(__dirname, "transkrypcja.md"), `# Lektor: trudne pytania, rondo bez A-7

Pytanie 13576 (kat. B, 3 pkt), poprawna odpowiedź: Nie. Plik generuje \`nagraj.js\`; tekst i czasy zmieniasz w \`scene/lektor.js\`.

## Tekst do ElevenLabs

Głos \`${VOICE}\`. Każdy akapit to osobny fragment audio, znaki są zapisane fonetycznie.

${entries.map(([, s]) => s.say || s.text).join("\n\n")}

## Oś czasu

| Fragment | Start (s) | Koniec (s) | Napis |
|---|---|---|---|
${entries.map(([id, s]) => `| ${id} | ${f(s.start)} | ${f(ends[id])} | ${s.text} |`).join("\n")}
`);
console.log(`✓ lektor.mp3 (${duration} s, mowa do ${prev.toFixed(1)} s)`);
