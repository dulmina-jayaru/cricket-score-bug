'use client'

import { useRef } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'

gsap.registerPlugin(useGSAP)

// Broadcast motion language. Everything animates transform/opacity/clip-path
// only (never filter blur) so text stays sharp and the GPU keeps 60fps.
// Motion is layered: a fast "whip" leads, the main element overshoots and
// settles, secondary elements follow 40–120ms behind — that overlap is what
// separates organic broadcast motion from mechanical one-at-a-time tweens.
export const EASE = {
  whip: 'expo.inOut',
  land: 'expo.out',
  pop: 'back.out(2.2)',
  settle: 'back.out(1.4)',
  exit: 'power4.in',
  soft: 'sine.inOut',
}

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

// Counts `[data-count]` elements up from zero, preserving decimal places, so
// stats "tick" onto screen like a real broadcast data drop.
export function countUp(tl: gsap.core.Timeline, root: HTMLElement, at: number) {
  root.querySelectorAll<HTMLElement>('[data-count]').forEach((el, i) => {
    const raw = el.dataset.count ?? ''
    const target = Number(raw)
    if (!Number.isFinite(target) || raw.trim() === '') return
    const decimals = raw.includes('.') ? raw.split('.')[1].length : 0
    const counter = { v: 0 }
    el.textContent = (0).toFixed(decimals)
    tl.to(counter, {
      v: target,
      duration: 0.9,
      ease: 'power3.out',
      onUpdate: () => { el.textContent = counter.v.toFixed(decimals) },
    }, at + i * 0.04)
  })
}

