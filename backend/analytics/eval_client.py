"""
eval_client.py -- talks to the evaluation model (the other team's stft_hmm_v3,
run with `python ui/server.py --port 8001` from their repo, branch shreema-hmm).
This file is the only place that knows their server's address and format.

Their server grades in two steps:
    POST /api/audio?filename=F   body = the recording   -> {audio_id}
    POST /api/grade              {audio_id, score}      -> per-note results
where `score` is a piece: either one of theirs (GET /api/piece?name=X) or one
of ours from backend/scores/*.toml (same format, e.g. the 12-bar Ode to Joy).

evaluate() turns their answer into the shape the rest of this backend uses:
one event per score note with status ok / wrong / missing, its beat, and when
it was played.
"""
from __future__ import annotations

import json
import os
import re
import time
import tomllib
from pathlib import Path

import requests

EVAL_API_URL = os.getenv("EVAL_API_URL", "http://127.0.0.1:8001").rstrip("/")
TIMEOUT_SECONDS = 180
OUR_SCORES = Path(__file__).resolve().parent.parent / "scores"   # backend/scores/*.toml
HIDDEN_PREFIXES = ("drill_",)                                    # their test drills, not for participants
ALGORITHM = "stft_hmm_v3"


class EvalError(Exception):
    def __init__(self, message: str, status: int = 502, code: str = "EVAL_API_ERROR"):
        super().__init__(message)
        self.status = status
        self.code = code


def _call(method: str, path: str, **kwargs):
    try:
        r = requests.request(method, f"{EVAL_API_URL}{path}", timeout=kwargs.pop("timeout", 20), **kwargs)
    except requests.RequestException as exc:
        raise EvalError(f"Evaluation service unreachable at {EVAL_API_URL}: {exc}", 503, "EVAL_API_DOWN")
    try:
        data = r.json()
    except ValueError:
        raise EvalError(f"Evaluation service sent an unexpected reply (HTTP {r.status_code}).", 502)
    if not r.ok:
        message = data.get("error") if isinstance(data, dict) else None
        raise EvalError(message or f"Evaluation failed (HTTP {r.status_code}).", 400 if r.status_code < 500 else 502)
    return data


def health() -> dict:
    try:
        _call("GET", "/api/pieces", timeout=5)
        return {"status": "ok", "algorithm_version": ALGORITHM, "url": EVAL_API_URL}
    except EvalError as exc:
        return {"status": "unreachable", "detail": str(exc), "url": EVAL_API_URL}


# ---------- pieces ----------

def _meta(score: dict, source: str) -> dict:
    """What the rest of the app needs to know about a piece."""
    num, den = score.get("time_signature", [4, 4])
    return {
        "score_id": score["name"],
        "title": score.get("title") or score["name"],
        "time_signature": f"{num}/{den}",
        "reference_bpm": score.get("bpm"),
        "two_hands": len(score.get("hands", {})) > 1,
        "source": source,   # "ours" (backend/scores) or "theirs" (built into the model)
    }


def _our_scores() -> dict[str, dict]:
    out = {}
    for path in sorted(OUR_SCORES.glob("*.toml")):
        with open(path, "rb") as f:
            raw = tomllib.load(f)
        raw.setdefault("name", path.stem)
        raw.setdefault("pickup_beats", 0.0)
        raw["hands"] = {h: [list(n) for n in notes] for h, notes in raw.get("hands", {}).items()}
        out[raw["name"]] = raw
    return out


_cache = {"at": 0.0, "scores": None}


def _all_scores() -> dict[str, dict]:
    """score_id -> full score dict (notes included). Ours first, then theirs."""
    if _cache["scores"] is not None and time.time() - _cache["at"] < 300:
        return _cache["scores"]
    scores = _our_scores()
    for p in _call("GET", "/api/pieces"):
        name = p["name"]
        if name in scores or name.startswith(HIDDEN_PREFIXES):
            continue
        scores[name] = _call("GET", "/api/piece", params={"name": name})["score"]
    _cache.update(at=time.time(), scores=scores)
    return scores


def list_scores() -> list[dict]:
    ours = _our_scores()
    return [_meta(s, "ours" if sid in ours else "theirs") for sid, s in _all_scores().items()]


def get_score(score_id: str) -> dict | None:
    s = _all_scores().get(score_id)
    return _meta(s, "ours" if score_id in _our_scores() else "theirs") if s else None


# ---------- grading ----------

NOTE_RE = re.compile(r"^([A-Ga-g])([#b]*)(-?\d+)$")
STEPS = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def _midi(name: str | None):
    m = NOTE_RE.match(name or "")
    if not m:
        return None
    letter, acc, octave = m.groups()
    return (int(octave) + 1) * 12 + STEPS[letter.upper()] + acc.count("#") - acc.count("b")


def evaluate(wav_path: str, score_id: str) -> dict:
    """Grade one WAV take against a piece. Returns {events, pitch, reference_bpm, ...}."""
    score = _all_scores().get(score_id)
    if score is None:
        raise EvalError(f"Unknown score_id '{score_id}'.", 400, "UNKNOWN_SCORE")

    with open(wav_path, "rb") as f:
        audio_id = _call("POST", "/api/audio", params={"filename": "take.wav"}, data=f, timeout=60)["audio_id"]
    res = _call("POST", "/api/grade", data=json.dumps({"audio_id": audio_id, "score": score}),
                headers={"Content-Type": "application/json"}, timeout=TIMEOUT_SECONDS)

    bpb = float(res["piece"].get("beats_per_measure") or score["time_signature"][0])
    pickup = float(res["piece"].get("pickup_beats") or 0.0)
    shift = (bpb - pickup) if pickup else 0.0   # a pickup becomes the end of bar 1

    events = []
    for n in res["notes"]:
        status = {"correct": "ok", "wrong_pitch": "wrong", "missed": "missing"}.get(n["label"], n["label"])
        flags = [f for f, on in (("late", n.get("late")), ("held_long", n.get("held_long"))) if on]
        events.append({
            "note_id": n["id"],
            "hand": n.get("hand"),
            "start_beat": float(n["start_beat"]) + shift,
            "beats": n.get("beats"),
            "status": status,
            "expected": [n["midi"]] if n.get("midi") is not None else [],
            "observed": ([_midi(n.get("played"))] if status == "wrong" and n.get("played")
                         else [n["midi"]] if status == "ok" else []),
            "start_seconds": n.get("time_s") if status != "missing" else None,
            "flags": flags,
            "late_beats": n.get("late_beats") or 0.0,
            "corrected": bool(n.get("corrected")),
        })

    extras = [{"pitch": e.get("pitch"), "time_seconds": e.get("time_s"),
               "after_note": (e.get("after") or {}).get("id")} for e in res.get("extras", [])]
    return {
        "events": events,
        "extras": extras,
        "restarts": len(res.get("restarts", [])),
        "pitch": {"insertions": len(extras)},
        "reference_bpm": score.get("bpm"),
        "algorithm_version": ALGORITHM,
        "model_summary": res.get("summary", {}),
    }
