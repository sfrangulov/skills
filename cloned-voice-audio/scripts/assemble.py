"""Assemble rendered takes into a conversation (or a monologue) with one track per speaker.

Per turn:
1. Strip short bursts cut off at a take's edges (reference leakage), trim, fade the edges.
2. Transcribe with word timings (asr.py; CVA_ASR picks the backend); keep the take with the fewest word errors against the script
   (ties: fewer stripped bursts, then the greedy take).
3. Backchannels (`over=pause`) are cut to their first word group, by the sound itself.
4. Optionally widen the intonation (PSOLA, Praat): the model flattens it.
5. Widen each marked pause, only where the signal is already 30 dB under the speech, at a zero
   crossing, with 8 ms fades. No quiet spot means no widening (never cut inside a word).
6. Optionally gate the speaker's pauses (for a voice cloned from a noisy reference).
7. Smooth any one-sample jump the decoder left (declick).
Timeline: `gap=` after the previous main turn; `int=` starts early and cuts the previous turn off;
`over=pause` shrinks the previous main turn's longest pause to 0.2 s and lands the backchannel
0.12 s before that speaker resumes, so it runs over their speech instead of into dead air.
Tracks are coloured per channel, brought to the same speech loudness (EBU R128) and mixed.

Run in the audio environment:
  uv run --no-project --python 3.12 --with librosa --with soundfile --with scipy \
    --with praat-parselmouth --with pyloudnorm --with parakeet-mlx python assemble.py TAKES_DIR --out OUT \
    [--channel A=mic --channel B=remote] [--expand A=1.3 --expand B=1.15] [--gate A] \
    [--name A="Anna"] [--lufs -20]
Writes OUT/tracks/<KEY>.wav, OUT/turns/NNN_<KEY>.wav, OUT/mix.wav, OUT/mix.m4a, OUT/transcript.md, OUT/choices.txt and
OUT/timeline.json (for check.py).
"""

import argparse
import difflib
import json
import os
import re
import subprocess

import librosa
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

import asr

SR = 24000
rng = np.random.default_rng(11)
LANG = None


def norm(s):
    return re.findall(r"[^\W_]+", s.lower().replace("ё", "е"))


def fade(y, fin, fout):
    y = y.copy()
    n_in, n_out = min(len(y), int(fin * SR)), min(len(y), int(fout * SR))
    if n_in:
        y[:n_in] *= 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, n_in))
    if n_out:
        y[len(y) - n_out :] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, n_out))
    return y


def strip_fragments(y):
    """Drop a burst under 150 ms that is cut off from the speech by 60 ms or more, at either edge."""
    stripped = 0
    for _ in range(3):
        iv = librosa.effects.split(y, top_db=35, frame_length=512, hop_length=128)
        if len(iv) < 2:
            break
        (a0, a1), (b0, _) = iv[0], iv[1]
        (_, c1), (d0, d1) = iv[-2], iv[-1]
        if (a1 - a0) / SR < 0.15 and (b0 - a1) / SR >= 0.06:
            y, stripped = y[b0 - int(0.03 * SR) :], stripped + 1
        elif (d1 - d0) / SR < 0.15 and (d0 - c1) / SR >= 0.06:
            y, stripped = y[: c1 + int(0.05 * SR)], stripped + 1
        else:
            break
    _, (a, b) = librosa.effects.trim(y, top_db=38)
    return fade(y[max(0, a - int(0.03 * SR)) : b + int(0.06 * SR)], 0.01, 0.01), stripped


def asr_words(y):
    return asr.transcribe(y, LANG, SR)


def errors(want, got):
    ops = difflib.SequenceMatcher(None, want, got).get_opcodes()
    return sum(max(i2 - i1, j2 - j1) for tag, i1, i2, j1, j2 in ops if tag != "equal")


