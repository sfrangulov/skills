# cloned-voice-audio

Make speech audio in a real person's voice, from a few seconds of their recorded speech: a
monologue, a dialogue, a call that sounds like a real video call. It can also invent a voice from a
description, for a speaker who is not a real person. Everything runs on your Mac; nothing is sent
anywhere.

The output is one audio file (`mix.m4a`). Next to it you get a track per speaker, every turn as its
own file, and a transcript with timestamps.

It is a Claude Code skill (`SKILL.md`, which Claude reads) plus Python scripts (`scripts/`). This
README is for people.

**Consent.** Clone a real person's voice only if that person agreed. Keep the voice clips and results
on your machine, and label the results as synthetic.

## How it works, in one paragraph

The speech model (OmniVoice) is not trained on anyone. Each time it speaks, you give it a short
**reference**: 5–9.5 seconds of the person talking, plus the exact words of that clip. It says your
new text in that voice. So a "cloned voice" is just two files, `ref.wav` and `ref.txt`. Most of the
work is picking a good reference: clean, at most 9.5 seconds, with a transcript that matches word
for word. The rest is assembly. A natural-sounding conversation needs pauses, "uh-huh"s running over
the other speaker, interruptions and even loudness, and the scripts build those around the generated
lines. Then they measure the result, because no part of the process can listen.

## Two ways to use it

- **Ask Claude Code** (or another agent the skill is installed for). It finds the skill by itself. Say
  something like: "Make a 1-minute dialogue between me and Anna in our voices, from this recording
  and its transcript. We both agreed." Claude runs the steps below and reports what it measured.
- **Run the scripts yourself**, following the walkthrough below.

## Set up a new Mac (once)

You need an **Apple Silicon Mac** (M1 or newer) with **macOS 14+**, about **10 GB free**, and
internet for the first run.

1. **Command line tools** (a compiler and `python3`; one package below builds from source):
   ```bash
   xcode-select --install
   ```
2. **Homebrew**, if you don't have it: follow https://brew.sh.
3. **uv and ffmpeg:**
   ```bash
   brew install uv ffmpeg
   ```
