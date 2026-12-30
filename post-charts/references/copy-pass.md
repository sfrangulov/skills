# The copy pass

The read of every word on screen before the user sees the storyboard: the ui-copy-check skill's
pass, run on `words.md` (`stills.mjs` writes one next to each sheet), with a clip's reader and
kinds of text in place of a page's. Load ui-copy-check and follow its steps with the
substitutions below. Skip its step on visual tells: a clip's look comes from this skill's template.

## The brief and the reader

- **The brief** is the post, the user's request and the files the numbers come from.
- **The reader** scrolls the channel and sees the clip beside the post. Write their line from the
  post: «a Claude Code user on a work Mac deciding whether their status line costs CPU».
- **Each frame stands alone** (the preview, a pause, a shared screenshot), and **the scenes play
  in order**: what scene 3 explains is still unknown in scene 1.

## What a frame may hold

These replace ui-copy-check's name, action, state and answer. A string stays only if it is one
of them.

| Kind | Where it sits |
|---|---|
| The finding, with its number | title |
| What is measured, in what units; what a name means where the reader first meets it | sub, two lines at most |
| A name for what is drawn: a series, a row, an axis, a value | labels |
| Where the numbers come from and how: the setup, the sample | source: the viewer weighs the numbers by it, so it is never background |
| A real quote: a model's words, a program's output | body, mono |
| What the reader types: a command, a config key with its value | body, mono: the reader's words, not a field name |
| The post's caveat; a compared value that is a guess | on the frame of the finding it changes, next to its value |

## What to fix

Each of these was found in a clip that had already been published:

| On a frame | What it is | Do instead |
|---|---|---|
| A name used before any scene says what it is: the product, a term («глубина», «голова») | Out of order | where it first appears, put what it is in a few words: in place of the name, or in that scene's sub. Take the words from the post; a definition the post does not give is yours, so name it in the report |
| A legend or label that fits every series: «открыты» when all six sessions were open; «free» that reads as a price | A misnamed label | name what sets the series apart: «нужные» / «лишние», «room left» |
| A number no chart shows and no title uses (memory beside a CPU chart) | A fact pasted in | chart it or cut it |
| A caveat that changes a finding, or a compared value that is a guess, only in the source line or in a later scene | A buried caveat | on the finding's frame, readable, next to the value it qualifies: «вечер (моя оценка)» |
| The same fact in two scenes' bodies, or in a body and a source | Duplicate | keep it where the viewer uses it |
| Advice without its measure («не ставьте маленький refreshInterval») | A vague action | the value from the post or the data |
| A word the post does not use for the thing («model window» where the post says «context window») | The author's working name | the post's word |
| A claim in words that the post does not make («Its English is better») | Unsupported | a row in `facts.md` with its source (number column empty), or cut it |

## Not leftovers in a clip

- A title that repeats its chart's values: the title is the legend.
- Each scene's own source line, even when sources repeat: each frame may be seen alone.
- Method in the source (hardware, version, sample size): it is how the viewer weighs the number.
- The last scene's command or link, even when the post has it: it is the clip's only action.

## Then

Fix the scenes, run `stills.mjs` again and read the new `words.md`. When you show the sheets, add
ui-copy-check's report line: «Kept off the clip: …», the facts of the request and the post you
left out and why, any sentence of the post you reworded, and any definition of your own, so the
user can put it back or correct it.
