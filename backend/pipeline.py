import os, subprocess, tempfile, threading
from pathlib import Path
from eval.adapters import get_adapter
from eval.pieces import load_piece

_adapter = get_adapter("v2")
_lock = threading.Lock()


def analyze(audio_path, piece_name):
    piece = load_piece(piece_name)
    with tempfile.TemporaryDirectory() as tmp:
        wav = os.path.join(tmp, "take.wav")
        subprocess.run(["ffmpeg", "-y", "-i", audio_path, "-c:a", "pcm_s16le", wav],
                       check=True, capture_output=True)
        with _lock:
            pred = _adapter.predict(wav, piece, Path(tmp))
        result = pred.to_json()
    result.pop("artifacts", None)
    notes = result["notes"]
    result["accuracy"] = sum(n["label"] == "correct" for n in notes) / len(notes)
    return result