import { useState } from 'react'
import { useDashboard } from './useDashboard'  
import odeToJoyImage from '../ode_to_joy.png'
import './App.css'

function UploadPage({ onSubmit }) {
  const [song, setSong] = useState('')
  const [file, setFile] = useState(null)
  const [fileError, setFileError] = useState('')

  function chooseFile(selectedFile) {
    if (!selectedFile) return
    const isAudio = selectedFile.type.startsWith('audio/')
      || /\.(mp3|wav|m4a|aac|ogg|flac|aiff|wma)$/i.test(selectedFile.name)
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
          <h1 className="mb-2 text-[clamp(1.5rem,2.2vw,2.8rem)] font-bold">Start a practice session</h1>
          <p className="mb-8 text-sm text-zinc-600 sm:text-base">Choose the piece you played, then add your recording.</p>

          <label htmlFor="song" className="mb-2 block font-bold">Song selection</label>
          <select
            id="song"
            value={song}
            onChange={(event) => setSong(event.target.value)}
            className="mb-8 w-full rounded-lg border border-zinc-300 bg-white px-4 py-3 text-base text-black outline-none focus:border-blue-900 focus:ring-2 focus:ring-blue-900/20"
          >
            <option value="" disabled>Select a song</option>
            <option value="ode-to-joy">Ode to Joy</option>
            <option value="fur-elise">Für Elise</option>
            <option value="moonlight-sonata">Moonlight Sonata</option>
            <option value="other">Other / custom song</option>
          </select>

          <p className="mb-2 font-bold">Recording file</p>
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
                  <p className="mt-4 text-xs text-zinc-500">Audio files only</p>
                </>
              )}
            </div>
            {fileError && <p className="mt-3 text-sm font-medium text-red-700" role="alert">{fileError}</p>}
          </div>
          <button
            type="button"
            disabled={!song || !file}
            onClick={() => onSubmit(song)}
            className="mt-8 w-full rounded-lg bg-blue-950 px-5 py-3 font-bold text-white transition hover:bg-blue-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950 disabled:cursor-not-allowed disabled:bg-zinc-400 sm:w-auto"
          >
            View results
          </button>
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
          <div className="h-full rounded-full bg-blue-900" style={{ width: `${progress}%` }} />
        </div>
      )}
      <div className="mt-[5%] flex min-w-0 flex-wrap justify-between gap-x-1 gap-y-1 break-words text-[clamp(0.7rem,0.75vw,0.95rem)] md:mt-0 md:text-[0.62rem] md:leading-tight">
        {footer.map((item, i) => <span className="min-w-0" key={i}>{item}</span>)}
      </div>
    </section>
  )
}