def cut_backchannel(y):
    """Keep a backchannel's first word group: up to the first gap between 0.2 and 0.7 s, else the
    quietest point in 0.35-0.7 s. ASR word times are unreliable on clips this short, so this goes by the sound."""
    iv = librosa.effects.split(y, top_db=28, frame_length=512, hop_length=128)
    cut = None
    for (_, a1), (b0, _) in zip(iv[:-1], iv[1:]):
        if 0.2 <= a1 / SR <= 0.7 and (b0 - a1) / SR >= 0.04:
            cut = a1
            break
    if cut is None and len(y) > int(0.75 * SR):
        lo, hi = int(0.35 * SR), int(0.7 * SR)
        e = [np.mean(y[i : i + 240] ** 2) for i in range(lo, hi, 120)]
        cut = lo + int(np.argmin(e)) * 120
    if cut is not None and cut < len(y) - int(0.05 * SR):
        y = fade(y[: cut + int(0.04 * SR)], 0, 0.03)
    return y


def expand_intonation(y, k):
    """Stretch the pitch contour around its median by k (PSOLA via Praat); timing and timbre stay."""
    if abs(k - 1.0) < 1e-3:
        return y
    import parselmouth
    from parselmouth.praat import call

    snd = parselmouth.Sound(y.astype(np.float64), SR)
    manip = call(snd, "To Manipulation", 0.01, 70, 400)
    tier = call(manip, "Extract pitch tier")
    n = call(tier, "Get number of points")
    if n < 5:
        return y
    pts = [(call(tier, "Get time from index", i), call(tier, "Get value at index", i)) for i in range(1, n + 1)]
    med = float(np.median([f for _, f in pts]))
    new = call("Create PitchTier", "x", snd.xmin, snd.xmax)
    for t, f in pts:
        call(new, "Add point", t, float(np.clip(med * (f / med) ** k, 65, 420)))
    call([manip, new], "Replace pitch tier")
    res = call(manip, "Get resynthesis (overlap-add)").values[0].astype(np.float32)
    res = res[: len(y)] if len(res) >= len(y) else np.pad(res, (0, len(y) - len(res)))
    return fade(repair_clicks(res, y), 0.01, 0.01)


def clicks(y, rel=0.025):
    """Discontinuities: a jump of one or two samples (plosive bursts last 5-20 ms and do not count).
    The threshold is relative to the clip's peak, so it works before and after loudness gain."""
    d = np.abs(np.diff(y))
    found, w3 = [], int(0.003 * SR)
    for i in np.flatnonzero(d > max(0.004, rel * float(np.abs(y).max()))):
        if np.count_nonzero(d[max(0, i - w3) : i + w3] > 0.35 * d[i]) <= 3 and (not found or i - found[-1] > int(0.02 * SR)):
            found.append(i)
    return found


def declick(y):
    """The decoder itself sometimes emits a one-sample jump. Around each, blend 2 ms of a 3 kHz
    low-passed copy in with raised-cosine weights: the step goes, nothing audible is lost."""
    found = clicks(y)
    if not found:
        return y
    from scipy.signal import sosfiltfilt

    y = y.copy()
    smooth = sosfiltfilt(butter(4, 3000, btype="low", fs=SR, output="sos"), y).astype(np.float32)
    half = int(0.001 * SR)
    for i in found:
        a, b = max(0, i - half), min(len(y), i + half + 1)
        w = np.sin(np.linspace(0, np.pi, b - a)) ** 2
        y[a:b] = y[a:b] * (1 - w) + smooth[a:b] * w
    return y


