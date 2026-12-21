# The house style

An editorial chart page in the grammar of the FT's data graphics: paper, a short bar on top, a
title that states the finding, the units under it, the chart, the source at the foot. It borrows
a grammar, not a brand: never put a publication's name or logo in a clip.

## The page (1080 × 1080)

| Element | Where | Size |
|---|---|---|
| Bar | x 72, y 56, 96 × 10 | `C.bar` |
| Title | x 72, from y 88, 936 wide | 52 px, line height 1.16; two lines, three at most |
| Sub (units, what is measured) | under the title, 14 px gap | 30 px, `C.grey` |
| Content | about y 340 to 950 | labels 26–34 px, axis ticks 22–26 px |
| Source | x 72, y 984 | 23 px, `C.grey` |
| Cover title (first scene) | x 72, from y 96, 936 wide | 62 px demi bold, line height 1.12; three lines at most |
| Cover sub | under the cover title, 22 px gap | 32 px, `C.grey` |
| Cover picture | about y 440 to 920 | the subject from real material |

`Paper` (in Root) draws the paper and the bar once for the whole clip; `Frame` draws a scene's
title, sub and source; `Cover` draws the first scene's larger title, sub and source. Content inside a scene is absolutely positioned HTML or one 1080 × 1080
`Svg`. Leave 24 px from every edge; `check.mjs` enforces it.

## The title is the legend

The title states the finding with its number. Its coloured words name the series of the chart
under it, so the chart needs no legend box: «<W c={C.a}>Qwen4</W> держит скорость…». In the
sub, a series named in passing gets an underline in its colour (`U`). Label data directly: values
next to their dots and bar ends, category names above each row.

## Type

Avenir Next (macOS system font, Cyrillic in regular, medium and demi bold 600) for everything
read; JetBrains Mono (bundled) only for program text: a command, a model's message, a test's
output, a script shown as texture. Weights: 400 for running text, 600 for coloured words,
labels and values.

Russian: decimal comma (7,6), four-digit numbers without a separator (8214), five digits and more
grouped by a no-break space (14 229), «ёлочки», no long dashes. English: decimal point, thousands with a comma (8,214), curly quotes. `useNum()` writes
numbers the way the composition's language does; `useText()` picks the string.

## Palettes

Roles, the same in each: `a` and `b` the two series a story compares (a: the subject, or what
the post recommends; b: the baseline), `third` a third series, `neutral` a reference series
(a previous leader), `grey` secondary text, `grid` and `axis` lines, `code` quoted program text.

| Palette | Paper | a / b | Contrast on paper (a, b, grey) | Use |
|---|---|---|---|---|
| `ft` (default) | warm salmon `#FFF1E5` | blue / claret | 4.1, 5.2, 5.6 | most posts |
| `oat` | oat `#F3EEE6` | sea blue / terracotta | 4.9, 4.4, 5.9 | a paper of the author's own |
| `pine` | Rosé Pine dark `#191724` | foam / love | 10.4, 6.1, 5.5 | the author's terminal look |
| `dawn` | Rosé Pine Dawn `#FAF4ED` | pine / love | 5.6, 3.8, 4.0 | soft; big text only |

Use `ft` unless the user asks for another: a palette chosen because the topic seems to suit it
(a dark one for a terminal story) is not a reason. Set it in `timeline.json` (`"palette"`), or per
render with
`--props='{"lang":"ru","palette":"oat"}'`; `stills.mjs --palette NAME` shows any of them.
Series colours are used at 26 px and up, bold: WCAG counts that as large text (3:1).

## Motion

Motion carries data or follows it; the page never moves.

- Data moves along its own scale: dots travel from zero (or from the baseline value) to their
  value, lines draw left to right at the same pace for every series, bars grow from zero,
  squares of a unit chart fill one by one, a counter counts as the text it measures appears.
- Program text types (`Typed`): a model's message at ~25 characters a second, a command at ~16.
  Output that a program prints appears line by line, as a terminal prints it.
- Text that is not data appears (`Appear`: 0.4 s fade, 10 px lift) after the data it explains.
- `prog(t, at, dur)` eases out (`ease`): fast start, soft landing. Typical: a value lands in
  0.9–1.0 s; stagger rows by 0.15–0.35 s.
- Between scenes, the dip (12 frames): the old content fades into the paper, then the new one
  comes up; the paper and the bar stay, so two titles never overlap.
- Frame 0 shows the cover's title: it is the preview in Telegram and LinkedIn. The cover's picture
  draws in after it.
- A scene lasts 4–6 s: the data arrives in the first 1–2 s, the rest is reading time. The last
  scene holds: the loop ends there. A clip runs 20–32 s, the cover's 3–4 s included.

## Words on screen

When the post already says the point in one sentence, use the author's sentence: it is in their
voice and it is the point («Без этого Claude про my не узнает» became «Без раздела в CLAUDE.md
Claude про my не узнает»). Never a description of the picture glued with «и» («Раздел в
CLAUDE.md, и Claude зовёт команду»): the picture already shows that.

Titles read like a newspaper's chart titles: a finding with its number, not an action
(«Inkling решила все 12 прогонов, Qwen4 11, зато быстрее», not «Сравнение на коде»). The sub
says what is measured and in what units. The source line names where the numbers come from,
honestly: «собственный замер», the setup, the sample size. A caveat the post makes belongs in
the clip too, readable, usually in the last scene.
