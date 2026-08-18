'use client'

import { useEffect, useRef, useState } from 'react'
import { Video, VideoOff } from 'lucide-react'

type Status = 'idle' | 'requesting' | 'live' | 'denied' | 'unsupported' | 'error'

// Live device webcam used as the studio camera plate. The 3D AR layer (intro,
// innings summary, winner) renders on a transparent canvas on top of this feed
// via CSS stacking, so on-air graphics genuinely appear composited into camera
// space rather than replacing it.
export function CameraFeed({ className = '' }: { className?: string }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [status, setStatus] = useState<Status>('idle')

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setStatus('unsupported')
      return
    }
    let stream: MediaStream | null = null
    let cancelled = false
    setStatus('requesting')
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
      .then((s) => {
        if (cancelled) { s.getTracks().forEach((t) => t.stop()); return }
        stream = s
        if (videoRef.current) videoRef.current.srcObject = s
        setStatus('live')
      })
      .catch((err) => {
        if (cancelled) return
        setStatus(err?.name === 'NotAllowedError' ? 'denied' : 'error')
      })
    return () => {
      cancelled = true
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  return (
    <div className={`absolute inset-0 overflow-hidden bg-[#08111f] ${className}`}>
      <video ref={videoRef} autoPlay playsInline muted crossOrigin="anonymous" className={`h-full w-full object-cover ${status === 'live' ? 'opacity-100' : 'opacity-0'}`} />
      {status !== 'live' ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#0b1526] text-white/60">
          {status === 'requesting' ? <><Video size={22} className="animate-pulse" /><p className="text-[11px] font-bold tracking-widest">REQUESTING CAMERA…</p></> : null}
          {status === 'denied' ? <><VideoOff size={22} /><p className="max-w-[70%] text-center text-[11px] font-bold tracking-wide">CAMERA ACCESS DENIED — allow camera permission for the browser to show the live feed</p></> : null}
          {(status === 'unsupported' || status === 'error') ? <><VideoOff size={22} /><p className="text-[11px] font-bold tracking-widest">NO CAMERA FEED AVAILABLE</p></> : null}
        </div>
      ) : null}
    </div>
  )
}
