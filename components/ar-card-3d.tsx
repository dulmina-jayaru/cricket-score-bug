'use client'

import { Canvas } from '@react-three/fiber'
import { Float, Html } from '@react-three/drei'
import { Suspense, useEffect, useRef } from 'react'
import gsap from 'gsap'
import type * as THREE from 'three'

// A single reusable "AR broadcast card": a translucent glass panel with a
// colored accent edge that animates in (scale + tilt settle) and gently
// floats, hosting real DOM content via drei's <Html transform>. Used for
// every graphic in the library so on-air content reads as a genuine 3D
// object composited into camera space rather than a flat 2D box.
function CardRig({ accent, width, panel, children }: { accent: string; width: number; panel: boolean; children: React.ReactNode }) {
  const group = useRef<THREE.Group>(null)
  // Whip in from the left with a swing on Y, then overshoot and settle —
  // the same motion language as the DOM graphics in broadcast-motion.tsx.
  useEffect(() => {
    const g = group.current
    if (!g) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const tl = gsap.timeline()
    tl.fromTo(g.position, { x: -2.4, y: -0.25 }, { x: 0, y: 0, duration: 0.8, ease: 'expo.out' }, 0)
      .fromTo(g.rotation, { y: -0.9, x: 0.25, z: 0.06 }, { y: 0, x: 0, z: 0, duration: 1.1, ease: 'back.out(1.6)' }, 0)
      .fromTo(g.scale, { x: 0.55, y: 0.55, z: 0.55 }, { x: 1, y: 1, z: 1, duration: 0.9, ease: 'back.out(1.8)' }, 0)
    return () => { tl.kill() }
  }, [])
  const height = width * 0.58
  return (
    <Float speed={1.1} rotationIntensity={0.05} floatIntensity={0.16}>
      <group ref={group}>
        {panel ? (
          <>
            <mesh position={[0, 0, -0.08]}>
              <boxGeometry args={[width + 0.1, height + 0.1, 0.08]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.35} metalness={0.8} roughness={0.2} />
            </mesh>
            <mesh>
              <boxGeometry args={[width, height, 0.1]} />
              <meshPhysicalMaterial color="#0a1524" transparent opacity={0.82} metalness={0.58} roughness={0.22} clearcoat={1} clearcoatRoughness={0.16} />
            </mesh>
          </>
        ) : null}
        <Html transform occlude={false} distanceFactor={8.5} position={[0, panel ? 0 : -0.45, 0.09]} style={{ pointerEvents: 'none' }}>
          {children}
        </Html>
      </group>
    </Float>
  )
}

export function ARCard3D({ accent = '#e9a928', width = 3.6, panel = true, children }: { accent?: string; width?: number; panel?: boolean; children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Canvas
        camera={{ position: [0, 0, 5], fov: 32 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
        fallback={<div className="flex h-full items-center justify-center bg-[#08111f]/70 text-xs font-bold tracking-[0.3em] text-white/60">3D GRAPHICS UNAVAILABLE</div>}
      >
        <ambientLight intensity={2.5} />
        <pointLight position={[2, 2, 3]} intensity={8} color={accent} />
        <Suspense fallback={null}>
          <CardRig accent={accent} width={width} panel={panel}>{children}</CardRig>
        </Suspense>
      </Canvas>
    </div>
  )
}