// Self-closing event title (FOUR / SIX / WICKET / …): accent whip streak
// sweeps the frame, a skewed slab slams in behind, letters pop up with
// overshoot, rule wipes, detail tracks in, a short breathing hold, then the
// whole graphic whips back out on its own.
export function EventTitle({ title, detail, accent, hold = 2.6 }: { title: string; detail?: string; accent: string; hold?: number }) {
  const scope = useRef<HTMLDivElement>(null)

  useGSAP(() => {
    const q = gsap.utils.selector(scope)
    if (prefersReducedMotion()) {
      gsap.timeline()
        .from(scope.current, { autoAlpha: 0, duration: 0.3 })
        .to(scope.current, { autoAlpha: 0, duration: 0.3 }, `+=${hold + 1}`)
      return
    }

    const tl = gsap.timeline({ defaults: { overwrite: 'auto' } })
    gsap.set(scope.current, { autoAlpha: 1 })

    tl.fromTo(q('.ev-streak'), { xPercent: -130, scaleX: 0.3 }, { xPercent: 130, scaleX: 1.4, duration: 0.6, ease: EASE.whip }, 0)
      .fromTo(q('.ev-streak-2'), { xPercent: -130 }, { xPercent: 130, duration: 0.7, ease: EASE.whip }, 0.06)
      .fromTo(q('.ev-plate'), { scaleX: 0, skewX: -28, transformOrigin: '0% 50%' }, { scaleX: 1, skewX: -12, duration: 0.55, ease: EASE.land }, 0.16)
      .fromTo(q('.ev-plate-shadow'), { autoAlpha: 0, x: 0, y: 0 }, { autoAlpha: 1, x: '0.6vw', y: '0.6vw', duration: 0.6, ease: EASE.land }, 0.3)
      .fromTo(q('.ev-char'),
        { yPercent: 120, rotateX: -85, scale: 0.55, autoAlpha: 0, transformOrigin: '50% 100%' },
        { yPercent: 0, rotateX: 0, scale: 1, autoAlpha: 1, duration: 0.75, ease: EASE.pop, stagger: { each: 0.04, from: 'start' } }, 0.24)
      .fromTo(q('.ev-title'), { x: '-3vw' }, { x: 0, duration: 0.9, ease: EASE.land }, 0.24)
      .fromTo(q('.ev-glow'), { autoAlpha: 0, scale: 0.6 }, { autoAlpha: 1, scale: 1, duration: 0.8, ease: EASE.land }, 0.34)
      .fromTo(q('.ev-rule'), { scaleX: 0, transformOrigin: '0% 50%' }, { scaleX: 1, duration: 0.6, ease: EASE.land }, 0.46)
      .fromTo(q('.ev-detail'), { autoAlpha: 0, y: 14, letterSpacing: '0.7em' }, { autoAlpha: 1, y: 0, letterSpacing: '0.24em', duration: 0.8, ease: 'power3.out' }, 0.54)
      // Living hold — slow drift + breathing glow instead of a frozen frame.
      .to(q('.ev-title'), { scale: 1.035, duration: hold / 2, ease: EASE.soft, yoyo: true, repeat: 1 }, 1.2)
      .to(q('.ev-glow'), { autoAlpha: 0.55, duration: hold / 2, ease: EASE.soft, yoyo: true, repeat: 1 }, 1.2)
      .to(q('.ev-group'), { x: '0.8vw', duration: hold, ease: 'none' }, 1.2)

    const out = 1.2 + hold
    tl.to(q('.ev-detail'), { autoAlpha: 0, y: -10, duration: 0.25, ease: EASE.exit }, out)
      .to(q('.ev-rule'), { scaleX: 0, transformOrigin: '100% 50%', duration: 0.3, ease: EASE.exit }, out)
      .to(q('.ev-char'), { yPercent: -110, autoAlpha: 0, duration: 0.35, ease: EASE.exit, stagger: { each: 0.025, from: 'end' } }, out + 0.05)
      .to(q('.ev-glow'), { autoAlpha: 0, duration: 0.3 }, out + 0.1)
      .to(q('.ev-plate-shadow'), { autoAlpha: 0, duration: 0.2 }, out + 0.15)
      .to(q('.ev-plate'), { scaleX: 0, transformOrigin: '100% 50%', duration: 0.4, ease: EASE.exit }, out + 0.2)
      .fromTo(q('.ev-streak'), { xPercent: -130, scaleX: 0.3 }, { xPercent: 130, scaleX: 1.4, duration: 0.55, ease: EASE.whip }, out + 0.25)
      .set(scope.current, { autoAlpha: 0 })
  }, { scope, dependencies: [title, detail, hold] })

  return (
    <div ref={scope} className="invisible pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden pb-[22%]" role="status" aria-label={detail ? `${title}. ${detail}` : title}>
      <span aria-hidden className="ev-streak absolute left-0 top-[44%] h-[1.1vw] w-full -skew-x-[30deg]" style={{ background: `linear-gradient(90deg, transparent, ${accent}, #ffffff, ${accent}, transparent)` }} />
      <span aria-hidden className="ev-streak-2 absolute left-0 top-[56%] h-[0.35vw] w-full -skew-x-[30deg] bg-white/80" />

      <div aria-hidden className="ev-group relative flex flex-col items-center gap-[0.8vw]">
        <span className="ev-glow absolute left-1/2 top-1/2 h-[16vw] w-[42vw] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: `radial-gradient(closest-side, ${accent}55, transparent)` }} />
        <div className="relative">
          <span className="ev-plate-shadow absolute inset-[-0.6vw_-2.6vw] bg-black/55" style={{ transform: 'skewX(-12deg)' }} />
          <span className="ev-plate absolute inset-[-0.6vw_-2.6vw] border-l-[0.5vw] bg-[#0a1422]/90" style={{ borderColor: accent }} />
          <b className="ev-title relative block font-condensed text-[7vw] font-black uppercase leading-[0.9] tracking-[0.04em]" style={{ color: accent, perspective: '700px', textShadow: '0 0.35vw 0 rgba(0,0,0,0.45), 0 0.8vw 2.4vw rgba(0,0,0,0.65)' }}>
            {Array.from(title).map((ch, i) => (
              <span key={`${ch}-${i}`} className="ev-char inline-block will-change-transform">{ch === ' ' ? '\u00A0' : ch}</span>
            ))}
          </b>
        </div>
        <span className="ev-rule block h-[0.35vw] w-[18vw]" style={{ backgroundColor: accent, boxShadow: `0 0 1.2vw ${accent}` }} />
        {/* Always mounted so the timeline has a stable target; hidden when empty. */}
        <span className={`ev-detail bg-black/40 px-[1vw] py-[0.3vw] font-sans text-[1.5vw] font-bold uppercase text-white shadow-[0_0.4vw_1.2vw_rgba(0,0,0,0.6)] ${detail ? 'block' : 'hidden'}`}>{detail}</span>
      </div>
    </div>
  )
}

