'use client'

import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
export function ProgramLayer({children, frame, onError}: {
  children: React.ReactNode
  frame: React.RefObject<HTMLCanvasElement | null>
  onError: () => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const failure = useRef(onError)
  failure.current = onError
  useEffect(() => {
    const node = root.current!
    let disposed = false, dirty = true
    const observer = new MutationObserver(() => { dirty = true })
    observer.observe(node, {attributes:true, characterData:true, childList:true, subtree:true})
    async function render() {
      const {createContext, destroyContext, domToCanvas} = await import('modern-screenshot')
      await document.fonts.ready
      if (disposed) return
      const context = await createContext(node, {width:1280,height:720,scale:1,timeout:2500})
      try {
        while (!disposed) {
          if (dirty || node.getAnimations({subtree:true}).length) {
            dirty = false
            const layer = await domToCanvas(context)
            if (disposed) break
            frame.current = layer
          }
          await new Promise<void>(resolve => { window.setTimeout(resolve, dirty ? 40 : 80) })
        }
      } finally { destroyContext(context) }
    }
    void render().catch(()=>{if(!disposed)failure.current()})
    return () => {
      disposed = true
      observer.disconnect()
      frame.current = null
    }
  },[frame])
  // A portal keeps layout and animation running when the scoring panel is collapsed.
  return createPortal(<div aria-hidden="true" style={{position:'fixed',left:-1400,top:0,pointerEvents:'none'}}>
    <div ref={root} style={{width:1280,height:720,position:'relative',overflow:'hidden',containerType:'inline-size'}}>
      {children}
    </div>
  </div>, document.body)
}
