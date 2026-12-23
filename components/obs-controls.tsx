'use client'

import { useEffect, useRef, useState } from 'react'
import { Radio } from 'lucide-react'

async function digest(value: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return btoa(String.fromCharCode(...new Uint8Array(bytes)))
}

export function ObsControls() {
  const connection = useRef<WebSocket | null>(null)
  const [status, setStatus] = useState<'Offline'|'Connecting'|'Ready'|'Streaming'|'Updating'>('Offline')
  const [error, setError] = useState('')
  useEffect(() => () => { connection.current?.close(); connection.current = null }, [])

  function connect(password: string) {
    setError('')
    let socket: WebSocket
    try { socket = new WebSocket('ws://127.0.0.1:4455') }
    catch { setError('Local connection blocked. Open this page directly on your OBS computer or use OBS controls.'); return }
    connection.current = socket
    setStatus('Connecting')
    const timer = window.setTimeout(() => socket.close(), 10000)
    const sync = () => socket.send(JSON.stringify({op:6,d:{requestType:'GetStreamStatus',requestId:'status'}}))
    socket.onclose = () => {
      clearTimeout(timer)
      if (connection.current !== socket) return
      connection.current = null
      setStatus('Offline')
      setError('Disconnected. Check OBS WebSocket, password and browser local network access. Verify stream status in OBS.')
    }
    socket.onmessage = async event => {
      if(connection.current !== socket) return
      try {
        const {op,d} = JSON.parse(event.data)
        if(op===0){
          const auth = d.authentication
          const authentication = auth ? await digest(await digest(password + auth.salt) + auth.challenge) : undefined
          password = ''
          socket.send(JSON.stringify({op:1,d:{rpcVersion:1,eventSubscriptions:64,authentication}}))
        } else if(op===2) sync()
        else if(op===5 && d.eventType==='StreamStateChanged') {
          if(d.eventData.outputState==='OBS_WEBSOCKET_OUTPUT_STOPPED'||d.eventData.outputState==='OBS_WEBSOCKET_OUTPUT_STARTED') sync()
          else setStatus('Updating')
        } else if(op===7){
          if(d.requestType==='GetStreamStatus'){
            if(!d.requestStatus.result) return socket.close()
            clearTimeout(timer)
            setStatus(d.responseData.outputActive?'Streaming':'Ready')
          } else if(!d.requestStatus.result){setError('OBS rejected the request. Check your stream settings.');sync()}
          else window.setTimeout(()=>{if(socket.readyState===1)sync()},3000)
        }
      } catch { socket.close() }
    }
  }
  const streaming = status==='Streaming'
  function toggle(){
    const socket=connection.current
    if(socket?.readyState!==1 || !confirm(streaming?'Stop the current OBS stream?':'Stream the current OBS scene to the destination configured in OBS?')) return
    setError(''); setStatus('Updating')
    socket.send(JSON.stringify({op:6,d:{requestType:streaming?'StopStream':'StartStream',requestId:'stream'}}))
  }
  return <section className="border border-current/20 p-5">
    <div className="flex items-center justify-between"><h2 className="flex items-center gap-2 text-xl font-bold"><Radio size={20}/> YouTube Live</h2><span className="text-bug-gold">OBS · {status}</span></div>
    <ol className="my-4 grid list-decimal gap-2 pl-5">
      <li>In OBS Studio 28+, choose Settings → Stream → YouTube and connect your channel.</li>
      <li>Add your camera and microphone, then add the overlay below as a Browser Source above the camera at 1920 × 1080.</li>
      <li>Under Tools → WebSocket Server Settings, enable the server on port 4455 with authentication.</li>
    </ol>
    {status==='Offline'?<form className="grid gap-3" onSubmit={event=>{event.preventDefault();const form=event.currentTarget;connect(String(new FormData(form).get('password')));form.reset()}}>
      <label className="grid gap-2">OBS WebSocket password<input name="password" type="password" required autoComplete="off" className="border border-current/30 bg-transparent p-3" placeholder="Not your YouTube stream key"/></label>
      <button className="cursor-pointer bg-bug-gold p-3 font-bold text-bug-navy">Connect to local OBS</button>
    </form>:<button onClick={toggle} disabled={status==='Connecting'||status==='Updating'} className="w-full cursor-pointer bg-bug-gold p-3 font-bold text-bug-navy disabled:opacity-60">{streaming?'Stop streaming':status==='Ready'?'Start streaming':status+'…'}</button>}
    {error&&<p className="mt-2 text-bug-gold" role="alert">{error}</p>}
    <p className="mt-3 text-sm opacity-80">Use this page on the OBS computer. Closing it does not stop OBS. Confirm the broadcast and click Go Live if required in <a href="https://studio.youtube.com/" target="_blank" rel="noreferrer" className="underline">YouTube Studio</a>.</p>
  </section>
}
