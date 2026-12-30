"use strict";

const { createHash } = require("node:crypto");
const { mkdirSync, readFileSync, writeFileSync } = require("node:fs");
const { join, resolve } = require("node:path");

const source = resolve(__dirname, "../tasarim");
const output = process.argv[2];
if (!output) throw new Error("Usage: node scripts/build-design-preview.cjs OUTPUT_DIRECTORY");

const template = readFileSync(join(source, "index.html"), "utf8");
const libraries = ["calendar-data.js", "platform.js", "turkiye-tatilleri.js", "voice-command.js", "app.js"];
const hashes = [];
let html = template;

for (const file of libraries) {
  const tag = `<script src="${file}" defer></script>`;
  if (!html.includes(tag)) throw new Error(`Script tag missing: ${file}`);
  const script = readFileSync(join(source, file), "utf8").replace(/\r\n?/g, "\n").replace(/<\/script/gi, "<\\/script");
  hashes.push(`'sha256-${createHash("sha256").update(script).digest("base64")}'`);
  html = html.replace(tag, () => `<script>${script}</script>`);
}

html = html.replace("script-src 'self'", `script-src ${hashes.join(" ")}`);
html = html.replace("font-src 'self'", "font-src data:");
html = html.replace(/url\("(fonts\/Ubuntu-(?:Regular|Bold)\.ttf)"\)/g, (_match, file) => {
  const font = readFileSync(join(source, file)).toString("base64");
  return `url("data:font/ttf;base64,${font}")`;
});
const license = readFileSync(join(source, "fonts/UFL.txt"), "utf8");
html = html.replace("</head>", () => `<!--\n${license}\n-->\n</head>`);
mkdirSync(output, { recursive: true });
for (const [name, view] of [
  ["index.html", "month"],
  ["ay-onizleme.html", "month"],
  ["gun-onizleme.html", "day"],
  ["hafta-onizleme.html", "week"],
]) {
  writeFileSync(join(output, name), html.replace('<html lang="tr">', `<html lang="tr" data-preview-view="${view}">`));
}
