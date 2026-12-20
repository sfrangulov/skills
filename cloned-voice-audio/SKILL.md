---
name: cloned-voice-audio
description: Use when asked to make speech audio in a real person's cloned voice - a monologue, a dialogue, a voice note, a fake call or meeting recording, synthetic test audio for ASR or meeting tools - with OmniVoice or another zero-shot TTS, or when such audio sounds wrong - stutters, clicks, swallowed words, dead air under a backchannel, flat or rushed delivery, background noise in the voice, one speaker louder than the other.
---

# Cloned-voice audio: monologues, dialogues, call-like recordings

## Overview

A zero-shot clone copies everything in its reference clip: the voice, but also the room, the codec
and the noise. And it flattens the delivery whatever the reference does. Natural-sounding speech
comes from **reference choice and assembly**, not from generation settings. You cannot listen,
so every judgement is a measurement: ASR round trips, speaker similarity, noise floors, click scans,
loudness, rate and pitch spread against the real person.

Stack: OmniVoice (`k2-fsa/OmniVoice`, zero-shot, 600+ languages, 24 kHz) through `mlx-audio`;
Parakeet or Whisper (MLX) for ASR; Resemblyzer for speaker similarity; Praat (parselmouth) for
intonation. Everything runs locally on an Apple Silicon Mac. The scripts are in `scripts/`; each
docstring has its exact command.

## Consent and handling

- Clone a real person only with that person's consent. If the request doesn't say they agreed, ask
  before you cut a single reference. "They're my colleague" is not consent; "they agreed" is.
- Keep references, takes and outputs on the machine. Never upload them anywhere, and never publish
  them as a page or artifact. Name the output as synthetic and say what text was scripted.
- Never put words in a real person's mouth that could pass as something they really said to a
  third party: no fake statements to clients, no real names of outsiders, no invented quotes from
  real records. Invent the topic, or keep it about the people who agreed.
- Recordings often hold other people. Take only the consenting speaker's stretches, and delete any
  full-meeting audio you extracted once the clips are cut.
- Work in a local folder that does not sync (not a cloud drive, a synced notes vault or a repo).
  At the end, ask whether to keep `voices/` for next time (references are reusable), and delete the
  takes.

## Install

Needs an Apple Silicon Mac (MLX), about 6 GB of disk for models and environments, and network for the
first run.

1. Tools: `brew install uv ffmpeg`.
2. Check the machine: `python3 scripts/doctor.py`. It lists what is missing, each with the command
   that fixes it. `python3 scripts/doctor.py --smoke` also runs all three environments once: it
   renders a line, hears it back and embeds a voice (2-5 minutes the first time, while packages and
   models download).
3. Models download from Hugging Face on first use, or ahead of time:
   ```bash
   uv run --no-project --with huggingface-hub python -c "from huggingface_hub import snapshot_download as d; d('k2-fsa/OmniVoice'); d('mlx-community/parakeet-tdt-0.6b-v3')"
   ```
   After that, set `HF_HUB_OFFLINE=1` to run without network. The Resemblyzer weights ship inside its
   package.

Python packages are not installed globally: each command below runs in a throwaway `uv`
environment, cached after the first run.

| Environment | Used by | Command prefix |
|---|---|---|
| TTS | `render.py`, `probe.py` (and `design.py`, with `--with parakeet-mlx` added) | `uv run --no-project --python 3.12 --with "mlx-audio==0.6.1" --with "transformers==5.20.2" python` |
| Audio | `refs.py`, `assemble.py`, `check.py`, `style.py` | `uv run --no-project --python 3.12 --with librosa --with soundfile --with scipy --with praat-parselmouth --with pyloudnorm --with parakeet-mlx python` |
| Similarity | `score_refs.py` | `uv run --no-project --python 3.12 --with resemblyzer --with "setuptools<70" python` |

The versions are pinned where a newer release changed the API: `mlx-audio` 0.6.1 with
`transformers` 5.20.2. Resemblyzer imports `pkg_resources`, which `setuptools` 70+ dropped. In zsh,
put a prefix in a shell function or use `${=VAR}`, because a plain variable does not word-split.

**ASR backend.** The `CVA_ASR` environment variable picks it:
- `parakeet` (the default): Parakeet v3 via `parakeet-mlx`. 25 European languages, detected by
  itself. Fast and accurate on conversational speech.
- `whisper`: `mlx-whisper` with `whisper-large-v3-turbo`, about 100 languages. Add
  `--with mlx-whisper` to the audio environment.
- `fluidaudio`: the `fluidaudiocli` binary, if you have FluidAudio built.

Every script takes `--lang` (an ISO code such as `en`, `ru` or `de`), or reads it from the previous
step's output.

## Workflow

1. **References.** `refs.py vtt` takes a call recording plus its speaker-labelled WebVTT, as
   video-call tools export it. `refs.py track` takes a recording of that person alone. Both write
   `voices/KEY/cand_NN.wav` + `.txt` + `.json`, and held-out `real_NN.wav`. Candidates are the
   cleanest stretches (best SNR), at most 9.5 s long. Run it on several recordings per person. With
   only one recording the ceiling flatters: clips from the same session resemble each other more
   than the person resembles themself across days.