4. **The skill**, via [skills.sh](https://skills.sh):
   ```bash
   npx skills add sfrangulov/skills -g -s cloned-voice-audio
   ```
   It lands in `~/.agents/skills/cloned-voice-audio/` and is linked into your agents (for Claude
   Code, `~/.claude/skills/`). Or copy this folder to `~/.claude/skills/` by hand; to run only the
   scripts, any folder works.
5. **Check the machine:**
   ```bash
   python3 ~/.agents/skills/cloned-voice-audio/scripts/doctor.py
   ```
   Every line should say `ok`. For a `MISS` line, run the command printed under it.
6. **First full run** (downloads the Python packages, about 3 GB, and the models, about 4.5 GB;
   2–10 minutes depending on your connection):
   ```bash
   uv run --no-project --with huggingface-hub python -c "from huggingface_hub import snapshot_download as d; d('k2-fsa/OmniVoice'); d('mlx-community/parakeet-tdt-0.6b-v3')"
   python3 ~/.agents/skills/cloned-voice-audio/scripts/doctor.py --smoke
   ```
   `--smoke` renders a test sentence, transcribes it back and embeds a voice. It ends with
   `all set`.

Nothing is installed into your system Python. `uv` keeps each environment in its own cache, and
fetches Python 3.12 by itself if needed.

## Walkthrough: from recordings to a dialogue

### 0. A work folder and three shortcuts

Use a folder that does not sync to the cloud. Paste this into the terminal (zsh or bash):

```bash
mkdir -p ~/voice-work && cd ~/voice-work
SK=~/.agents/skills/cloned-voice-audio/scripts   # or wherever the skill folder is
tts()   { HF_HUB_OFFLINE=1 uv run -q --no-project --python 3.12 --with "mlx-audio==0.6.1" --with "transformers==5.20.2" --with parakeet-mlx python "$@"; }
audio() { HF_HUB_OFFLINE=1 uv run -q --no-project --python 3.12 --with librosa --with soundfile --with scipy --with praat-parselmouth --with pyloudnorm --with parakeet-mlx python "$@"; }
sim()   { uv run -q --no-project --python 3.12 --with resemblyzer --with "setuptools<70" python "$@"; }
```

`HF_HUB_OFFLINE=1` assumes the models are downloaded (step 6 above).

### 1. Cut reference candidates from recordings

From a call recording plus its transcript (a `.vtt` with speaker names, as Teams, Zoom or Meet
export it):

```bash
audio $SK/refs.py vtt --media call.mp4 --vtt call.vtt --speaker "Anna" --key A --lang en --out voices
audio $SK/refs.py vtt --media call.mp4 --vtt call.vtt --speaker "Ben"  --key B --lang en --out voices
```

From a recording of one person alone (a voice memo, a microphone track):

```bash
audio $SK/refs.py track --media anna-memo.m4a --key A --lang en --out voices
```

You get `voices/A/cand_01.wav`, `cand_01.txt` and so on. The candidates are the cleanest 5.5–9.5 s
stretches. You also get `real_*.wav`, the person's other speech, which is kept to compare clones
against. Use more than one recording per person if you can.

### 2. Check the transcripts

Open each `voices/*/cand_NN.txt`. It must be exactly what the clip says. If it isn't, the model
"says" the difference at the start of every line. `cand_NN.json` shows the meeting tool's
transcript of the same moment, with an `agreement` score. Delete candidates under 0.5. If you can
listen, fix the `.txt` by ear.

### 3. Pick the best reference per person

```bash
tts $SK/probe.py voices/A voices/B --lang en
sim $SK/score_refs.py voices/A voices/B
```

For each candidate you get how close its clones sound to the real person, and how noisy the
candidate is. Take the highest score among candidates **not** marked `NOISY`. A clip from a video
call is often cleaner than a raw microphone, because the call already removed the room noise.

**A fictional speaker** (no real person, so no consent needed):

```bash
tts $SK/design.py --key C --describe "female, middle-aged, moderate pitch" --lang en --out voices
```

### 4. Write the script

`script.txt`, one line per turn, `SPEAKER|options|text`:

```
A|gap=0.8|Hey, can you hear me?
B|gap=1.1|Yeah, yeah, I can. Hi.
A|gap=0.3|So. /0.5/ I put together the notes for tomorrow. /0.6/ Goals, the agenda, and what we promised last time.
B|over=pause|Right, got it.
A|gap=0.4|I went through the last three calls, how each one opened, and that's basically what it follows.
B|int=1.3|So it copies how we run them?
A|gap=0.1|Ha-ha, pretty much. /0.3/ Yeah.
```

| You write | It means |
|---|---|
| `gap=0.8` | start 0.8 s after the previous turn ends |
| `/0.5/` | a 0.5 s pause after that word |
| `over=pause` | a short "uh-huh" over the other person's speech |
| `int=1.3` | interrupt: start 1.3 s before the previous turn ends and cut it off |
| `rate=0.95` | this one turn a little faster |

What the model says well and badly is listed in `SKILL.md`, under the writing rules. For example,
write "Right, got it." rather than a bare "Uh-huh.", and "Ha-ha" rather than a `[laughter]` tag.

### 5. Render and assemble

```bash
tts   $SK/render.py script.txt --lang en --voice A=voices/A/cand_02.wav --voice B=voices/B/cand_01.wav --out takes1
audio $SK/assemble.py takes1 --out out1 --channel A=mic --channel B=remote --name A=Anna --name B=Ben
```

`render.py` makes 5 versions of every turn. `assemble.py` keeps the cleanest version of each and
builds the conversation. `mic` sounds like your own microphone, and `remote` sounds like the other
end of a call.

### 6. Match each person's pace and liveliness, then rebuild

```bash
audio $SK/style.py --lang en "real A=voices/A/real_*.wav" "synth A=out1/turns/*_A.wav" \
                             "real B=voices/B/real_*.wav" "synth B=out1/turns/*_B.wav"
```

This prints each person's speaking rate and pitch range, real against synthetic. Set:
- `--pace A=<synth rate / real rate>`: above 1 slows the speaker down;
- `--expand A=<real range / synth range>`, typically 1.15–1.3, which makes the intonation livelier.

Then render into a **new** folder and assemble again:

```bash
tts   $SK/render.py script.txt --lang en --voice A=... --voice B=... --pace A=1.1 --pace B=0.95 --out takes2
audio $SK/assemble.py takes2 --out out --channel A=mic --channel B=remote --expand A=1.3 --expand B=1.15
```

### 7. Check, then listen

```bash
audio $SK/check.py out
open out/mix.m4a
```

Every line should say `PASS`: no clicks, quiet pauses, equal loudness, "uh-huh"s over speech, and the
words heard back as written. Then listen: likeness, emotion and naturalness are for your ears.

## Where things end up

| Path | What it is |
|---|---|
| `voices/<KEY>/cand_NN.wav` + `.txt` + `.json` | reference candidates: clip, exact words, where it came from |
| `voices/<KEY>/real_NN.wav` | the person's real speech, kept to compare against |
| `takes1/`, `takes2/` | every generated version of every turn, and `manifest.json` |
| `out/mix.m4a` | **the result** |
| `out/tracks/<KEY>.wav` | each speaker alone, on the full timeline |
| `out/turns/` | each turn as it went in |
| `out/transcript.md`, `out/timeline.json`, `out/choices.txt` | the text with times, the placement, and which version was picked and why |
| `~/.cache/huggingface/hub/` | the downloaded models, shared by all voices |

A voice you have picked is just its `cand_NN.wav` + `cand_NN.txt`. Keep those two files to reuse the
voice later, and treat them as sensitive: anyone with them can make the voice say anything.

## The scripts

| Script | Does |
|---|---|
| `doctor.py` | checks the machine; `--smoke` test-runs everything |
| `refs.py` | cuts reference candidates from recordings |
| `probe.py`, `score_refs.py` | clone test lines from each candidate and rank them by likeness and noise |
| `design.py` | invents a voice from a description |
| `render.py` | generates every turn of a script, 5 versions each |
| `assemble.py` | picks versions, builds pauses, overlaps and interruptions, mixes |
| `style.py` | compares speaking rate and pitch range with the real person |
| `check.py` | measures the result: clicks, noise, loudness, overlaps, words |
| `asr.py` | speech recognition used by the others (`CVA_ASR=parakeet`, `whisper` or `fluidaudio`) |

## When something goes wrong

| You see | Do |
|---|---|
| `MISS` from `doctor.py` | run the command printed under it |
| An install fails while building `webrtcvad` | `xcode-select --install`, then try again |
| A command sits silent for minutes the first time | it is downloading packages; `-q` hides the progress |
| `holds takes from another script, voice, pace or language` | use a new `--out` folder |
| `no clean single-speaker stretch` | use a longer recording, or one where the person talks in longer pieces |
| A stutter or a stray syllable at the start of lines | the reference is longer than 9.5 s, or its `.txt` doesn't match; recheck step 2 |
| Hiss under one voice | pick a cleaner reference, or add `--gate KEY` to `assemble.py` |
| Too fast, too slow, too flat | step 6: `--pace`, `--expand` |
| One voice louder than the others | shouldn't happen (`assemble.py` evens them out); run `check.py` |
| `WARN` in `check.py` | it names what and where; see `SKILL.md` for the cause |
| Errors about the model on an Intel Mac | not supported: MLX needs Apple Silicon |

## What has been tested

- Tested: a fresh install of all environments from empty caches, with uv's own Python; Russian
  dialogues with two and three speakers (two cloned voices, one designed), all checks passing; the
  English self-test sentence.
- Not tested yet: a whole English dialogue, the Whisper backend, and other languages.
