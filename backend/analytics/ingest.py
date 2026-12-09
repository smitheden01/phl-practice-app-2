"""
ingest.py -- what happens to one uploaded recording:

  1. convert to WAV (so browser recordings in .webm work too)
  2. measure active playing time
  3. a single take is sent as-is; a long practice recording is split at
     pauses into separate takes
  4. each take is evaluated by the evaluation API and summarized
  5. everything is saved to the practice history
"""
from __future__ import annotations

import os
import subprocess
import tempfile
import time

from . import audio, eval_client, store, takes
from .eval_client import EvalError

AUTO_SESSION_SECONDS = 45   # in "auto" mode, longer recordings with pauses are split into takes
MAX_TAKES_PER_UPLOAD = 60


def _plan(mode, act):
    long_enough = [s for s in act["segments"] if s[1] - s[0] >= audio.MIN_TAKE_SECONDS]
    if mode == "take":
        return "take", [(0.0, act["duration_seconds"])]
    if mode == "session" or (len(long_enough) > 1 and act["duration_seconds"] > AUTO_SESSION_SECONDS):
        return "session", long_enough[:MAX_TAKES_PER_UPLOAD]
    return "take", [(0.0, act["duration_seconds"])]


def process(user_id: int, upload_path: str, filename: str, score_id: str, mode: str = "auto") -> dict:
    score_meta = eval_client.get_score(score_id)
    if score_meta is None:
        raise EvalError(f"Unknown score_id '{score_id}'.", 400, "UNKNOWN_SCORE")

    with tempfile.TemporaryDirectory() as tmp:
        wav = os.path.join(tmp, "full.wav")
        try:
            audio.to_wav(upload_path, wav)
        except FileNotFoundError:
            raise EvalError("ffmpeg is not installed, or not on the PATH of the terminal running app.py.",
                            500, "FFMPEG_MISSING")
        except subprocess.CalledProcessError as exc:
            detail = (exc.stderr or b"").decode(errors="ignore").strip()[-300:]
            raise EvalError(f"Could not read that audio file. ffmpeg said: {detail}", 400, "UNREADABLE_AUDIO")
        y, sr = audio.load(wav)
        act = audio.activity(y, sr)
        if act["active_seconds"] < 1.0:
            raise EvalError("No playing was detected in this recording.", 400, "NO_PLAYING_DETECTED")

        used_mode, segments = _plan(mode, act)
        results = []
        for i, (start, end) in enumerate(segments):
            if used_mode == "take":
                path = wav
            else:
                path = os.path.join(tmp, f"take_{i}.wav")
                audio.write_segment(y, sr, start, end, path)
            try:
                result = eval_client.evaluate(path, score_id)
            except EvalError as exc:
                if exc.status == 503 or used_mode == "take":
                    raise
                continue   # one unusable segment in a long session shouldn't sink the rest
            results.append((start, end, takes.summarize(result, score_meta)))

    if not results:
        raise EvalError("None of the playing in this recording matched the piece.", 400, "NO_TAKES")

    now = time.time()
    recorded_from = now - act["duration_seconds"]   # the upload arrives after the playing
    created = []
    with store.db() as conn:
        session_id = store.session_for(conn, user_id, score_id, recorded_from)
        upload_id = store.add_upload(conn, session_id, now, filename, used_mode,
                                     act["duration_seconds"], act["active_seconds"])
        for start, end, summary in results:
            take_id = store.add_take(conn, user_id, session_id, upload_id, score_id, recorded_from + start, summary)
            created.append({
                "id": take_id, "kind": summary["kind"],
                "start_bar": summary["attempt"].get("start_bar"), "end_bar": summary["attempt"].get("end_bar"),
                "accuracy": summary["pitch"]["accuracy"],
                "start_seconds": round(start, 2), "end_seconds": round(end, 2),
            })

    return {
        "upload": {"id": upload_id, "session_id": session_id, "mode": used_mode,
                   "duration_seconds": act["duration_seconds"], "active_seconds": act["active_seconds"]},
        "takes": created,
    }
