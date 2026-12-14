
from __future__ import annotations

import statistics

DRIFT_THRESHOLD = 0.10
ON_TIME_BEAT_FRACTION = 0.15
ON_TIME_MIN_SECONDS = 0.05


def _fit(points):
  
    n = len(points)
    if n < 2:
        return None
    mean_b = sum(b for b, _ in points) / n
    mean_t = sum(t for _, t in points) / n
    sbb = sum((b - mean_b) ** 2 for b, _ in points)
    if sbb == 0:
        return None
    s = sum((b - mean_b) * (t - mean_t) for b, t in points) / sbb
    return mean_t - s * mean_b, s


def anchors(events):
   
    by_beat: dict[float, list[float]] = {}
    for e in events:
        if e.get("status") == "missing" or e.get("start_seconds") is None:
            continue
        by_beat.setdefault(float(e["start_beat"]), []).append(float(e["start_seconds"]))
    points = sorted((b, statistics.median(ts)) for b, ts in by_beat.items())
    clean = []
    for b, t in points:
        if clean and t <= clean[-1][1]:
            continue
        clean.append((b, t))
    return clean


def _window(points, center, half, exclude_center=False):
    return [p for p in points
            if abs(p[0] - center) <= half + 1e-9 and not (exclude_center and p[0] == center)]


def _local_fit(points, center, beats_per_bar, exclude_center=False, min_points=3, both_sides=False):
    for half in (beats_per_bar / 2, beats_per_bar):
        win = _window(points, center, half, exclude_center)
        if both_sides and not (any(b < center for b, _ in win) and any(b > center for b, _ in win)):
            continue
        if len(win) >= min_points:
            fit = _fit(win)
            if fit and fit[1] > 0:
                return fit
    return None


def _bar_of(beat, beats_per_bar):
    return int(beat // beats_per_bar) + 1


def _regions(bars, kind):
    regions, current = [], None
    for b in bars:
        if b["status"] == kind:
            if current and b["bar"] == current["end_bar"] + 1:
                current["end_bar"] = b["bar"]
                current["bpms"].append(b["bpm"])
            else:
                current = {"type": kind, "start_bar": b["bar"], "end_bar": b["bar"], "bpms": [b["bpm"]]}
                regions.append(current)
        else:
            current = None
    for r in regions:
        bpms = r.pop("bpms")
        r["peak_bpm"] = round(max(bpms) if kind == "rushing" else min(bpms), 1)
    return regions


def analyze_tempo(events, beats_per_bar=4, target_bpm=None):
    points = anchors(events)
    if len(points) < 3:
        return None

    curve = []
    for beat, t in points:
        fit = _local_fit(points, beat, beats_per_bar)
        if fit:
            curve.append({"beat": beat, "bar": _bar_of(beat, beats_per_bar),
                          "time_seconds": round(t, 3), "bpm": round(60.0 / fit[1], 1)})
    if not curve:
        return None
    bpms = [c["bpm"] for c in curve]
    typical = statistics.median(bpms)

    last_bar = _bar_of(points[-1][0], beats_per_bar)
    bars = []
    for bar in range(1, last_bar + 1):
        start, end = (bar - 1) * beats_per_bar, bar * beats_per_bar
        in_bar = [p for p in points if start - 1e-9 <= p[0] <= end + 1e-9]
        enough = len(in_bar) >= 3 and in_bar[-1][0] - in_bar[0][0] >= beats_per_bar / 2
        fit = _fit(in_bar) if enough else None
        if not fit or fit[1] <= 0:
            bars.append({"bar": bar, "bpm": None, "status": "no_data"})
            continue
        bpm = 60.0 / fit[1]
        if bpm > typical * (1 + DRIFT_THRESHOLD):
            status = "rushing"
        elif bpm < typical * (1 - DRIFT_THRESHOLD):
            status = "dragging"
        else:
            status = "steady"
        bars.append({"bar": bar, "bpm": round(bpm, 1), "status": status,
                     "vs_typical_pct": round((bpm / typical - 1) * 100, 1)})

    regions = _regions(bars, "rushing") + _regions(bars, "dragging")
    for r in regions:
        r["vs_typical_pct"] = round((r["peak_bpm"] / typical - 1) * 100, 1)
    regions.sort(key=lambda r: -abs(r["vs_typical_pct"]))

    mean = statistics.fmean(bpms)
    cv = statistics.pstdev(bpms) / mean if len(bpms) > 1 else 0.0
    
    stability = round(max(0.0, min(100.0, 100 * (1 - 2.5 * cv))))

    if regions and regions[0]["type"] == "rushing":
        summary = f"Rushing, up to {regions[0]['peak_bpm']:.0f} bpm"
    elif regions:
        summary = f"Dragging, down to {regions[0]['peak_bpm']:.0f} bpm"
    elif stability >= 85:
        summary = "Steady tempo"
    else:
        summary = f"Uneven tempo, {min(bpms):.0f}–{max(bpms):.0f} bpm"

    out = {
        "average_bpm": round(typical, 1),
        "min_bpm": round(min(bpms), 1),
        "max_bpm": round(max(bpms), 1),
        "stability": stability,
        "summary": summary,
        "curve": curve,
        "bars": bars,
        "regions": regions,
        "target_bpm": target_bpm,
        "vs_target_pct": round((typical / target_bpm - 1) * 100, 1) if target_bpm else None,
    }
    return out


def analyze_rhythm(events, beats_per_bar=4):
   
    points = anchors(events)
    timing_by_beat = {}
    for beat, t in points:
        fit = _local_fit(points, beat, beats_per_bar, exclude_center=True, min_points=2, both_sides=True)
        if not fit:
            continue
        a, spb = fit
        deviation = t - (a + spb * beat)
        tolerance = max(ON_TIME_MIN_SECONDS, ON_TIME_BEAT_FRACTION * spb)
        if deviation < -tolerance:
            timing = "early"
        elif deviation > tolerance:
            timing = "late"
        else:
            timing = "on_time"
        timing_by_beat[beat] = {"timing": timing, "offset_ms": round(deviation * 1000),
                                "offset_beats": round(deviation / spb, 2)}

    notes = []
    for e in events:
        info = timing_by_beat.get(float(e["start_beat"]))
        if info and e.get("status") != "missing":
            notes.append({"note_id": e["note_id"], "bar": e["bar"], "beat": e["start_beat"], **info})

    if not notes:
        return None
    on_time = sum(n["timing"] == "on_time" for n in notes)
    return {
        "on_time_pct": round(100 * on_time / len(notes), 1),
        "early": sum(n["timing"] == "early" for n in notes),
        "late": sum(n["timing"] == "late" for n in notes),
        "notes": notes,
    }
