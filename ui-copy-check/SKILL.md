---
name: ui-copy-check
description: Use when a page, dashboard, internal tool, intro page or artifact you built is about to be published or handed over, or when reviewing the text of someone else's UI; especially when the brief carried requirements, background or implementation details (client-side, InfoSec, cron, model provider, pilot, field names) or the page has badges, pills, status dots, taglines or helper text. Also «проверь тексты страницы», «тексты интерфейса», «перед публикацией».
---

# UI copy check

## Overview

The brief is written to you; the page is written to its reader. Models copy the brief into the page:
a requirement becomes a reassurance banner, background becomes a "Background" section, a database
field becomes a label, the product's status becomes a pill above the heading. Each visible string
has to answer a question the reader has while using the page. A fact from the brief reaches the page
only as something the reader does or decides differently because of it.

This pass is about words and labels. Visual defaults (eyebrows, nested cards, emoji icons,
gradients) belong to a design skill such as impeccable.

## When to use

- The last pass before publishing or handing over any page you built, however small.
- Reviewing the text of an existing UI.
- Not for prose documents and reports: there the reader came to read, and background can be content.

## The pass

1. **Name the reader and the task** in one line, from the brief: "a lawyer deciding which contracts
   to review this week". Every later check is against this line.

2. **Sort the brief.** Read it sentence by sentence and give each fact one slot:

   | Slot | What goes there | Examples |
   |---|---|---|
   | Page, as an action or decision | Facts that change what the reader does, rewritten in the reader's terms | "Not indexed after March 2025" → "An empty result doesn't mean we never did the work" |
   | Code only | Constraints you obey while building | client-side only, no upload, no frameworks, localStorage, cron, model provider, "v1" |
   | Nowhere | Background that changes nothing the reader does | who approved it, where it is hosted, launch plans |

   A fact earns the page slot only through the reader's decision, and the claim on the page has to
   be one the brief makes. "InfoSec approved it" does not become "safe for client data" unless the
   brief says so.

3. **Check every visible string**: title, headings, intro, labels, column names, buttons, badges and
   pills, helper text, empty and error states, footers, `alt`, `title`, `aria-label`. A string stays
   only if it is one of:
   - **a name** for what is on screen: a heading, a column, a field label, in the reader's words;
   - **an action**: verb plus object on a button or link ("Mark reviewed", "Load another file");
   - **a state the reader needs now**: data freshness ("Snapshot of 10 Dec, 07:00"), an error with
     its fix, work in progress ("Syncing, 3 left"), a state that differs from normal;
   - **an answer** to a question the reader will have at that spot ("Ticks are saved in this browser
     only; colleagues don't see them").

   Rewrite or delete the rest. The usual leftovers:

   | On the page | What it is | Do instead |
   |---|---|---|
   | "Your file stays on this computer", "100% client-side", "Built with…" | A requirement from the brief | Code only |
   | A "Background", "About", "How it works" section listing hosting, approvals, stack | The brief's context pasted in | Move each fact to its slot |
   | A paragraph under the h1 that restates the h1 | Filler | Delete; the first content is the task |
   | The same instruction in a callout and in a section | Duplicate | Keep the one where the reader acts |
   | `relation: known`, `auto_renew`, `true` in labels | A field name | "Worked with before", "Renews automatically", "Yes" |
   | A pill or badge above the heading ("Pilot", "Beta", "Live", "Active") | Status as decoration | A sentence where the status changes something ("Pilot: 40 people have access; ask Dana if you don't") |
   | A badge or dot for a normal, permanent state; animation on a static page | Fake telemetry | Nothing; animate only while work runs |
   | "Meet X", taglines, "unlock", "supercharge", "seamless", "empower" | Marketing voice | Name the thing; say what it does |
   | Helper text that repeats its button; a disabled button labelled with an instruction | Restated label | Keep the action label; the reason sits next to the disabled control |

4. **Report what you left out.** When you hand the page over, add one line listing the brief's facts
   you kept off the page and why, so the user can put any of them back:
   "Kept off the page: client-side processing (built in, not stated), Azure tenant and InfoSec
   approval (no reader decision depends on them)."

## Common mistakes

- **Cutting what the reader needs.** Freshness of the data, where saved state lives, why a row is
  missing and what to do about an error all pass step 3. Keep them.
- **Rewording a leak instead of moving it.** "Processed securely in your browser" is the same leak
  as "100% client-side".
- **Inventing a reader claim from a constraint.** Turn a fact into an instruction only when the brief
  supports the instruction.
- **Dropping help because the brief didn't spell it out.** An example question or a sample input is
  help, not a claim about the product: write it, and name it in the report as made up so the user
  can swap it for a real one.
- **Skipping the report.** The report in step 4 is how the user overrules a cut; without it a useful
  fact disappears silently.
