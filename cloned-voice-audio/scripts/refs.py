"""Cut reference candidates and held-out real clips of one voice from existing recordings.

Two sources:
  vtt    a recording with a speaker-labelled WebVTT transcript (as video-call tools export it): the speaker's own stretches
         with nobody else within 0.8 s.
  track  a recording of that person alone (e.g. a local microphone track): speech stretches found by
         energy; much quieter stretches (echo of the other side) are dropped.
Each stretch is cut to 5.5-9.5 s ending at a pause (OmniVoice trims longer references). The N with the best signal-to-noise become candidates
OUT/KEY/cand_NN.wav with an ASR transcript cand_NN.txt (check and correct it: OmniVoice needs the
exact words; cand_NN.json records the source span, the VTT text for it and how well the two
agree); the rest become OUT/KEY/real_NN.wav, the held-out real voice that score_refs.py
compares clones against. Run it on several recordings; numbering continues.

Run in the audio environment:
  uv run --no-project --python 3.12 --with librosa --with soundfile --with parakeet-mlx python refs.py vtt \
      --media call.mp4 --vtt call.vtt --speaker "Ben" --key B --lang en --out voices [--refs 3]
  uv run ... python refs.py track --media mic.m4a --key A --lang en --out voices [--refs 3]
"""

import argparse
import glob
import json
import os
import re
import subprocess
import tempfile

import librosa
import numpy as np
import soundfile as sf

import asr

SR = 24000
CUE = re.compile(r"(\d+):(\d+):([\d.]+) --> (\d+):(\d+):([\d.]+)[^\n]*\n<v ([^>]+)>(.*?)</v>", re.S)


def sec(h, m, s):
    return int(h) * 3600 + int(m) * 60 + float(s)


def decode(path):
    with tempfile.TemporaryDirectory() as d:
        wav = os.path.join(d, "a.wav")
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", path, "-vn", "-ac", "1", "-ar", str(SR), wav], check=True)
        y, _ = sf.read(wav, dtype="float32")
    return y


def vtt_stretches(vtt, speaker):
    cues = [(sec(*m.group(1, 2, 3)), sec(*m.group(4, 5, 6)), m.group(7), " ".join(m.group(8).split())) for m in CUE.finditer(open(vtt, encoding="utf-8").read())]
    if not cues:
        raise SystemExit("no <v Speaker> cues found in the VTT")
    labels = sorted({c[2] for c in cues})
    if not any(speaker.lower() in lab.lower() for lab in labels):
        raise SystemExit(f"speaker {speaker!r} not among VTT labels: {labels}")
    runs = []
    for t0, t1, who, _ in cues:
        if runs and runs[-1][2] == who and t0 - runs[-1][1] < 0.4:
            runs[-1][1] = t1
        else:
            runs.append([t0, t1, who])
    out = []
    for i, (t0, t1, who) in enumerate(runs):
        if speaker.lower() not in who.lower() or t1 - t0 < 6:
            continue
        prev_end = runs[i - 1][1] if i else -9
        next_start = runs[i + 1][0] if i + 1 < len(runs) else 1e9
        if t0 - prev_end >= 0.8 and next_start - t1 >= 0.8:
            out.append((t0, t1))
    return out, cues[-1][1], cues


def track_stretches(y):
    iv = librosa.effects.split(y, top_db=40, frame_length=1024, hop_length=256)
    merged = []
    for a, b in iv:
        if merged and (a - merged[-1][1]) / SR < 0.45:
            merged[-1][1] = b
        else:
            merged.append([a, b])
    out = []
    for i, (a, b) in enumerate(merged):
        before = (a - merged[i - 1][1]) / SR if i else 9
        after = (merged[i + 1][0] - b) / SR if i + 1 < len(merged) else 9
        if 5.5 <= (b - a) / SR and before >= 0.3 and after >= 0.3:
            out.append((a / SR, b / SR))
    return out


def cut(y, t0, t1):
    """At most 9.5 s, ending at a pause. OmniVoice trims a reference over 10 s at its largest silence
    but keeps the full ref_text, and then speaks the missing words at the start of every output.
    Returns the clip and its start and end in the recording, in seconds."""
    seg = y[int(t0 * SR) : int(min(t1, t0 + 9.3) * SR)]
    iv = librosa.effects.split(seg, top_db=35, frame_length=1024, hop_length=256)
    ends = [b for _, b in iv if 5.5 * SR <= b <= 9.3 * SR]
    end = ends[-1] if ends else len(seg)
    _, (a, _) = librosa.effects.trim(seg[:end], top_db=35)
    a0, b0 = max(0, a - int(0.05 * SR)), end + int(0.15 * SR)
    return seg[a0:b0], t0 + a0 / SR, t0 + min(b0, len(seg)) / SR


