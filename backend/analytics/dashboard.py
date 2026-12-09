"""
dashboard.py -- assemble everything the results dashboard shows, one key per
card, from the stored takes of one piece.
"""
from __future__ import annotations

import statistics

from . import store


def _mean(xs):
    xs = [x for x in xs if x is not None]
    return round(statistics.fmean(xs), 1) if xs else None


def _bar_text(a, b):
    return f"Measure {a}" if a == b else f"Measures {a}–{b}"


def _same_attempt(t, ref):
    return (t["kind"] == ref["kind"] and t["start_bar"] == ref["start_bar"] and t["end_bar"] == ref["end_bar"])


def _merge_bars(items):
    """Merge consecutive bars with the same label into ranges."""
    merged = []
    for it in sorted(items, key=lambda x: x["bar"]):
        last = merged[-1] if merged else None
        if last and last["label"] == it["label"] and it["bar"] == last["end_bar"] + 1:
            last["end_bar"] = it["bar"]
            last["wrong"] += it["wrong"]
            last["missing"] += it["missing"]
            last["extra"] += it.get("extra", 0)
            last["notes"] += it["notes"]
        else:
            merged.append({"label": it["label"], "start_bar": it["bar"], "end_bar": it["bar"],
                           "wrong": it["wrong"], "missing": it["missing"], "extra": it.get("extra", 0),
                           "notes": it["notes"]})
    return merged


def problem_areas(summary, limit=3):
    areas = []
    for r in (summary.get("tempo") or {}).get("regions", []):
        label = "Rushing" if r["type"] == "rushing" else "Dragging"
        direction = "up to" if r["type"] == "rushing" else "down to"
        areas.append({
            "type": "tempo", "label": label, "start_bar": r["start_bar"], "end_bar": r["end_bar"],
            "text": _bar_text(r["start_bar"], r["end_bar"]),
            "detail": f"{direction} {r['peak_bpm']:.0f} bpm ({r['vs_typical_pct']:+.0f}% vs your tempo)",
            "severity": round(min(1.0, abs(r["vs_typical_pct"]) / 25), 2),
        })

    pitch_bars = []
    for b in summary.get("bar_errors", []):
        kinds = [k for k in ("wrong", "missing", "extra") if b.get(k)]
        if kinds:
            label = {("wrong",): "Wrong notes", ("missing",): "Missed notes", ("extra",): "Extra notes"}.get(
                tuple(kinds), "Wrong & missed notes" if "extra" not in kinds else "Note mistakes")
            pitch_bars.append({**b, "extra": b.get("extra", 0), "label": label})
    for m in _merge_bars(pitch_bars):
        errors = m["wrong"] + m["missing"]
        parts = [f"{errors} of {m['notes']} notes"] if errors else []
        if m["extra"]:
            parts.append(f"{m['extra']} extra note{'s' if m['extra'] > 1 else ''}")
        areas.append({
            "type": "pitch", "label": m["label"], "start_bar": m["start_bar"], "end_bar": m["end_bar"],
            "text": _bar_text(m["start_bar"], m["end_bar"]),
            "detail": ", ".join(parts),
            "severity": round(min(1.0, (errors + m["extra"]) / m["notes"]), 2),
        })

    rhythm_bars = {}
    for n in (summary.get("rhythm") or {}).get("notes", []):
        rb = rhythm_bars.setdefault(n["bar"], {"off": 0, "all": 0})
        rb["all"] += 1
        rb["off"] += n["timing"] != "on_time"
    for bar, rb in sorted(rhythm_bars.items()):
        if rb["off"] >= 2 and rb["off"] / rb["all"] > 0.4:
            areas.append({
                "type": "rhythm", "label": "Uneven rhythm", "start_bar": bar, "end_bar": bar,
                "text": _bar_text(bar, bar), "detail": f"{rb['off']} of {rb['all']} notes early or late",
                "severity": round(0.8 * rb["off"] / rb["all"], 2),
            })

    areas.sort(key=lambda a: -a["severity"])
    for i, a in enumerate(areas[:limit], 1):
        a["rank"] = i
    return areas[:limit]


def _session_stats(takes):
    """Average a session's takes; prefer run-throughs when there are any."""
    pool = [t for t in takes if t["kind"] == "run_through"] or [t for t in takes if t["kind"] == "passage"]
    per_bar_bpm, per_bar_err = {}, {}
    for t in pool:
        s = t["summary"]
        for b in (s.get("tempo") or {}).get("bars", []):
            if b["bpm"] is not None:
                per_bar_bpm.setdefault(b["bar"], []).append(b["bpm"])
        for b in s.get("bar_errors", []):
            e = per_bar_err.setdefault(b["bar"], [0, 0])
            e[0] += b["wrong"] + b["missing"]
            e[1] += b["notes"]
    return {
        "takes": len(pool),
        "accuracy": _mean(t["accuracy"] for t in pool),
        "stability": _mean(t["stability"] for t in pool),
        "average_bpm": _mean(t["avg_bpm"] for t in pool),
        "on_time_pct": _mean(t["on_time_pct"] for t in pool),
        "bar_bpm": {bar: round(statistics.median(v), 1) for bar, v in per_bar_bpm.items()},
        "bar_error_rate": {bar: e[0] / e[1] for bar, e in per_bar_err.items() if e[1]},
    }


def _pct_change(new, old):
    if new is None or old in (None, 0):
        return None
    return round((new - old) / abs(old) * 100, 1)


