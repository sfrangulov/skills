"""check.py's exit code: 0 every line PASS, 1 a WARN to fix, 2 it could not run.

Run in the audio environment (SKILL.md, "Audio" row) plus pytest:
  uv run --no-project --python 3.12 --with librosa --with soundfile --with scipy \
    --with praat-parselmouth --with pyloudnorm --with parakeet-mlx --with pytest \
    pytest tests/test_check_gate.py
"""
import json
import pathlib
import subprocess
import sys

import numpy as np
import pytest
import soundfile as sf

SCRIPTS = pathlib.Path(__file__).parents[1] / "scripts"
sys.path.insert(0, str(SCRIPTS))

import check  # noqa: E402


def test_missing_folder_exits_2(tmp_path):
    r = subprocess.run([sys.executable, str(SCRIPTS / "check.py"), str(tmp_path / "nope")],
                       capture_output=True, text=True)
    assert r.returncode == 2, r.stdout + r.stderr
    assert r.stderr.startswith("check.py:"), r.stderr
    assert "Traceback" not in r.stderr


def test_report_records_warn(capsys):
    check.WARNINGS.clear()
    check.report(True, "a")
    check.report(False, "b")
    assert check.WARNINGS == ["b"]
    assert capsys.readouterr().out == "PASS a\nWARN b\n"


TURNS = [{"spk": "a", "text": "one two three", "main": True, "start": 0.0, "end": 2.0},
         {"spk": "b", "text": "four five six", "main": True, "start": 2.2, "end": 4.2}]


def make_out(tmp_path, tracks=("a", "b"), mix=True):
    """An assembled folder check.py reads: two equally loud tones where the turns are."""
    out = tmp_path / "out"
    (out / "tracks").mkdir(parents=True)
    (out / "timeline.json").write_text(json.dumps({"lang": "en", "items": TURNS}))
    t = np.arange(int(4.4 * check.SR)) / check.SR
    for turn in TURNS:
        inside = np.clip(np.minimum(t - turn["start"], turn["end"] - t) / 0.05, 0, 1)
        y = (0.2 * np.sin(2 * np.pi * 220 * t) * inside).astype("float32")
        if turn["spk"] in tracks:
            sf.write(out / "tracks" / f"{turn['spk']}.wav", y, check.SR)
    if mix:
        sf.write(out / "mix.wav", y, check.SR)
    return out


def run_main(monkeypatch, out, heard="one two three four five six"):
    """main()'s exit code with the recognizer replaced: `heard`, or the error it raises."""
    def transcribe(audio, lang):
        if isinstance(heard, BaseException):
            raise heard
        return heard, []

    check.WARNINGS.clear()
    monkeypatch.setattr(check.asr, "transcribe", transcribe)
    monkeypatch.setattr(sys, "argv", ["check.py", str(out)])
    return check.main()


def test_a_clean_folder_exits_0(tmp_path, monkeypatch, capsys):
    assert run_main(monkeypatch, make_out(tmp_path)) == 0, capsys.readouterr().out


def test_a_warn_exits_1(tmp_path, monkeypatch, capsys):
    assert run_main(monkeypatch, make_out(tmp_path), heard="something else") == 1
    assert "WARN round trip" in capsys.readouterr().out


@pytest.mark.parametrize("missing", [{"mix": False}, {"tracks": ()}, {"tracks": ("a",)}])
def test_a_missing_recording_exits_2(tmp_path, monkeypatch, capsys, missing):
    # Nothing to measure is not "nothing wrong": no track used to pass clicks and loudness.
    assert run_main(monkeypatch, make_out(tmp_path, **missing)) == 2
    got = capsys.readouterr()
    assert got.err.startswith("check.py:") and got.err.count("\n") == 1, got.err
    assert "PASS" not in got.out


@pytest.mark.parametrize("error", [OSError("no network for the model"), ImportError("No module named 'parakeet_mlx'"),
                                   SystemExit("unknown CVA_ASR backend 'x'")])
def test_a_recognizer_that_cannot_run_exits_2(tmp_path, monkeypatch, capsys, error):
    assert run_main(monkeypatch, make_out(tmp_path), heard=error) == 2
    err = capsys.readouterr().err
    assert err.startswith("check.py:") and str(error) in err


def test_an_error_nobody_expected_exits_2(tmp_path):
    out = make_out(tmp_path)
    (out / "tracks" / "a.wav").write_text("not a recording")
    r = subprocess.run([sys.executable, str(SCRIPTS / "check.py"), str(out)], capture_output=True, text=True)
    assert r.returncode == 2, r.stdout + r.stderr
    assert "check.py:" in r.stderr


def test_a_failed_fluidaudio_is_an_error_not_silence(tmp_path, monkeypatch):
    cli = tmp_path / "fluidaudiocli"
    cli.write_text("#!/bin/sh\necho 'model is missing' >&2\nexit 3\n")
    cli.chmod(0o755)
    monkeypatch.setenv("PATH", f"{tmp_path}:/usr/bin:/bin")
    with pytest.raises(SystemExit, match="model is missing"):
        check.asr._fluidaudio("a.wav", "en", str(tmp_path))
