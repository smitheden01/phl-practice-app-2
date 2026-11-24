import { useCallback, useEffect, useState } from "react";
import { getDashboard, getScores, uploadTake } from "./api";
import { useRecorder } from "./useRecorder";

// One hook for the whole results page.
//
//   const d = useDashboard()
//   d.dashboard?.note_accuracy.accuracy      // 91.4
//   d.dashboard?.tempo.curve                 // [{ beat, bar, bpm }, ...]
//   d.uploadFile(file)                       // or d.toggleRecording()
//
// See backend/ARCHITECTURE.md for every field and which card it belongs to.
export function useDashboard(initialScoreId) {
  const [scores, setScores] = useState([]);
  const [scoreId, setScoreId] = useState(initialScoreId ?? null);
  const [dashboard, setDashboard] = useState(null);
  const [lastUpload, setLastUpload] = useState(null); // { upload, takes } from the latest upload
  const [status, setStatus] = useState("loading");   // loading | idle | recording | analyzing | error
  const [error, setError] = useState("");
  const recorder = useRecorder();

  const fail = (e) => { setStatus("error"); setError(e.message ?? String(e)); };

  useEffect(() => {
    getScores()
      .then((list) => {
        setScores(list);
        setScoreId((current) => current ?? list[0]?.score_id ?? null);
      })
      .catch(fail);
  }, []);

  const refresh = useCallback(async (takeId) => {
    if (!scoreId) return;
    setStatus("loading");
    try {
      setDashboard(await getDashboard(scoreId, takeId));
      setStatus("idle");
    } catch (e) {
      fail(e);
    }
  }, [scoreId]);

  useEffect(() => { refresh(); }, [refresh]);

  async function send(blob, filename, mode) {
    setStatus("analyzing");
    setError("");
    try {
      const res = await uploadTake(scoreId, blob, filename, mode);
      setLastUpload({ upload: res.upload, takes: res.takes });
      setDashboard(res.dashboard);
      setStatus("idle");
    } catch (e) {
      fail(e);
    }
  }

  // mode: "take" for one attempt, "session" to record a whole practice session
  async function toggleRecording(mode = "auto") {
    if (recorder.recording) {
      const { blob, filename } = await recorder.stop();
      send(blob, filename, mode);
    } else {
      try {
        await recorder.start();
        setStatus("recording");
      } catch {
        fail(new Error("Microphone access was blocked."));
      }
    }
  }

  function uploadFile(file, mode = "auto") {
    if (file) send(file, file.name, mode);
  }

  return {
    scores,
    score: scores.find((s) => s.score_id === scoreId) ?? null,
    scoreId,
    selectScore: setScoreId,
    dashboard,        // null until the piece has at least one recording
    lastUpload,
    status,
    error,
    recording: recorder.recording,
    toggleRecording,
    uploadFile,
    showTake: refresh, // showTake(takeId) to look at an older take
  };
}
