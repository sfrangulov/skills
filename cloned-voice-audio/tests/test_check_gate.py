"""check.py's exit code: 0 every line PASS, 1 a WARN to fix, 2 it could not run.

Run in the audio environment (SKILL.md, "Audio" row) plus pytest:
  uv run --no-project --python 3.12 --with librosa --with soundfile --with scipy \
    --with praat-parselmouth --with pyloudnorm --with parakeet-mlx --with pytest \
    pytest tests/test_check_gate.py
"""
import pathlib
import subprocess
import sys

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
