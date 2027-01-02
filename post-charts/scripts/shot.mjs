#!/usr/bin/env node
// A 3D shot made by Bloodshot for a post-charts project (references/bloodshot.md).
//
//   node scripts/shot.mjs DIR FILM --new                     films/FILM.blood: blocks, some rise
//   node scripts/shot.mjs DIR FILM --new models/chair.glb    the same with a ready model to go around
//   node scripts/shot.mjs DIR FILM --at 0,1.5,4 [--spp 8] [--size 1200x1500]
//                                                            stills at these seconds, and a sheet
//   node scripts/shot.mjs DIR FILM --draft                   the whole shot, small and fast
//   node scripts/shot.mjs DIR FILM --final [--spp 8]         the shot for the clip: minutes
//
// Every mode except --new compiles the film and runs Bloodshot's own check (motion, pop-ins, cut
// text) first. --draft and --final write public/shots/FILM.mp4 and src/shots/FILM.json (length,
// size, the words the film draws), which a scene imports: <Shot film={film} />. The same film name
// serves both, so the storyboard made on the draft needs no change for the final.
// The film runs from DIR: its paths are films/data.txt, models/chair.glb.
// Exit 0 done, 1 Bloodshot's check or the privacy check found something, 2 an error.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { contactSheet, fileHash, filmSource, filmTexts, privacyFindings, readTimeline } from "./lib.mjs";

const args = process.argv.slice(2);
const fail = (msg, fix, code = 2) => {
  console.error(`post-charts shot: ${msg}`);
  if (fix) console.error(`→ ${fix}`);
  process.exit(code);
};
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const [dirArg, film] = args;
const mode = ["--new", "--at", "--draft", "--final"].find((m) => args.includes(m));
if (!dirArg || dirArg.startsWith("--") || !film || film.startsWith("--") || !mode) fail("usage: node scripts/shot.mjs DIR FILM --new [models/NAME.glb] | --at 0,1.5,4 | --draft | --final [--spp N] [--size WxH]");
const dir = path.resolve(dirArg);
if (!/^[a-z][a-z0-9_]*$/.test(film)) fail(`film name ${film}: use lowercase latin letters, digits and underscores`);
if (!fs.existsSync(path.join(dir, "src/timeline.json"))) fail(`${dir} has no src/timeline.json`, "run it on a project made by scripts/new.sh");
const skill = path.join(import.meta.dirname, "..");
const source = filmSource(dir, film);

// ---- a new film ----
if (mode === "--new") {
  if (fs.existsSync(source)) fail(`${source} exists`, "edit it, or choose another name");
  const model = opt("--new");
  if (model && (!/^[\w./-]+\.gl(b|tf)$/.test(model) || !fs.existsSync(path.join(dir, model)))) fail(`--new ${model}: no such .glb in ${dir}`, "copy the model into the project and give its path from there, e.g. models/chair.glb");
  const base = model ? "model" : "starter";
  const starter = fs.readFileSync(path.join(skill, `blood/${base}.blood`), "utf8").replace("models/chair.glb", model ?? "models/chair.glb");
  fs.mkdirSync(path.dirname(source), { recursive: true });
  fs.writeFileSync(source, starter.replace(`namespace bloodshot.${base}`, `namespace bloodshot.${film}`).replace(`"${base}: `, `"${film}: `).replace(/title: "(Starter|Model)"/, `title: "${film}"`));
  if (!fs.existsSync(path.join(dir, "src/shot.tsx"))) console.log(`! the project is older than 3D shots\n→ copy shot.tsx, house.tsx and probe.tsx from ${path.join(skill, "template/src")} into ${path.join(dir, "src")} (keep your own changes to house.tsx)`);
  console.log(`● ${source}\n→ node ${process.argv[1]} ${dir} ${film} --at 0,2,3.9`);
  process.exit(0);
}

