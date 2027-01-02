// Shared by stills.mjs, check.mjs, render.mjs and shot.mjs.
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const TAG = "[post-check] ";

// ---- the project --------------------------------------------------------------------------
// src/timeline.json: { fps, width, height, dip, palette, langs, scenes: [{ id, seconds }] }.
// Scenes overlap by `dip` frames (the transition). A scene's settled frame is its last frame
// before the next transition starts: everything has arrived and nothing is fading yet.
export const readTimeline = (dir) => {
  const tl = JSON.parse(fs.readFileSync(path.join(dir, "src/timeline.json"), "utf8"));
  let start = 0;
  const scenes = tl.scenes.map((s, i) => {
    const frames = Math.round(s.seconds * tl.fps);
    const last = i === tl.scenes.length - 1;
    const scene = { id: s.id, start, frames, settled: start + frames - 1 - (last ? 0 : tl.dip) };
    start += frames - (last ? 0 : tl.dip);
    return scene;
  });
  return { ...tl, scenes, total: start, seconds: start / tl.fps };
};

// A fingerprint of everything that changes the picture or what the check compares with.
// check.mjs stores it when a check comes out clean; render.mjs renders only that state.
export const sourceHash = (dir) => {
  const h = crypto.createHash("sha256");
  const walk = (d) => {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name !== ".DS_Store") h.update(path.relative(dir, p)).update("\0").update(fs.readFileSync(p));
    }
  };
  walk(path.join(dir, "src"));
  walk(path.join(dir, "public"));
  for (const f of ["remotion.config.ts", "facts.md"]) if (fs.existsSync(path.join(dir, f))) h.update(f).update(fs.readFileSync(path.join(dir, f)));
  return h.digest("hex").slice(0, 16);
};
export const passedFile = (dir) => path.join(dir, "out/check/passed");

export const npx = (dir, args) => spawnSync("npx", ["--no-install", ...args], { cwd: dir, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });

// Render the given frames of one composition as PNGs into `out` (one bundle, one browser).
// With check: true the template's probe reports every visible text; the reports come back.
export const renderFrames = (dir, comp, out, frames, props) => {
  fs.rmSync(out, { recursive: true, force: true });
  const r = npx(dir, [
    "remotion", "render", comp, out, "--sequence", "--image-format=png",
    `--frames=${[...new Set(frames)].sort((a, b) => a - b).join(",")}`,
    `--props=${JSON.stringify(props)}`, "--license-key=free-license", "--log=verbose",
  ]);
  if (r.status !== 0) return { error: (r.stdout + r.stderr).split("\n").filter((l) => !l.includes(TAG)).slice(-30).join("\n") };
  const reports = (r.stdout + r.stderr)
    .split("\n")
    .filter((l) => l.includes(TAG))
    .map((l) => JSON.parse(l.slice(l.indexOf(TAG) + TAG.length)));
  // Remotion names sequence files element-NNN.png by frame; map frame -> file.
  const files = new Map();
  for (const f of fs.readdirSync(out)) {
    const m = f.match(/(\d+)\.png$/);
    if (m) files.set(Number(m[1]), path.join(out, f));
  }
  return { reports, files };
};

// A contact sheet of PNGs, `cols` wide, each tile 360 px. Returns the sheet's path or null.
export const contactSheet = (pngs, file, colsIn) => {
  if (!pngs.length) return null;
  const cols = colsIn ?? (pngs.length <= 4 ? pngs.length : pngs.length <= 6 ? 3 : 4);
  const rows = Math.ceil(pngs.length / cols);
  const inputs = pngs.flatMap((p) => ["-i", p]);
  const pads = pngs.map((_, i) => `[${i}]scale=360:-1[s${i}]`).join(";");
  const layout = pngs.map((_, i) => `${(i % cols) * 360}_${Math.floor(i / cols) * 360}`).join("|");
  const graph = pngs.length === 1 ? `${pads}` : `${pads};${pngs.map((_, i) => `[s${i}]`).join("")}xstack=inputs=${pngs.length}:layout=${layout}:fill=0xE8E2D9[o]`;
  const map = pngs.length === 1 ? "[s0]" : "[o]";
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", ...inputs, "-filter_complex", graph, "-map", map, "-frames:v", "1", file]);
  void rows;
  return r.status === 0 ? file : null;
};

// ---- 3D shots -----------------------------------------------------------------------------
// shot.mjs renders films/NAME.blood to public/shots/NAME.mp4 and describes it in src/shots/NAME.json.
export const filmSource = (dir, film) => path.join(dir, "films", `${film}.blood`);
export const fileHash = (file) => (fs.existsSync(file) ? crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex").slice(0, 16) : null);
// Every shot of the project: is it still a draft, and was its film edited after the render?
export const shots = (dir) => {
  const d = path.join(dir, "src/shots");
  if (!fs.existsSync(d)) return [];
  return fs
    .readdirSync(d)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => JSON.parse(fs.readFileSync(path.join(d, f), "utf8")))
    .map((m) => ({ film: m.film, draft: m.draft, stale: fileHash(filmSource(dir, m.film)) !== m.source, missing: !fs.existsSync(path.join(dir, "public/shots", `${m.film}.mp4`)) }));
};

