# sfrangulov/skills

A collection of agent skills installable via [skills.sh](https://skills.sh).

## Skills

- **[consulting-problem-solving](consulting-problem-solving/)** — interactive, user-led consulting framework for solving complex business problems. 8 steps from problem definition through MECE structuring, prioritization, analysis, synthesis, and final deliverables (slides or vertical document).
- **[consulting-problem-solving-ru](consulting-problem-solving-ru/)** — русскоязычная версия Consulting Problem Solving Framework. Тот же 8-шаговый процесс, переведённый на русский язык, с русскими триггер-фразами для активации.
- **[oss-product-selection](oss-product-selection/)** — structured workflow for picking the next open-source product to build when the goal is personal brand growth (not revenue). 7 phases with hard gates: constraints, asset inventory, broad ideation, competitive/platform/pain/hype scans, two-axis brand-vs-product scoring, naming, reality check and spec.
- **[demo-video-pipeline](demo-video-pipeline/)** — end-to-end automated pipeline for recording polished 30–90s demo videos of React/HTML apps. Universal zoom-hook with keyboard scenes → Playwright headless recording → Remotion overlay graphics → ElevenLabs voiceover with frame-perfect timings → final mp4 with audio. Requires Node 20+, pnpm, ffmpeg; ElevenLabs API key optional (web UI works too).
- **[research-pipeline](research-pipeline/)** — disciplined multi-source research pipeline producing a verifiable, snapshot-backed document. Orchestrated subagents with structured specs, source-discipline, a fetch-escalation contract, a deterministic→judge verification funnel, content-addressed snapshots + provenance manifest, and a mandatory adversarial pass. Bundled Python tools, no API keys. Explicit-invocation only.
- **[book-to-skills](book-to-skills/)** — distill a book, long-video transcript, podcast, or course into a set of atomic, executable agent skills. RIA-TV++ pipeline: Adler whole-work pass → 5 parallel extractors → triple verification → RIA++ skill construction → Zettelkasten linking → pressure testing with bait prompts → reader-facing digest. Ships with a starter corpus of legally free books. English adaptation of [cangjie-skill](https://github.com/kangarooking/cangjie-skill) (MIT).
- **[cloned-voice-audio](cloned-voice-audio/)** — speech audio in a real person's cloned voice, or a designed fictional one: monologues, dialogues and call-like recordings with natural pauses, backchannels over speech, interruptions and even loudness. Zero-shot OmniVoice on Apple Silicon (MLX), references picked by speaker similarity and noise, every result measured (ASR round trip, clicks, loudness, pace and pitch against the real person). Consent required for real voices. Local only: uv, ffmpeg, no API keys.
- **[post-charts](post-charts/)** — a short silent clip for a Telegram or LinkedIn post that tells its numbers as an editorial data story: each scene a finding in its title, the chart or the real quote that proves it, the source at the foot, in the grammar of the FT's graphics (paper, title words as the legend, palettes with measured contrast). Russian and English from one project, scenes composed per story (no layout menu). Shared pinned Remotion runtime, storyboard stills before animation, guards for numbers not in the post, private data, small, faint, overlapping or cut-off text, and a render gate that verifies every file. Scenes, or the whole clip, can also be path-traced 3D shots made with [Bloodshot](https://github.com/anomalyco/bloodshot) (ready .glb models, a pinned setup of its own, Apple silicon only). Requires macOS, Node 20.19+, ffmpeg.
- **[local-image-gen](local-image-gen/)** — pictures and photo edits made on the Mac with MiniMax H3-Image (lossless BF16 MLX build): Claude acts as the prompt expander, writing the detailed English caption the model needs, picks the shape for where the image will be used, renders several seeds when there is lettering and checks every sign letter by letter in full-resolution crops. Apple Silicon with 64 GB, ~93 GB of weights; the model licence excludes the US, EU, UK and South Korea.
- **[ui-copy-check](ui-copy-check/)** — the last pass over the words of a page, dashboard or internal tool before it is published: every visible string checked against the reader's task, so the brief's requirements, background and field names stay out of the UI, status shows only as a real state, and a one-line report lists what was kept off the page. When no design skill ran, it also clears the common visual tells (gradients, emoji icons, 01/02 numbering) unless the project's design rules ask for them. No dependencies.

## Install

Install a single skill:

```bash
npx skills add sfrangulov/skills --skill consulting-problem-solving
```

Install the Russian version:

```bash
npx skills add sfrangulov/skills --skill consulting-problem-solving-ru
```

Install all skills from this repo:

```bash
npx skills add sfrangulov/skills --skill '*'
```

Install several at once:

```bash
npx skills add sfrangulov/skills --skill consulting-problem-solving --skill another-skill
```

## License

MIT — see [LICENSE](LICENSE).
