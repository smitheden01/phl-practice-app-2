import { useEffect, useState } from "react";
import { getLessons, analyzeTake, saveProgress, midiToName } from "./api";
import { useRecorder } from "./useRecorder";

// Everything the UI needs to record a take, send it to the backend and read
// the results. Has no markup, so any component can use it:
//
//   const a = useAnalysis();
//   a.stats?.accuracy   // e.g. 91.4
//
export function useAnalysis() {
  const [lessons, setLessons] = useState([]);
  const [lessonId, setLessonId] = useState(null);
  const [status, setStatus] = useState("idle"); // idle | recording | analyzing | error
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const recorder = useRecorder();

  useEffect(() => {
    getLessons()
      .then((list) => {
        setLessons(list);
        setLessonId(list[0]?.id ?? null);
      })
      .catch((e) => fail(e.message));
  }, []);

  const lesson = lessons.find((l) => l.id === lessonId) ?? null;

  function fail(message) {
    setStatus("error");
    setError(message);
  }

  async function analyze(blob, filename) {
    setStatus("analyzing");
    setError("");
    try {
      const data = await analyzeTake(lessonId, blob, filename);
      setResult(data);
      setStatus("idle");
      saveProgress(lessonId, data.accuracy).catch(() => {});
    } catch (e) {
      fail(e.message);
    }
  }

  async function toggleRecording() {
    if (recorder.recording) {
      const { blob, filename } = await recorder.stop();
      analyze(blob, filename);
    } else {
      setResult(null);
      try {
        await recorder.start();
        setStatus("recording");
      } catch {
        fail("Microphone access was blocked.");
      }
    }
  }

  function uploadFile(file) {
    if (file) analyze(file, file.name);
  }

  function selectLesson(id) {
    setLessonId(Number(id));
    setResult(null);
  }

  // ---- numbers ready to display ----
  let stats = null;
  if (result) {
    const notes = result.notes;
    const total = notes.length;
    const count = (label) => notes.filter((n) => n.label === label).length;
    const expected = (id) => lesson?.notes?.find((n) => n.id === id)?.pitch;
    stats = {
      accuracy: result.accuracy * 100,                      // 0–100
      correct: count("correct"),
      total,
      wrongPct: total ? (100 * count("wrong_pitch")) / total : 0,
      missedPct: total ? (100 * count("missed")) / total : 0,
      // { curve: [{beat, measure, time_s, bpm}], median_bpm, max_bpm,
      //   stability (0–100), rushing: [measures], dragging: [measures] } or null
      tempo: result.tempo ?? null,
      errors: notes
        .filter((n) => n.label !== "correct")
        .map((n) => ({
          noteId: n.note_id,
          number: Number(n.note_id.replace(/\D/g, "")),
          type: n.label,                                   // "wrong_pitch" | "missed"
          expected: midiToName(expected(n.note_id)),        // e.g. "E4"
          played: midiToName(n.played_pitch),               // e.g. "D#4" or "—"
          timeSec: n.onset_time_s,
        })),
    };
  }

  return {
    lessons, lesson, selectLesson,
    status, error, recording: recorder.recording,
    toggleRecording, uploadFile,
    result, stats,
  };
}
