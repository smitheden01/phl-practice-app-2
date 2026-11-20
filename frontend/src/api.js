// Talks to the Flask backend in /backend.
// Override the address with VITE_API_URL in a .env file if the backend moves.
const API = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:5000";

export async function getLessons() {
  const res = await fetch(`${API}/api/lessons`);
  if (!res.ok) throw new Error(`Couldn't load lessons (${res.status})`);
  return res.json();
}

export async function analyzeTake(lessonId, blob, filename = "take.webm") {
  const form = new FormData();
  form.append("audio", blob, filename);
  const res = await fetch(`${API}/api/lessons/${lessonId}/analyze`, {
    method: "POST",
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Analysis failed (${res.status})`);
  return data;
}

export async function saveProgress(lessonId, accuracy) {
  await fetch(`${API}/api/progress`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lesson_id: lessonId, accuracy }),
  });
}

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

// 60 -> "C4"
export function midiToName(midi) {
  if (midi == null) return "—";
  return NAMES[midi % 12] + (Math.floor(midi / 12) - 1);
}
