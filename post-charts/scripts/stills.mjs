#!/usr/bin/env node
// The storyboard: each scene's settled frame as a PNG, a contact sheet of them, and words.md:
// every visible string of those frames in the order the clip plays, for the copy pass
// (references/copy-pass.md).
//
//   node scripts/stills.mjs DIR [--lang ru] [--palette NAME] [--at SCENE:SECONDS ...]
//
// Every language of the project by default (--lang picks one): look at each sheet, since a
// longer English title can push a sub onto a chart. The settled frame is a scene's last frame
// before the next transition: what the viewer reads.
// --at adds frames inside a scene (seconds from its start), to look at motion; they get their
// own sheet, motion.png. Prints the paths: open the sheets with Read, run the copy pass on
// words.md, then show the user the sheets before animating anything further.
// Exit 0 done, 2 an error.

import fs from "node:fs";
import path from "node:path";
import { contactSheet, readTimeline, renderFrames, wordsSheet } from "./lib.mjs";

const args = process.argv.slice(2);
const dir = args[0] && !args[0].startsWith("--") ? path.resolve(args[0]) : null;
const fail = (msg, fix) => {
  console.error(`post-charts stills: ${msg}`);
  if (fix) console.error(`→ ${fix}`);
  process.exit(2);
};
if (!dir) fail("usage: node scripts/stills.mjs DIR [--lang ru] [--palette NAME] [--at SCENE:SECONDS ...]");
if (!fs.existsSync(path.join(dir, "node_modules/.bin/remotion"))) fail("the project is not linked", `bash ${path.join(import.meta.dirname, "new.sh")} ${dir}`);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const tl = readTimeline(dir);
const langs = opt("--lang") ? [opt("--lang")] : tl.langs;
const palette = opt("--palette") ?? tl.palette;

const wanted = tl.scenes.map((s, i) => ({ frame: s.settled, name: `${String(i + 1).padStart(2, "0")}-${s.id}`, motion: false }));
args.forEach((a, i) => {
  if (a !== "--at") return;
  const [id, sec] = (args[i + 1] ?? "").split(":");
  const s = tl.scenes.find((x) => x.id === id);
  if (!s || Number.isNaN(Number(sec))) fail(`--at ${args[i + 1]}: give SCENE:SECONDS with a scene id from timeline.json`);
  wanted.push({ frame: Math.min(s.start + s.frames - 1, s.start + Math.round(Number(sec) * tl.fps)), name: `${s.id}-at-${sec}s`, motion: true });
});

for (const lang of langs) {
  const out = path.join(dir, "out/stills", `${lang}-${palette}`);
  const raw = path.join(out, "raw");
  const r = renderFrames(dir, `Post-${lang}`, raw, wanted.map((w) => w.frame), { lang, palette, check: true });
  if (r.error) fail(`rendering Post-${lang} failed:\n${r.error}`);
  const made = [];
  for (const w of wanted) {
    const src = r.files.get(w.frame);
    if (!src) fail(`frame ${w.frame} was not rendered`);
    const dst = path.join(out, `${w.name}.png`);
    fs.copyFileSync(src, dst);
    made.push({ ...w, file: dst });
  }
  fs.rmSync(raw, { recursive: true, force: true });
  for (const m of made) console.log(m.file);
  const sheet = contactSheet(made.filter((m) => !m.motion).map((m) => m.file), path.join(out, "sheet.png"));
  if (sheet) console.log(`● ${lang} storyboard: ${sheet}`);
  const motion = contactSheet(made.filter((m) => m.motion).map((m) => m.file), path.join(out, "motion.png"));
  if (motion) console.log(`● ${lang} motion frames: ${motion}`);
  const words = path.join(out, "words.md");
  fs.writeFileSync(words, wordsSheet(tl, r.reports, lang));
  console.log(`● ${lang} words on screen: ${words}`);
}
console.log(`→ open every sheet with Read and run the copy pass on words.md (references/copy-pass.md); then show the sheets to the user before animating further`);
