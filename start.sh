#!/usr/bin/env bash
# start.sh -- run the whole app and put it online with ngrok.
#
#   conda activate piano
#   ./start.sh
#
# Starts the evaluation model (v3), builds the website, starts the backend, then opens
# the ngrok tunnel and shows the public https://… link. Ctrl+C stops everything.
# Logs are in logs/.
set -euo pipefail

REPO="$(cd "$(dirname "$0")" && pwd)"
EVAL_DIR="${EVAL_DIR:-$HOME/Desktop/cadence-v3}"    # the other team's repo, branch shreema-hmm (stft_hmm_v3)
EVAL_PORT="${EVAL_PORT:-8001}"
APP_PORT="${APP_PORT:-5050}"   # not 5000: macOS AirPlay uses it
LOGS="$REPO/logs"
mkdir -p "$LOGS"

# Use the conda environment's Python even if pyenv is installed.
PY="python"
[ -n "${CONDA_PREFIX:-}" ] && PY="$CONDA_PREFIX/bin/python" && export PATH="$CONDA_PREFIX/bin:$PATH"

fail() { echo "✗ $*" >&2; exit 1; }

"$PY" -c 'import sys; sys.exit(sys.version_info < (3, 11))' || fail "Python 3.11+ needed. Run: conda activate piano"
command -v ffmpeg >/dev/null || fail "ffmpeg not found. Run: conda install -c conda-forge ffmpeg -y"
command -v npm >/dev/null    || fail "npm not found. Install Node.js from nodejs.org"
command -v ngrok >/dev/null  || fail "ngrok not found. Install it (brew install ngrok) and run: ngrok config add-authtoken <your token>"
[ -f "$EVAL_DIR/ui/server.py" ] || fail "v3 model not found in $EVAL_DIR. Clone it: git clone -b shreema-hmm https://github.com/thomaschin35/automatic-piano-evaluation-hmm.git $EVAL_DIR"

PIDS=()
cleanup() {
  echo; echo "Stopping…"
  for pid in "${PIDS[@]}"; do kill "$pid" 2>/dev/null || true; done
}
trap cleanup EXIT INT TERM

wait_for() {  # wait_for URL NAME LOGFILE
  for _ in $(seq 1 60); do
    curl -fs "$1" >/dev/null 2>&1 && { echo "✓ $2 is up"; return 0; }
    sleep 1
  done
  echo "✗ $2 didn't start. Last lines of $3:"; tail -n 20 "$3"; exit 1
}

echo "Building the website…"
(cd "$REPO/frontend" && npm install --silent && npm run build) > "$LOGS/build.log" 2>&1 \
  || { echo "✗ Website build failed:"; tail -n 20 "$LOGS/build.log"; exit 1; }
echo "✓ Website built"

echo "Starting the evaluation model (v3)…"
(cd "$EVAL_DIR" && exec "$PY" ui/server.py --port "$EVAL_PORT") > "$LOGS/eval_model.log" 2>&1 &
PIDS+=($!)
wait_for "http://127.0.0.1:$EVAL_PORT/api/pieces" "Evaluation model" "$LOGS/eval_model.log"

echo "Starting the backend…"
(cd "$REPO/backend" && EVAL_API_URL="http://127.0.0.1:$EVAL_PORT" FLASK_DEBUG=0 PORT="$APP_PORT" exec "$PY" app.py) > "$LOGS/backend.log" 2>&1 &
PIDS+=($!)
wait_for "http://127.0.0.1:$APP_PORT/api/health" "Backend" "$LOGS/backend.log"

echo
echo "Local:  http://localhost:$APP_PORT"
echo "Public: the https://… 'Forwarding' address ngrok shows below. Send that to participants."
echo "Keep this window open and the laptop awake (caffeinate runs while this is open). Ctrl+C stops everything."
echo
command -v caffeinate >/dev/null && { caffeinate -dims -w $$ & PIDS+=($!); }   # macOS: don't sleep while running
ngrok http "127.0.0.1:$APP_PORT"
