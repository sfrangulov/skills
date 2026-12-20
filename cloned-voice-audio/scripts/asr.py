"""Speech recognition for the cloned-voice-audio scripts, with interchangeable backends.

    transcribe(audio, lang, sr=24000) -> (text, words)
    words: [{"word": str, "start": float, "end": float}, ...] in seconds

`audio` is a path or a mono float array at `sr`. Backend, by the CVA_ASR environment variable:
  parakeet    (default) parakeet-mlx with mlx-community/parakeet-tdt-0.6b-v3: 25 European
              languages including English and Russian, detected by itself; needs `--with parakeet-mlx`.
  whisper     mlx-whisper with mlx-community/whisper-large-v3-turbo (CVA_WHISPER_MODEL overrides):
              ~100 languages, uses `lang`; needs `--with mlx-whisper`.
  fluidaudio  the `fluidaudiocli` binary (FluidAudio, Parakeet on CoreML), if it is on PATH.
Models download from Hugging Face on first use (about 1.2 GB for Parakeet, 1.6 GB for Whisper).
"""

import json
import os
import shutil
import subprocess
import tempfile

import numpy as np

BACKEND = os.environ.get("CVA_ASR", "parakeet").lower()
_model = None


def _as_file(audio, sr, d):
    if isinstance(audio, (str, os.PathLike)):
        return str(audio)
    import soundfile as sf

    path = os.path.join(d, "a.wav")
    sf.write(path, np.asarray(audio, dtype=np.float32), sr)
    return path


def _parakeet(path):
    global _model
    if _model is None:
        from parakeet_mlx import from_pretrained

        _model = from_pretrained(os.environ.get("CVA_PARAKEET_MODEL", "mlx-community/parakeet-tdt-0.6b-v3"))
    r = _model.transcribe(path)
    words = []
    for s in r.sentences:
        for tok in s.tokens:
            if not words or tok.text.startswith(" "):
                words.append({"word": tok.text.strip(), "start": float(tok.start), "end": float(tok.end)})
            else:
                words[-1]["word"] += tok.text
                words[-1]["end"] = float(tok.end)
    return r.text.strip(), [w for w in words if w["word"]]


def _whisper(path, lang):
    import mlx_whisper

    r = mlx_whisper.transcribe(path, path_or_hf_repo=os.environ.get("CVA_WHISPER_MODEL", "mlx-community/whisper-large-v3-turbo"), language=lang, word_timestamps=True)
    words = [{"word": w["word"].strip(), "start": float(w["start"]), "end": float(w["end"])} for seg in r.get("segments", []) for w in seg.get("words", [])]
    return r.get("text", "").strip(), [w for w in words if w["word"]]


def _fluidaudio(path, lang, d):
    if not shutil.which("fluidaudiocli"):
        raise SystemExit("CVA_ASR=fluidaudio but fluidaudiocli is not on PATH")
    js = os.path.join(d, "a.json")
    r = subprocess.run(["fluidaudiocli", "transcribe", path, "--language", lang, "--word-timestamps", "--output-json", js], capture_output=True, text=True, errors="replace")
    if r.returncode:
        raise SystemExit(f"fluidaudiocli exited {r.returncode}: {(r.stderr or r.stdout).strip()[-300:]}")
    if not os.path.exists(js):
        return "", []
    data = json.load(open(js, encoding="utf-8"))
    words = [{"word": w["word"], "start": float(w["startTime"]), "end": float(w["endTime"])} for w in data.get("wordTimings", [])]
    return data.get("text", "").strip(), words


def transcribe(audio, lang, sr=24000):
    with tempfile.TemporaryDirectory() as d:
        path = _as_file(audio, sr, d)
        if BACKEND == "parakeet":
            return _parakeet(path)
        if BACKEND == "whisper":
            return _whisper(path, lang)
        if BACKEND == "fluidaudio":
            return _fluidaudio(path, lang, d)
        raise SystemExit(f"unknown CVA_ASR backend {BACKEND!r}: use parakeet, whisper or fluidaudio")
