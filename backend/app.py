"""
app.py -- the app's backend. Sits between the frontend and the evaluation API:

    frontend  ->  this Flask app (:5000)  ->  evaluation API (:8000, api.py)

The evaluation API grades one recording against one score. This app adds what
the dashboard needs on top: tempo curve, rushing/dragging, rhythm, active
playing, practice history and session-to-session comparisons. Each participant
has an account, and only ever sees their own history.

Run:  python app.py          (the evaluation API must be running too)
"""
import os
import sqlite3
import tempfile
from functools import wraps

from flask import Flask, g, jsonify, request, send_from_directory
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


# ---------- accounts ----------

def require_user(view):
    """Only signed-in users; puts the user in g.user. Send 'Authorization: Bearer <token>'."""
    @wraps(view)
    def wrapped(*args, **kwargs):
        header = request.headers.get("Authorization", "")
        token = header[7:].strip() if header.lower().startswith("bearer ") else ""
        user = None
        if token:
            with store.db() as conn:
                user = store.user_for_token(conn, token)
        if not user:
            return error(401, "NOT_SIGNED_IN", "Please sign in.")
        g.user, g.token = user, token
        return view(*args, **kwargs)
    return wrapped


def _credentials():
    body = request.get_json(silent=True) or {}
    return str(body.get("username", "")).strip(), str(body.get("password", ""))


@app.post("/api/auth/signup")
def signup():
    username, password = _credentials()
    if not username or not password:
        return error(400, "MISSING_FIELDS", "Enter a username and a password.")
    with store.db() as conn:
        try:
            user = store.create_user(conn, username, password)
        except sqlite3.IntegrityError:
            return error(409, "USERNAME_TAKEN", "That username is already taken.")
        token = store.issue_token(conn, user["id"])
    return jsonify({"token": token, "user": user}), 201


@app.post("/api/auth/login")
def login():
    username, password = _credentials()
    with store.db() as conn:
        user = store.check_login(conn, username, password)
        if not user:
            return error(401, "BAD_LOGIN", "Wrong username or password.")
        token = store.issue_token(conn, user["id"])
    return jsonify({"token": token, "user": user})


@app.post("/api/auth/logout")
@require_user
def logout():
    with store.db() as conn:
        store.revoke_token(conn, g.token)
    return jsonify({"status": "signed_out"})


@app.get("/api/auth/me")
@require_user
def me():
    return jsonify({"user": {"id": g.user["id"], "username": g.user["username"]}})


# ---------- practice ----------

@app.get("/api/health")
def health():
    return jsonify({"status": "ok", "evaluation_api": eval_client.health()})


@app.get("/api/scores")
def scores():
    return jsonify({"scores": eval_client.list_scores()})


@app.post("/api/takes")
@require_user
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
        created = ingest.process(g.user["id"], tmp.name, f.filename or "recording", score_id, mode)

    with store.db() as conn:
        last_graded = next((t["id"] for t in reversed(created["takes"]) if t["kind"] != "unmatched"), None)
        created["dashboard"] = dashboard.build(conn, g.user["id"], eval_client.get_score(score_id), last_graded)
    return jsonify(created)


@app.get("/api/dashboard/<score_id>")
@require_user
def get_dashboard(score_id):
    """Everything the results page shows. ?take_id=N shows an older take."""
    meta = eval_client.get_score(score_id)
    if meta is None:
        return error(404, "UNKNOWN_SCORE", f"Unknown score_id '{score_id}'.")
    take_id = request.args.get("take_id", type=int)
    with store.db() as conn:
        data = dashboard.build(conn, g.user["id"], meta, take_id)
    if data is None:
        return error(404, "NO_TAKES", "No recordings for this piece yet.")
    return jsonify(data)


@app.get("/api/takes")
@require_user
def list_takes():
    score_id = request.args.get("score_id")
    if not score_id:
        return error(400, "MISSING_FIELDS", "Pass ?score_id=...")
    with store.db() as conn:
        takes = store.takes_for_score(conn, g.user["id"], score_id)
    return jsonify({"takes": [{k: v for k, v in t.items() if k != "summary"} for t in takes]})


@app.delete("/api/history/<score_id>")
@require_user
def clear_history(score_id):
    """Wipe your own saved practice for one piece."""
    with store.db() as conn:
        store.delete_score_history(conn, g.user["id"], score_id)
    return jsonify({"status": "deleted"})


# ---------- the website ----------
# After `npm run build` in frontend/, the built site is in frontend/dist and is
# served from here, so the whole app lives at one address (handy for ngrok).

FRONTEND_DIST = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend", "dist"))


@app.get("/", defaults={"path": ""})
@app.get("/<path:path>")
def website(path):
    if path.startswith("api/"):
        return error(404, "NOT_FOUND", "No such API route.")
    if path and os.path.isfile(os.path.join(FRONTEND_DIST, path)):
        return send_from_directory(FRONTEND_DIST, path)
    if os.path.isfile(os.path.join(FRONTEND_DIST, "index.html")):
        return send_from_directory(FRONTEND_DIST, "index.html")
    return "The website isn't built yet. Run: cd frontend && npm run build", 404


if __name__ == "__main__":
    # HOST=0.0.0.0 makes the server reachable from other computers (the pilot).
    # Debug mode lets anyone who can reach the server run code on it, so it is
    # only switched on when the server is private to this computer.
    # FLASK_DEBUG=0 when the app is public (start.sh sets it for the ngrok link).
    host = os.getenv("HOST", "127.0.0.1")
    debug = host in ("127.0.0.1", "localhost") and os.getenv("FLASK_DEBUG", "1") != "0"
    app.run(host=host, port=int(os.getenv("PORT", "5000")), debug=debug)
