import { useEffect, useRef, useState } from 'react'
import { useDashboard } from './useDashboard'
import { useRecorder } from './useRecorder'
import { useAuth } from './useAuth'
import odeToJoyImage from '../ode_to_joy.png'
import './App.css'

// Where each measure sits on ode_to_joy.png, as % of the image width.
// Measured by eye from the image -- nudge these if a highlight looks off.
const ODE_SHEET_MEASURES = [
  { left: 4.9, width: 7.2 },   // m. 1
  { left: 12.1, width: 7.0 },  // m. 2
  { left: 19.1, width: 7.0 },  // m. 3
  { left: 26.1, width: 7.0 },  // m. 4
]
const HIGHLIGHT_COLORS = { pitch: 'bg-red-500/40', tempo: 'bg-orange-400/40', rhythm: 'bg-yellow-400/40' }
const PROBLEM_KIND = { tempo: 'Tempo', pitch: 'Notes', rhythm: 'Rhythm' }

function delta(v) {
  if (v == null) return null
  if (v > 0) return `↑ ${v}`
  if (v < 0) return `↓ ${Math.abs(v)}`
  return '= 0'
}

// 0.3 min -> { value: '18', unit: 'sec' }, 12.5 min -> { value: '12.5', unit: 'min' }
function duration(minutes) {
  if (minutes == null) return { value: '—', unit: '' }
  if (minutes < 1) return { value: String(Math.round(minutes * 60)), unit: 'sec' }
  return { value: String(Math.round(minutes * 10) / 10), unit: 'min' }
}

