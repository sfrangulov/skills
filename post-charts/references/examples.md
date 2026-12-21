# Examples: how three real stories were shown

Not a menu. Each entry is one scene: what the story needed to show, what was on screen, why.
Compose your own scenes the same way: the finding, the material that proves it, the chart that
makes the comparison obvious.

## The `my` post (the template's sample, `template/src/scenes.tsx`)

A personal CLI stopped the agent writing a new script every time it read a file.

0. **The cover → the subject itself.** «Как я отучил Claude Code писать скрипт на каждый файл»
   over the real one-off script, typed in as texture, then the command that replaced it.
   The finding waits for scene 1: the cover only says what the clip is about.
1. **A count of whole things → a unit chart.** «Чтобы прочитать файл, Claude Code 1058 раз писал
   разовый скрипт». 97 sessions as 97 dots, the 50 with such scripts turn claret one by one. A
   ranking of «what else repeats» would have been a stronger opening, but the analysis was not
   saved: the scene shows what exists instead of inventing a ranking.
2. **Before and after, concretely → the thing itself.** A real script from a benchmark run, typed
   in as small monospace texture while a counter counts its characters (594); under it
   `my text отчёт.docx` types in at 18. The sub gives the typical length from the logs (640), so
   the real example and the post's number do not contradict each other.
3. **Why the agent uses the tool → a flow.** «Без раздела в CLAUDE.md Claude про my не узнает»,
   the post's own sentence: CLAUDE.md → Claude Code → `my text отчёт.docx`, and a dashed branch to
   the old `python3 - <<'E' …`, crossed out, «594 символа заново». A title that described the
   diagram («Раздел в CLAUDE.md, и Claude зовёт команду…») read like a caption, not a point. An earlier version listed the three
   commands with a line of text each: it read as a slide, so the list became a picture of what
   calls what, and the tool's size (3000 lines, 75 tests) moved to the sub.
4. **A change per item → dumbbells.** Output tokens per task: the «with my» dot slides down from
   the «without» dot to its value. The per-task means are not in the post: facts.md lists each.
5. **Several measures of one change → pairs of bars.** Three small panels, each in its own units
   (output tokens, cents, facts of 54), «без my» and «с my» side by side, the change above:
   «−47 %», «−9», «все». A slope chart indexed to 100 said the same and nobody could read it: an
   index is an abstraction, and a viewer in a feed will not stop to decode one.
6. **A small part of a whole → a share bar.** All output tokens in the logs as one bar; the 2.6 %
   sliver grows in claret. The honest caveat as a chart, not a footnote.
7. **The recipe → numbered steps,** large, appearing one by one; the clip holds on them.

## The Inkling vs Qwen4 post

Two local models in the same tests; neither wins outright.

1. **The verdict first → dot strips.** Three rows (code solved of 12, Russian text score of 10,
   speed at 150K tokens), each on its own zero-based scale, the two models' dots travelling to
   their values. Title: «Лучшей модели нет: Inkling берёт код, Qwen4 тексты и длинный контекст».
2. **Pass/fail of a few runs → a unit chart.** 12 squares per model fill one by one; Qwen4's
   twelfth stays hollow, labelled «провал». Then the time for all runs as two bars.
3. **A false claim → the model's own words and the check's own output.** The model's real last
   message «All tests pass.» types in large mono; under it the hidden test's real output prints
   (`FAILED (failures=1)`), then one sentence on why it matters. No chart: the quote is the data.
4. **Scores close together → a dot plot** whose axis starts at 5.5 and says so; the previous
   leader (Gemma) as a neutral grey dot.
5. **A measure over a continuous axis → lines.** Generation speed against prompt length, both
   measured curves drawn left to right at one pace; at 150K a dashed marker and the two values
   (97 and 42) come up as the lines pass it.
6. **The decision and the caveat → text,** held: which model stays the default, the sample sizes,
   what was not measured.

## The `my transcribe` post

Choosing local models for meeting transcripts in three steps: who speaks when, what is said, who
it is.

0. **The cover → the recording.** «Как я выбирал модели, чтобы расшифровывать совещания на
   маке»: two minutes of a real AMI meeting as loudness bars that draw in grey, then a sweep
   colours each bar by the speaker the diarizer heard, and a legend of four speakers comes up.
   The picture shows what the clip is about before any number.
1. **Two measures disagree → pairs of bars.** DER says the two diarizers are about equal (33
   and 31); words given to the wrong person say four times (5.6 and 1.4). Each panel on its own
   scale, «почти равны» and «вчетверо меньше» above them.
2. **A ranking with one outlier → bars with a break.** Five diarizers on words to the wrong
   person, 0 to 7 %; the 44 % bar is cut by a gap and labelled, so the four close values stay
   readable.
3. **A failure in time → a picture of the output itself,** drawn for this story: one tick per
   sentence the recognizer printed over the 30-minute file, grey while they differ, claret from
   18 min on where every tick is the same sentence; a counter counts to 111 as the ticks pass,
   then the real repeated sentence in mono.
4. **Two languages, values far apart → dot strips,** each row on its own scale, and the caveat
   («по-русски по умолчанию пока Whisper») on the same frame.
5. **Ranges against a threshold → range bars** with a dashed line at the floor: the real person
   and the voice clone both clear it.
6. **N of M → a unit chart,** with the condition in the title: 55 of 159 sentences came out in
   English only when the model got the whole file; cut at pauses it did well, and the frame says
   so under the chart. A first version left the condition out and made the model look worse than
   the measurement did.
7. **The setup that stands → numbered steps,** held to the end.
