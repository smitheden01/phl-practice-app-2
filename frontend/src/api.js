// Talks to the app's Flask backend (backend/app.py).
// While developing (npm run dev) that's http://127.0.0.1:5000. In the built site
// the backend serves the page itself, so requests go to the same address.
// Override with VITE_API_URL in frontend/.env if the backend lives elsewhere.
const API = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://127.0.0.1:5000" : "");

// The sign-in token is kept in the browser so people stay signed in between visits.
const TOKEN_KEY = "practice_token";
let token = null;
try { token = localStorage.getItem(TOKEN_KEY); } catch { /* storage blocked: stay signed in for this tab only */ }

export function getToken() {
  return token;
}

function setToken(next) {
  token = next;
  try {
    if (next) localStorage.setItem(TOKEN_KEY, next);
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* ignore */ }
}

async function request(path, options = {}) {
  const headers = { ...(options.headers ?? {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && data.error?.code === "NOT_SIGNED_IN" && token) {
    // token expired or was revoked: tell the app to show the sign-in page
    setToken(null);
    window.dispatchEvent(new Event("practice:signed-out"));
  }
  if (!res.ok) {
    const err = new Error(data.error?.message ?? `Request failed (${res.status})`);
    err.code = data.error?.code;
    err.status = res.status;
    throw err;
  }
  return data;
}

// ---------- accounts ----------

async function sendCredentials(path, username, password) {
  const data = await request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  setToken(data.token);
  return data.user;
}

export const signup = (username, password) => sendCredentials("/api/auth/signup", username, password);
export const login = (username, password) => sendCredentials("/api/auth/login", username, password);

export async function logout() {
  try {
    await request("/api/auth/logout", { method: "POST" });
  } finally {
    setToken(null);
  }
}

export async function currentUser() {
  return (await request("/api/auth/me")).user;
}

// ---------- practice ----------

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
