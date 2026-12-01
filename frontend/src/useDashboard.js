import { useCallback, useEffect, useRef, useState } from "react";
import { getDashboard, getScores, uploadTake } from "./api";
import { useRecorder } from "./useRecorder";

// One hook for the whole results page.
//
//   const d = useDashboard()
//   d.dashboard?.note_accuracy.accuracy      // 91.4
//   d.dashboard?.tempo.curve                 // [{ beat, bar, bpm }, ...]
//   d.uploadFile(file, "auto", "ode_melody") // or d.toggleRecording()
//
// See backend/ARCHITECTURE.md for every field and which card it belongs to.
export function useDashboard(initialScoreId) {
  const [scores, setScores] = useState([]);
  const [scoreId, setScoreId] = useState(initialScoreId ?? null);
  const [dashboard, setDashboard] = useState(null);
  const [lastUpload, setLastUpload] = useState(null); // { upload, takes } from the latest upload
  const [status, setStatus] = useState("loading");   // loading | idle | recording | analyzing | error
  const [error, setError] = useState("");
  const busy = useRef(false);                         // true while an upload is being analyzed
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
    if (!scoreId || busy.current) return;
    setStatus("loading");
    try {
      const data = await getDashboard(scoreId, takeId);
      if (busy.current) return;   // an upload started meanwhile; its result wins
      setDashboard(data);
      setStatus("idle");
    } catch (e) {
      if (!busy.current) fail(e);
    }
  }, [scoreId]);

  useEffect(() => { refresh(); }, [refresh]);

  async function send(blob, filename, mode, sid) {
    busy.current = true;
    setStatus("analyzing");
    setError("");
    try {
      const res = await uploadTake(sid, blob, filename, mode);
      setLastUpload({ upload: res.upload, takes: res.takes });
      setDashboard(res.dashboard);
      setStatus("idle");
    } catch (e) {
      fail(e);
    } finally {
      busy.current = false;
    }
  }

  // mode: "take" for one attempt, "session" to record a whole practice session
  async function toggleRecording(mode = "auto", sid = scoreId) {
    if (recorder.recording) {
      const { blob, filename } = await recorder.stop();
      if (sid !== scoreId) setScoreId(sid);
      send(blob, filename, mode, sid);
    } else {
      try {
        await recorder.start();
        setStatus("recording");
      } catch {
        fail(new Error("Microphone access was blocked."));
      }
    }
  }

  // uploadFile(file)                       -> current piece
  // uploadFile(file, "auto", "ode_melody") -> switch to that piece and upload
  function uploadFile(file, mode = "auto", sid = scoreId) {
    if (!file || !sid) return;
    if (sid !== scoreId) setScoreId(sid);
    send(file, file.name, mode, sid);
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