def compare_sessions(this_takes, last_takes, total_bars):
    this, last = _session_stats(this_takes), _session_stats(last_takes)
    if not this["takes"] or not last["takes"]:
        return None

    bars = [{"bar": b, "last_bpm": last["bar_bpm"].get(b), "this_bpm": this["bar_bpm"].get(b)}
            for b in range(1, total_bars + 1)]

    stability_change = _pct_change(this["stability"], last["stability"])
    if stability_change is None:
        tempo_text = "Not enough data"
    elif stability_change > 2:
        tempo_text = "More steady"
    elif stability_change < -2:
        tempo_text = "Less steady"
    else:
        tempo_text = "About as steady"

    last_err = None if last["accuracy"] is None else 100 - last["accuracy"]
    this_err = None if this["accuracy"] is None else 100 - this["accuracy"]
    if last_err and this_err is not None:
        pitch_improvement = round((last_err - this_err) / last_err * 100, 1)   # % fewer errors
    else:
        pitch_improvement = None

    improved = []
    for bar in range(1, total_bars + 1):
        old, new = last["bar_error_rate"].get(bar), this["bar_error_rate"].get(bar)
        if old is not None and new is not None and old - new >= 0.15:
            improved.append(bar)
    ranges = []
    for b in improved:
        if ranges and b == ranges[-1][1] + 1:
            ranges[-1][1] = b
        else:
            ranges.append([b, b])

    return {
        "bars": bars,
        "last_session": {k: last[k] for k in ("takes", "accuracy", "stability", "average_bpm", "on_time_pct")},
        "this_session": {k: this[k] for k in ("takes", "accuracy", "stability", "average_bpm", "on_time_pct")},
        "tempo": {"stability_change_pct": stability_change, "text": tempo_text},
        "pitch": {
            "accuracy_change_points": (round(this["accuracy"] - last["accuracy"], 1)
                                       if this["accuracy"] is not None and last["accuracy"] is not None else None),
            "improvement_pct": pitch_improvement,
            "most_improved": [_bar_text(a, b) for a, b in ranges],
        },
    }


def active_playing(session, takes):
    passages: dict[tuple, int] = {}
    for t in takes:
        if t["kind"] == "passage":
            key = (t["start_bar"], t["end_bar"])
            passages[key] = passages.get(key, 0) + 1
    span_s = max(0.0, session["last_at"] - session["started_at"])
    return {
        "active_minutes": round(session["active_s"] / 60, 1),
        "recorded_minutes": round(session["recorded_s"] / 60, 1),
        "session_minutes": round(max(span_s, session["recorded_s"]) / 60, 1),
        "active_pct": round(100 * session["active_s"] / session["recorded_s"], 1) if session["recorded_s"] else None,
        "run_throughs": sum(t["kind"] == "run_through" for t in takes),
        "passage_repeats": sum(t["kind"] == "passage" for t in takes),
        "unmatched": sum(t["kind"] == "unmatched" for t in takes),
        "passages": [{"text": _bar_text(a, b), "start_bar": a, "end_bar": b, "count": c}
                     for (a, b), c in sorted(passages.items(), key=lambda kv: -kv[1])],
        "started_at": store.iso(session["started_at"]),
    }


def build(conn, user_id: int, score_meta: dict, take_id: int | None = None) -> dict | None:
    score_id = score_meta["score_id"]
    takes = store.takes_for_score(conn, user_id, score_id)
    graded = [t for t in takes if t["kind"] != "unmatched"]
    if not graded:
        return None
    current = next((t for t in graded if t["id"] == take_id), None) if take_id else graded[-1]
    if current is None:
        return None
    s = current["summary"]
    earlier = [t for t in graded if t["id"] < current["id"]]

    comparable = [t for t in earlier if _same_attempt(t, current)]
    prev, baseline = (comparable[-1] if comparable else None), (comparable[0] if comparable else None)

    def delta(field, ref):
        return round(current[field] - ref[field], 1) if ref and ref[field] is not None and current[field] is not None else None

    sessions = store.sessions_for_score(conn, user_id, score_id)
    by_session: dict[int, list] = {}
    for t in takes:
        by_session.setdefault(t["session_id"], []).append(t)
    session = next(x for x in sessions if x["id"] == current["session_id"])
    prev_sessions = [x for x in sessions if x["started_at"] < session["started_at"] and by_session.get(x["id"])]

    tempo = s.get("tempo")
    return {
        "score": score_meta,
        "take": {
            "id": current["id"], "created_at": current["created_at"], "kind": current["kind"],
            "bars": _bar_text(current["start_bar"], current["end_bar"]),
            "start_bar": current["start_bar"], "end_bar": current["end_bar"],
            "total_bars": s["total_bars"],
            "beats_per_bar": s["beats_per_bar"],
        },
        "note_accuracy": {
            **s["pitch"],
            "vs_last": delta("accuracy", prev),
            "vs_baseline": delta("accuracy", baseline),
        },
        "tempo": tempo and {
            **tempo,
            "stability_vs_baseline": delta("stability", baseline),
        },
        "rhythm": s.get("rhythm"),
        "problem_areas": problem_areas(s),
        "sheet": {
            "highlight": [{"type": a["type"], "start_bar": a["start_bar"], "end_bar": a["end_bar"]}
                          for a in problem_areas(s, limit=10)],
            "events": s["events"],
        },
        "active_playing": active_playing(session, by_session.get(session["id"], [])),
        "comparison": (compare_sessions(by_session[session["id"]], by_session[prev_sessions[-1]["id"]], s["total_bars"])
                       if prev_sessions else None),
        "history": [{
            "session_id": x["id"], "started_at": store.iso(x["started_at"]),
            **{k: v for k, v in _session_stats(by_session.get(x["id"], [])).items()
               if k in ("takes", "accuracy", "stability", "average_bpm", "on_time_pct")},
            "active_minutes": round(x["active_s"] / 60, 1),
        } for x in sessions if by_session.get(x["id"])],
    }