2. **Make each transcript exact.** The model speaks any mismatch between `ref_text` and the audio.
   You cannot listen, so cross-check instead: `cand_NN.json` holds the VTT text for the same span and
   an `agreement` score.
   - Drop candidates under 0.5: another voice is in the clip, or the span is wrong.
   - Where the ASR and the VTT differ on a word, keep the ASR word. The ASR heard this exact clip;
     the VTT is the meeting tool's own live recognition.
   - Fix only what is clearly broken. A cut-off first word: trim the text to what the clip holds.
3. **Pick one reference per voice.** Run `probe.py voices/*`, then `score_refs.py voices/*`.
   - Take the candidate whose clones score highest **among those with a floor below -58 dB**. It
     should be within about 0.03 of the real-vs-real ceiling.
   - A noise-suppressed call recording usually beats a raw microphone track, even when the mic
     scores slightly higher: the clone reproduces the mic's room noise in every line. Denoising a
     reference with ffmpeg's `afftdn` removed only about 4 dB, so don't rely on it.
   - Score each channel's real clips as their own set, with keys such as `A_call` and `A_mic`. A set
     that mixes call and mic clips blurs the centroid.
   **A speaker who is not a real person** (a third participant, a narrator, a test caller) gets a
   designed voice instead of steps 1–3, and no consent is involved:
   `design.py --key C --describe "female, middle-aged, moderate pitch" --lang en --out voices`.
   It renders one sentence with a few seeds and keeps the takes ASR hears word for word, and they
   become `voices/C/cand_NN.wav` like any reference. Without a reference, every generation invents a
   new voice; using one designed take as the reference keeps the voice the same in every turn.
   Check that it is distinct: its similarity to each real voice should be below the real voices'
   similarity to each other (about 0.66–0.70 against 0.77 in testing).
4. **Script.** Write it in the format below, following the writing rules.
5. **Render.** `render.py script.txt --lang en --voice A=... --voice B=... --takes 5 --out takes1/`.
   - Running it again with the same arguments resumes, and a larger `--takes` (7) adds takes to
     every turn.
   - A new script, voice or `--pace` needs a new `--out` (`takes2/`); render.py refuses to mix them.
6. **Assemble.** `assemble.py takes1 --out out1/ --channel A=mic --channel B=remote`.
   - Channels: in a call, the person on whose side it is heard is `mic` and everyone else is
     `remote`. For a monologue or a voice note, use `mic` or `clean`.
   - Use `--gate KEY` only when that voice's reference was noisy.
   - Then measure (step 7), render with `--pace` into `takes2/`, and assemble with `--expand` into
     `out/`.
7. **Measure style against the real person.**
   `style.py --lang en "real A=voices/A/real_*.wav" "synth A=out1/turns/*_A.wav"`. Measure turns,
   never whole tracks: silence and room tone corrupt pitch tracking.
   - Pace: `--pace KEY = synth_rate / real_rate` (above 1 slows down). The model takes its rate
     from the reference, and that can be 15% off.
   - Intonation: `--expand KEY ≈ real_spread / synth_spread`, and a little above when the user
     says it sounds flat. Typical values are 1.15–1.3.
8. **Check.** Run `check.py out/`: clicks, pause noise, loudness spread, backchannels running over
   speech, ASR round trip. Its INFO line gives the length and the number of turns, backchannels
   and interrupted turns. Exit 0 means every line is PASS, 1 a WARN to fix, 2 it could not run
   (a missing recording or `timeline.json`, no `--lang`, no speech recognizer; stderr says which).
   A non-zero exit is not done. Fix only what a WARN names (re-render that line, re-pace, re-mix)
   and run it again; if two runs in a row do not lower the number of WARN lines, stop and report
   the remaining WARN lines to the user as printed. Don't filter its output with `grep -v warn`;
   that hides the WARN lines. Then hand over `out/mix.m4a`. Say what you measured, and what only
   their ears can judge: likeness, emotion, the laugh, naturalness.

## Script format and writing rules

One turn per line: `KEY|opts|text`. Options are separated by `;` (`A|gap=0.3;rate=0.95|...`);
`#` starts a comment. Keys are any short names; each needs a `--voice KEY=...`.

```
A|gap=0.8|Hey, can you hear me?
B|gap=1.1|Yeah, yeah, I can. Hi.
A|gap=0.3|So. /0.5/ I put together the notes for tomorrow. /0.6/ Goals, the agenda, and what we promised last time.
B|over=pause|Right, got it.
A|gap=0.4|I went through the last three calls, how each one opened, and that's basically what it follows.
B|int=1.3|So it copies how we run them?
A|gap=0.1|Ha-ha, pretty much. /0.3/ Yeah.
```

- `gap=G`: seconds after the previous main turn ends. Vary it between 0.1 and 1.1.
- `int=X`: the turn starts X s before the previous main turn ends and cuts it off mid-phrase.
  Write the interrupted turn longer than what will be heard.
- `over=pause`: a backchannel. It lands on the previous turn's longest marked pause, which shrinks
  to 0.2 s, and starts just before that speaker resumes, so it runs over their speech.
