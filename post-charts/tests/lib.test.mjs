import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { fileHash, factsNumbers, filmTexts, numbersIn, readTimeline, shots, wordsSheet } from "../scripts/lib.mjs";

test("numbers are read the way each language writes them", () => {
  assert.deepEqual([...numbersIn("1058 команд, 7,6 из 10, около 40 тысяч, 2,6 %", "ru")].sort(), ["10", "1058", "2.6", "40", "40000", "7.6"].sort());
  assert.deepEqual([...numbersIn("1,058 commands, 7.6 of 10, 40,000 and 150K", "en")].sort(), ["10", "1058", "150", "150000", "40000", "7.6"].sort());
  // names and versions are not claims of their own
  assert.deepEqual([...numbersIn("Qwen4 on an M5, Ollama 0.40.21", "en")], ["0.40.21"]);
  // in the post, small numbers written as words count
  assert.ok(numbersIn("на четырёх задачах, по три прогона", "ru", true).has("4"));
  assert.ok(numbersIn("four tasks, three runs each", "en", true).has("3"));
  // Russian groups thousands with a no-break or narrow no-break space
  assert.ok(numbersIn("14\u00a0229 токенов", "ru").has("14229"));
  assert.ok(numbersIn("14\u202f229 токенов", "ru").has("14229"));
  // a thousand written as a word, in the post
  assert.ok(numbersIn("около тысячи строк", "ru", true).has("1000"));
  assert.ok(numbersIn("about a thousand lines", "en", true).has("1000"));
});

test("the timeline gives settled frames before each transition", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "post-charts-"));
  fs.mkdirSync(path.join(dir, "src"));
  fs.writeFileSync(path.join(dir, "src/timeline.json"), JSON.stringify({ fps: 30, width: 1080, height: 1080, dip: 12, palette: "ft", langs: ["ru"], scenes: [{ id: "a", seconds: 4 }, { id: "b", seconds: 3 }] }));
  const tl = readTimeline(dir);
  assert.equal(tl.total, 120 + 90 - 12);
  assert.deepEqual(tl.scenes.map((s) => [s.start, s.settled]), [[0, 107], [108, 197]]);
  fs.rmSync(dir, { recursive: true });
});

test("facts.md contributes its first column only", () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "post-charts-")), "facts.md");
  fs.writeFileSync(f, "| number | what | source |\n|---|---|---|\n| 594 | characters in 13 lines | run 7 |\n| 1,058 | commands | logs |\n");
  assert.deepEqual([...factsNumbers(f)].sort(), ["1058", "594"]);
  // a claim in words has its row too, with the number column empty: it adds no number
  fs.appendFileSync(f, "|  | its English is better | the tool's README |\n");
  assert.deepEqual([...factsNumbers(f)].sort(), ["1058", "594"]);
});

