import { useRef, useState } from "react";

// Records from the microphone and hands back an audio Blob when stopped.
export function useRecorder() {
  const [recording, setRecording] = useState(false);
  const recRef = useRef(null);
  const chunks = useRef([]);

  async function start() {
    // Turn off the browser's voice-call processing: it is tuned for speech
    // and muddies piano notes.
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    const rec = new MediaRecorder(stream);
    chunks.current = [];
    rec.ondataavailable = (e) => {
      if (e.data.size) chunks.current.push(e.data);
    };
    rec.start();
    recRef.current = rec;
    setRecording(true);
  }

  function stop() {
    return new Promise((resolve) => {
      const rec = recRef.current;
      rec.onstop = () => {
        rec.stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        const type = rec.mimeType || "audio/webm";
        const ext = type.includes("mp4") ? "mp4" : "webm"; // Safari records mp4
        resolve({ blob: new Blob(chunks.current, { type }), filename: `take.${ext}` });
      };
      rec.stop();
    });
  }

  return { recording, start, stop };
}