function UploadPage({ scores, scoresError, onSubmit, user, onSignOut, onSongChange, hasResults, onViewResults }) {
  const [song, setSong] = useState('')
  const [file, setFile] = useState(null)
  const [fileError, setFileError] = useState('')

  // recording in the browser
  const [mode, setMode] = useState('upload') // upload | record
  const recorder = useRecorder()
  const [recorded, setRecorded] = useState(null) // { file, url, seconds }
  const [elapsed, setElapsed] = useState(0)
  const [recError, setRecError] = useState('')
  const startedAt = useRef(0)
  const timer = useRef(null)
  useEffect(() => () => clearInterval(timer.current), [])

  async function startRecording() {
    setRecError('')
    try {
      await recorder.start()
    } catch {
      setRecError('Microphone access was blocked. Allow it in your browser settings and try again.')
      return
    }
    if (recorded) URL.revokeObjectURL(recorded.url)
    setRecorded(null)
    startedAt.current = Date.now()
    setElapsed(0)
    timer.current = setInterval(() => setElapsed((Date.now() - startedAt.current) / 1000), 250)
  }

  async function stopRecording() {
    clearInterval(timer.current)
    const { blob, filename } = await recorder.stop()
    setRecorded({
      file: new File([blob], filename, { type: blob.type }),
      url: URL.createObjectURL(blob),
      seconds: (Date.now() - startedAt.current) / 1000,
    })
  }

  const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`
  const take = mode === 'record' ? recorded?.file : file

  function chooseFile(selectedFile) {
    if (!selectedFile) return
    const isAudio = selectedFile.type.startsWith('audio/')
      || /\.(mp3|wav|m4a|aac|ogg|flac|aiff|wma|webm)$/i.test(selectedFile.name)
    if (!isAudio) {
      setFileError('Please choose an audio file.')
      return
    }
    setFile(selectedFile)
    setFileError('')
  }

  function handleDrop(event) {
    event.preventDefault()
    chooseFile(event.dataTransfer.files[0])
  }

  return (
    <main className="min-h-dvh w-full bg-blue-200 px-[3vw] py-[2vh] text-black">
      <div className="mx-auto flex w-full max-w-5xl flex-col">
        <header className="rounded-lg bg-sky-500 px-[3%] py-[1.5%] text-center text-[clamp(1.8rem,3vw,3.5rem)] font-bold text-white">
          Upload a Recording
        </header>

        <section className="rounded-2xl bg-white p-[clamp(1.25rem,4vw,3rem)] shadow-sm">
          {user && (
            <div className="flex flex-wrap items-center justify-end gap-x-3 pb-3 text-sm text-zinc-600">
              <span>Signed in as <strong className="text-black">{user.username}</strong></span>
              <button type="button" onClick={onSignOut} className="font-bold text-blue-900 underline">Sign out</button>
            </div>
          )}
          <h1 className="mb-2 text-[clamp(1.5rem,2.2vw,2.8rem)] font-bold">Start a practice session</h1>
          <p className="mb-8 text-sm text-zinc-600 sm:text-base">Choose the piece you played, then add your recording.</p>

          <label htmlFor="song" className="mb-2 block font-bold">Song selection</label>
          <select
            id="song"
            value={song}
            onChange={(event) => { setSong(event.target.value); onSongChange?.(event.target.value) }}
            className="mb-8 w-full rounded-lg border border-zinc-300 bg-white px-4 py-3 text-base text-black outline-none focus:border-blue-900 focus:ring-2 focus:ring-blue-900/20"
          >
            <option value="" disabled>Select a song</option>
            {scores.map((s) => (
              <option key={s.score_id} value={s.score_id}>{s.title}</option>
            ))}
          </select>
          {scoresError && <p className="-mt-6 mb-6 text-sm font-medium text-red-700" role="alert">Couldn't load songs: {scoresError}</p>}

          <p className="mb-2 font-bold">Recording</p>
          <div className="mb-3 grid grid-cols-2 gap-1 rounded-lg bg-blue-50 p-1" role="tablist">
            {[['upload', 'Upload a file'], ['record', 'Record now']].map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={mode === id}
                disabled={recorder.recording}
                onClick={() => setMode(id)}
                className={`rounded-md py-2 text-sm font-bold transition ${mode === id ? 'bg-blue-950 text-white' : 'text-blue-950 hover:bg-blue-100'}`}
              >
                {label}
              </button>
            ))}
          </div>
          {mode === 'record' ? (
            <div className="flex min-h-64 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-blue-900/40 bg-blue-50 px-5 py-10 text-center">
              {recorder.recording ? (
                <>
                  <button type="button" onClick={stopRecording} aria-label="Stop recording" className="flex h-16 w-16 animate-pulse items-center justify-center rounded-full bg-red-600 transition hover:bg-red-500">
                    <span className="h-5 w-5 rounded-sm bg-white" />
                  </button>
                  <span className="font-bold">Recording · {clock(elapsed)}</span>
                  <span className="text-sm text-zinc-600">Press stop when you're done.</span>
                </>
              ) : recorded ? (
                <>
                  <span className="font-bold">Recording ready · {clock(recorded.seconds)}</span>
                  <audio controls src={recorded.url} className="w-full max-w-sm" />
                  <button type="button" onClick={startRecording} className="text-sm font-bold text-blue-900 underline">
                    Record again
                  </button>
                </>
              ) : (
                <>
                  <button type="button" onClick={startRecording} aria-label="Start recording" className="flex h-16 w-16 items-center justify-center rounded-full bg-red-600 text-white transition hover:bg-red-500">
                    <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                      <rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10a7 7 0 0 0 14 0M12 17v4M8 21h8" />
                    </svg>
                  </button>
                  <span className="font-bold">Press to start recording</span>
                  <span className="text-sm text-zinc-600">Play the whole piece or just a section. A full practice session is fine too.</span>
                </>
              )}
              {recError && <span className="text-sm font-medium text-red-700" role="alert">{recError}</span>}
            </div>
          ) : (
          <div>
            <div
              onDragOver={(event) => event.preventDefault()}
              onDrop={handleDrop}
              className="flex min-h-64 flex-col items-center justify-center rounded-xl border-2 border-dashed border-blue-900/40 bg-blue-50 px-5 py-10 text-center"
            >
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-blue-200 text-2xl text-blue-900" aria-hidden="true">
                ↑
              </div>
              {file ? (
                <>
                  <p className="max-w-full break-all font-bold">{file.name}</p>
                  <p className="mt-1 text-sm text-zinc-600">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                  <button type="button" onClick={() => setFile(null)} className="mt-4 text-sm font-bold text-blue-900 underline">
                    Remove file
                  </button>
                </>
              ) : (
                <>
                  <p className="font-bold">Drag and drop your recording here</p>
                  <p className="my-2 text-sm text-zinc-600">or</p>
                  <label className="cursor-pointer rounded-lg bg-blue-950 px-5 py-3 font-bold text-white transition hover:bg-blue-900 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blue-950">
                    Choose audio file
                    <input
                      type="file"
                      accept="audio/*"
                      className="sr-only"
                      onChange={(event) => chooseFile(event.target.files?.[0])}
                      aria-label="Choose an audio recording"
                    />
                  </label>
                  <p className="mt-4 text-xs text-zinc-500">Audio files only. A whole practice session is fine too.</p>
                </>
              )}
            </div>
            {fileError && <p className="mt-3 text-sm font-medium text-red-700" role="alert">{fileError}</p>}
          </div>
          )}
          <button
            type="button"
            disabled={!song || !take || recorder.recording}
            onClick={() => onSubmit(song, take)}
            className="mt-8 w-full rounded-lg bg-blue-950 px-5 py-3 font-bold text-white transition hover:bg-blue-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950 disabled:cursor-not-allowed disabled:bg-zinc-400 sm:w-auto"
          >
            View results
          </button>
          {song && hasResults && (
            <button
              type="button"
              onClick={onViewResults}
              disabled={recorder.recording}
              className="mt-3 w-full rounded-lg border-2 border-blue-950 px-5 py-2.5 font-bold text-blue-950 transition hover:bg-blue-50 disabled:opacity-50 sm:ml-3 sm:mt-8 sm:w-auto"
            >
              View my latest results
            </button>
          )}
        </section>
      </div>
    </main>
  )
}

function MetricCard({ title, value, unit, detail, progress, footer }) {
  return (
    <section className="flex min-h-0 min-w-0 flex-col gap-2 rounded-2xl bg-white p-[5%] shadow-sm md:gap-1 md:p-3">
      <p className="text-[clamp(0.75rem,0.85vw,1rem)] md:text-[0.65rem] md:leading-tight">{title}</p>
      <div className="mt-[4%] flex min-w-0 flex-wrap items-end justify-between gap-1 md:mt-0">
        <div className="flex items-baseline gap-[0.3em]">
          <strong className="text-[clamp(1.8rem,2.6vw,3rem)] leading-none md:text-[clamp(1.15rem,1.5vw,1.4rem)]">{value}</strong>
          <span className="text-[clamp(0.75rem,0.85vw,1rem)] md:text-[0.6rem]">{unit}</span>
        </div>
        <span className="min-w-0 break-words text-[clamp(0.7rem,0.75vw,0.95rem)] md:w-full md:text-[0.62rem] md:leading-tight">{detail}</span>
      </div>
      {progress != null && (
        <div className="mt-[6%] h-[0.5rem] w-full shrink-0 overflow-hidden rounded-full bg-zinc-300 md:mt-0 md:h-1">
          <div className="h-full rounded-full bg-blue-900" style={{ width: `${Math.max(0, Math.min(100, progress))}%` }} />
        </div>
      )}
      <div className="mt-[5%] flex min-w-0 flex-wrap justify-between gap-x-1 gap-y-1 break-words text-[clamp(0.7rem,0.75vw,0.95rem)] md:mt-0 md:text-[0.62rem] md:leading-tight">
        {footer.map((item, i) => <span className="min-w-0" key={i}>{item}</span>)}
      </div>
    </section>
  )
}

// Same look as before, but drawn from real data.
//   current / previous: [{ beat, bpm }]   (beat = position in the piece, in beats)
//   totalBeats:         length of the piece in beats
//   region:             { type, start_bar, end_bar } shaded "Rushing · m. 4" box, optional
function TempoChart({ comparison = false, current = [], previous = [], totalBeats = 16, beatsPerBar = 4, region = null }) {
  const X0 = 60, X1 = 980, Y_TOP = 35, Y_BOTTOM = 125
  const all = [...current, ...previous].map((p) => p.bpm).filter((v) => v != null)

  if (!all.length) {
    return (
      <div className="flex h-24 items-center justify-center text-sm" style={{ color: comparison ? '#dbeafe' : '#6b7280' }}>
        Not enough notes yet to measure tempo
      </div>
    )
  }

  // round the axis to multiples of 5 around the data
  let lo = Math.floor((Math.min(...all) - 3) / 5) * 5
  let hi = Math.ceil((Math.max(...all) + 3) / 5) * 5
  if (hi - lo < 10) { hi += 5; lo -= 5 }
  if ((hi - lo) % 10) hi += 5   // keeps the middle label a whole multiple of 5
  const ticks = [hi, (hi + lo) / 2, lo]
  const x = (beat) => X0 + (beat / totalBeats) * (X1 - X0)
  const y = (bpm) => Y_TOP + ((hi - bpm) / (hi - lo)) * (Y_BOTTOM - Y_TOP)
  const toPath = (pts) => pts.filter((p) => p.bpm != null)
    .map((p, i) => `${i ? 'L' : 'M'} ${x(p.beat).toFixed(1)} ${y(p.bpm).toFixed(1)}`).join(' ')

  const currentPath = toPath(current)
  const previousPath = toPath(previous)
  const bars = Math.round(totalBeats / beatsPerBar)
  const lastX = current.length ? x(current[current.length - 1].beat).toFixed(1) : X1
  const firstX = current.length ? x(current[0].beat).toFixed(1) : X0
  const prevLastX = previous.length ? x(previous[previous.length - 1].beat).toFixed(1) : X1
  const prevFirstX = previous.length ? x(previous[0].beat).toFixed(1) : X0

  return (
    <div className="relative w-full min-w-0">
      <svg
        viewBox="0 0 1000 205"
        className="tempo-chart h-auto w-full overflow-visible"
        role="img"
        aria-label={comparison ? 'Comparison of tempo in beats per minute across the piece' : 'Tempo in beats per minute across the piece'}
      >
        {!comparison && region && (() => {
          const rx = x((region.start_bar - 1) * beatsPerBar)
          const rw = x(region.end_bar * beatsPerBar) - rx
          const label = `${region.type === 'rushing' ? 'Rushing' : 'Dragging'} · m. ${region.start_bar === region.end_bar ? region.start_bar : `${region.start_bar}–${region.end_bar}`}`
          return (
            <>
              <rect x={rx} y="24" width={rw} height="126" fill={region.type === 'rushing' ? '#ffedd5' : '#dbeafe'} opacity="0.7" />
              <text x={Math.min(rx + 10, 820)} y="18" fontSize="16" fontWeight="bold" fill={region.type === 'rushing' ? '#92400e' : '#1e3a8a'}>{label}</text>
            </>
          )
        })()}
        {ticks.map((tick, i) => {
          const ty = Y_TOP + i * ((Y_BOTTOM - Y_TOP) / 2)
          return (
            <g key={i}>
              <line x1={X0} y1={ty} x2={X1} y2={ty} stroke={i === 1 ? '#9ca3af' : '#e5e7eb'} strokeWidth="1.5" />
              <text x="50" y={ty + 5} textAnchor="end" fontSize="17" fill={comparison ? '#dbeafe' : '#4b5563'}>{Math.round(tick)}</text>
            </g>
          )
        })}
        <line x1={X0} y1="24" x2={X0} y2="150" stroke={comparison ? '#dbeafe' : '#9ca3af'} strokeWidth="1.5" />
        <line x1={X0} y1="150" x2={X1} y2="150" stroke={comparison ? '#dbeafe' : '#9ca3af'} strokeWidth="1.5" />
        {!comparison && currentPath && <path d={`${currentPath} L ${lastX} 150 L ${firstX} 150 Z`} fill="#3b82f6" opacity="0.12" />}
        {comparison && previousPath && <path d={`${previousPath} L ${prevLastX} 150 L ${prevFirstX} 150 Z`} fill="#ffffff" opacity="0.08" />}
        {currentPath && <path className="tempo-line tempo-line-current" d={currentPath} pathLength="1" fill="none" stroke="#1d4ed8" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />}
        {comparison && previousPath && <path className="tempo-line tempo-line-previous" d={previousPath} pathLength="1" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />}
        {current.filter((p) => p.bpm != null).map((p) => (
          <circle key={p.beat} cx={x(p.beat)} cy={y(p.bpm)} r="3.5" fill="#1d4ed8" className="tempo-data-point">
            <title>{`m. ${Math.floor(p.beat / beatsPerBar) + 1}: ${Math.round(p.bpm)} bpm`}</title>
          </circle>
        ))}
        {currentPath && (
          <circle r="8" fill="#1d4ed8" stroke="white" strokeWidth="3" className="tempo-marker">
            <animateMotion dur="6s" repeatCount="indefinite" path={currentPath} />
          </circle>
        )}
        {Array.from({ length: bars }, (_, i) => (
          <text key={i} x={x(i * beatsPerBar)} y="178" textAnchor={i === 0 ? 'start' : 'middle'} fontSize="17" fill={comparison ? '#ffffff' : '#4b5563'}>{`m. ${i + 1}`}</text>
        ))}
        <text x="16" y="15" fontSize="13" fill={comparison ? '#dbeafe' : '#4b5563'}>BPM</text>
        <text x="970" y="198" textAnchor="end" fontSize="13" fill={comparison ? '#dbeafe' : '#4b5563'}>Measure</text>
      </svg>
    </div>
  )
}

function StatusPanel({ title, children }) {
  return (
    <section className="mx-auto mt-[6vh] w-full max-w-2xl rounded-2xl bg-white p-8 text-center shadow-sm">
      <h2 className="mb-2 text-[clamp(1.25rem,1.8vw,2rem)] font-bold">{title}</h2>
      <div className="text-zinc-600">{children}</div>
    </section>
  )
}

function PracticeApp({ user, onSignOut }) {
  const d = useDashboard()
  const [showResults, setShowResults] = useState(false)

  if (!showResults) {
    return <UploadPage
      user={user}
      onSignOut={onSignOut}
      onSongChange={d.selectScore}
      hasResults={!!d.dashboard}
      onViewResults={() => setShowResults(true)}
      scores={d.scores}
      scoresError={d.scores.length === 0 && d.status === 'error' ? d.error : ''}
      onSubmit={(scoreId, file) => {
        d.uploadFile(file, 'auto', scoreId)
        setShowResults(true)
      }}
    />
  }

  const dash = d.dashboard
  const title = dash?.score?.title ?? d.score?.title ?? ''
  const bpb = dash?.take?.beats_per_bar ?? 4
  const totalBeats = (dash?.take?.total_bars ?? 4) * bpb
  const tempo = dash?.tempo
  const na = dash?.note_accuracy
  const active = dash?.active_playing
  const cmp = dash?.comparison

  const header = (
    <header className="relative shrink-0 rounded-lg bg-sky-500 px-[3%] py-[1%] pr-[clamp(6rem,18vw,12rem)] text-center text-[clamp(1.6rem,2.5vw,3rem)] font-bold text-white">
      {title}
      <button
        type="button"
        onClick={() => setShowResults(false)}
        disabled={d.status === 'analyzing'}
        className="absolute right-[2%] top-1/2 -translate-y-1/2 rounded-lg bg-blue-950 px-3 py-2 text-xs font-bold text-white transition hover:bg-blue-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-50 sm:px-4 sm:text-sm"
      >
        New recording
      </button>
    </header>
  )

  if (d.status === 'analyzing' || (d.status === 'loading' && !dash)) {
    return (
      <main className="min-h-dvh w-full bg-blue-200 px-[3vw] py-[2vh] text-black">
        {header}
        <StatusPanel title="Analyzing your recording…">This usually takes up to 30 seconds.</StatusPanel>
      </main>
    )
  }
  if (d.status === 'error') {
    return (
      <main className="min-h-dvh w-full bg-blue-200 px-[3vw] py-[2vh] text-black">
        {header}
        <StatusPanel title="Something went wrong">
          <p className="mb-4">{d.error}</p>
          <button type="button" onClick={() => setShowResults(false)} className="rounded-lg bg-blue-950 px-5 py-3 font-bold text-white hover:bg-blue-900">Try another recording</button>
        </StatusPanel>
      </main>
    )
  }
  if (!dash) {
    return (
      <main className="min-h-dvh w-full bg-blue-200 px-[3vw] py-[2vh] text-black">
        {header}
        <StatusPanel title="No recordings yet">Upload a recording to see your results.</StatusPanel>
      </main>
    )
  }

  const activeValue = duration(active?.active_minutes)
  const recorded = duration(active?.recorded_minutes)
  const showOdeSheet = dash.score?.score_id?.startsWith('ode')
  // change in points: stability is /100, accuracy is %
  const pointsChange = (now, before) => (now == null || before == null ? null : Math.round((now - before) * 10) / 10)
  const tempoChange = pointsChange(cmp?.this_session?.stability, cmp?.last_session?.stability)
  const pitchChange = cmp?.pitch?.accuracy_change_points ?? null

  return (
    <main className="min-h-dvh w-full bg-blue-200 px-[3vw] py-[2vh] text-black md:h-dvh">
      <div className="mx-auto flex w-full max-w-none flex-col md:h-full md:min-h-0">
        {header}

        {showOdeSheet && (
          <div className="mt-[2vh] flex h-[12vh] max-h-28 min-h-16 w-full shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/60 px-2">
            <div className="relative h-full max-w-full shrink-0 aspect-[3148/288]">
              <img className="h-full w-full" src={odeToJoyImage} alt="Ode to Joy sheet music" />
              {dash.sheet.highlight.map((h, i) => {
                const first = ODE_SHEET_MEASURES[h.start_bar - 1]
                const last = ODE_SHEET_MEASURES[h.end_bar - 1]
                if (!first || !last) return null
                return (
                  <div
                    key={i}
                    className={`pointer-events-none absolute inset-y-0 ${HIGHLIGHT_COLORS[h.type] ?? 'bg-red-500/40'}`}
                    style={{ left: `${first.left}%`, width: `${last.left + last.width - first.left}%` }}
                    aria-label={`${PROBLEM_KIND[h.type] ?? ''} problem, measures ${h.start_bar} to ${h.end_bar}`}
                  />
                )
              })}
            </div>
          </div>
        )}
        <div className="my-[0.5%] flex items-center justify-center ">
          <h2 className=" shrink-1 text-[clamp(1.25rem,1.8vw,2rem)] font-bold leading-none">
            Overall{dash.take.kind === 'passage' ? ` · ${dash.take.bars}` : ''}
          </h2>
        </div>

        <div className="grid min-h-0 grid-cols-1 gap-[1.5vw] md:flex-1 md:grid-cols-[minmax(0,3.3fr)_minmax(0,1fr)]">
          <div className="flex min-h-0 min-w-0 flex-col gap-[2vh] md:grid md:h-full md:gap-y-[3vh] md:grid-rows-[minmax(0,1.05fr)_minmax(0,1fr)]">
            <section className="h-[110%] -translate-y-1 rounded-2xl bg-white p-[1%] md:-translate-y-2">
              <h3 className=" text-[clamp(0.95rem,1.15vw,1.4rem)] font-bold">Tempo Across the Piece</h3>
              <TempoChart
                current={tempo?.curve ?? []}
                totalBeats={totalBeats}
                beatsPerBar={bpb}
                region={tempo?.regions?.[0] ?? null}
              />
            </section>
            <div className="grid min-h-0 grid-cols-1 gap-[2vw] md:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)] md:gap-[2%]">
              <section className="min-h-0 min-w-0 rounded-2xl bg-white p-[4%] md:p-3">
                <h3 className="mb-[4%] break-words text-[clamp(0.95rem,1.15vw,1.4rem)] font-bold md:mb-2 md:text-sm">Top Problem Areas</h3>
                {dash.problem_areas.length === 0 && (
                  <p className="text-[clamp(0.8rem,1vw,1.2rem)] md:text-xs">No problem areas in this take. Nice work!</p>
                )}
                {dash.problem_areas.map((p) => (
                  <div key={p.rank} className="mb-[4%] flex min-w-0 items-center gap-[5%] md:mb-2">
                    <span className="flex aspect-square w-[12%] min-w-5 shrink-0 items-center justify-center rounded-md bg-blue-950 text-[clamp(0.9rem,1.2vw,1.4rem)] font-bold text-white">{p.rank}</span>
                    <div className="min-w-0 break-words text-[clamp(0.8rem,1vw,1.2rem)] md:text-xs md:leading-tight">
                      <p><strong>{PROBLEM_KIND[p.type]}: <span className="text-[1.15em]">{p.label}</span></strong></p>
                      <p>{p.text}</p>
                      <p className="text-[0.85em] text-zinc-600">{p.detail}</p>
                    </div>
                  </div>
                ))}
              </section>
              <section className="min-h-0 min-w-0 rounded-2xl bg-blue-950 p-[3%] text-white md:p-2">
                <h3 className="mb-[2%] text-[clamp(0.95rem,1.15vw,1.4rem)] font-bold md:mb-1 md:text-sm">Compared to Last Practice...</h3>
                {!cmp ? (
                  <p className="text-[clamp(0.8rem,1vw,1.2rem)] md:text-[0.7rem]">
                    Practice again in a later session to see how you've improved.
                  </p>
                ) : (
                  <div className="grid min-w-0 grid-cols-1 items-start gap-[4%] sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                    <div className="min-w-0">
                      <div className="mb-[2%] flex justify-between gap-2 text-[clamp(0.8rem,1vw,1.2rem)] md:text-[0.7rem]"><span className="text-blue-300">This Session</span><span>Last Session</span></div>
                      <TempoChart
                        comparison
                        current={cmp.bars.map((b) => ({ beat: (b.bar - 0.5) * bpb, bpm: b.this_bpm }))}
                        previous={cmp.bars.map((b) => ({ beat: (b.bar - 0.5) * bpb, bpm: b.last_bpm }))}
                        totalBeats={totalBeats}
                        beatsPerBar={bpb}
                      />
                    </div>
                    <div className="min-w-0 break-words text-[clamp(0.8rem,1vw,1.2rem)] md:text-[0.65rem] md:leading-tight">
                      <p className="font-bold">TEMPO: {tempoChange == null ? '—' : <>
                        <span className="text-[1.35em]">{Math.abs(tempoChange)}%</span> {tempoChange >= 0 ? 'improvement' : 'drop'}
                      </>}</p>
                      <p className="mb-[4%]">{cmp.tempo.text}</p>
                      <p className="font-bold">PITCH ACCURACY: {pitchChange == null ? '—' : <>
                        <span className="text-[1.35em]">{Math.abs(pitchChange)}%</span> {pitchChange >= 0 ? 'improvement' : 'drop'}
                      </>}</p>
                      <p>{cmp.pitch.most_improved.length ? cmp.pitch.most_improved.join(', ') : 'About the same in every measure'}</p>
                    </div>
                  </div>
                )}
              </section>
            </div>
          </div>
          <aside className="grid min-h-0 min-w-0 grid-cols-1 gap-[2vh] sm:grid-cols-3 md:h-full md:grid-cols-1 md:grid-rows-[repeat(3,minmax(0,1fr))]">
            <MetricCard
              title="Note accuracy"
              value={na.accuracy == null ? '—' : na.accuracy.toFixed(1)}
              unit="%"
              detail={na.vs_last == null && na.vs_baseline == null
                ? `${na.correct} of ${na.expected} notes`
                : [delta(na.vs_last) && `${delta(na.vs_last)} vs last`, delta(na.vs_baseline) && `${delta(na.vs_baseline)} vs baseline`].filter(Boolean).join(' / ')}
              progress={na.accuracy ?? 0}
              footer={[`${na.wrong_pct ?? 0}% wrong`, `${na.missed_pct ?? 0}% missed`]}
            />
            <MetricCard
              title="Active playing"
              value={activeValue.value}
              unit={activeValue.unit}
              detail={`of ${recorded.value} ${recorded.unit} total`}
              progress={active?.active_pct ?? 0}
              footer={[
                `${active?.run_throughs ?? 0} run ${active?.run_throughs === 1 ? 'through' : 'throughs'}`,
                `${active?.passage_repeats ?? 0} passage ${active?.passage_repeats === 1 ? 'repeat' : 'repeats'}`,
              ]}
            />
            <MetricCard
              title="Tempo stability"
              value={tempo ? tempo.stability : '—'}
              unit="/100"
              detail={tempo?.stability_vs_baseline != null
                ? `${delta(tempo.stability_vs_baseline)} vs baseline`
                : tempo ? `${Math.round(tempo.average_bpm)} bpm average` : ''}
              footer={[tempo ? tempo.summary : 'Not enough notes to measure tempo']}
            />
          </aside>
        </div>
      </div>
    </main>
  )
}

function SignInPage({ onSignIn }) {
  const [creating, setCreating] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await onSignIn(username.trim(), password, creating)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  const input = 'w-full rounded-lg border border-zinc-300 bg-white px-4 py-3 text-base text-black outline-none focus:border-blue-900 focus:ring-2 focus:ring-blue-900/20'

  return (
    <main className="min-h-dvh w-full bg-blue-200 px-[3vw] py-[2vh] text-black">
      <div className="mx-auto flex w-full max-w-md flex-col">
        <header className="rounded-lg bg-sky-500 px-[3%] py-[3%] text-center text-[clamp(1.8rem,3vw,3.5rem)] font-bold text-white">
          {creating ? 'Create an account' : 'Sign in'}
        </header>
        <form onSubmit={submit} className="flex flex-col gap-4 rounded-2xl bg-white p-[clamp(1.25rem,4vw,2.5rem)] text-left shadow-sm">
          <span className="text-sm text-zinc-600 sm:text-base">
            {creating
              ? 'Pick a username and password. Your practice history is saved to your account.'
              : 'Sign in to save your practice and compare with your earlier attempts.'}
          </span>
          <label className="flex flex-col gap-2 font-bold">
            Username
            <input className={input} value={username} onChange={(e) => setUsername(e.target.value)}
              autoComplete="username" autoCapitalize="none" spellCheck={false} required />
          </label>
          <label className="flex flex-col gap-2 font-bold">
            Password
            <input className={input} type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              autoComplete={creating ? 'new-password' : 'current-password'} required />
            {creating && <span className="text-xs font-normal text-zinc-500">The study team can see this password, so don't use one you use anywhere else.</span>}
          </label>
          {error && <span className="text-sm font-medium text-red-700" role="alert">{error}</span>}
          <button
            type="submit"
            disabled={busy || !username.trim() || !password}
            className="w-full rounded-lg bg-blue-950 px-5 py-3 font-bold text-white transition hover:bg-blue-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950 disabled:cursor-not-allowed disabled:bg-zinc-400"
          >
            {busy ? 'One moment…' : creating ? 'Create account' : 'Sign in'}
          </button>
          <button type="button" onClick={() => { setCreating(!creating); setError('') }} className="text-sm font-bold text-blue-900 underline">
            {creating ? 'Already have an account? Sign in' : 'New here? Create an account'}
          </button>
        </form>
      </div>
    </main>
  )
}

function App() {
  const auth = useAuth()
  if (auth.status === 'checking') {
    return <main className="flex min-h-dvh w-full items-center justify-center bg-blue-200 text-black">Loading…</main>
  }
  if (auth.status !== 'signed_in') {
    return <SignInPage onSignIn={auth.signIn} />
  }
  // key: a different user gets a completely fresh page state
  return <PracticeApp key={auth.user.id} user={auth.user} onSignOut={auth.signOut} />
}

export default App