// The words a film draws itself, from `--dump-layout --json` of every frame: one entry per text
// with the frames it stays on screen unchanged. Sizes and places in pixels of the film.
export const filmTexts = (frames) => {
  const open = new Map();
  const out = [];
  frames.forEach((f, i) => {
    const k = f.viewport.scale;
    const now = new Map();
    for (const r of f.runs ?? []) {
      if (!r.text.trim() || r.alpha * (r.rgba[3] / 255) < 0.5) continue;
      const b = r.visible_rect ?? r.rect;
      const t = { text: r.text, px: Math.round(r.size_pt * k * 10) / 10, color: `rgb(${r.rgba.slice(0, 3).join(", ")})`, box: [b.x, b.y, b.x + b.w, b.y + b.h].map((v) => Math.round(v * k)) };
      now.set(JSON.stringify(t), t);
    }
    for (const [key, t] of now) {
      const o = open.get(key);
      if (o) o.to = i;
      else {
        const entry = { ...t, from: i, to: i };
        open.set(key, entry);
        out.push(entry);
      }
    }
    for (const key of [...open.keys()]) if (!now.has(key)) open.delete(key);
  });
  return out;
};

// ---- privacy ------------------------------------------------------------------------------
// Terms that must never reach a public post: the user's own list, one per line, kept outside
// the skill (it is in a public repo). Lines starting with # are comments.
export const denylistFile = () =>
  [process.env.POST_CHARTS_DENYLIST, path.join(os.homedir(), ".config/post-charts/denylist.txt"), path.join(os.homedir(), ".config/post-animation/denylist.txt")].find(
    (f) => f && fs.existsSync(f),
  ) ?? path.join(os.homedir(), ".config/post-charts/denylist.txt");

export const denylist = () => {
  const f = denylistFile();
  if (!fs.existsSync(f)) return null;
  return fs
    .readFileSync(f, "utf8")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
};

const PATTERNS = [
  [/\/Users\/[^\s/]+|\/home\/[^\s/]+/g, "a home folder path"],
  [/(?:\/private)?\/var\/folders\/[^\s]+|\/private\/tmp\/[^\s]+|\/tmp\/claude-[^\s]+/g, "a temporary folder path"],
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[A-Za-z]{2,}\b/g, "an email address"],
  [/\b(?:sk|pk|rk)-[A-Za-z0-9_-]{16,}/g, "an API key"],
  [/\bgh[pousr]_[A-Za-z0-9]{20,}/g, "a GitHub token"],
  [/\bAKIA[0-9A-Z]{16}\b/g, "an AWS key"],
  [/\bxox[abpr]-[A-Za-z0-9-]{10,}/g, "a Slack token"],
  [/\b[A-Fa-f0-9]{32,}\b/g, "a long hex token"],
  [/(?<![\d.])(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3})(?![\d.])/g, "a private IP address"],
];

export const privacyFindings = (text) => {
  const found = new Set();
  for (const [re, what] of PATTERNS) for (const m of text.matchAll(re)) found.add(`${what}: ${m[0]}`);
  for (const term of denylist() ?? []) {
    const esc = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = term.length < 4 ? new RegExp(`(?<![\\p{L}\\d])${esc}(?![\\p{L}\\d])`, "giu") : new RegExp(esc, "giu");
    if (re.test(text)) found.add(`a denylist term: ${term}`);
  }
  return [...found];
};

// ---- numbers ------------------------------------------------------------------------------
// Read the way each language writes them. Russian: "7,6" or "7.6", thousands as "40 000";
// English: "7.6", thousands as "40,000". "150K", "40 тысяч", "1.32M" count as 150000, 40000,
// 1320000. "0.40.21" stays one token (a version). Digits glued to a letter in front (M5,
// Qwen4, A3B) are names, not numbers. In the post, the words zero..twelve count too.
const THOUSAND = String.raw`\s?(?:тысяч\p{L}*|тыс\.?|thousands?|[kK](?!\p{L}))`;
const MILLION = String.raw`\s?(?:миллион\p{L}*|млн\.?|millions?|M(?!\p{L}))`;
const WORDS = [
  [0, "zero|ноль|нуль|нуля"],
  [1, "one|один|одна|одно|одну|одни|одного|одной|одному|одним|одном"],
  [2, "two|twice|два|две|двух|двум|двумя|дважды"],
  [3, "three|три|трёх|трех|трём|трем|тремя|трижды"],
  [4, "four|четыре|четырёх|четырех|четырём|четырем|четырьмя"],
  [5, "five|пять|пяти|пятью"],
  [6, "six|шесть|шести|шестью"],
  [7, "seven|семь|семи"],
  [8, "eight|восемь|восьми|восемью|восьмью"],
  [9, "nine|девять|девяти|девятью"],
  [10, "ten|десять|десяти|десятью"],
  [11, "eleven|одиннадцать|одиннадцати"],
  [12, "twelve|двенадцать|двенадцати"],
  [1000, "thousand|тысяча|тысячи|тысячу|тысячей"],
].map(([n, forms]) => [n, new RegExp(String.raw`(?<!\p{L})(?:${forms})(?!\p{L})(${THOUSAND})?`, "giu")]);

