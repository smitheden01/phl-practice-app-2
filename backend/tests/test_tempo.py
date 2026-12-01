"""Run with:  python -m pytest tests  (from backend/)"""
from analytics.tempo import analyze_rhythm, analyze_tempo
from analytics.takes import classify


def events_from_times(times, beats=None):
    beats = beats if beats is not None else list(range(len(times)))
    return [{"note_id": f"RH{i+1}", "bar": int(b // 4) + 1, "start_beat": float(b), "status": "ok",
             "start_seconds": t} for i, (b, t) in enumerate(zip(beats, times))]


def steady(n=16, bpm=120, start=1.0):
    return [start + i * 60 / bpm for i in range(n)]


def test_steady_tempo_is_measured_and_stable():
    t = analyze_tempo(events_from_times(steady(bpm=100)), 4, target_bpm=120)
    assert abs(t["average_bpm"] - 100) < 0.5
    assert t["stability"] == 100
    assert t["regions"] == []
    assert t["summary"] == "Steady tempo"
    assert t["vs_target_pct"] < -15


def test_rushing_bar_is_found():
    # 4 bars at 100 bpm, but bar 3 played at 125 bpm
    times, t = [], 1.0
    for beat in range(17):
        times.append(t)
        t += 60 / (125 if 8 <= beat < 12 else 100)
    tempo = analyze_tempo(events_from_times(times), 4)
    statuses = {b["bar"]: b["status"] for b in tempo["bars"]}
    assert statuses[3] == "rushing", statuses
    assert statuses[1] == "steady" and statuses[2] == "steady"
    assert tempo["regions"][0]["type"] == "rushing" and tempo["regions"][0]["start_bar"] == 3
    assert tempo["summary"].startswith("Rushing")


def test_dragging_bar_is_found():
    times, t = [], 1.0
    for beat in range(17):
        times.append(t)
        t += 60 / (80 if 4 <= beat < 8 else 100)
    tempo = analyze_tempo(events_from_times(times), 4)
    assert {b["bar"]: b["status"] for b in tempo["bars"]}[2] == "dragging"


def test_single_late_note_is_flagged_but_tempo_stays_steady():
    times = steady(bpm=120)
    times[6] += 0.12          # one hesitation, 0.12 s late (beat = 0.5 s)
    rhythm = analyze_rhythm(events_from_times(times), 4)
    by_id = {n["note_id"]: n for n in rhythm["notes"]}
    assert by_id["RH7"]["timing"] == "late"
    assert by_id["RH3"]["timing"] == "on_time"
    assert rhythm["on_time_pct"] > 80


def test_missing_notes_are_ignored_for_timing():
    ev = events_from_times(steady(bpm=120))
    ev[5]["status"], ev[5]["start_seconds"] = "missing", None
    assert abs(analyze_tempo(ev, 4)["average_bpm"] - 120) < 0.5


def test_classify_passage_vs_run_through():
    full = events_from_times(steady())
    assert classify(full, 4)["kind"] == "run_through"
    partial = events_from_times(steady())
    for e in partial[8:]:
        e["status"] = "missing"
    partial[14]["status"] = "ok"      # a stray false match far away is ignored
    c = classify(partial, 4)
    assert c["kind"] == "passage" and (c["start_bar"], c["end_bar"]) == (1, 2)


def test_bar_with_too_few_notes_is_not_judged():
    # only beats 0-5 played: bar 2 has just two notes (beats 4, 5)
    tempo = analyze_tempo(events_from_times(steady(n=6)), 4)
    bar2 = next(b for b in tempo["bars"] if b["bar"] == 2)
    assert bar2["status"] == "no_data"


def test_lopsided_beats_are_caught_by_rhythm():
    times, t = [], 1.0
    for i in range(16):
        times.append(t)
        t += 0.3 if i % 2 else 0.7    # long-short pairs, ~20% of a beat off
    rhythm = analyze_rhythm(events_from_times(times), 4)
    assert rhythm["on_time_pct"] < 50
