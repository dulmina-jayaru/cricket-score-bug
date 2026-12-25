'use client'

import {useEffect, useRef, useState} from 'react'
import {Radio, Video, VideoOff, Mic, MicOff} from 'lucide-react'
import {ProgramLayer} from './program-layer'

function paint(canvas:HTMLCanvasElement, video:HTMLVideoElement, layer:HTMLCanvasElement, showCamera:boolean) {
  const ctx=canvas.getContext('2d')!
  const w=video.videoWidth,h=video.videoHeight
  if(showCamera&&w&&h){
    const scale=Math.max(1280/w,720/h)
    ctx.drawImage(video,(1280-w*scale)/2,(720-h*scale)/2,w*scale,h*scale)
  } else {
    ctx.fillStyle='#1b2532'
    ctx.fillRect(0,0,1280,720)
  }
  ctx.drawImage(layer,0,0,1280,720)
}

export function YoutubeControls({children,open,setOpen,onSending}:{children:React.ReactNode;open:boolean;setOpen:(open:boolean)=>void;onSending:(sending:boolean)=>void}) {
  const [facing,setFacing]=useState('environment')
  const frame=useRef<HTMLCanvasElement|null>(null)
  const canvas=useRef<HTMLCanvasElement>(null)
  const session=useRef<AbortController|null>(null)
  const audio=useRef<MediaStreamTrack|null>(null)
  const [status,setStatus]=useState<'Offline'|'Opening'|'Preview'|'Encoding'|'Sending'>('Offline')
  const [error,setError]=useState('')
  const [muted,setMuted]=useState(false)
  const [cameraOn,setCameraOn]=useState(true)
  const cameraOnRef=useRef(true)
  const videoTrack=useRef<MediaStreamTrack|null>(null)
  function toggleCamera(){
    const next=!cameraOnRef.current
    cameraOnRef.current=next
    if(videoTrack.current)videoTrack.current.enabled=next
    setCameraOn(next)
  }
  const active=status==='Encoding'||status==='Sending'
  useEffect(()=>()=>session.current?.abort(),[])
  function stop(message='') {
    session.current?.abort();session.current=null;audio.current=null;videoTrack.current=null
    setStatus('Offline');setError(message);onSending?.(false);setMuted(false)
  }
  async function preview() {
    const controller=new AbortController();session.current=controller
    const {signal}=controller
    setError('');setStatus('Opening')
    try {
      const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:facing},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:25}},audio:true})
      const release=()=>stream.getTracks().forEach(t=>t.stop())
      if(signal.aborted)return release()
      audio.current=stream.getAudioTracks()[0]
      videoTrack.current=stream.getVideoTracks()[0]??null
      if(videoTrack.current)videoTrack.current.enabled=cameraOnRef.current
      const video=document.createElement('video');video.muted=true;video.playsInline=true;video.srcObject=stream
      let timer=0
      signal.addEventListener('abort',()=>{clearInterval(timer);release();video.srcObject=null},{once:true})
      for(const track of stream.getTracks())track.onended=()=>{if(!signal.aborted)stop('Camera or microphone disconnected.')}
      await video.play()
      if(signal.aborted)return
      let ready=false
      timer=window.setInterval(()=>{
        if(canvas.current&&frame.current&&(video.videoWidth||!cameraOnRef.current)){
          paint(canvas.current,video,frame.current,cameraOnRef.current)
          if(!ready){ready=true;setStatus('Preview')}
        }
      },40)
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
  return <section className="border border-[#29313c] bg-[#111923] text-sm">
    <div className="flex h-8 items-center justify-between border-b border-[#29313c] px-3 text-[10px] font-bold tracking-[.18em]">
      <h2 className="flex items-center gap-2"><span className="size-2 rounded-full bg-[#d94f4f]"/>PROGRAM</h2>
      <span role="status" className="text-bug-gold">{status==='Offline'?'16:9':status==='Preview'?(cameraOn?'CAMERA ON':'SCOREBUG ONLY'):status.toUpperCase()+(cameraOn?'':' · SCOREBUG ONLY')}</span>
    </div>
    <div className="relative aspect-video overflow-hidden bg-[#1b2532] [container-type:inline-size]">
      {status==='Offline'?<><div className="absolute inset-0 grid grid-cols-8 opacity-15">{Array.from({length:8},(_,i)=><div key={i} className="border-r border-current"/>)}</div>{children}</>:<>
        <ProgramLayer frame={frame} onError={()=>stop('Program graphics could not load. Check your connection and retry.')}>{children}</ProgramLayer>
        <canvas aria-label="Program camera and graphics" width={1280} height={720} ref={canvas} className="block w-full"/>
      </>}
    </div>
    <div className="p-2">
      <div className="flex flex-wrap items-stretch gap-2 text-xs">
        {status==='Offline'?<>
          <select aria-label="Program camera" className="min-h-10 border border-current/30 bg-[#111923] px-2" value={facing} onChange={e=>setFacing(e.target.value)}><option value="environment">Rear</option><option value="user">Front</option></select>
          <button onClick={preview} className="flex min-h-10 flex-1 items-center justify-center gap-1 bg-bug-gold px-2 font-bold text-bug-navy"><Video size={16}/> Open program</button>
        </>:<div className="flex min-h-10 flex-1 gap-2">
          {videoTrack.current&&<button className="flex items-center gap-2 border border-current/30 px-3" aria-pressed={!cameraOn} onClick={toggleCamera}>{cameraOn?<VideoOff size={16}/>:<Video size={16}/>}{cameraOn?'Camera off':'Camera on'}</button>}
          {audio.current&&<button className="flex items-center gap-2 border border-current/30 px-3" onClick={()=>{audio.current!.enabled=muted;setMuted(!muted)}}>{muted?<MicOff size={16}/>:<Mic size={16}/>}{muted?'Unmute':'Mute'}</button>}
          <button className="flex-1 border border-current/30 py-2 font-bold" onClick={()=>stop(active?'Sending stopped. End the event in YouTube Studio.':'')}>{active?'Stop sending':status==='Opening'?'Cancel':'Close program'}</button></div>}
        <button className="flex min-h-10 items-center gap-1 border border-current/30 px-3 font-bold" aria-expanded={open} onClick={()=>setOpen(!open)}><Radio size={15}/> YouTube</button>
      </div>
      {error&&<p role="alert" className="mt-3 text-bug-gold">{error}</p>}
    </div>
    {open&&<div className="border-t border-current/20 p-3"><div className="grid min-w-0 gap-3">
        {status==='Offline'&&<p className="text-bug-gold">Open the program above. YouTube uses this Program picture and audio. You can switch the camera off or on at any time — the scorebug always stays on air.</p>}
        <p>In <a href="https://studio.youtube.com/" target="_blank" rel="noreferrer" className="text-bug-gold underline">YouTube Studio</a>, create a live stream with an HLS key. Enable auto-start and auto-stop for one-device use.</p>
        {status==='Preview'&&<form className="grid gap-2" onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const key=String(new FormData(form).get('key'));form.reset();void start(key)}}>
          <label className="grid gap-1">YouTube HLS stream key<input className="w-full border border-current/40 p-2" type="password" name="key" required pattern="[a-zA-Z0-9_\-]{8,128}" autoComplete="off" placeholder="Sent only to YouTube"/></label>
          <button className="cursor-pointer bg-bug-gold p-3 font-bold text-bug-navy">Start sending to YouTube</button></form>}
        <p>{active?'Sending does not confirm YouTube acceptance. ':''}Score in this tab while streaming. You can collapse this panel. Keep your phone unlocked and this tab in front.</p>
        {!active&&<a className="text-bug-gold underline" target="_blank" rel="noreferrer" href="/stream">Share live data & API</a>}
      </div>
    </div>}
  </section>
}
