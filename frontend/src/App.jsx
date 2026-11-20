import AnalyzePanel from './AnalyzePanel'  
import { useAnalysis } from './useAnalysis'
import { useState } from 'react'
import heroImg from './assets/hero.png'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'
import './App.css'

function App() {
  const analysis = useAnalysis()
  const s = analysis.stats

  return (
    <>
        <div class="w-[1728px] h-[1117px] relative bg-blue-200 overflow-hidden">
            <div class="w-[1353px] h-20 left-[188px] top-[69px] absolute bg-sky-500"></div>
            <div class="w-[1339.32px] left-[188.85px] top-[77px] absolute text-center justify-start text-white text-5xl font-bold font-['Instrument_Sans']">{analysis.lesson?.title ?? 'Ode to Joy'}</div>
            <div class="left-[62px] top-[356px] absolute justify-start text-black text-4xl font-bold font-['Instrument_Sans']">Overall</div>
            <div class="w-[1156px] h-64 left-[85px] top-[429px] absolute">
                <div class="w-[1156px] h-64 left-0 top-0 absolute bg-white rounded-2xl"></div>
                <div class="w-[1100px] h-56 left-[28px] top-[31px] absolute overflow-hidden">
                    <div class="w-28 h-48 left-[430px] top-0 absolute bg-orange-100"></div>
                    <div class="left-[438px] top-[6px] absolute justify-start text-amber-800 text-xs font-bold font-['Instrument_Sans']">Rushing · m. 106–110</div>
                    <div class="w-[1060px] h-0 left-[40px] top-[40px] absolute bg-black outline outline-1 outline-offset-[-0.50px] outline-gray-100"></div>
                    <div class="w-[1060px] h-0 left-[40px] top-[150px] absolute bg-black outline outline-1 outline-offset-[-0.50px] outline-gray-100"></div>
                    <div class="w-[1060px] h-0 left-[40px] top-[95px] absolute bg-black outline outline-[1.50px] outline-offset-[-0.75px] outline-gray-400"></div>
                    <div class="left-0 top-[32px] absolute justify-start text-gray-600 text-xs font-normal font-['Instrument_Sans']">135</div>
                    <div class="left-0 top-[87px] absolute justify-start text-gray-600 text-xs font-normal font-['Instrument_Sans']">120</div>
                    <div class="left-0 top-[142px] absolute justify-start text-gray-600 text-xs font-normal font-['Instrument_Sans']">105</div>
                    <div class="w-[1060px] h-16 left-[40px] top-[50px] absolute outline outline-[2.50px] outline-offset-[-1.25px] outline-blue-700"></div>
                    <div class="left-[40px] top-[200px] absolute justify-start text-gray-600 text-xs font-normal font-['Instrument_Sans']">m. 1</div>
                    <div class="left-[300px] top-[200px] absolute justify-start text-gray-600 text-xs font-normal font-['Instrument_Sans']">m. 68</div>
                    <div class="left-[570px] top-[200px] absolute justify-start text-gray-600 text-xs font-normal font-['Instrument_Sans']">m. 138</div>
                    <div class="left-[840px] top-[200px] absolute justify-start text-gray-600 text-xs font-normal font-['Instrument_Sans']">m. 208</div>
                    <div class="left-[1062px] top-[200px] absolute text-right justify-start text-gray-600 text-xs font-normal font-['Instrument_Sans']">m. 264</div>
                </div>
                <div class="left-[28px] top-[9px] absolute justify-start text-black text-lg font-bold font-['Instrument_Sans']">Tempo Across the Piece</div>
            </div>
            <div class="size- left-[1304px] top-[638px] absolute inline-flex justify-start items-center gap-4">
                <div class="size- flex justify-start items-center gap-9">
                    <div class="w-80 h-36 px-2.5 py-1.5 relative inline-flex flex-col justify-start items-start gap-1.5">
                        <div class="w-80 h-36 left-0 top-0 absolute bg-white rounded-2xl"></div>
                        <div class="justify-start text-black text-xs font-normal font-['Instrument_Sans']">Active playing</div>
                        <div class="size- inline-flex justify-center items-center gap-40">
                            <div class="size- flex justify-center items-center gap-1.5">
                                <div class="justify-start text-black text-4xl font-bold font-['Instrument_Sans']">38</div>
                                <div class="justify-start text-black text-xs font-normal font-['Instrument_Sans']">min</div>
                            </div>
                            <div class="justify-start text-black text-xs font-normal font-['Instrument_Sans']">of 52 min total</div>
                        </div>
                        <div class="w-80 h-2 relative">
                            <div class="w-80 h-2 left-0 top-0 absolute bg-zinc-300 rounded-[10px]"></div>
                            <div class="w-48 h-2 left-0 top-0 absolute bg-blue-900 rounded-[10px]"></div>
                        </div>
                        <div class="size- inline-flex justify-start items-start gap-32">
                            <div class="justify-start text-black text-xs font-normal font-['Instrument_Sans']">3 run throughs</div>
                            <div class="justify-start text-black text-xs font-normal font-['Instrument_Sans']">21 passage repeats</div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="w-80 h-36 px-2.5 py-1.5 left-[1304px] top-[432px] absolute inline-flex flex-col justify-start items-start gap-1.5">
                <div class="w-80 h-36 left-0 top-0 absolute bg-white rounded-2xl"></div>
                <div class="relative justify-start text-black text-xs font-normal font-['Instrument_Sans']">Note accuracy</div>
                <div class="relative size- inline-flex justify-center items-center gap-20">
                    <div class="size- flex justify-center items-center gap-1.5">
                        <div class="justify-start text-black text-4xl font-bold font-['Instrument_Sans']">{s ? s.accuracy.toFixed(1) : '—'}</div>
                        <div class="justify-start text-black text-xs font-normal font-['Instrument_Sans']">%</div>
                    </div>
                   <div class="justify-start text-black text-xs font-normal font-['Instrument_Sans']">{s ? s.correct + ' of ' + s.total + ' notes' : 'No take yet'}</div>
                </div>
                <div class="w-80 h-2 relative">
                    <div class="w-80 h-2 left-0 top-0 absolute bg-zinc-300 rounded-[10px]"></div>
                    <div class="h-2 left-0 top-0 absolute bg-blue-900 rounded-[10px]" style={{ width: (s?.accuracy ?? 0) + '%' }}></div>
                </div>
                <div class="relative size- inline-flex justify-start items-start gap-5">
                    <div class="justify-start text-black text-xs font-normal font-['Instrument_Sans']">{s ? s.wrongPct.toFixed(1) : '—'}% wrong</div>
                    <div class="justify-start text-black text-xs font-normal font-['Instrument_Sans']">{s ? s.missedPct.toFixed(1) : '—'}% missed</div>
                </div>
            </div>
            <div class="w-96 p-2.5 left-[1291px] top-[833px] absolute inline-flex justify-start items-start gap-2.5">
                <div class="flex-1 h-36 px-2.5 py-1.5 relative inline-flex flex-col justify-start items-start gap-1.5">
                    <div class="w-80 h-36 left-0 top-0 absolute bg-white rounded-2xl"></div>
                    <div class="justify-start text-black text-xs font-normal font-['Instrument_Sans']">Tempo stability</div>
                    <div class="size- inline-flex justify-center items-center gap-40">
                        <div class="size- flex justify-center items-center gap-1.5">
                            <div class="justify-start text-black text-4xl font-bold font-['Instrument_Sans']">84</div>
                            <div class="justify-start text-black text-xs font-normal font-['Instrument_Sans']">/100</div>
                        </div>
                        <div class="justify-start text-black text-xs font-normal font-['Instrument_Sans']">^11 vs baseline</div>
                    </div>
                    <div class="size- inline-flex justify-start items-start gap-32">
                        <div class="justify-start text-black text-xs font-normal font-['Instrument_Sans']">Rushing, Up to 131 bpm</div>
                    </div>
                </div>
            </div>
            <img class="w-[531.99px] h-36 left-[72px] top-[185px] absolute" src="https://placehold.co/532x143" />
            <img class="w-[533px] h-36 left-[596px] top-[186px] absolute" src="https://placehold.co/533x139" />
            <img class="w-[529px] h-36 left-[1124px] top-[185px] absolute" src="https://placehold.co/529x140" />
            <div class="w-32 h-28 left-[999px] top-[201px] absolute bg-red-600/25"></div>
            <div class="w-[728px] h-64 left-[543px] top-[739px] absolute bg-violet-950 rounded-2xl"></div>
            <div class="w-64 left-[559px] top-[760.50px] absolute justify-start text-white text-lg font-bold font-['Instrument_Sans']">Compared to Last Practice...</div>
            <div class="w-96 h-40 left-[556px] top-[795.50px] absolute overflow-hidden">
                <div class="w-96 h-0 left-[13.56px] top-[30px] absolute bg-black outline outline-1 outline-offset-[-0.50px] outline-gray-100"></div>
                <div class="w-96 h-0 left-[13.56px] top-[112.50px] absolute bg-black outline outline-1 outline-offset-[-0.50px] outline-gray-100"></div>
                <div class="w-96 h-0 left-[13.56px] top-[71.25px] absolute bg-black outline outline-[1.50px] outline-offset-[-0.75px] outline-gray-400"></div>
                <div class="w-1.5 h-8 left-0 top-[24px] absolute justify-start text-gray-600 text-xs font-normal font-['Instrument_Sans']">135</div>
                <div class="w-1.5 h-8 left-0 top-[65.25px] absolute justify-start text-gray-600 text-xs font-normal font-['Instrument_Sans']">120</div>
                <div class="w-1.5 h-8 left-0 top-[106.50px] absolute justify-start text-gray-600 text-xs font-normal font-['Instrument_Sans']">105</div>
                <div class="w-96 h-12 left-[13.56px] top-[37.50px] absolute outline outline-[2.50px] outline-offset-[-1.25px] outline-blue-700"></div>
                <div class="w-96 h-7 left-[14px] top-[64px] absolute outline outline-[2.50px] outline-offset-[-1.25px] outline-white"></div>
                <div class="w-2 h-8 left-[13.56px] top-[150px] absolute justify-start text-gray-600 text-xs font-normal font-['Instrument_Sans']">m. 1</div>
                <div class="w-2.5 h-8 left-[101.73px] top-[150px] absolute justify-start text-gray-600 text-xs font-normal font-['Instrument_Sans']">m. 68</div>
                <div class="w-3 h-8 left-[193.28px] top-[150px] absolute justify-start text-gray-600 text-xs font-normal font-['Instrument_Sans']">m. 138</div>
                <div class="w-3 h-8 left-[284.84px] top-[150px] absolute justify-start text-gray-600 text-xs font-normal font-['Instrument_Sans']">m. 208</div>
                <div class="w-3 h-8 left-[360.11px] top-[150px] absolute text-right justify-start text-gray-600 text-xs font-normal font-['Instrument_Sans']">m. 264</div>
                <div class="w-32 h-8 left-[21px] top-[5px] absolute justify-start text-blue-700 text-lg font-normal font-['Instrument_Sans']">Last Session</div>
                <div class="w-36 h-7 left-[208px] top-[7px] absolute justify-start text-white text-lg font-normal font-['Instrument_Sans']">This Session</div>
            </div>
            <div class="w-72 left-[955px] top-[778.50px] absolute justify-start"><span class="text-white text-lg font-bold font-['Instrument_Sans']">TEMPO:<br/></span><span class="text-white text-2xl font-bold font-['Instrument_Sans']">10%</span><span class="text-white text-lg font-bold font-['Instrument_Sans']"> improvement<br/></span><span class="text-white text-lg font-normal font-['Instrument_Sans']">More, steady and spread over time<br/><br/></span><span class="text-white text-lg font-bold font-['Instrument_Sans']">PITCH ACCURACY:  </span><span class="text-white text-2xl font-bold font-['Instrument_Sans']">20%</span><span class="text-white text-lg font-bold font-['Instrument_Sans']"> improvement<br/></span><span class="text-white text-lg font-normal font-['Instrument_Sans']">Measures 10-14<br/></span><span class="text-blue-700 text-lg font-normal font-['Instrument_Sans']"><br/></span></div>
            <div class="w-96 h-64 left-[94px] top-[745px] absolute bg-white rounded-2xl"></div>
            <div class="w-48 left-[110px] top-[767px] absolute justify-start text-black text-lg font-bold font-['Instrument_Sans']">Top Problem Areas</div>
            <div class="size-9 left-[112px] top-[808px] absolute">
                <div class="size-9 left-0 top-0 absolute bg-violet-950 rounded-[5px]"></div>
                <div class="size-5 left-[9px] top-[9px] absolute text-center justify-center text-white text-lg font-bold font-['Instrument_Sans']">1</div>
            </div>
            <div class="size-9 left-[112px] top-[869px] absolute">
                <div class="size-9 left-0 top-0 absolute bg-violet-950 rounded-[5px]"></div>
                <div class="size-5 left-[9px] top-[9px] absolute text-center justify-center text-white text-lg font-bold font-['Instrument_Sans']">2</div>
            </div>
            <div class="w-72 h-12 left-[163px] top-[803px] absolute justify-center"><span class="text-black text-lg font-bold font-['Instrument_Sans']">Tempo:   </span><span class="text-black text-2xl font-bold font-['Instrument_Sans']">Rushing<br/></span><span class="text-black text-base font-normal font-['Instrument_Sans']">Measures 106-110</span></div>
            <div class="w-72 h-12 left-[163px] top-[864px] absolute justify-center"><span class="text-black text-lg font-bold font-['Instrument_Sans']">Tempo:   </span><span class="text-black text-2xl font-bold font-['Instrument_Sans']">Rushing<br/></span><span class="text-black text-base font-normal font-['Instrument_Sans']">Measures 106-110</span></div>
            <div class="size-28 left-[476px] top-[174px] absolute border"></div>
        </div>
       <AnalyzePanel analysis={analysis} showResults={false} />               
    </>
  )
}

export default App