test("words.md lists each settled frame's words in the order the clip plays", () => {
  const tl = { fps: 30, scenes: [{ id: "speed", frames: 150, settled: 137 }, { id: "enable", frames: 180, settled: 317 }] };
  const t = (frame, text, top, left, more = {}) => ({ frame, kind: "text", text, box: [left, top, left + 100, top + 30], role: "body", tick: false, texture: false, ...more });
  const reports = [
    // the title arrives in pieces (coloured words are their own elements) and once whole
    t(137, "С MTP  идёт 106 ток/с", 88, 72, { role: "title", title: true }),
    t(137, "русский текст", 88, 300, { role: "title", title: true }),
    { frame: 137, kind: "block", role: "title", text: "С MTP русский текст идёт 106 ток/с" },
    { frame: 137, kind: "block", role: "sub", text: "Скорость генерации, токенов в секунду" },
    { frame: 137, kind: "block", role: "source", text: "Источник: собственный замер" },
    t(137, "122", 500, 600),
    t(137, "Код", 500, 72),
    t(137, "Код", 700, 72), // a label repeated under a second panel is read once
    t(137, "0", 900, 72, { tick: true }),
    t(137, "50", 900, 400, { tick: true }),
    t(137, "def main(): ...", 600, 72, { texture: true }),
    { frame: 137, kind: "done" },
    // a project made before blocks existed: the title's pieces, joined in reading order
    t(317, "llama.cpp b13026", 88, 400, { role: "title", title: true }),
    t(317, "Достаточно", 88, 72, { role: "title", title: true }),
    t(317, "spec-type = draft-mtp\nspec-draft-n-max = 1", 500, 72),
    t(10, "a frame that is not settled", 500, 72),
  ];
  const md = wordsSheet(tl, reports, "ru");
  assert.match(md, /^# Words on screen, ru/);
  assert.ok(md.indexOf("## 1. speed, 5.0 s") < md.indexOf("## 2. enable, 6.0 s"));
  assert.match(md, /- title: С MTP русский текст идёт 106 ток\/с\n- sub: Скорость генерации, токенов в секунду\n/);
  assert.match(md, /- on screen:\n {2}- Код\n {2}- 122\n- ticks: 0 · 50\n- texture: 1 string, not listed\n- source: Источник: собственный замер/);
  assert.equal(md.match(/- Код/g).length, 1);
  // pieces are marked as such, with the way to get whole lines
  assert.match(md, /- title: ~ Достаточно \| llama\.cpp b13026/);
  assert.match(md, /Lines starting with ~ .*template\/src\/probe\.tsx/);
  assert.match(md, /spec-type = draft-mtp ⏎ spec-draft-n-max = 1/);
  assert.doesNotMatch(md, /not settled/);
  // no sub or source on a frame that has none
  assert.doesNotMatch(md.slice(md.indexOf("## 2.")), /- sub:|- source:/);
});

test("a film's own words come with pixels, places and the frames they stay", () => {
  const run = (text, y, more = {}) => ({ text, rect: { x: 36, y, w: 100, h: 20 }, visible_rect: { x: 36, y, w: 100, h: 20 }, alpha: 1, rgba: [251, 244, 228, 255], size_pt: 27, ...more });
  const frame = (...runs) => ({ viewport: { scale: 2 }, runs });
  const texts = filmTexts([frame(run("Ёлка", 30), run("тень", 90, { alpha: 0.2 })), frame(run("Ёлка", 30)), frame(run("Ёлка", 60)), frame(), frame(run("Ёлка", 30))]);
  assert.deepEqual(
    texts.map((t) => [t.text, t.box[1], t.from, t.to]),
    [["Ёлка", 60, 0, 1], ["Ёлка", 120, 2, 2], ["Ёлка", 60, 4, 4]], // it moved, left and came back: three stays
  );
  assert.deepEqual([texts[0].px, texts[0].color, texts[0].box], [54, "rgb(251, 244, 228)", [72, 60, 272, 100]]);
});

test("a shot is stale once its film was edited after the render", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "post-charts-"));
  assert.deepEqual(shots(dir), []); // a clip without 3D has none
  for (const d of ["films", "src/shots", "public/shots"]) fs.mkdirSync(path.join(dir, d), { recursive: true });
  const film = path.join(dir, "films/tree.blood");
  fs.writeFileSync(film, "namespace bloodshot.tree\n");
  fs.writeFileSync(path.join(dir, "src/shots/tree.json"), JSON.stringify({ film: "tree", draft: true, source: fileHash(film) }));
  assert.deepEqual(shots(dir), [{ film: "tree", draft: true, stale: false, missing: true }]);
  fs.writeFileSync(path.join(dir, "public/shots/tree.mp4"), "");
  fs.appendFileSync(film, "// edited\n");
  assert.deepEqual(shots(dir), [{ film: "tree", draft: true, stale: true, missing: false }]);
  fs.rmSync(dir, { recursive: true });
});
