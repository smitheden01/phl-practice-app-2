"""
app.py -- the app's backend. Sits between the frontend and the evaluation API:

    frontend  ->  this Flask app (:5000)  ->  evaluation API (:8000, api.py)

The evaluation API grades one recording against one score. This app adds what
the dashboard needs on top: tempo curve, rushing/dragging, rhythm, active
playing, practice history and session-to-session comparisons.

Run:  python app.py          (the evaluation API must be running too)
"""
import os
import tempfile

from flask import Flask, jsonify, request
from flask_cors import CORS

from analytics import dashboard, eval_client, ingest, store
from analytics.eval_client import EvalError

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 200 * 1024 * 1024   # long practice recordings
CORS(app)


def error(status, code, message):
    return jsonify({"error": {"code": code, "message": message}}), status


@app.errorhandler(EvalError)
def handle_eval_error(exc):
    return error(exc.status, exc.code, str(exc))


@app.errorhandler(413)
def too_large(_):
    return error(413, "FILE_TOO_LARGE", "Recording is larger than 200 MB.")


@app.get("/api/health")
def health():
    return jsonify({"status": "ok", "evaluation_api": eval_client.health()})


@app.get("/api/scores")
def scores():
    return jsonify({"scores": eval_client.list_scores()})


@app.post("/api/takes")
def create_take():
    """Upload a recording.

    form fields:
      file      -- any audio the browser or a phone produces (webm, m4a, mp3, wav, ...)
      score_id  -- e.g. "ode_melody" (see GET /api/scores)
      mode      -- "take" (one attempt), "session" (a long practice recording to split
                   into attempts) or "auto" (default: decide from length and pauses)
    """
    f = request.files.get("file")
    score_id = request.form.get("score_id")
    mode = request.form.get("mode", "auto")
    if not f or not score_id:
        return error(400, "MISSING_FIELDS", "Send 'file' and 'score_id'.")
    if mode not in ("auto", "take", "session"):
        return error(400, "BAD_MODE", "mode must be auto, take or session.")

    suffix = os.path.splitext(f.filename or "")[1] or ".webm"
    with tempfile.NamedTemporaryFile(suffix=suffix) as tmp:
        f.save(tmp.name)
        created = ingest.process(tmp.name, f.filename or "recording", score_id, mode)

    with store.db() as conn:
        last_graded = next((t["id"] for t in reversed(created["takes"]) if t["kind"] != "unmatched"), None)
        created["dashboard"] = dashboard.build(conn, eval_client.get_score(score_id), last_graded)
    return jsonify(created)


@app.get("/api/dashboard/<score_id>")
def get_dashboard(score_id):
    """Everything the results page shows. ?take_id=N shows an older take."""
    meta = eval_client.get_score(score_id)
    if meta is None:
        return error(404, "UNKNOWN_SCORE", f"Unknown score_id '{score_id}'.")
    take_id = request.args.get("take_id", type=int)
    with store.db() as conn:
        data = dashboard.build(conn, meta, take_id)
    if data is None:
        return error(404, "NO_TAKES", "No recordings for this piece yet.")
    return jsonify(data)


@app.get("/api/takes")
def list_takes():
    score_id = request.args.get("score_id")
    if not score_id:
        return error(400, "MISSING_FIELDS", "Pass ?score_id=...")
    with store.db() as conn:
        takes = store.takes_for_score(conn, score_id)
    return jsonify({"takes": [{k: v for k, v in t.items() if k != "summary"} for t in takes]})


@app.delete("/api/history/<score_id>")
def clear_history(score_id):
    """Wipe saved practice for one piece (handy before a demo)."""
    with store.db() as conn:
        store.delete_score_history(conn, score_id)
    return jsonify({"status": "deleted"})


if __name__ == "__main__":
    app.run(debug=True, port=int(os.getenv("PORT", "5000")))
