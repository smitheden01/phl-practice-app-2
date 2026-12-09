"""
takes.py -- turn one evaluation API result into a "take summary": what was
attempted (full run-through or a passage), pitch accuracy over what was
attempted, tempo, rhythm and per-bar errors.

Why "what was attempted" matters: the model always aligns the recording to the
WHOLE score. If the student only practised bars 1-2, bars 3-4 come back as
"missing" -- they weren't missed, they weren't attempted. So we find the
longest stretch of the score that was actually played and grade that.
"""
from __future__ import annotations

from .tempo import analyze_rhythm, analyze_tempo

RUN_THROUGH_COVERAGE = 0.8   # played >= 80% of the score in one stretch -> run-through
MIN_MATCHED_POSITIONS = 3    # fewer matched positions -> not this piece at all
GAP_TOLERANCE = 2            # up to 2 missed positions in a row still count as one stretch


def beats_per_bar(score_meta: dict | None) -> float:
    ts = (score_meta or {}).get("time_signature", "4/4")
    try:
        num, den = (int(x) for x in str(ts).split("/"))
        return num * 4 / den  # in quarter-note beats
    except ValueError:
        return 4.0


def classify(events, bpb):
    """Find the longest contiguous stretch of score positions that was played."""
    positions: dict[float, bool] = {}
    for e in events:
        b = float(e["start_beat"])
        positions[b] = positions.get(b, False) or e["status"] != "missing"
    beats = sorted(positions)
    if not beats:
        return {"kind": "unmatched"}

    best, start, last, gap = None, None, None, 0
    for i, b in enumerate(beats):
        if positions[b]:
            if start is None:
                start = i
            last, gap = i, 0
        elif start is not None:
            gap += 1
            if gap > GAP_TOLERANCE:
                if best is None or last - start > best[1] - best[0]:
                    best = (start, last)
                start, gap = None, 0
    if start is not None and (best is None or last - start > best[1] - best[0]):
        best = (start, last)

    matched = sum(positions.values())
    if best is None or matched < MIN_MATCHED_POSITIONS:
        return {"kind": "unmatched"}

    first_beat, last_beat = beats[best[0]], beats[best[1]]
    coverage = (best[1] - best[0] + 1) / len(beats)
    return {
        "kind": "run_through" if coverage >= RUN_THROUGH_COVERAGE else "passage",
        "coverage": round(coverage, 2),
        "start_beat": first_beat,
        "end_beat": last_beat,
        "start_bar": int(first_beat // bpb) + 1,
        "end_bar": int(last_beat // bpb) + 1,
    }


def summarize(result: dict, score_meta: dict | None) -> dict:
    bpb = beats_per_bar(score_meta)
    target = (score_meta or {}).get("reference_bpm") or result.get("reference_bpm")

    events = []
    for e in sorted(result["events"], key=lambda e: (e["start_beat"], e["note_id"])):
        events.append({**e, "bar": int(float(e["start_beat"]) // bpb) + 1})
    total_bars = max((e["bar"] for e in events), default=0)

    attempt = classify(events, bpb)
    if attempt["kind"] == "unmatched":
        window = []
    elif attempt["kind"] == "passage":
        window = [e for e in events if attempt["start_beat"] <= float(e["start_beat"]) <= attempt["end_beat"]]
    else:
        window = events

    n = len(window)
    correct = sum(e["status"] == "ok" for e in window)
    wrong = sum(e["status"] == "wrong" for e in window)
    missing = sum(e["status"] == "missing" for e in window)

    bar_errors = {}
    for e in window:
        be = bar_errors.setdefault(e["bar"], {"bar": e["bar"], "notes": 0, "wrong": 0, "missing": 0, "extra": 0})
        be["notes"] += 1
        if e["status"] in ("wrong", "missing"):
            be[e["status"]] += 1

    # extra notes: the model says which score note each one came after
    bar_of_note = {e["note_id"]: e["bar"] for e in window}
    for x in result.get("extras", []):
        bar = bar_of_note.get(x.get("after_note"))
        if bar in bar_errors:
            bar_errors[bar]["extra"] += 1

    tempo = analyze_tempo(window, bpb, target) if window else None
    rhythm = analyze_rhythm(window, bpb) if window else None
    timing_by_note = {r["note_id"]: r for r in (rhythm or {}).get("notes", [])}

    in_window = {e["note_id"] for e in window}
    note_events = [{
        "note_id": e["note_id"],
        "hand": e.get("hand"),
        "bar": e["bar"],
        "start_beat": e["start_beat"],
        "beats": e.get("beats"),
        "status": e["status"],                     # ok | wrong | missing
        "expected": e.get("expected", []),         # MIDI numbers
        "observed": e.get("observed", []),
        "start_seconds": e.get("start_seconds"),
        "timing": timing_by_note.get(e["note_id"], {}).get("timing"),   # on_time | early | late | None
        "offset_ms": timing_by_note.get(e["note_id"], {}).get("offset_ms"),
        "flags": e.get("flags", []),
        "attempted": e["note_id"] in in_window,
    } for e in events]

    return {
        "kind": attempt["kind"],                   # run_through | passage | unmatched
        "attempt": attempt,
        "total_bars": total_bars,
        "beats_per_bar": bpb,
        "pitch": {
            "accuracy": round(100 * correct / n, 1) if n else None,
            "correct": correct,
            "expected": n,
            "wrong": wrong,
            "missing": missing,
            "wrong_pct": round(100 * wrong / n, 1) if n else None,
            "missed_pct": round(100 * missing / n, 1) if n else None,
            # the API does not say where extra notes were, so this is per take
            "extra": result.get("pitch", {}).get("insertions", 0),
        },
        "tempo": tempo,
        "rhythm": rhythm,
        "bar_errors": sorted(bar_errors.values(), key=lambda b: b["bar"]),
        "events": note_events,
        "algorithm_version": result.get("algorithm_version"),
    }