def repair_clicks(z, y):
    """PSOLA occasionally leaves a discontinuity. Around each one, cross-fade to the original audio
    (same timing) for 10 ms; a few ms without the pitch change are inaudible, the click is not."""
    z = z.copy()
    half, ramp = int(0.005 * SR), int(0.0025 * SR)
    for i in clicks(z):
        a, b = max(0, i - half), min(len(z), i + half)
        w = np.ones(b - a, np.float32)
        r = min(ramp, (b - a) // 2)
        w[:r] = np.linspace(0, 1, r)
        w[len(w) - r :] = np.linspace(1, 0, r)
        z[a:b] = z[a:b] * (1 - w) + y[a:b] * w
    return z


def widen(y, turn, timings):
    """Insert silence after each marked word so the pause reaches its length. Returns the audio and
    the pauses as (start_sample, length_samples) in the new audio."""
    want = norm(turn["tts"])
    flat, owner = [], []
    for i, w in enumerate(timings):
        for piece in norm(w["word"]):
            flat.append(piece)
            owner.append(i)
    w2g = {}
    for a, b, size in difflib.SequenceMatcher(None, want, flat).get_matching_blocks():
        for k in range(size):
            w2g[a + k] = owner[b + k]
    loud = 10 * np.log10(np.percentile(librosa.feature.rms(y=y, frame_length=480, hop_length=240)[0] ** 2, 90) + 1e-12)
    cuts, frame = [], 240
    for n_words, pause in turn["marks"]:
        g = w2g.get(n_words - 1)
        if g is None:
            continue
        end = timings[g]["end"]
        nxt = timings[g + 1]["start"] if g + 1 < len(timings) else end + 0.2
        lo, hi = int(end * SR), max(int(end * SR) + 1, int(nxt * SR))
        lo2, hi2 = max(0, lo - int(0.05 * SR)), min(len(y), hi + int(0.05 * SR))
        win = y[lo2:hi2]
        if len(win) <= frame:
            continue
        energy = np.array([np.mean(win[i : i + frame] ** 2) for i in range(0, len(win) - frame, frame // 4)])
        i_min = int(np.argmin(energy))
        if 10 * np.log10(energy[i_min] + 1e-12) > loud - 30:
            continue  # no quiet spot: widening here would cut a word
        at = lo2 + i_min * frame // 4 + frame // 2
        zc = np.flatnonzero(np.diff(np.signbit(y[max(0, at - 60) : at + 60])))
        if len(zc):
            at = max(0, at - 60) + int(zc[np.argmin(np.abs(zc - 60))]) + 1
        add = max(0.0, pause - max(0.0, nxt - end))
        if add > 0.02:
            cuts.append((at, int(add * SR), int(pause * SR)))
    out, pauses, prev, shift = [], [], 0, 0
    for at, add, full in sorted(cuts):
        out += [fade(y[prev:at], 0.008 if prev else 0, 0.008), np.zeros(add, np.float32)]
        pauses.append((at + shift - int(full - add), full))
        shift += add
        prev = at
    out.append(fade(y[prev:], 0.008 if prev else 0, 0))
    return np.concatenate(out), pauses


def gate(y, below_db=36.0, cut_db=20.0):
    """Soft gate for pauses: frames more than below_db under the turn's loud speech drop by cut_db,
    held open 120 ms around speech so soft onsets and word endings survive."""
    hop = 240
    db = 20 * np.log10(librosa.feature.rms(y=y, frame_length=480, hop_length=hop)[0] + 1e-9)
    open_ = db > np.percentile(db, 90) - below_db
    hold = int(0.12 * SR / hop)
    open_ = np.convolve(open_.astype(float), np.ones(2 * hold + 1), mode="same") > 0
    gain = np.convolve(np.where(open_, 1.0, 10 ** (-cut_db / 20)), np.ones(9) / 9, mode="same")
    return (y * np.interp(np.arange(len(y)), np.arange(len(gain)) * hop, gain)).astype(np.float32)


def colour(y, kind):
    """mic: a local microphone (high-pass, faint room tone so pauses are not dead air);
    remote: the far end of a video call (band 120-7000 Hz, light saturation, faint noise);
    clean: as is."""
    if kind == "remote":
        y = np.tanh(sosfilt(butter(4, [120, 7000], btype="band", fs=SR, output="sos"), y) * 1.6) / 1.6
        level = -72
    elif kind == "mic":
        y = sosfilt(butter(2, 80, btype="high", fs=SR, output="sos"), y)
        level = -74
    else:
        return y.astype(np.float32)
    noise = sosfilt(butter(2, 3000, btype="low", fs=SR, output="sos"), rng.normal(0, 10 ** (level / 20), len(y)))
    return (y + noise).astype(np.float32)


def pairs(items):
    return {k: v for k, v in (i.split("=", 1) for i in items or [])}


def main():
    global LANG
    ap = argparse.ArgumentParser()
    ap.add_argument("takes")
    ap.add_argument("--out", required=True)
    ap.add_argument("--channel", action="append", help="KEY=mic|remote|clean")
    ap.add_argument("--expand", action="append", help="KEY=k, pitch-contour stretch (1.0 = none)")
    ap.add_argument("--gate", action="append", default=[], help="KEY whose pauses get a soft noise gate")
    ap.add_argument("--name", action="append", help="KEY=display name for the transcript")
    ap.add_argument("--lufs", type=float, default=-20.0)
    ap.add_argument("--lang", help="defaults to the language render.py used")
    a = ap.parse_args()
    channel, names = pairs(a.channel), pairs(a.name)
    expand = {k: float(v) for k, v in pairs(a.expand).items()}
    manifest = json.load(open(os.path.join(a.takes, "manifest.json"), encoding="utf-8"))
    turns = manifest["turns"] if isinstance(manifest, dict) else manifest
    LANG = a.lang or (manifest.get("params", {}).get("lang") if isinstance(manifest, dict) else None)
    if not LANG:
        raise SystemExit("pass --lang (the takes' manifest does not record it)")
    keys = sorted({t["spk"] for t in turns})

    log, placed = [], []  # placed: dict(spk, start, audio, text, main, pauses)
    main_end, last_main = int(0.3 * SR), None
    for t, turn in enumerate(turns):
        want, best, k = norm(turn["tts"]), None, 0
        while os.path.exists(p := os.path.join(a.takes, f"{t}_{k}.wav")):
            y, sr = sf.read(p, dtype="float32")
            if sr != SR:
                y = librosa.resample(y, orig_sr=sr, target_sr=SR)
            y, stripped = strip_fragments(y)
            text, timings = asr_words(y)
            score = (errors(want, norm(text)), stripped, k)
            if best is None or score < best[0]:
                best = (score, y, text, timings)
            k += 1
        if best is None:
            raise SystemExit(f"no takes for turn {t} in {a.takes}")
        (err, stripped, k), y, heard, timings = best
        opt = turn["opt"]
        if "over" in opt:
            y = cut_backchannel(y)
        y = expand_intonation(y, expand.get(turn["spk"], 1.0))
        audio, pauses = widen(y, turn, timings)
        if turn["spk"] in a.gate:
            audio = gate(audio)
        audio = declick(audio)
        log.append(f"{t:3d} {turn['spk']} take {k} errors {err} bursts {stripped} pauses {len(pauses)}/{len(turn['marks'])} | {heard}")

        if "over" in opt and last_main is not None:
            prev = placed[last_main]
            if prev["pauses"]:
                at, length = max(prev["pauses"], key=lambda q: q[1])
                excess = max(0, length - int(0.2 * SR))
                # Cut only inside the inserted silence: the longest run of exact zeros. A lone zero
                # sample inside a fading word must not start the cut, or the word tail goes and clicks.
                z = (np.abs(prev["audio"][at : at + length]) < 1e-9).astype(np.int8)
                edges = np.flatnonzero(np.diff(np.concatenate([[0], z, [0]])))
                runs = list(zip(edges[::2], edges[1::2]))
                run = max(runs, key=lambda r: r[1] - r[0]) if runs else (0, 0)
                if excess and run[1] - run[0] >= excess:
                    cut0 = at + run[0]
                    prev["audio"] = np.concatenate([prev["audio"][:cut0], prev["audio"][cut0 + excess :]])
                    prev["pauses"] = [(q if q < at else q - excess, n) for q, n in prev["pauses"]]
                    main_end -= excess
                seg = prev["audio"][at:]
                fr = np.array([np.sqrt(np.mean(seg[i : i + 480] ** 2)) for i in range(0, max(1, len(seg) - 480), 240)])
                on = np.flatnonzero(fr > (np.percentile(fr, 90) if len(fr) else 0) * 10 ** (-25 / 20))
                resume = at + (int(on[0]) * 240 if len(on) else int(0.2 * SR))
                start = prev["start"] + max(at, resume - int(0.12 * SR))
            else:
                start = max(0, main_end - int(0.8 * SR))
            placed.append({"spk": turn["spk"], "start": start, "audio": audio, "text": turn["tts"], "main": False, "pauses": [], "over": last_main})
            continue
        if "int" in opt and last_main is not None:
            start = main_end - int(opt["int"] * SR)
            prev = placed[last_main]
            keep = max(int(0.2 * SR), start + int(0.35 * SR) - prev["start"])
            prev["audio"] = fade(prev["audio"][:keep], 0, 0.06)
            prev["text"] += "—"
        else:
            start = main_end + int(opt.get("gap", 0.4) * SR)
        placed.append({"spk": turn["spk"], "start": max(0, start), "audio": audio, "text": turn["tts"], "main": True, "pauses": pauses})
        last_main = len(placed) - 1
        main_end = placed[-1]["start"] + len(audio)

    end = max(p["start"] + len(p["audio"]) for p in placed) + int(0.6 * SR)
    tracks = {k: np.zeros(end, np.float32) for k in keys}
    for p in placed:
        tracks[p["spk"]][p["start"] : p["start"] + len(p["audio"])] += p["audio"]

    import pyloudnorm as pyln

    meter = pyln.Meter(SR)
    for k in keys:
        y = colour(tracks[k], channel.get(k, "clean"))
        lufs = meter.integrated_loudness(y)
        tracks[k] = (y * 10 ** ((a.lufs - lufs) / 20)).astype(np.float32) if np.isfinite(lufs) else y
    mix = sum(tracks.values())
    mix /= max(1.0, float(np.abs(mix).max()) / 0.95)

    os.makedirs(os.path.join(a.out, "tracks"), exist_ok=True)
    os.makedirs(os.path.join(a.out, "turns"), exist_ok=True)
    for i, p in enumerate(placed):
        if p["main"]:  # each turn as it went in, for style.py (measure turns, not whole tracks)
            sf.write(os.path.join(a.out, "turns", f"{i:03d}_{p['spk']}.wav"), p["audio"], SR)
    for k in keys:
        sf.write(os.path.join(a.out, "tracks", f"{k}.wav"), tracks[k], SR)
    sf.write(os.path.join(a.out, "mix.wav"), mix, SR)
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", os.path.join(a.out, "mix.wav"), "-af", "loudnorm=I=-18:TP=-1.5", "-ar", "48000", "-c:a", "aac", "-b:a", "160k", os.path.join(a.out, "mix.m4a")])

    timeline = [{"spk": p["spk"], "start": p["start"] / SR, "end": (p["start"] + len(p["audio"])) / SR, "main": p["main"], "text": p["text"], "over_spk": placed[p["over"]]["spk"] if not p["main"] and p.get("over") is not None else None} for p in placed]
    json.dump({"lang": LANG, "items": timeline}, open(os.path.join(a.out, "timeline.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    rows = [f"**[{int(p['start']) // 60:02d}:{int(p['start']) % 60:02d}] {names.get(p['spk'], p['spk'])}:**{'' if p['main'] else ' _(over)_'} {p['text']}" for p in sorted(timeline, key=lambda q: q["start"])]
    open(os.path.join(a.out, "transcript.md"), "w", encoding="utf-8").write("# Synthetic dialogue: cloned voices, scripted text\n\n" + "\n\n".join(rows) + "\n")
    open(os.path.join(a.out, "choices.txt"), "w", encoding="utf-8").write("\n".join(log) + "\n")
    print("\n".join(log))
    print(f"total {end / SR:.1f}s -> {os.path.join(a.out, 'mix.m4a')}")


if __name__ == "__main__":
    main()