def snr_db(s):
    """Speech (90th pct of 20 ms frame level) over noise (10th pct). Digital silence (codec DTX in
    video-call recordings) is left out, or the floor reads -180 dB."""
    db = 20 * np.log10(librosa.feature.rms(y=s, frame_length=480, hop_length=240)[0] + 1e-9)
    db = db[db > -110]
    if len(db) < 10:
        return 0.0, -110.0
    return float(np.percentile(db, 90) - np.percentile(db, 10)), float(np.percentile(db, 10))


def agreement(a, b):
    """Share of the VTT's words that the ASR transcript also has, in order (0-1)."""
    wa, wb = re.findall(r"[^\W_]+", a.lower().replace("ё", "е")), re.findall(r"[^\W_]+", b.lower().replace("ё", "е"))
    if not wb:
        return float("nan")
    import difflib

    return sum(m.size for m in difflib.SequenceMatcher(None, wa, wb).get_matching_blocks()) / len(wb)


def transcribe(path, lang):
    return asr.transcribe(path, lang)[0]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("mode", choices=["vtt", "track"])
    ap.add_argument("--media", required=True)
    ap.add_argument("--vtt")
    ap.add_argument("--speaker", help="substring of the VTT speaker label")
    ap.add_argument("--key", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--refs", type=int, default=3)
    ap.add_argument("--lang", required=True, help="language code, e.g. en, ru")
    a = ap.parse_args()

    y = decode(a.media)
    cues = []
    if a.mode == "vtt":
        if not (a.vtt and a.speaker):
            raise SystemExit("vtt mode needs --vtt and --speaker")
        spans, vtt_end, cues = vtt_stretches(a.vtt, a.speaker)
        if abs(len(y) / SR - vtt_end) > 60:
            print(f"warning: media is {len(y) / SR:.0f}s, VTT ends at {vtt_end:.0f}s; check they belong together (transcribe a clip at a cue time)")
    else:
        spans = track_stretches(y)
    clips = [c for c in (cut(y, t0, t1) for t0, t1 in spans) if len(c[0]) >= 5.5 * SR]
    if not clips:
        raise SystemExit("no clean single-speaker stretch of 5.5 s or more found")
    level = [float(np.median(librosa.feature.rms(y=c[0])[0])) for c in clips]
    top = 20 * np.log10(max(level) + 1e-9)
    # Far quieter than the speaker's own speech: echo or someone else. Then the cleanest first:
    # the clone copies the reference's noise, so SNR matters more than loudness.
    keep = [i for i in range(len(clips)) if 20 * np.log10(level[i] + 1e-9) >= top - 12]
    order = sorted(keep, key=lambda i: -snr_db(clips[i][0])[0])
    d = os.path.join(a.out, a.key)
    os.makedirs(d, exist_ok=True)
    n_c = len(glob.glob(os.path.join(d, "cand_*.wav")))
    n_r = len(glob.glob(os.path.join(d, "real_*.wav")))
    src = os.path.basename(a.media)
    for rank, i in enumerate(order):
        clip, c0, c1 = clips[i]
        clip = clip / max(1e-6, float(np.abs(clip).max())) * 0.7
        if rank < a.refs:
            n_c += 1
            path = os.path.join(d, f"cand_{n_c:02d}.wav")
            sf.write(path, clip, SR)
            text = transcribe(path, a.lang)
            open(path[:-4] + ".txt", "w", encoding="utf-8").write(text + "\n")
            snr, floor = snr_db(clip)
            meta = {"source": os.path.abspath(a.media), "start_s": round(c0, 2), "end_s": round(c1, 2), "asr": text, "snr_db": round(snr, 1), "floor_db": round(floor, 1)}
            line = f"{path}  {len(clip) / SR:4.1f}s  SNR {snr:4.1f} dB  {text}"
            if cues:
                vtt_text = " ".join(c[3] for c in cues if a.speaker.lower() in c[2].lower() and c[1] > c0 and c[0] < c1)
                meta["vtt"], meta["agreement"] = vtt_text, round(agreement(text, vtt_text), 2)
                line += f"\n    VTT: {vtt_text}\n    agreement {meta['agreement']:.2f}" + ("  CHECK: another voice or a misheard clip?" if meta["agreement"] < 0.5 else "")
            json.dump(meta, open(path[:-4] + ".json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
            print(line)
        else:
            n_r += 1
            sf.write(os.path.join(d, f"real_{n_r:02d}.wav"), clip, SR)
    print(f"{a.key}: {min(len(order), a.refs)} candidates, {max(0, len(order) - a.refs)} held-out real clips from {src}")


if __name__ == "__main__":
    main()