// Panel entrance for data graphics and player cards. Children opt in with
// data-motion attributes:
//   edge  – accent bar that grows vertically first
//   item  – lines that rise in with stagger
//   row   – table rows that slide in from the left
//   bar   – chart bars that grow from the baseline with overshoot
//   [data-count="12.5"] – numbers that tick up
export function MotionPanel({ className, style, children }: { className?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  const scope = useRef<HTMLDivElement>(null)

  useGSAP(() => {
    const root = scope.current
    if (!root) return
    const q = gsap.utils.selector(scope)
    if (prefersReducedMotion()) {
      gsap.from(root, { autoAlpha: 0, duration: 0.3 })
      return
    }
    const tl = gsap.timeline()
    tl.fromTo(root,
      { clipPath: 'inset(0% 100% 0% 0%)', x: -36, autoAlpha: 1 },
      { clipPath: 'inset(0% 0% 0% 0%)', x: 0, duration: 0.7, ease: EASE.whip }, 0)
      .fromTo(root, { boxShadow: '0 0 0 rgba(0,0,0,0)' }, { boxShadow: '0 18px 42px rgba(0,0,0,0.55), 0 4px 10px rgba(0,0,0,0.4)', duration: 0.8, ease: EASE.land }, 0.2)
    // Layers are optional per graphic; skip the tween when a layer is absent.
    const layer = (name: string, from: gsap.TweenVars, to: gsap.TweenVars, at: number) => {
      const targets = q(`[data-motion="${name}"]`)
      if (targets.length) tl.fromTo(targets, from, to, at)
    }
    layer('edge', { scaleY: 0, transformOrigin: '50% 0%' }, { scaleY: 1, duration: 0.5, ease: EASE.settle }, 0.05)
    layer('item', { y: 16, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.6, ease: 'power3.out', stagger: 0.06 }, 0.32)
    layer('row', { x: -28, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.55, ease: 'power3.out', stagger: 0.05 }, 0.38)
    layer('bar', { scaleY: 0, transformOrigin: '50% 100%' }, { scaleY: 1, duration: 0.7, ease: EASE.settle, stagger: 0.05 }, 0.42)
    countUp(tl, root, 0.45)
  }, { scope })

  return <div ref={scope} className={className} style={style}>{children}</div>
}

// Lightweight stagger for content swaps inside an already-visible panel
// (e.g. toggling a player card between CAREER and MATCH). Remount with a new
// key to replay.
export function MotionSwap({ className, children }: { className?: string; children: React.ReactNode }) {
  const scope = useRef<HTMLDivElement>(null)
  useGSAP(() => {
    const root = scope.current
    if (!root || prefersReducedMotion()) return
    const tl = gsap.timeline()
    tl.fromTo(root.children, { y: 10, autoAlpha: 0, scale: 0.9 }, { y: 0, autoAlpha: 1, scale: 1, duration: 0.5, ease: EASE.pop, stagger: 0.04 }, 0)
    countUp(tl, root, 0.05)
  }, { scope })
  return <div ref={scope} className={className}>{children}</div>
}
