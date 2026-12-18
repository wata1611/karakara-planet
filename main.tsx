import {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {createScene} from './planet'
import './style.css'

type Mode='intro'|'waiting'|'mic'|'tap'|'done'

// 雨音（ノイズ＋ローパス）と達成音（オシレータ）を合成する。音声ファイルは使わない。
function createSound(){
 let ctx:AudioContext|undefined,rainGain:GainNode|undefined
 function ensure(){
  if(!ctx){
   ctx=new AudioContext()
   const len=ctx.sampleRate*2,buf=ctx.createBuffer(1,len,ctx.sampleRate),data=buf.getChannelData(0)
   let last=0
   for(let i=0;i<len;i++){const white=Math.random()*2-1;last=(last+.02*white)/1.02;data[i]=last*3.2}
   const src=ctx.createBufferSource();src.buffer=buf;src.loop=true
   const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=1400
   rainGain=ctx.createGain();rainGain.gain.value=0
   src.connect(filter).connect(rainGain).connect(ctx.destination);src.start()
  }
  if(ctx.state==='suspended')void ctx.resume()
 }
 return {
  unlock:ensure,
  rain(power:number,on:boolean){
   if(!ctx||!rainGain)return
   // マイクへの回り込みを避けるため控えめな音量に抑える
   rainGain.gain.setTargetAtTime(on?power*.14:0,ctx.currentTime,.12)
  },
  chime(on:boolean){
   if(!on)return
   ensure()
   if(!ctx)return
   const notes=[523.25,659.25,783.99,1046.5]
   notes.forEach((freq,i)=>{
    const osc=ctx!.createOscillator(),gain=ctx!.createGain(),at=ctx!.currentTime+i*.13
    osc.type='sine';osc.frequency.value=freq
    gain.gain.setValueAtTime(0,at)
    gain.gain.linearRampToValueAtTime(.16,at+.02)
    gain.gain.exponentialRampToValueAtTime(.0001,at+.9)
    osc.connect(gain).connect(ctx!.destination);osc.start(at);osc.stop(at+1)
   })
  }
 }
}

const stageCopy=(h:number)=>h>=75?'あと少しで満開だ':h>=50?'いい調子、そのまま！':h>=25?'お、しっとりしてきた':'まだカラカラ…声を届けよう'

function App(){
 const canvas=useRef<HTMLCanvasElement>(null)
 const [mode,set]=useState<Mode>('intro')
 const [humidity,update]=useState(0)
 const [level,meter]=useState(0)
 const [soundOn,setSoundOn]=useState(true)
 const [copied,setCopied]=useState(false)
 const [seconds,setSeconds]=useState(0)
 const startedAt=useRef(0)
 const soundOnRef=useRef(true)
 const sound=useRef<ReturnType<typeof createSound>|null>(null)
 sound.current??=createSound()
 const input=useRef({held:false,until:0,session:0,read:():number=>0,stop:()=>{}})
 const control=input.current
 function change(next:Mode){
  control.session++
  control.stop()
  control.held=false
  control.until=0
  if(next==='intro'){setCopied(false);startedAt.current=0;setSeconds(0)}
  set(next)
 }
 function toggleSound(){
  const next=!soundOn
  setSoundOn(next);soundOnRef.current=next
  if(next)sound.current!.unlock()
  else sound.current!.rain(0,false)
 }
 async function share(){
  const text=`KARAKARA PLANETで${seconds?`${seconds}秒かけて`:''}星を潤しました。星は潤いました。あなたの喉はカラカラです。 #KARAKARA_PLANET`
  const url=location.href
  try{
   if(navigator.share){await navigator.share({title:'KARAKARA PLANET',text,url});return}
   throw new Error('no share')
  }catch(e){
   if(e instanceof Error&&e.name==='AbortError')return
   try{await navigator.clipboard.writeText(`${text}\n${url}`);setCopied(true)}catch{/* clipboard不可時は無言で諦める */}
  }
 }
 async function start(){
  sound.current!.unlock()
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
    return Math.min(1,Math.max(0,(rms-.01)*14))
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
   const power=mode==='mic'?control.read():mode==='tap'&&(control.held||now<control.until)?.85:0
   if(mode==='intro')progress.current=0
   if(mode==='mic'||mode==='tap'){
    if(power&&!startedAt.current)startedAt.current=now
    if(startedAt.current)setSeconds(Math.max(1,Math.round((now-startedAt.current)/1000)))
    progress.current=Math.max(0,Math.min(1,progress.current+dt*(power?power*.12:-.005)))
    if(progress.current===1){sound.current!.chime(soundOnRef.current);change('done')}
   }
   sound.current!.rain(mode==='mic'||mode==='tap'?power:0,soundOnRef.current)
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
 const playing=mode==='mic'||mode==='tap'
 return <>
 <canvas ref={canvas}/>
 <button className="sound" aria-label={soundOn?'音を消す':'音を出す'} aria-pressed={soundOn} onClick={toggleSound}>{soundOn?'♪ 音ON':'音OFF'}</button>
 <header><h1>KARAKARA <span>PLANET</span></h1>
 <strong>声で潤す、ぼくらの星。</strong></header>
 <main>
 <p aria-live="polite">{done?<>星は潤いました。あなたの喉はカラカラです。{seconds?`（${seconds}秒）`:''}<br/>お水をひと口、どうぞ。</>:mode==='intro'?<>カラカラの星に、声を届けよう。<br/>あなたの声が雨になり、星を潤します。</>:mode==='waiting'?'マイクの許可を待っています…':<>{stageCopy(humidity)}<br/>{mode==='tap'?'長押しでも、連続タップでも、雨が降るよ。':'星に向かって「あー」と声を出してみよう。'}</>}</p>
 {mode==='intro'?<>
 <button onClick={start}><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4m-3 0h6"/></svg>声で潤す</button>
 <button className="link" onClick={()=>{sound.current!.unlock();change('tap')}}>マイクを使わずに遊ぶ</button></>:<>
 {mode!=='waiting'&&<section>{humidity>=100?'満開':humidity>=75?'みどりの星':humidity>=50?'うるおってきた':humidity>=25?'しっとり':'カラカラ'}　湿度 {humidity}%<progress value={humidity} max="100" aria-label="湿度"/>喉カラカラ度 {humidity}%{mode==='mic'&&<>音量 <meter value={level} max="100" aria-label="音量"/></>}</section>}
 {mode==='tap'&&<button aria-label="タップで雨を降らせる" onPointerDown={e=>{sound.current!.unlock();e.currentTarget.setPointerCapture(e.pointerId);control.held=true}} onLostPointerCapture={()=>control.held=false} onClick={()=>control.until=performance.now()+350} onContextMenu={e=>e.preventDefault()}>タップで雨を降らせる</button>}
 {(mode==='waiting'||mode==='mic')&&<button className="link" onClick={()=>change('tap')}>タップで雨を降らせる</button>}
 {done&&<button onClick={share}>{copied?'コピーしました':'結果をシェア'}</button>}
 <button className={done?'link':playing?'link':''} onClick={()=>change('intro')}>↻ リセット</button>
 </>}
 </main></>
}
createRoot(document.getElementById('root')!).render(<App/>)