function TempoChart({ comparison = false }) {
  const currentTempoPath = 'M 60 92 L 160 87 L 260 98 L 360 82 L 455 48 L 535 76 L 650 86 L 760 65 L 870 90 L 980 82'
  const previousTempoPath = 'M 60 116 L 160 102 L 260 104 L 360 98 L 455 94 L 535 102 L 650 89 L 760 97 L 870 94 L 980 84'

  return (
    <div className="relative w-full min-w-0">
      <svg
        viewBox="0 0 1000 205"
        className="tempo-chart h-auto w-full overflow-visible"
        role="img"
        aria-label={comparison ? 'Animated comparison of tempo in beats per minute across the piece' : 'Animated tempo in beats per minute across the piece'}
      >
        {!comparison && <rect x="400" y="24" width="105" height="126" fill="#ffedd5" opacity="0.7" />}
        {[35, 80, 125].map((y, i) => (
          <g key={y}>
            <line x1="60" y1={y} x2="980" y2={y} stroke={i === 1 ? '#9ca3af' : '#e5e7eb'} strokeWidth="1.5" />
            <text x="50" y={y + 5} textAnchor="end" fontSize="17" fill={comparison ? '#dbeafe' : '#4b5563'}>{[135, 120, 105][i]}</text>
          </g>
        ))}
        <line x1="60" y1="24" x2="60" y2="150" stroke={comparison ? '#dbeafe' : '#9ca3af'} strokeWidth="1.5" />
        <line x1="60" y1="150" x2="980" y2="150" stroke={comparison ? '#dbeafe' : '#9ca3af'} strokeWidth="1.5" />
        {!comparison && <path d={`${currentTempoPath} L 980 150 L 60 150 Z`} fill="#3b82f6" opacity="0.12" />}
        {comparison && <path d={`${previousTempoPath} L 980 150 L 60 150 Z`} fill="#ffffff" opacity="0.08" />}
        <path className="tempo-line tempo-line-current" d={currentTempoPath} pathLength="1" fill="none" stroke="#1d4ed8" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
        {comparison && <path className="tempo-line tempo-line-previous" d={previousTempoPath} pathLength="1" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />}
        {[
          { x: 60, y: 92 },
          { x: 160, y: 87 },
          { x: 260, y: 98 },
          { x: 360, y: 82 },
          { x: 455, y: 48 },
          { x: 535, y: 76 },
          { x: 650, y: 86 },
          { x: 760, y: 65 },
          { x: 870, y: 90 },
          { x: 980, y: 82 },
        ].map(({ x, y }) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="3.5" fill="#1d4ed8" className="tempo-data-point" />
        ))}
        <circle r="8" fill="#1d4ed8" stroke="white" strokeWidth="3" className="tempo-marker">
          <animateMotion dur="6s" repeatCount="indefinite" path={currentTempoPath} />
        </circle>
        {['m. 1', 'm. 68', 'm. 138', 'm. 208', 'm. 264'].map((label, i) => (
          <text key={label} x={60 + i * (920 / 4)} y="178" textAnchor={i === 0 ? 'start' : i === 4 ? 'end' : 'middle'} fontSize="17" fill={comparison ? '#ffffff' : '#4b5563'}>{label}</text>
        ))}
        {!comparison && <text x="410" y="18" fontSize="16" fontWeight="bold" fill="#92400e">Rushing · m. 106–110</text>}
        <text x="16" y="15" fontSize="13" fill={comparison ? '#dbeafe' : '#4b5563'}>BPM</text>
        <text x="970" y="198" textAnchor="end" fontSize="13" fill={comparison ? '#dbeafe' : '#4b5563'}>Measure</text>
      </svg>
    </div>
  )
}

