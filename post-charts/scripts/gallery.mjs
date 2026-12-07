#!/usr/bin/env node
// Render the gallery of forms (composition "Gallery" in template/src/gallery.tsx) into the
// skill's references: references/gallery/NN-form.png (540 px) and references/gallery.png (a sheet).
//
//   node scripts/gallery.mjs DIR    (DIR: any project made by new.sh from the current template)
//
// For the skill's maintainers: run it after changing forms.tsx or gallery.tsx. Exit 0 done, 2 an error.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { contactSheet, renderFrames } from "./lib.mjs";

const dir = process.argv[2] ? path.resolve(process.argv[2]) : null;
const fail = (msg) => {
  console.error(`post-charts gallery: ${msg}`);
  process.exit(2);
};
if (!dir || !fs.existsSync(path.join(dir, "src/timeline.json"))) fail("usage: node scripts/gallery.mjs DIR (a project made by new.sh)");
const skill = path.join(import.meta.dirname, "..");
for (const f of ["forms.tsx", "gallery.tsx", "house.tsx", "probe.tsx", "Root.tsx"]) fs.copyFileSync(path.join(skill, "template/src", f), path.join(dir, "src", f));
const ids = [...fs.readFileSync(path.join(dir, "src/gallery.tsx"), "utf8").matchAll(/^\s+id: "([a-z-]+)",/gm)].map((m) => m[1]);
const frames = ids.map((_, i) => (i + 1) * 4 * 30 - 1);
const r = renderFrames(dir, "Gallery", path.join(dir, "out/gallery-raw"), frames, { palette: "ft" });
if (r.error) fail(`rendering failed:\n${r.error}`);
const outDir = path.join(skill, "references/gallery");
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const pngs = ids.map((id, i) => {
  const dst = path.join(outDir, `${String(i + 1).padStart(2, "0")}-${id}.png`);
  const s = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", r.files.get(frames[i]), "-vf", "scale=540:-1", dst]);
  if (s.status !== 0) fail(`scaling ${id} failed`);
  return dst;
});
const sheet = contactSheet(pngs, path.join(skill, "references/gallery.png"));
for (const p of pngs) console.log(p);
console.log(`● ${sheet}`);
