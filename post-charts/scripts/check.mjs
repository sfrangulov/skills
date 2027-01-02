#!/usr/bin/env node
// Guard a post-charts project before rendering. It judges nothing about design: scenes are
// free. It only catches what would embarrass a post.
//
//   node scripts/check.mjs DIR --post-ru FILE [--post-en FILE] [--lang ru,en]
//
// For each language it renders frame 0, every scene's settled frame and its middle frame with
// the template's probe on, which reports every visible text. Findings (each a ! line with a → fix):
//   ! a number on screen that is neither in the post nor in facts.md
//   ! anything private on screen, mid-motion frames included: paths, emails, keys, a term from
//     the user's denylist
//   ! text under 22 px (axis labels under 20 px); code marked data-texture is exempt
//   ! text under 4.5:1 contrast on the paper (3:1 when 24 px and up, or 19 px bold)
//   ! text outside the frame's 24 px margin, two texts overlapping, a title over three lines
//   ! more than two text-led scenes: over 18 words in a scene's body (title, sub, source, axis
//     labels, numbers and repeats of the same label not counted); a chart scene's words are labels
//   ○ words over a 3D shot with bright spots right behind them: contrast alone does not show it
//   ○ a palette other than ft: fine only if the user asked for it
// Text over a 3D shot is measured against the picture's own pixels. Words a film draws itself are
// checked too, except for their right edge and overlaps: its layout only estimates widths.
// Not caught: text over a chart's shapes. Look at the sheets, every language.
//   ! a 3D shot whose film was edited after its render, or whose video is missing
//   ! an empty first frame (the preview in Telegram and LinkedIn)
//   ! a first frame that is not a Cover with its title
//   ! a clip over 35 s
// It writes a contact sheet of settled frames per language: open it and look; the script
// cannot see a bad chart. It also writes words.md, the settled frames' words for the copy pass. A clean run stores a fingerprint that render.mjs requires.
// Exit 0 nothing found, 1 findings, 2 an error.

import fs from "node:fs";
import path from "node:path";
import { contactSheet, denylist, denylistFile, factsNumbers, npx, numbersIn, passedFile, privacyFindings, readTimeline, renderFrames, shots, sourceHash, wordsSheet } from "./lib.mjs";

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const dir = args[0] && !args[0].startsWith("--") ? path.resolve(args[0]) : null;
const fail = (msg, fix) => {
  console.error(`post-charts check: ${msg}`);
  if (fix) console.error(`→ ${fix}`);
  process.exit(2);
};
if (!dir) fail("usage: node scripts/check.mjs DIR --post-ru FILE [--post-en FILE] [--lang ru,en]");
if (!fs.existsSync(path.join(dir, "src/timeline.json"))) fail(`${dir} has no src/timeline.json`, "run it on a project made by scripts/new.sh");
if (!fs.existsSync(path.join(dir, "node_modules/.bin/remotion"))) fail("the project is not linked", `bash ${path.join(import.meta.dirname, "new.sh")} ${dir}`);

const tl = readTimeline(dir);
const langs = (opt("--lang")?.split(",") ?? tl.langs).filter((l) => tl.langs.includes(l));
const posts = {};
for (const l of langs) {
  const f = opt(`--post-${l}`);
  if (!f) fail(`--post-${l} is missing`, `give the ${l} post's text file: numbers on screen are compared with it`);
  if (!fs.existsSync(f)) fail(`--post-${l} ${f}: no such file`);
  posts[l] = fs.readFileSync(f, "utf8");
}
const facts = factsNumbers(path.join(dir, "facts.md"));

const problems = [];
const problem = (what, fix) => problems.push({ what, fix });

if (denylist() === null) console.log(`○ no denylist at ${denylistFile()}: only built-in patterns (paths, emails, keys) are checked`);

const tsc = npx(dir, ["tsc", "--noEmit"]);
if (tsc.status !== 0) {
  console.log(tsc.stdout + tsc.stderr);
  fail("the project does not type-check (errors above)");
}
console.log("● types");