// ---- build ----
if (!fs.existsSync(source)) fail(`${source} does not exist`, `node ${process.argv[1]} ${dir} ${film} --new`);
if (!fs.readFileSync(source, "utf8").includes(`namespace bloodshot.${film}\n`)) fail(`${source} must declare "namespace bloodshot.${film}"`);
const shell = spawnSync("bash", ["-c", `. "$0"; blood_ready || exit 1; printf '%s\\n' "$BLOOD_HOME" "$BLOODSHOT_OIDN_PREFIX" "$BLOODSHOT_OIDN_LIB" "$BLOOD_CACHE_DIR"`, path.join(import.meta.dirname, "env.sh")], { encoding: "utf8" });
if (shell.status !== 0) fail("Bloodshot is not set up", `bash ${path.join(import.meta.dirname, "setup-blood.sh")} (1 to 2 GB once: tell the user first)`);
const [home, oidnPrefix, oidnLib, cache] = shell.stdout.trim().split("\n");
const env = { ...process.env, BLOODSHOT_OIDN_PREFIX: oidnPrefix, BLOODSHOT_OIDN_LIB: oidnLib, BLOOD_CACHE_DIR: cache, BLOODSHOT_DENOISE: "oidn" };
const engine = path.join(home, "engine");
// The compiler takes only regular files inside its checkout, and checks every film there: keep
// just this one in our folder of it.
const posts = path.join(engine, "src/examples/posts");
fs.mkdirSync(posts, { recursive: true });
for (const f of fs.readdirSync(posts)) if (f !== `${film}.blood`) fs.rmSync(path.join(posts, f));
const inside = path.join(posts, `${film}.blood`);
if (fileHash(inside) !== fileHash(source)) fs.copyFileSync(source, inside);
const tail = (r, n = 30) => ((r.stdout ?? "") + (r.stderr ?? "")).trim().split("\n").slice(-n).join("\n");
// Every build leaves 50 to 100 MB of compiler cache behind, and `blood cache prune` does not reach
// it: start it over at 1 GB. That one build takes about 40 s instead of 10.
const stale = path.join(cache, "v1/ws");
if (Number(spawnSync("du", ["-sk", stale], { encoding: "utf8" }).stdout?.split("\t")[0] || 0) > Number(process.env.POST_CHARTS_BLOOD_CACHE_KB ?? 1e6)) {
  console.log("◐ the compiler cache passed 1 GB: starting it over, this build takes about 40 s");
  fs.rmSync(stale, { recursive: true, force: true });
}
const built = spawnSync("./scripts/bloodshot", ["build", film], { cwd: engine, env, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
if (built.status !== 0) fail(`films/${film}.blood does not compile:\n${tail(built)}`, `syntax and API: ${engine}/skills/bloodshot/references, ./scripts/bloodshot catalog "QUERY" in ${engine}`);
const bin = path.join(engine, "target", film);
const run = (a, spp) => spawnSync(bin, a, { cwd: dir, env: { ...env, ...(spp ? { BLOODSHOT_SPP: String(spp) } : {}) }, encoding: "utf8", maxBuffer: 512 * 1024 * 1024 });

const lint = run(["--lint", "--no-audio"]);
if (lint.status !== 0) fail(`Bloodshot's check of ${film}:\n${tail(lint)}`, "fix the film, not the thresholds", 1);
console.log(`● ${film} compiles; Bloodshot's check: ${tail(lint).split("\n").find((l) => l.startsWith("CLEAN")) ?? "clean"}`);

// ---- what it is: length, size, words ----
const tl = readTimeline(dir);
const layout = (at) => {
  const r = run(["--dump-layout", at, "--fps", String(tl.fps), "--json"]);
  if (r.status !== 0) fail(`no layout of ${film}:\n${tail(r)}`);
  const j = JSON.parse(r.stdout);
  return j.frames ?? [j];
};
const first = layout("f0")[0];
const seconds = first.timeline.duration_ns / 1e9;
const { width_px: width, height_px: height } = first.viewport;
const frames = Math.round(seconds * tl.fps);
const texts = filmTexts(frames > 1 ? layout(`f0..f${frames}`) : [first]);
const found = [...new Set(texts.flatMap((t) => privacyFindings(t.text)))];
if (found.length) fail(`private words in the film: ${found.join("; ")}`, "take them out of the clip or replace them", 1);

// ---- stills ----
const spp = Number(opt("--spp") ?? (mode === "--draft" ? 4 : 8));
if (!Number.isInteger(spp) || spp < 1) fail(`--spp ${opt("--spp")}: a whole number of light samples per pixel`);
if (mode === "--at") {
  const size = opt("--size") ?? `${width}x${height}`;
  if (!/^\d+x\d+$/.test(size)) fail(`--size ${size}: give WIDTHxHEIGHT`);
  const out = path.join(dir, "out/shots", film);
  fs.mkdirSync(out, { recursive: true });
  const made = [];
  for (const at of (opt("--at") ?? "").split(",")) {
    const s = Number(at);
    if (at === "" || Number.isNaN(s) || s < 0 || s > seconds) fail(`--at ${at}: seconds from 0 to ${seconds}`);
    const file = path.join(out, `at-${at}s.png`);
    const r = run(["--still", file, "--at", `${Math.min(Math.round(s * 1000), Math.round(seconds * 1000) - 20)}ms`, "--size", size], spp);
    if (r.status !== 0) fail(`the still at ${at} s failed:\n${tail(r)}`);
    made.push(file);
    console.log(file);
  }
  const sheet = made.length > 1 ? contactSheet(made, path.join(out, "sheet.png"), Math.min(3, made.length)) : null;
  if (sheet) console.log(`● ${sheet}`);
  console.log("→ look at each still: words over objects, blown-out lights, an empty part of the frame");
  process.exit(0);
}

// ---- the shot ----
const metaFile = path.join(dir, "src/shots", `${film}.json`);
const old = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, "utf8")) : null;
const even = (v) => 2 * Math.round(v / 2);
const draft = mode === "--draft";
const [w, h, fps] = draft ? [even(width / 2), even(height / 2), 10] : [width, height, tl.fps];
const n = Math.round(seconds * fps);
// old.cost: milliseconds for one light sample of one pixel, from the last render of this film
const minutes = old?.cost ? (old.cost * w * h * spp * n) / 60000 : null;
console.log(`◐ ${draft ? "draft" : "final"}: ${n} frames, ${w}x${h}, ${spp} samples a pixel${minutes ? `, about ${minutes < 1 ? "a minute or less" : `${Math.ceil(minutes)} min`}` : ""}`);
const mp4 = path.join(dir, "public/shots", `${film}.mp4`);
const part = path.join(dir, "out/shots", film, "part.mp4");
fs.mkdirSync(path.dirname(mp4), { recursive: true });
fs.mkdirSync(path.dirname(part), { recursive: true });
fs.mkdirSync(path.dirname(metaFile), { recursive: true });
const t0 = Date.now();
const r = run(["--render", part, "--fps", String(fps), "--size", `${w}x${h}`, "--no-audio", "--no-verify"], spp);
if (r.status !== 0) fail(`rendering ${film} failed:\n${tail(r)}`);
const ms = Date.now() - t0;
// Loading and the first frame are paid once, so they stay out of the price of a frame.
const log = (r.stdout ?? "") + (r.stderr ?? "");
const begun = Number(log.match(/frame 1\/\d+ \([^)]*?(\d+) ms\)/)?.[1] ?? 0);
const cost = (ms - begun) / (w * h * spp * Math.max(1, n - 1));
const probe = spawnSync("ffprobe", ["-v", "error", "-select_streams", "v", "-show_entries", "stream=width,height,nb_frames", "-of", "csv=p=0", part], { encoding: "utf8" });
if (probe.stdout.trim() !== `${w},${h},${n}`) fail(`the video came out as ${probe.stdout.trim() || "nothing"}, expected ${w},${h},${n}`);
// The colour of the film's ground: a strip along the top of its first frame (<Shot paper /> uses it).
const strip = spawnSync("ffmpeg", ["-v", "error", "-i", part, "-frames:v", "1", "-vf", "crop=iw:ih*0.06:0:0,scale=1:1:flags=area", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
const ground = [...strip.stdout.subarray(0, 3)];
if (ground.length !== 3) fail("could not read the film's first frame");
fs.renameSync(part, mp4);
fs.writeFileSync(metaFile, `${JSON.stringify({ film, source: fileHash(source), width, height, seconds, draft, spp, cost, ground, texts }, null, 1)}\n`);
console.log(`● ${mp4} (${(ms / 1000).toFixed(0)} s)`);
if (draft) console.log(`  the final at 8 samples: about ${Math.ceil((cost * width * height * 8 * frames) / 60000)} min`);
console.log(`→ in scenes.tsx: import ${film} from "./shots/${film}.json"; <Shot film={${film}} />, the scene ${seconds} s long in timeline.json`);
