"""
audio.py -- audio conversion, "active playing" detection and splitting a long
practice recording into individual takes.

Active playing: the recording is cut into 50 ms frames and each frame's
loudness is compared to the loudest parts of the recording. Frames within
35 dB of the loud parts count as sound; pauses shorter than SPLIT_GAP_SECONDS
are treated as part of the playing (rests, breaths), longer pauses are idle.
"""
from __future__ import annotations

import subprocess

import numpy as np
import soundfile as sf

SAMPLE_RATE = 22050
FRAME_SECONDS = 0.05
RELATIVE_DB = 35.0          # how far below the loud parts still counts as sound
ABSOLUTE_FLOOR_DB = -55.0   # never treat anything quieter than this as sound
SPLIT_GAP_SECONDS = 2.5     # a pause at least this long separates two takes
MIN_BLIP_SECONDS = 0.3      # shorter bursts (clicks, bumps) are ignored
MIN_TAKE_SECONDS = 2.0      # shorter segments are noodling, not takes


def to_wav(src_path: str, dst_path: str) -> None:
    """Convert any format ffmpeg reads (webm, m4a, mp3, ...) to 16-bit mono WAV."""
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", src_path,
         "-ac", "1", "-ar", str(SAMPLE_RATE), "-c:a", "pcm_s16le", dst_path],
        check=True, capture_output=True,
    )


def load(path: str):
    y, sr = sf.read(path, always_2d=True, dtype="float32")
    return y.mean(axis=1), sr


def _runs(mask):
    """[(start, end)] index ranges where mask is True (end exclusive)."""
    runs, start = [], None
    for i, v in enumerate(mask):
        if v and start is None:
            start = i
        elif not v and start is not None:
            runs.append((start, i))
            start = None
    if start is not None:
        runs.append((start, len(mask)))
    return runs


def activity(y: np.ndarray, sr: int) -> dict:
    """How much of the recording is playing, and where each playing stretch is."""
    hop = max(1, int(sr * FRAME_SECONDS))
    n = len(y) // hop
    duration = len(y) / sr if sr else 0.0
    if n == 0:
        return {"duration_seconds": round(duration, 2), "active_seconds": 0.0, "segments": []}

    frames = y[: n * hop].reshape(n, hop)
    db = 20 * np.log10(np.sqrt((frames ** 2).mean(axis=1)) + 1e-10)
    loud = np.percentile(db, 99)
    sound = db > max(ABSOLUTE_FLOOR_DB, loud - RELATIVE_DB)

    # drop tiny blips, then bridge short pauses
    for s, e in _runs(sound):
        if (e - s) * FRAME_SECONDS < MIN_BLIP_SECONDS:
            sound[s:e] = False
    active = sound.copy()
    for s, e in _runs(~sound):
        if s > 0 and e < n and (e - s) * FRAME_SECONDS < SPLIT_GAP_SECONDS:
            active[s:e] = True

    segments = [(round(s * FRAME_SECONDS, 2), round(e * FRAME_SECONDS, 2)) for s, e in _runs(active)]
    active_seconds = sum(e - s for s, e in segments)
    return {
        "duration_seconds": round(duration, 2),
        "active_seconds": round(active_seconds, 2),
        "segments": segments,
    }


def write_segment(y: np.ndarray, sr: int, start: float, end: float, path: str, pad: float = 0.3) -> None:
    a = max(0, int((start - pad) * sr))
    b = min(len(y), int((end + pad) * sr))
    sf.write(path, y[a:b], sr, subtype="PCM_16")
