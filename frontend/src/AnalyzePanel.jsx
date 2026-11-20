// Floating record/upload panel in the top-right corner of the page.
// Pass in the result of useAnalysis() so the page and the panel share the
// same data:
//   const analysis = useAnalysis()
//   <AnalyzePanel analysis={analysis} showResults={false} />
export default function AnalyzePanel({ analysis: a, showResults = true }) {
  const busy = a.status === "analyzing";

  return (
    <div className="fixed top-4 right-4 z-50 w-80 p-4 rounded-2xl bg-white shadow-lg text-left text-black font-['Instrument_Sans'] flex flex-col gap-3">
      <div className="font-bold text-lg">Analyze a take</div>

      <select
        className="h-9 px-2 rounded-lg border border-zinc-300"
        value={a.lesson?.id ?? ""}
        onChange={(e) => a.selectLesson(e.target.value)}
        disabled={busy || a.recording}
      >
        {a.lessons.map((l) => (
          <option key={l.id} value={l.id}>{l.title}</option>
        ))}
      </select>

      <div className="flex gap-2">
        <button
          className={`flex-1 h-9 rounded-lg font-bold text-white disabled:opacity-50 ${a.recording ? "bg-red-600" : "bg-violet-950"}`}
          onClick={a.toggleRecording}
          disabled={busy || !a.lesson}
        >
          {a.recording ? "Stop & analyze" : "Record"}
        </button>
        <label className={`flex-1 h-9 rounded-lg font-bold border border-violet-950 text-violet-950 flex items-center justify-center cursor-pointer ${busy || a.recording ? "opacity-50 pointer-events-none" : ""}`}>
          Upload
          <input
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => { a.uploadFile(e.target.files?.[0]); e.target.value = ""; }}
          />
        </label>
      </div>

      {a.recording && <div className="text-sm">Recording… play the piece, then press Stop.</div>}
      {busy && <div className="text-sm">Analyzing — this can take up to 30 seconds…</div>}
      {a.status === "error" && <div className="text-sm text-red-700">{a.error}</div>}

      {showResults && a.stats && (
        <div className="flex flex-col gap-1 text-sm">
          <div>
            <span className="text-3xl font-bold">{a.stats.accuracy.toFixed(1)}</span>% accuracy
            <span className="text-zinc-600"> · {a.stats.correct} of {a.stats.total} notes</span>
          </div>
          <div className="text-zinc-600">
            {a.stats.wrongPct.toFixed(1)}% wrong · {a.stats.missedPct.toFixed(1)}% missed
          </div>
          {a.stats.errors.length > 0 && (
            <ul className="mt-1 max-h-40 overflow-auto">
              {a.stats.errors.map((e) => (
                <li key={e.noteId}>
                  Note {e.number}:{" "}
                  {e.type === "wrong_pitch"
                    ? `played ${e.played} instead of ${e.expected}`
                    : `${e.expected} missed`}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
