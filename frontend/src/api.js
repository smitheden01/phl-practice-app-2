// Talks to the app's Flask backend (backend/app.py).
// Override the address with VITE_API_URL in frontend/.env if it moves.
const API = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:5000";

async function request(path, options) {
  const res = await fetch(`${API}${path}`, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error?.message ?? `Request failed (${res.status})`);
    err.code = data.error?.code;
    err.status = res.status;
    throw err;
  }
  return data;
}

// [{ score_id, title, composer, section, reference_bpm, time_signature, difficulty, ... }]
export async function getScores() {
  return (await request("/api/scores")).scores;
}

// Everything the results page shows. Returns null if the piece has no recordings yet.
export async function getDashboard(scoreId, takeId) {
  try {
    const q = takeId ? `?take_id=${takeId}` : "";
    return await request(`/api/dashboard/${scoreId}${q}`);
  } catch (e) {
    if (e.code === "NO_TAKES") return null;
    throw e;
  }
}

// mode: "take" (one attempt), "session" (a long practice recording), or "auto"
// Returns { upload, takes, dashboard }
export async function uploadTake(scoreId, blob, filename = "take.webm", mode = "auto") {
  const form = new FormData();
  form.append("file", blob, filename);
  form.append("score_id", scoreId);
  form.append("mode", mode);
  return request("/api/takes", { method: "POST", body: form });
}

export async function listTakes(scoreId) {
  return (await request(`/api/takes?score_id=${scoreId}`)).takes;
}

export async function clearHistory(scoreId) {
  return request(`/api/history/${scoreId}`, { method: "DELETE" });
}

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

// 60 -> "C4"
export function midiToName(midi) {
  if (midi == null) return "—";
  return NAMES[midi % 12] + (Math.floor(midi / 12) - 1);
}
