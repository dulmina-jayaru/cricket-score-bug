'use client'

import { Canvas, useFrame } from '@react-three/fiber'
import { Float, Html } from '@react-three/drei'
import { Suspense, useRef } from 'react'
import type * as THREE from 'three'
import { EventCricketAssets } from './cricket-3d-assets'

// A single reusable "AR broadcast card": a translucent glass panel with a
// colored accent edge that animates in (scale + tilt settle) and gently
// floats, hosting real DOM content via drei's <Html transform>. Used for
// every graphic in the library so on-air content reads as a genuine 3D
// object composited into camera space rather than a flat 2D box.
function CardRig({ accent, width, event, panel, children }: { accent: string; width: number; event: string; panel: boolean; children: React.ReactNode }) {
  const group = useRef<THREE.Group>(null)
  const start = useRef<number | null>(null)
  useFrame((frameState) => {
    if (!group.current) return
    if (start.current === null) start.current = frameState.clock.elapsedTime
    const t = Math.min(1, (frameState.clock.elapsedTime - start.current) / 0.55)
    const eased = 1 - Math.pow(1 - t, 3)
    group.current.scale.setScalar(0.6 + eased * 0.4)
    group.current.position.y = -0.5 + eased * 0.5
    group.current.rotation.x = (1 - eased) * 0.3
  })
  const height = width * 0.58
  return (
    <Float speed={1.1} rotationIntensity={0.05} floatIntensity={0.16}>
      <group ref={group}>
        <Suspense fallback={null}>
          <EventCricketAssets event={event} accent={accent} />
        </Suspense>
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

export function ARCard3D({ event, accent = '#e9a928', width = 3.6, panel = true, children }: { event: string; accent?: string; width?: number; panel?: boolean; children: React.ReactNode }) {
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
          <CardRig accent={accent} width={width} event={event} panel={panel}>{children}</CardRig>
        </Suspense>
      </Canvas>
    </div>
  )
}