for (const s of shots(dir)) {
  const again = `node ${path.join(import.meta.dirname, "shot.mjs")} ${dir} ${s.film} ${s.draft ? "--draft" : "--final"}`;
  if (s.missing) problem(`3D shot ${s.film}: public/shots/${s.film}.mp4 is missing`, again);
  else if (s.stale) problem(`3D shot ${s.film}: films/${s.film}.blood changed after its render`, again);
  else console.log(s.draft ? `○ 3D shot ${s.film} is a draft: render.mjs will ask for --final` : `● 3D shot ${s.film}`);
}

if (tl.seconds > 35) problem(`the clip is ${tl.seconds.toFixed(1)} s`, "keep it under ~30 s: merge or drop a scene");
else console.log(`● length ${tl.seconds.toFixed(1)} s`);

const sceneOf = (frame) => (frame === 0 ? `${tl.scenes[0].id} (first frame)` : tl.scenes.find((s) => s.settled === frame)?.id ?? `frame ${frame}`);
const BODY_WORDS = 18;
const textLed = new Map(); // scene id -> most body words in any language
// a label repeated under every panel («без my» three times) is read once; phrases count in full
const bodyWords = (items) => [...new Set(items.filter((x) => x.role === "body" && !x.tick && !x.texture).map((x) => x.text.trim()))].flatMap((t) => t.match(/[\p{L}][\p{L}\p{N}'’.-]*/gu) ?? []).length;
const middleOf = (s) => s.start + Math.round((s.settled - s.start) / 2);
const onScreen = new Set();
const BUSY = 45;
const busy = new Set();
const core = ([l, t, r, b]) => ({ l: l + 1, r: r - 1, t: t + (b - t) * 0.22, b: b - (b - t) * 0.22 });
const hit = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
const short = (s) => (s.length > 48 ? `${s.slice(0, 45)}…` : s);

for (const lang of langs) {
  const out = path.join(dir, "out/check", lang);
  const frames = [0, ...tl.scenes.map((s) => s.settled)];
  const middles = tl.scenes.map(middleOf);
  const r = renderFrames(dir, `Post-${lang}`, out, [...frames, ...middles], { lang, palette: tl.palette, check: true });
  if (r.error) fail(`rendering Post-${lang} for the check failed:\n${r.error}`);
  const known = new Set([...numbersIn(posts[lang], lang, true), ...facts]);
  const done = new Set(r.reports.filter((x) => x.kind === "done").map((x) => x.frame));
  for (const f of [...frames, ...middles]) if (!done.has(f)) fail(`the probe did not report frame ${f}`, "Root.tsx must render <Probe /> when the check prop is true");
  const texts = r.reports.filter((x) => x.kind === "text");

  // mid-motion frames: privacy only (a counter part-way is not a claim)
  for (const [i, f] of middles.entries())
    for (const x of texts.filter((y) => y.frame === f && !frames.includes(f)))
      for (const p of privacyFindings(x.text)) problem(`${lang} ${tl.scenes[i].id} (mid-motion): ${p}`, "take it out of the clip or replace it");
  for (const x of texts) if (frames.includes(x.frame) && !x.tick) for (const n of numbersIn(x.text, lang)) onScreen.add(n);

  if (!texts.some((x) => x.frame === 0)) problem(`${lang}: the first frame has no text`, "frame 0 is the preview: show the scene's title from frame 0");
  else if (!texts.some((x) => x.frame === 0 && x.cover && x.title))
    problem(`${lang}: the clip does not open on a cover`, "make the first scene a Cover (house.tsx): the topic in the author's words over a picture of the subject from real material; frame 0 is the preview in the feed");

  for (const f of frames) {
    const here = texts.filter((x) => x.frame === f);
    const where = `${lang} ${sceneOf(f)}`;
    for (const x of here) {
      for (const p of privacyFindings(x.text)) problem(`${where}: ${p}`, "take it out of the clip or replace it");
      if (!x.tick && !x.skip) {
        const missing = [...numbersIn(x.text, lang)].filter((n) => !known.has(n));
        if (missing.length) problem(`${where}: ${missing.join(", ")} in «${short(x.text)}» is not in the post or facts.md`, "use the post's number, or add a row to facts.md with its source");
      }
      if (x.busy > BUSY) busy.add(`${where}: «${short(x.text)}»`);
      if (!x.texture) {
        const floor = x.tick ? 20 : 22;
        if (x.px < floor) problem(`${where}: «${short(x.text)}» is ${x.px} px`, `make it ${floor} px or more: a phone shows the 1080 frame about 390 pt wide`);
        const large = x.px >= 24 || (x.px >= 19 && x.weight >= 600);
        const need = large ? 3 : 4.5;
        if (x.contrast < need) problem(`${where}: «${short(x.text)}» has contrast ${x.contrast.toFixed(1)}:1`, `make it ${need}:1 or more on the paper: a darker colour, or larger text`);
      }
      const [l, t, rr, b] = x.box;
      if (l < 24 || t < 24 || (!x.film && rr > tl.width - 24) || b > tl.height - 24) problem(`${where}: «${short(x.text)}» runs outside the frame (${x.box.join(", ")})`, "move it in or shorten it: keep 24 px from every edge");
    }
    const scene = tl.scenes.find((s) => s.settled === f);
    if (scene) textLed.set(scene.id, Math.max(textLed.get(scene.id) ?? 0, bodyWords(here)));
    // title lines: tops of its line boxes, clustered (spans on one line share a top within a few px)
    const tops = here.filter((x) => x.title).flatMap((x) => x.lines.map((l) => l[1])).sort((a, b) => a - b);
    const titleLines = tops.filter((v, i) => i === 0 || v - tops[i - 1] > 20).length;
    if (titleLines > 3) problem(`${where}: the title runs to ${titleLines} lines`, "shorten it to two lines, three at most: a long title pushes the sub onto the chart");
    for (let i = 0; i < here.length; i++)
      for (let j = i + 1; j < here.length; j++)
        if (!here[i].film && !here[j].film && here[i].lines.some((a) => here[j].lines.some((b) => hit(core(a), core(b))))) problem(`${where}: «${short(here[i].text)}» overlaps «${short(here[j].text)}»`, "move one of them: overlapping text cannot be read");
  }

  const pngs = tl.scenes.map((s) => r.files.get(s.settled)).filter(Boolean);
  const sheet = contactSheet(pngs, path.join(out, "sheet.png"));
  if (sheet) console.log(`◐ ${lang}: look at ${sheet} (settled frames; the script cannot judge a chart)`);
  const words = path.join(out, "words.md");
  fs.writeFileSync(words, wordsSheet(tl, r.reports, lang));
  console.log(`◐ ${lang}: words on screen in ${words}: if any changed since the copy pass, run it again (references/copy-pass.md)`);
}

console.log(`○ words in each scene's body (over ${BODY_WORDS} makes it text-led, two such scenes at most): ${[...textLed].map(([id, n]) => `${id} ${n}`).join(", ")}`);
for (const b of busy) console.log(`○ ${b} lies over bright spots of the shot: look at it at full size, move the words or the camera if it is hard to read`);
const led = [...textLed].filter(([, n]) => n > BODY_WORDS);
if (led.length > 2)
  problem(
    `${led.length} text-led scenes: ${led.map(([id, n]) => `${id} (${n} words)`).join(", ")}`,
    `keep two at most (a real quote, the closing steps or caveat): show the others as a chart, a diagram or a counted picture (forms.tsx, references/gallery.png), words only as labels`,
  );
if (tl.palette !== "ft") console.log(`○ palette ${tl.palette}: the default is ft; keep another only if the user asked for it`);

const stale = [...facts].filter((n) => !onScreen.has(n));
if (stale.length) console.log(`○ facts.md rows not on screen: ${stale.join(", ")} (remove rows the clip no longer shows)`);

if (problems.length) {
  for (const p of problems) {
    console.log(`! ${p.what}`);
    console.log(`→ ${p.fix}`);
  }
  fs.rmSync(passedFile(dir), { force: true });
  process.exit(1);
}
fs.mkdirSync(path.dirname(passedFile(dir)), { recursive: true });
fs.writeFileSync(passedFile(dir), sourceHash(dir));
console.log("● nothing found: render.mjs may render this state");
console.log(`→ node ${path.join(import.meta.dirname, "render.mjs")} ${dir} --name SLUG`);