function App() {
  const d = useDashboard('ode_melody'); console.log('dashboard', d.status, d.error, d.dashboard)
  const [selectedSong, setSelectedSong] = useState('')
  const [showResults, setShowResults] = useState(false)

  if (!showResults) {
    return <UploadPage onSubmit={(song) => {
      setSelectedSong(song)
      setShowResults(true)
    }} />
  }

  const songTitles = {
    'ode-to-joy': 'Ode to Joy',
    'fur-elise': 'Für Elise',
    'moonlight-sonata': 'Moonlight Sonata',
    other: 'Custom Song',
  }

  return (
    <main className="min-h-dvh w-full bg-blue-200 px-[3vw] py-[2vh] text-black md:h-dvh">
      <div className="mx-auto flex w-full max-w-none flex-col md:h-full md:min-h-0">
        <header className="relative shrink-0 rounded-lg bg-sky-500 px-[3%] py-[1%] pr-[clamp(6rem,18vw,12rem)] text-center text-[clamp(1.6rem,2.5vw,3rem)] font-bold text-white">
          {songTitles[selectedSong]}
          <button
            type="button"
            onClick={() => setShowResults(false)}
            className="absolute right-[2%] top-1/2 -translate-y-1/2 rounded-lg bg-blue-950 px-3 py-2 text-xs font-bold text-white transition hover:bg-blue-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:px-4 sm:text-sm"
          >
            New recording
          </button>
        </header>

        <div className="mt-[2vh] flex h-[12vh] max-h-28 min-h-16 w-full shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/60 px-2">
          <div className="relative h-full max-w-full shrink-0 aspect-[3148/288]">
            <img className="h-full w-full" src={odeToJoyImage} alt="Ode to Joy sheet music" />
            <div className="pointer-events-none absolute inset-y-0 left-[19%] w-[7%] bg-red-500/40" aria-label="Highlighted third measure" />
          </div>
        </div>
        <div className="my-[0.5%] flex items-center justify-center ">
          <h2 className=" shrink-1 text-[clamp(1.25rem,1.8vw,2rem)] font-bold leading-none">Overall</h2>
        </div>

        <div className="grid min-h-0 grid-cols-1 gap-[1.5vw] md:flex-1 md:grid-cols-[minmax(0,3.3fr)_minmax(0,1fr)]">
          <div className="flex min-h-0 min-w-0 flex-col gap-[2vh] md:grid md:h-full md:gap-y-[3vh] md:grid-rows-[minmax(0,1.05fr)_minmax(0,1fr)]">
            <section className="h-[110%] -translate-y-1 rounded-2xl bg-white p-[1%] md:-translate-y-2">
              <h3 className=" text-[clamp(0.95rem,1.15vw,1.4rem)] font-bold">Tempo Across the Piece</h3>
              <TempoChart />
            </section>
            <div className="grid min-h-0 grid-cols-1 gap-[2vw] md:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)] md:gap-[2%]">
              <section className="min-h-0 min-w-0 rounded-2xl bg-white p-[4%] md:p-3">
                <h3 className="mb-[4%] break-words text-[clamp(0.95rem,1.15vw,1.4rem)] font-bold md:mb-2 md:text-sm">Top Problem Areas</h3>
                {[1, 2].map((num) => (
                  <div key={num} className="mb-[4%] flex min-w-0 items-center gap-[5%] md:mb-2">
                    <span className="flex aspect-square w-[12%] min-w-5 shrink-0 items-center justify-center rounded-md bg-blue-950 text-[clamp(0.9rem,1.2vw,1.4rem)] font-bold text-white">{num}</span>
                    <div className="min-w-0 break-words text-[clamp(0.8rem,1vw,1.2rem)] md:text-xs md:leading-tight">
                      <p><strong>Tempo: <span className="text-[1.15em]">Rushing</span></strong></p>
                      <p>Measures 106–110</p>
                    </div>
                  </div>
                ))}
              </section>
              <section className="min-h-0 min-w-0 rounded-2xl bg-blue-950 p-[3%] text-white md:p-2">
                <h3 className="mb-[2%] text-[clamp(0.95rem,1.15vw,1.4rem)] font-bold md:mb-1 md:text-sm">Compared to Last Practice...</h3>
                <div className="grid min-w-0 grid-cols-1 items-start gap-[4%] sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                  <div className="min-w-0">
                    <div className="mb-[2%] flex justify-between gap-2 text-[clamp(0.8rem,1vw,1.2rem)] md:text-[0.7rem]"><span className="text-blue-300">Last Session</span><span>This Session</span></div>
                    <TempoChart comparison />
                  </div>
                  <div className="min-w-0 break-words text-[clamp(0.8rem,1vw,1.2rem)] md:text-[0.65rem] md:leading-tight">
                    <p className="font-bold">TEMPO: <span className="text-[1.35em]">10%</span> improvement</p>
                    <p className="mb-[4%]">More steady and spread over time</p>
                    <p className="font-bold">PITCH ACCURACY: <span className="text-[1.35em]">20%</span> improvement</p>
                    <p>Measures 10–14</p>
                  </div>
                </div>
              </section>
            </div>
          </div>
          <aside className="grid min-h-0 min-w-0 grid-cols-1 gap-[2vh] sm:grid-cols-3 md:h-full md:grid-cols-1 md:grid-rows-[repeat(3,minmax(0,1fr))]">
            <MetricCard title="Note accuracy" value="91.4" unit="%" detail="↑ 2.1 vs last / ↑ 7.8 vs baseline" progress={91.4} footer={['3.1% wrong', '4.2% missed']} />
            <MetricCard title="Active playing" value="38" unit="min" detail="of 52 min total" progress={(38 / 52) * 100} footer={['3 run throughs', '21 passage repeats']} />
            <MetricCard title="Tempo stability" value="84" unit="/100" detail="↑ 11 vs baseline" footer={['Rushing, up to 131 bpm']} />
          </aside>
        </div>
      </div>
    </main>
  )
}

export default App
