"""
eval_client.py -- talks to the evaluation API (Shreema's FastAPI service, api.py
on the shreema-hmm branch). This file is the only place that knows its URL and
response format.
"""
from __future__ import annotations

import os
import time

import requests

EVAL_API_URL = os.getenv("EVAL_API_URL", "http://127.0.0.1:8000").rstrip("/")
EVAL_API_TOKEN = os.getenv("PIANO_EVAL_API_TOKEN", "")
TIMEOUT_SECONDS = 120


class EvalError(Exception):
    def __init__(self, message: str, status: int = 502, code: str = "EVAL_API_ERROR"):
        super().__init__(message)
        self.status = status
        self.code = code


def _headers():
    return {"Authorization": f"Bearer {EVAL_API_TOKEN}"} if EVAL_API_TOKEN else {}


def _raise_for(resp):
    try:
        err = resp.json().get("error", {})
        message, code = err.get("message") or resp.text, err.get("code", "EVAL_API_ERROR")
    except ValueError:
        message, code = resp.text, "EVAL_API_ERROR"
    status = 400 if resp.status_code in (400, 413, 415, 422) else 502
    raise EvalError(message, status, code)


def health() -> dict:
    try:
        r = requests.get(f"{EVAL_API_URL}/health", timeout=5)
        return r.json()
    except requests.RequestException as exc:
        return {"status": "unreachable", "detail": str(exc), "url": EVAL_API_URL}


_scores_cache = {"at": 0.0, "scores": None}


def list_scores() -> list[dict]:
    if _scores_cache["scores"] is not None and time.time() - _scores_cache["at"] < 300:
        return _scores_cache["scores"]
    try:
        r = requests.get(f"{EVAL_API_URL}/v1/scores", headers=_headers(), timeout=10)
    except requests.RequestException as exc:
        raise EvalError(f"Evaluation service unreachable at {EVAL_API_URL}: {exc}", 503, "EVAL_API_DOWN")
    if not r.ok:
        _raise_for(r)
    scores = r.json()["scores"]
    _scores_cache.update(at=time.time(), scores=scores)
    return scores


def get_score(score_id: str) -> dict | None:
    return next((s for s in list_scores() if s["score_id"] == score_id), None)


def evaluate(wav_path: str, score_id: str) -> dict:
    """Send one WAV take; returns the API's `result` object (schema_version 1.0)."""
    try:
        with open(wav_path, "rb") as f:
            r = requests.post(
                f"{EVAL_API_URL}/v1/evaluations",
                headers=_headers(),
                files={"file": ("take.wav", f, "audio/wav")},
                data={"score_id": score_id},
                timeout=TIMEOUT_SECONDS,
            )
    except requests.RequestException as exc:
        raise EvalError(f"Evaluation service unreachable at {EVAL_API_URL}: {exc}", 503, "EVAL_API_DOWN")
    if not r.ok:
        _raise_for(r)
    return r.json()["result"]
