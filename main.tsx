import {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {createScene} from './planet'
import './style.css'

type Mode='intro'|'waiting'|'mic'|'tap'|'done'
function App(){
 const canvas=useRef<HTMLCanvasElement>(null)
 const [mode,set]=useState<Mode>('intro')
 const [humidity,update]=useState(0)
 const [level,meter]=useState(0)
 const input=useRef({held:false,until:0,session:0,read:():number=>0,stop:()=>{}})
 const control=input.current
 function change(next:Mode){
  control.session++
  control.stop()
  control.held=false
  control.until=0
  set(next)
 }
 async function start(){
  change('waiting')
  const id=control.session
  try{
   const ctx=new AudioContext()
   let stream:MediaStream|undefined
   control.stop=()=>{
    stream?.getTracks().forEach(track=>track.stop())
    if(ctx.state!=='closed')void ctx.close()
    control.stop=()=>{}
   }
   await ctx.resume()
   if(id!==control.session)return
   stream=await navigator.mediaDevices.getUserMedia({audio:true})
   if(id!==control.session){stream.getTracks().forEach(track=>track.stop());return}
   stream.getAudioTracks()[0].onended=()=>{if(id===control.session)change('tap')}
   const analyser=ctx.createAnalyser()
   ctx.createMediaStreamSource(stream).connect(analyser)
   const data=new Float32Array(analyser.fftSize)
   control.read=()=>{
    analyser.getFloatTimeDomainData(data)
    const rms=Math.sqrt(data.reduce((sum,x)=>sum+x*x,0)/data.length)
    return Math.min(1,Math.max(0,(rms-.012)*11))
   }
   set('mic')
  }catch{if(id===control.session)change('tap')}
 }
 const progress=useRef(0)
 const scene=useRef<ReturnType<typeof createScene>|null>(null)
 useEffect(()=>{
  const draw=scene.current??=createScene(canvas.current!)
  let last=performance.now(),frame=0
  function tick(now:number){
   const dt=Math.min(.06,(now-last)/1000)
   last=now
   const power=mode==='mic'?control.read():mode==='tap'&&(control.held||now<control.until)?1:0
   if(mode==='intro')progress.current=0
   if(mode==='mic'||mode==='tap'){
    progress.current=Math.max(0,Math.min(1,progress.current+dt*(power?power*.12:-.005)))
    if(progress.current===1)change('done')
   }
   update(Math.floor(progress.current*100));meter(Math.round(power*100))
   draw(now/1000,dt,progress.current,power)
   frame=requestAnimationFrame(tick)
  }
  frame=requestAnimationFrame(tick)
  const release=()=>{control.held=false}
  window.addEventListener('blur',release)
  return ()=>{cancelAnimationFrame(frame);window.removeEventListener('blur',release)}
 },[mode])
 useEffect(()=>()=>{control.session++;control.stop()},[])
 const done=mode==='done'
 return <>
 <canvas ref={canvas}/>
 <header><h1>KARAKARA <span>PLANET</span></h1>
 <strong>声で潤す、ぼくらの星。</strong></header>
 <main>
 <p aria-live="polite">{done?<>星は潤いました。あなたの喉はカラカラです。<br/>お水をひと口、どうぞ。</>:mode==='intro'?<>カラカラの星に、声を届けよう。<br/>あなたの声が雨になり、星を潤します。</>:mode==='waiting'?'マイクの許可を待っています…':mode==='tap'?'長押しでも、連続タップでも、雨が降るよ。':'星に向かって「あー」と声を出してみよう。'}</p>
 {mode==='intro'?<>
 <button onClick={start}><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4m-3 0h6"/></svg>声で潤す</button>
 <button className="link" onClick={()=>change('tap')}>マイクを使わずに遊ぶ</button></>:<>
 {mode!=='waiting'&&<section>湿度　{humidity}%<progress value={humidity} max="100"/>{mode==='mic'&&<>音量 <meter value={level} max="100"/></>}</section>}
 {mode==='tap'&&<button onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);control.held=true}} onLostPointerCapture={()=>control.held=false} onClick={()=>control.until=performance.now()+350} onContextMenu={e=>e.preventDefault()}>タップで雨を降らせる</button>}
 {(mode==='waiting'||mode==='mic')&&<button className="link" onClick={()=>change('tap')}>タップで雨を降らせる</button>}
 <button className={done?'':'link'} onClick={()=>change('intro')}>↻ リセット</button>
 </>}
 </main></>
}
createRoot(document.getElementById('root')!).render(<App/>)
