import os, subprocess, tempfile, threading
from pathlib import Path
from eval.adapters import get_adapter
from eval.pieces import load_piece

_adapter = get_adapter("v2")
_lock = threading.Lock()
import statistics

def tempo_report(piece, notes, beats_per_bar=4):
    beat_of = {n.id: n.start_beat for n in piece.notes()}
    pts = sorted((beat_of[n["note_id"]], n["onset_time_s"])
                 for n in notes if n["onset_time_s"] is not None)
    curve = [
        {"beat": b0, "measure": int(b0 // beats_per_bar) + 1, "time_s": t0,
         "bpm": 60 * (b1 - b0) / (t1 - t0)}
        for (b0, t0), (b1, t1) in zip(pts, pts[1:]) if b1 > b0 and t1 > t0
    ]
    if not curve:
        return None
    bpms = [p["bpm"] for p in curve]
    typical = statistics.median(bpms)
    spread = statistics.pstdev(bpms) / typical
    return {
        "curve": curve,                      # for the "Tempo Across the Piece" chart
        "median_bpm": typical,
        "max_bpm": max(bpms),
        "stability": max(0, round(100 * (1 - spread))),   # 0–100 for the Tempo stability card
        "rushing": [p["measure"] for p in curve if p["bpm"] > typical * 1.10],
        "dragging": [p["measure"] for p in curve if p["bpm"] < typical * 0.90],
    }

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
    result["tempo"] = tempo_report(piece, notes)
    return result