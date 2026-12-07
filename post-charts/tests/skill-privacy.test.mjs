import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { privacyFindings } from "../scripts/lib.mjs";

// The skill is published: nothing in it may carry a home path, a temp path, an email or a key.
test("no private paths or keys anywhere in the skill", () => {
  const root = path.join(import.meta.dirname, "..");
  const found = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) {
        if (!["node_modules", ".git", "fonts", "out"].includes(e.name)) walk(p);
      } else if (/\.(md|mjs|js|ts|tsx|json|py|sh|csv|txt)$/.test(e.name) && e.name !== "skill-privacy.test.mjs") {
        for (const f of privacyFindings(fs.readFileSync(p, "utf8"))) found.push(`${path.relative(root, p)}: ${f}`);
      }
    }
  };
  walk(root);
  assert.deepEqual(found, []);
});
