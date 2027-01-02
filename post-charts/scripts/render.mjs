#!/usr/bin/env node
// Render the files to attach, then verify each one with ffprobe.
//
//   node scripts/render.mjs DIR --name SLUG [--only telegram,linkedin,gif]
//
//   telegram  Post-ru -> out/SLUG-telegram-ru.mp4  H.264, yuv420p, no audio track
//             (Telegram plays a silent MP4 as a looping, autoplaying GIF)
//   linkedin  Post-en -> out/SLUG-linkedin-en.mp4  H.264, yuv420p, a silent AAC track
//   gif       Post-ru -> out/SLUG-ru.gif  810 px, 15 fps; only for places that take no video
//
// Renders only a state that passed check.mjs: it compares the fingerprint of src/, public/ and
// facts.md with the one a clean check left. Refuses 3D shots that are still drafts. Exit 0 all files made and verified, 1 a file failed
// verification, 2 an error.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { npx, passedFile, readTimeline, shots, sourceHash } from "./lib.mjs";

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const fail = (msg, fix) => {
  console.error(`post-charts render: ${msg}`);
  if (fix) console.error(`→ ${fix}`);
  process.exit(2);
};

const dir = args[0] && !args[0].startsWith("--") ? path.resolve(args[0]) : null;
const name = opt("--name");
if (!dir || !name) fail("usage: node scripts/render.mjs DIR --name SLUG [--only telegram,linkedin,gif]");
if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) fail(`--name ${name}: use lowercase latin letters, digits and hyphens`);
const tl = readTimeline(dir);
const only = (opt("--only") ?? [tl.langs.includes("ru") ? "telegram" : null, tl.langs.includes("en") ? "linkedin" : null].filter(Boolean).join(",")).split(",").filter(Boolean);

const drafts = shots(dir).filter((s) => s.draft);
if (drafts.length)
  fail(`draft 3D shots: ${drafts.map((s) => s.film).join(", ")}`, `node ${path.join(import.meta.dirname, "shot.mjs")} ${dir} ${drafts[0].film} --final, then run check.mjs again`);

const passed = fs.existsSync(passedFile(dir)) ? fs.readFileSync(passedFile(dir), "utf8") : null;
if (passed !== sourceHash(dir)) {
  fail(
    passed ? "the project changed after its last clean check" : "the project has no clean check",
    `node ${path.join(import.meta.dirname, "check.mjs")} ${dir} --post-ru POST [--post-en POST], fix every ! line, then render`,
  );
}

const TARGETS = {
  telegram: { comp: "Post-ru", file: `${name}-telegram-ru.mp4`, flags: ["--codec=h264", "--crf=18", "--pixel-format=yuv420p", "--muted"], audio: false },
  linkedin: { comp: "Post-en", file: `${name}-linkedin-en.mp4`, flags: ["--codec=h264", "--crf=18", "--pixel-format=yuv420p", "--enforce-audio-track", "--audio-bitrate=32k"], audio: true },
  gif: { comp: "Post-ru", file: `${name}-ru.gif`, flags: ["--codec=gif", "--every-nth-frame=2", "--scale=0.75"], gif: true },
};

const probe = (file) => {
  const r = spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,codec_name,pix_fmt,width,height,avg_frame_rate:format=duration,size", "-of", "json", file], { encoding: "utf8" });
  return r.status === 0 ? JSON.parse(r.stdout) : null;
};
// The moov atom ahead of mdat lets a player start before the whole file has arrived.
const fastStart = (file) => {
  const head = fs.readFileSync(file).subarray(0, 4 * 1024 * 1024).toString("latin1");
  const moov = head.indexOf("moov");
  const mdat = head.indexOf("mdat");
  return moov >= 0 && (mdat < 0 || moov < mdat);
};

let bad = 0;
const made = [];
for (const key of only) {
  const t = TARGETS[key];
  if (!t) fail(`--only ${key}: known targets are ${Object.keys(TARGETS).join(", ")}`);
  const out = path.join(dir, "out", t.file);
  console.log(`◐ ${key}: rendering ${t.comp}`);
  const r = npx(dir, ["remotion", "render", t.comp, out, ...t.flags, "--license-key=free-license", "--log=error"]);
  if (r.status !== 0) {
    console.log((r.stdout + r.stderr).split("\n").slice(-30).join("\n"));
    fail(`rendering ${t.comp} failed (log above)`);
  }
  const p = probe(out);
  const v = p?.streams.find((s) => s.codec_type === "video");
  const a = p?.streams.find((s) => s.codec_type === "audio");
  const issues = [];
  if (!v) issues.push("no video stream");
  else {
    const scale = t.gif ? 0.75 : 1;
    if (v.width !== Math.round(tl.width * scale) || v.height !== Math.round(tl.height * scale)) issues.push(`size ${v.width}x${v.height}`);
    if (Math.abs(Number(p.format.duration) - tl.seconds) > 0.2) issues.push(`duration ${p.format.duration} s, expected ${tl.seconds.toFixed(2)} s`);
    if (!t.gif) {
      if (v.codec_name !== "h264") issues.push(`codec ${v.codec_name}`);
      if (v.pix_fmt !== "yuv420p") issues.push(`pixel format ${v.pix_fmt}: phones may not play it`);
      if (!fastStart(out)) issues.push("moov atom after mdat: playback waits for the whole file");
      if (t.audio && !a) issues.push("no audio track");
      if (!t.audio && a) issues.push("has an audio track: Telegram will show it as a video, not a GIF");
    }
  }
  const mb = Number(p?.format.size ?? 0) / 1e6;
  if (key === "linkedin" && (mb < 0.075 || tl.seconds < 3)) issues.push("LinkedIn needs at least 75 KB and 3 s");
  if (key === "gif" && mb > 8) issues.push(`${mb.toFixed(1)} MB: too heavy for a GIF; send the MP4 instead`);
  if (issues.length) {
    bad++;
    console.log(`✗ ${out}`);
    for (const i of issues) console.log(`! ${i}`);
  } else {
    const fps = v.avg_frame_rate.split("/").reduce((n, d) => n / d);
    console.log(`● ${out}`);
    console.log(`  ${v.width}x${v.height}, ${Math.round(fps)} fps, ${Number(p.format.duration).toFixed(1)} s, ${mb.toFixed(2)} MB, ${t.gif ? "GIF" : `H.264 ${v.pix_fmt}`}, ${a ? "silent AAC track" : "no audio track"}`);
    made.push(out);
  }
}
const images = fs.existsSync(path.join(dir, "public"))
  ? fs.readdirSync(path.join(dir, "public"), { recursive: true }).filter((f) => /\.(png|jpe?g|webp|gif)$/i.test(f))
  : [];
for (const f of images) console.log(`◐ image in the clip: ${path.join(dir, "public", String(f))} (look at it before posting)`);
if (made.length) console.log(`→ open ${made.map((f) => JSON.stringify(f)).join(" ")}`);
process.exit(bad ? 1 : 0);
