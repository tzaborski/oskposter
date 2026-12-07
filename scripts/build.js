#!/usr/bin/env node
// Generuje posts/<slug>/index.html z post.json. Użycie: npm run build [-- slug ...]
const { buildAll } = require("../lib/render");
const only = process.argv.slice(2);
const manifest = buildAll(only.length ? only : undefined);
console.log(`Wygenerowano: ${manifest.filter((m) => !only.length || only.includes(m.slug)).map((m) => m.slug).join(", ") || "(brak postów)"}`);
