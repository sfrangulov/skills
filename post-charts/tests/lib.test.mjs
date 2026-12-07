import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { factsNumbers, numbersIn, readTimeline } from "../scripts/lib.mjs";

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
});
