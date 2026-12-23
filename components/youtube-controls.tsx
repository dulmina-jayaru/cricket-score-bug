'use client'

import {useEffect, useRef, useState} from 'react'
import useSWR from 'swr'
import {Radio, Video, Mic, MicOff} from 'lucide-react'
import {overs,type MatchState} from '@/lib/cricket'

function paint(canvas:HTMLCanvasElement, video:HTMLVideoElement, s:MatchState) {
  const ctx=canvas.getContext('2d')!
  const w=video.videoWidth,h=video.videoHeight
  if(!w||!h)return
  const scale=Math.max(1280/w,720/h)
  ctx.drawImage(video,(1280-w*scale)/2,(720-h*scale)/2,w*scale,h*scale)
  ctx.fillStyle='#16233c';ctx.fillRect(50,594,1180,80)
  ctx.fillStyle='#e9a928';ctx.fillRect(50,594,316,80)
  ctx.fillStyle='#16233c';ctx.font='bold 36px sans-serif'
  ctx.fillText(`${s.batting}  ${s.runs}/${s.wickets}`,70,647,275)
  ctx.fillStyle='#fff';ctx.font='bold 27px sans-serif'
  ctx.fillText(`${overs(s.legalBalls)} / ${s.maxOvers} OV`,390,644,210)
  ctx.font='bold 23px sans-serif'
  ctx.fillText(s.result || `${s.striker} *    ${s.nonStriker}`,630,627,565)
  ctx.fillStyle='#e9a928';ctx.font='21px sans-serif'
  ctx.fillText(`${s.bowling}  •  ${s.bowler}${s.target?'    TARGET '+s.target:''}    ${s.deliveries.slice(-6).map(d=>d.label).join('  ')}`,630,659,565)
}

export function YoutubeControls({state,onSending}:{state?:MatchState;onSending?:(sending:boolean)=>void}) {
  const {data}=useSWR<MatchState>(state?null:'/api/match',async url=>{const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw Error();return r.json()},{refreshInterval:2500})
  const match=useRef(state??data)
  useEffect(()=>{match.current=state??data},[state,data])
  const canvas=useRef<HTMLCanvasElement>(null)
  const session=useRef<AbortController|null>(null)
  const audio=useRef<MediaStreamTrack|null>(null)
  const [status,setStatus]=useState<'Offline'|'Opening'|'Preview'|'Encoding'|'Sending'>('Offline')
  const [error,setError]=useState('')
  const [muted,setMuted]=useState(false)
  const active=status==='Encoding'||status==='Sending'
  useEffect(()=>()=>session.current?.abort(),[])
  function stop(message='') {
    session.current?.abort();session.current=null;audio.current=null
    setStatus('Offline');setError(message);onSending?.(false);setMuted(false)
  }
  async function preview() {
    const controller=new AbortController();session.current=controller
    const {signal}=controller
    setError('');setStatus('Opening')
    try {
      const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:25}},audio:true})
      const release=()=>stream.getTracks().forEach(t=>t.stop())
      if(signal.aborted)return release()
      audio.current=stream.getAudioTracks()[0]
      const video=document.createElement('video');video.muted=true;video.playsInline=true;video.srcObject=stream
      let timer=0
      signal.addEventListener('abort',()=>{clearInterval(timer);release();video.srcObject=null},{once:true})
      for(const track of stream.getTracks())track.onended=()=>{if(!signal.aborted)stop('Camera or microphone disconnected.')}
      await video.play()
      if(signal.aborted)return
      timer=window.setInterval(()=>{if(canvas.current&&match.current)paint(canvas.current,video,match.current)},40)
      setStatus('Preview')
    } catch {if(!signal.aborted)stop('Allow camera and microphone access on the published HTTPS site, then retry.')}
  }
  async function start(key:string){
    const signal=session.current!.signal
    setStatus('Encoding')
    window.addEventListener('beforeunload',event=>{event.preventDefault();event.returnValue=true},{signal})
    navigator.wakeLock?.request('screen').then(lock=>{if(signal.aborted)void lock.release();else signal.addEventListener('abort',()=>void lock.release())}).catch(()=>{})
    try {
      const {broadcast}=await import('@/lib/youtube')
      if(signal.aborted)return
      await broadcast(canvas.current!,audio.current!,key,signal,()=>{setStatus('Sending');onSending?.(true)},stop)
    } catch(e){if(!signal.aborted)stop(e instanceof Error&&e.message.startsWith('H.264')?e.message:'Encoder unavailable. Try the latest Chrome or Safari.')}
  }
  return <section className="bg-bug-navy text-bug-cream p-4 text-sm">
    <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-5">
      <div className="min-w-0 flex-[1_1_300px]">
        <h2 className="mb-3 flex items-center gap-2 text-xl font-bold"><Radio size={20}/> YouTube Live <span role="status" className="ml-auto text-sm text-bug-gold">{status}</span></h2>
        {status!=='Offline'&&<canvas aria-label="Camera and live score preview" width={1280} height={720} ref={canvas} className="mb-3 w-full border border-current/20"/>}
        {status==='Offline'?<button disabled={!state&&!data} onClick={preview} className="flex w-full cursor-pointer items-center justify-center gap-2 bg-bug-gold py-3 font-bold text-bug-navy"><Video size={18}/> Preview camera & microphone</button>:<div className="flex gap-2">
          {audio.current&&<button className="flex items-center gap-2 border border-current/30 px-3" onClick={()=>{audio.current!.enabled=muted;setMuted(!muted)}}>{muted?<MicOff size={16}/>:<Mic size={16}/>}{muted?'Unmute':'Mute'}</button>}
          <button className="flex-1 border border-current/30 py-2 font-bold" onClick={()=>stop(active?'Sending stopped. End the event in YouTube Studio.':'')}>{active?'Stop sending':'Close preview'}</button></div>}
        {error&&<p role="alert" className="mt-3 text-bug-gold">{error}</p>}
      </div>
      <div className="grid min-w-0 flex-[1_1_300px] gap-3">
        <p>In <a href="https://studio.youtube.com/" target="_blank" rel="noreferrer" className="text-bug-gold underline">YouTube Studio</a>, create a live stream with an HLS key. Enable auto-start and auto-stop for one-device use.</p>
        {status==='Preview'&&<form className="grid gap-2" onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const key=String(new FormData(form).get('key'));form.reset();void start(key)}}>
          <label className="grid gap-1">YouTube HLS stream key<input className="w-full border border-current/40 p-2" type="password" name="key" required pattern="[a-zA-Z0-9_\-]{8,128}" autoComplete="off" placeholder="Sent only to YouTube"/></label>
          <button className="cursor-pointer bg-bug-gold p-3 font-bold text-bug-navy">Start sending to YouTube</button></form>}
        <p>{active?'YouTube does not report acceptance here. Confirm live status in Studio. ':'720p · Camera, microphone and live score. '}Keep this tab visible and the screen unlocked while scoring.</p>
        {state&&<a className="text-bug-gold underline" target="_blank" rel="noreferrer" href="/stream">Share live data & API</a>}
      </div>
    </div>
  </section>
}
