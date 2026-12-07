# Vocabulary: from what a sentence says to a picture

Find the relationship the sentence states, then pick or invent the picture. The categories follow
the Financial Times' Visual Vocabulary (ft.com/vocabulary; the poster is in the
Financial-Times/chart-doctor repository on GitHub, CC BY-SA 4.0); the notes below are ours, for
square silent clips. Names in `code` are forms in `src/forms.tsx`, drawn in `references/gallery.png`.
Everything else: write the component. A form that fits only roughly is a reason to draw your own.

## Deviation: away from a reference (zero, a target, the old value, an average)

- **Diverging bars**, from a baseline drawn as a line: «на глубине 3 проза на 14 ток/с медленнее,
  чем без MTP». Gains one colour, losses the other.
- **Surplus / deficit area** for a series that crosses the reference over time.

## Correlation: two measures move together (or not)

- **Scatter** for many items with two measures each: models by speed and score. Label the points
  that matter, not all of them. Say in the sub that it is not cause.
- **Connected scatter** when the two measures change over time: the path is the story.
- **Column + line** for an amount and a rate on one time axis; two axes, so label both plainly.

## Ranking: the order matters more than the values

- Ranked bars, sorted, from zero (`RankedBars`): «по-русски Qwen4 пишет лучше всех».
- **Lollipop** for many items: lighter than bars, the dot carries the value.
- Dot strips for few subjects on several measures (`DotStrips`).
- **Bump chart** for ranks changing over several dates.

## Distribution: how values spread, not one average

- **Dot strip of every run** when there were many runs: the spread is honest where a mean hides it.
- **Histogram** for many values of one measure (response times of 500 calls).
- **Range per item** (min to max, a dot per end): `Dumbbells` with no direction.
- **Box plot** only for readers who know it; in a feed, prefer dots.

## Change over time

- Lines drawn left to right (`Lines`); points labelled where they matter, not everywhere.
- **Columns** when there are few time points (four quarters, three versions).
- How often something happens (`Ticks`).
- **Timeline** of events with dates; **duration bars** (Priestley timeline) when how long matters.
- **Calendar heatmap** for activity by day: commits, runs, sessions over a month.
- **Before / after** of a whole state, same scale side by side: the screen, the config, the bill.

## Magnitude: how big, compared

- Columns or bars from zero; **paired bars** for two series (`Pairs`, a panel per measure).
- **Bullet**: a value against a target or a limit, the target a tick across the bar.
- **Counted symbols** for whole numbers people count (sessions, tests, people): `UnitChart`.
- Change per item from one value to another (`Dumbbells`).

## Part of a whole

- A small share of a whole (`ShareBar`); N of M things (`UnitChart`).
- **Stacked bar** for a whole of three to five parts, one bar or a few compared.
- **Treemap** for many parts of very different sizes: where the tokens or the disk went.
- Waterfall for the parts that made up a change (`Waterfall`), each part labelled.
- Pie and donut only for two or three parts with the numbers written on them; never a ring with
  a lone percent.

## Spatial

Maps, only when the place is the point (where the users are). The template has no map data: ask
the user before drawing one.

## Flow: volumes or steps between states

- **Sankey** when a volume splits and moves: where 100 requests ended up.
- Waterfall for a total moving through steps (`Waterfall`).
- A chain of processes one action sets off, with sizes where known (`Chain`).
- **Network** only with few nodes and a reason to show the links.

## Process and structure (for guides and how-tos)

These come from wider visualisation tables, not the FT poster; use them for posts that explain how
something works or how to do it.

- What calls what, and what no longer happens (`Flow`).
- **Swimlanes** for who does what: the user, the agent, the tool.
- **Steps** numbered along a line, each with the one thing to do; the closing scene, text-led.
- **Layers** or boxes of a system with the parts that changed highlighted.
- **2 × 2 matrix** only with real items placed by real measures.

## Evidence

- A model's or a program's own words, then what the check printed (`Quote`).
- A config or a command typed in mono: the two lines that matter, not the file.

## Not these

Decoration that compares nothing: rings and gauges with a lone percent, icons, megaphones,
3D shapes, arrows for their own sake, «lorem ipsum» layouts. Concept frames without data:
flywheel, iceberg, pyramid, bridge, comic strip. They read as stock and the research behind this
skill names them as the look of generated slides.