export const numbersIn = (text, lang, words = false) => {
  const found = new Set();
  const versions = /(?<![\p{L}\d.,])\d+(?:\.\d+){2,}/gu;
  for (const m of text.matchAll(versions)) found.add(m[0]);
  const rest = text.replace(versions, " ");
  const group = lang === "ru" ? String.raw`[ \u00a0\u202f]` : ",";
  const decimal = lang === "ru" ? "[.,]" : String.raw`\.`;
  const number = new RegExp(String.raw`(?<![\p{L}\d.,])(\d{1,3}(?:${group}\d{3})+(?!\d)|\d+)(?:${decimal}(\d+))?(?:(${THOUSAND})|(${MILLION}))?`, "gu");
  for (const m of rest.matchAll(number)) {
    const value = Number(m[1].replace(/\D/g, "") + (m[2] ? `.${m[2]}` : ""));
    found.add(String(value));
    if (m[3]) found.add(String(value * 1000));
    if (m[4]) found.add(String(Math.round(value * 1e6)));
  }
  if (words) {
    for (const [n, re] of WORDS) {
      for (const m of text.matchAll(re)) {
        found.add(String(n));
        if (m[1]) found.add(String(n * 1000));
      }
    }
  }
  return found;
};

// The first column of facts.md: numbers on screen that the post does not state.
export const factsNumbers = (file) => {
  if (!fs.existsSync(file)) return new Set();
  const out = new Set();
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^\|\s*([^|]+?)\s*\|/);
    if (!m || /^-+$/.test(m[1]) || m[1] === "number") continue;
    for (const n of numbersIn(m[1], "en")) out.add(n);
  }
  return out;
};

// ---- words on screen ----------------------------------------------------------------------
// words.md: every visible string of each scene's settled frame, scene by scene in the order the
// clip plays, for the copy pass (references/copy-pass.md). Reads the probe's reports: "block"
// items give the title, sub and source whole; without them (a project made before the probe
// reported blocks) a role's pieces are joined in reading order.
const readingOrder = (a, b) => Math.round(a.box[1] / 12) - Math.round(b.box[1] / 12) || a.box[0] - b.box[0];
const oneLine = (s) => s.trim().replace(/\s*\n\s*/g, " ⏎ ");
const LINE_ROLES = ["title", "sub", "source"];

export const wordsSheet = (tl, reports, lang) => {
  const out = [`# Words on screen, ${lang}`, "", "Every visible string of each scene's settled frame, in the order the clip plays.", ""];
  let pieces = false;
  tl.scenes.forEach((s, i) => {
    const here = reports.filter((x) => x.frame === s.settled);
    const texts = here.filter((x) => x.kind === "text");
    const line = (role) => {
      const block = here.find((x) => x.kind === "block" && x.role === role);
      if (block) return block.text;
      const parts = texts.filter((x) => x.role === role).sort(readingOrder).map((x) => x.text.replace(/\s+/g, " ").trim());
      if (!parts.length) return null;
      pieces = true;
      return `~ ${parts.join(" | ")}`;
    };
    const rest = texts.filter((x) => !LINE_ROLES.includes(x.role));
    const unique = (xs) => [...new Set(xs.sort(readingOrder).map((x) => oneLine(x.text)))];
    const body = unique(rest.filter((x) => !x.tick && !x.texture));
    const ticks = unique(rest.filter((x) => x.tick && !x.texture));
    const texture = rest.filter((x) => x.texture).length;
    out.push(`## ${i + 1}. ${s.id}, ${(s.frames / tl.fps).toFixed(1)} s`);
    for (const role of ["title", "sub"]) {
      const l = line(role);
      if (l) out.push(`- ${role}: ${l}`);
    }
    if (body.length) out.push("- on screen:", ...body.map((b) => `  - ${b}`));
    if (ticks.length) out.push(`- ticks: ${ticks.join(" · ")}`);
    if (texture) out.push(`- texture: ${texture} string${texture === 1 ? "" : "s"}, not listed`);
    const source = line("source");
    if (source) out.push(`- source: ${source}`);
    out.push("");
  });
  if (pieces) out.splice(3, 0, "Lines starting with ~ are a title, sub or source in pieces, out of order: the project's src/probe.tsx is older than whole lines. Copy the skill's template/src/probe.tsx into the project and run stills again.", "");
  return out.join("\n");
};
