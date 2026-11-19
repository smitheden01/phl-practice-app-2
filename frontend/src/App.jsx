import './App.css'

const font = "font-['Instrument_Sans']"

function MetricCard({ title, value, unit, detail, progress, footer }) {
  return (
    <section className="min-w-0 rounded-2xl bg-white p-[5%] shadow-sm lg:min-h-0">
      <p className="text-[clamp(0.75rem,0.85vw,1rem)]">{title}</p>
      <div className="mt-[4%] flex flex-wrap items-end justify-between gap-[3%]">
        <div className="flex items-baseline gap-[0.3em]">
          <strong className="text-[clamp(1.8rem,2.6vw,3rem)] leading-none">{value}</strong>
          <span className="text-[clamp(0.75rem,0.85vw,1rem)]">{unit}</span>
        </div>
        <span className="text-[clamp(0.7rem,0.75vw,0.95rem)]">{detail}</span>
      </div>
      {progress != null && (
        <div className="mt-[6%] h-[0.5rem] w-full overflow-hidden rounded-full bg-zinc-300">
          <div className="h-full rounded-full bg-blue-900" style={{ width: `${progress}%` }} />
        </div>
      )}
      <div className="mt-[5%] flex flex-wrap justify-between gap-[3%] text-[clamp(0.7rem,0.75vw,0.95rem)]">
        {footer.map((item, i) => <span key={i}>{item}</span>)}
      </div>
    </section>
  )
}

function TempoChart({ comparison = false }) {
  return (
    <div className="relative w-full min-w-0">
      <svg viewBox="0 0 1000 190" className="h-auto w-full overflow-visible" role="img" aria-label={comparison ? 'Tempo comparison chart' : 'Tempo across the piece'}>
        <rect x="390" y="5" width="110" height="145" fill="#ffedd5" opacity={comparison ? 0 : 1} />
        {[35, 80, 125].map((y, i) => (
          <g key={y}>
            <line x1="55" y1={y} x2="980" y2={y} stroke={i === 1 ? '#9ca3af' : '#e5e7eb'} strokeWidth="1.5" />
            <text x="5" y={y + 5} fontSize="17" fill="#4b5563">{[135, 120, 105][i]}</text>
          </g>
        ))}
        <polyline points="55,85 150,80 250,90 350,75 445,45 520,70 650,78 760,60 870,82 980,75" fill="none" stroke="#1d4ed8" strokeWidth="4" strokeLinejoin="round" />
        {comparison && <polyline points="55,110 150,98 250,100 350,94 445,90 520,98 650,85 760,93 870,90 980,80" fill="none" stroke="#ffffff" strokeWidth="4" />}
        {['m. 1', 'm. 68', 'm. 138', 'm. 208', 'm. 264'].map((label, i) => (
          <text key={label} x={55 + i * (925 / 4)} y="178" textAnchor={i === 0 ? 'start' : i === 4 ? 'end' : 'middle'} fontSize="17" fill={comparison ? '#ffffff' : '#4b5563'}>{label}</text>
        ))}
        {!comparison && <text x="400" y="24" fontSize="16" fontWeight="bold" fill="#92400e">Rushing · m. 106–110</text>}
      </svg>
    </div>
  )
}

function App() {
  return (
    <main className={`${font} min-h-dvh w-full bg-blue-200 px-[3vw] py-[2vh] text-black lg:h-dvh lg:overflow-hidden`}>
      <div className="mx-auto flex w-full max-w-none flex-col lg:h-full">
        <header className="rounded-lg bg-sky-500 px-[3%] py-[1.5%] text-center text-[clamp(1.8rem,3vw,3.5rem)] font-bold text-white">
          Ode to Joy
        </header>

        <div className="mt-[2vh] grid grid-cols-1 gap-[2%] sm:grid-cols-3 lg:h-[15%] lg:shrink-0">
          {[1, 2, 3].map((item) => (
            <div key={item} className="aspect-[3.7/1] lg:aspect-auto min-w-0 overflow-hidden rounded-lg bg-white/60">
              <img className="h-full w-full object-cover" src={`https://placehold.co/533x143?text=Visualization+${item}`} alt={`Visualization ${item}`} />
            </div>
          ))}
        </div>

        <h2 className="mb-[1vh] mt-[2vh] text-[clamp(1.5rem,2.2vw,2.8rem)] font-bold">Overall</h2>

        <div className="grid min-h-0 grid-cols-1 items-start gap-[2vw] lg:flex-1 lg:grid-cols-[minmax(0,3.3fr)_minmax(0,1fr)]">
          <div className="flex min-h-0 min-w-0 flex-col gap-[2vh] lg:h-full">
            <section className="rounded-2xl bg-white p-[2%] lg:flex-[1.05] lg:min-h-0">
              <h3 className="mb-[2%] text-[clamp(1rem,1.3vw,1.6rem)] font-bold">Tempo Across the Piece</h3>
              <TempoChart />
            </section>
            <div className="grid min-h-0 grid-cols-1 gap-[2%] md:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)] lg:flex-1">
              <section className="rounded-2xl bg-white p-[5%]">
                <h3 className="mb-[6%] text-[clamp(1rem,1.3vw,1.6rem)] font-bold">Top Problem Areas</h3>
                {[1, 2].map((num) => (
                  <div key={num} className="mb-[6%] flex items-center gap-[5%]">
                    <span className="flex aspect-square w-[12%] shrink-0 items-center justify-center rounded-md bg-violet-950 text-[clamp(0.9rem,1.2vw,1.4rem)] font-bold text-white">{num}</span>
                    <div className="min-w-0 text-[clamp(0.8rem,1vw,1.2rem)]">
                      <p><strong>Tempo: <span className="text-[1.15em]">Rushing</span></strong></p>
                      <p>Measures 106–110</p>
                    </div>
                  </div>
                ))}
              </section>
              <section className="min-w-0 rounded-2xl bg-violet-950 p-[4%] text-white">
                <h3 className="mb-[4%] text-[clamp(1rem,1.3vw,1.6rem)] font-bold">Compared to Last Practice...</h3>
                <div className="grid grid-cols-1 items-start gap-[4%] sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                  <div className="min-w-0">
                    <div className="mb-[2%] flex justify-between gap-2 text-[clamp(0.8rem,1vw,1.2rem)]"><span className="text-blue-300">Last Session</span><span>This Session</span></div>
                    <TempoChart comparison />
                  </div>
                  <div className="text-[clamp(0.8rem,1vw,1.2rem)]">
                    <p className="font-bold">TEMPO: <span className="text-[1.35em]">10%</span> improvement</p>
                    <p className="mb-[8%]">More steady and spread over time</p>
                    <p className="font-bold">PITCH ACCURACY: <span className="text-[1.35em]">20%</span> improvement</p>
                    <p>Measures 10–14</p>
                  </div>
                </div>
              </section>
            </div>
          </div>
          <aside className="grid min-h-0 min-w-0 grid-cols-1 gap-[2vh] sm:grid-cols-3 lg:h-full lg:grid-cols-1 lg:grid-rows-3">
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
