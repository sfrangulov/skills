# Facts on screen that the post does not state

`scripts/check.mjs` reads the first column: every number on screen must be in the post or
here. One row per number, with what it is and where it comes from. Numbers the post states
need no row.

| number | what | source |
|---|---|---|
| 50 | sessions (of 97) with one-off reading scripts | NOTES.md, log analysis |
| 47 | sessions without them (97 − 50) | derived |
| 594 | characters in the script shown | data/script.json, a real `claude -p` run |
| 18 | characters in `my text отчёт.docx` | counted |
| 19 | characters in `my text report.docx` | counted |
| 3714 | output tokens, compare two workbooks, without my | bench/results.json, mean of 3 |
| 2334 | the same, with my | bench/results.json |
| 1858 | output tokens, calculate in a sheet, without my | bench/results.json |
| 522 | the same, with my | bench/results.json |
| 1526 | output tokens, review a contract, without my | bench/results.json |
| 1118 | the same, with my | bench/results.json |
| 1115 | output tokens, read a deck, without my | bench/results.json |
| 350 | the same, with my | bench/results.json |
| 9 | cents saved per set (24 − 15) | derived from the post |
| 0.09 | dollars saved per set ($0.24 − $0.15) | derived from the post |
| 5.5 | Claude Sonnet 5.5, the model | NOTES.md |