- `rate=R`: a duration factor for this turn alone. Use `--pace` for a speaker's overall tempo.
- `/P/` after a word: a pause of P seconds there. The model pauses by itself, and the assembler
  widens it. Put it where people think: after "So.", before a key word, between sentences.

**Three or more speakers** use the same format, with one key and one `--voice` per person (tested with
three: two cloned, one designed, all checks PASS).
- Any listener can backchannel. `over=pause` always lands on the previous main turn, whoever spoke
  it.
- `int=` always cuts the previous main turn.
- In a call, only the side it is heard from is `mic`; every other participant is `remote`.
- Not expressible: two people starting at the same moment, or a backchannel to a turn other than
  the last main one.

Writing rules, from what the model could and could not say (measured in Russian; for another
language, render a three-line test of your backchannel and laugh forms first, and read
`choices.txt`):
- **Backchannels need a carrier.** Bare one-word backchannels ("Угу.", "Ага.", "Угу, угу.") came
  out as noise, which the ASR heard as "10." or "100%.". Carrier forms worked: "Ага, понял.",
  "Ну да.", "Да-да, понятно.". The assembler keeps only the first word group.
- **Laughter as text.** "Ха-ха, ну да." comes out as a laughed "ха-ха" that the ASR transcribes,
  so take selection keeps it. The `[laughter]` tag followed by a word came out as noise. mlx-audio
  also accepts `[sigh]`, `[surprise-ah]`, `[dissatisfaction-hnn]` and others. They are unverified:
  check any tag's take by ASR and by its length before relying on it.
- **Hesitations as words:** "well", "so", "I mean", or a restart. Not "uh" or "э-э", which render as a
  glitch.
- Numbers as words, short sentences, and the person's own verbal habits, taken from their
  transcripts.

## Model quirks (OmniVoice via mlx-audio 0.6.1)

| Symptom | Cause | What prevents it |
|---|---|---|
| A short burst, then up to 1.4 s of silence, at the start of a take ("stutter", "clipped syllable") | Reference leakage: the model continues the reference before the text. Worse when the reference is over 10 s, because `generate(ref_audio=path)` trims the audio but keeps your full `ref_text`. | References of at most 9.5 s with exact transcripts. One generation per whole turn, never per sentence: each extra generation is another leak and a prosody restart. `assemble.py` strips edge bursts and picks the take with the fewest ASR errors. |
| Flat delivery | The model smooths pitch: a 3.2-semitone reference gave 1.9 semitones of output. A lively reference alone does not fix it. | Sampled takes (`render.py`), then PSOLA expansion (`--expand`) set from `style.py`. |
| Rushed or dragging speech | Duration is estimated from the reference's speaking rate. | `--pace` from `style.py`. |
| Hiss or room tone under one voice | Cloned from a raw-mic reference. | A clean reference; failing that, `--gate KEY` for the pauses. |
| Swallowed short words | The model. | More takes (`--takes 7`), or rephrase the line. |
| The ASR writes digits for numbers spoken as words | ASR normalisation. | Expected; not a defect. |

## Assembly failures already solved in `assemble.py`

If you write your own assembler, these break it:
- **Silence spliced into a word** gives a click and a swallowed word. Widen a pause only where the
  signal is already 30 dB under the speech, at a zero crossing, with fades of at least 8 ms.
- **Hard edges.** A turn that starts or ends at -35 dB without a fade clicks.
- **A backchannel dropped into a widened pause.** The pause is digital silence, so the speaker's
  voice seems to vanish exactly when the other one says "uh-huh". Shrink the pause and land the
  backchannel on the resumption, at most 0.6 s long. Keep faint room tone on mic tracks.
- **Mixing without per-track loudness.** One voice sat 3.9 LU above the other. Bring every track to
  the same EBU R128 speech loudness before summing.
- **PSOLA (Praat overlap-add)** sometimes leaves a discontinuity. Cross-fade 10 ms of the original
  audio around it.
- **The decoder itself** sometimes emits a one-sample jump inside a word. Blend 2 ms of a 3 kHz
  low-passed copy around it. A click detector needs a threshold relative to the clip's peak, and it
  must skip plosive bursts (many large sample steps within 3 ms), or it flags every "t" and "p".
- **Cutting at "the first zero sample"** inside a pause can land inside a fading word. Cut only
  inside the longest run of exact zeros.
- **Noise floors of call recordings** read -180 dB where the codec sends digital silence. Leave
  exact-zero frames out of any floor or SNR measurement.

## Red flags

- About to clone without a stated "they agreed": ask first.
- About to split a long turn into sentences to "keep intonation": generate it whole.
- About to use a one-word backchannel or a `[laughter]` tag: use a carrier phrase or text.
- About to judge "it sounds natural" without `check.py` and `style.py` output: measure it.
- About to call the audio done while `check.py` exited non-zero: it is not done; report the WARN
  lines.
- About to normalise only the final mix: normalise each track first.
- About to measure pitch spread on a whole track: measure turns.
- About to re-render with a new `--pace` into the same folder: use a new `--out`.
