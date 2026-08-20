'use client'

import { Canvas, useFrame } from '@react-three/fiber'
import { Float, Html, OrbitControls, Text, useTexture } from '@react-three/drei'
import { Suspense, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { MatchState } from '@/lib/cricket'
import { EventCricketAssets } from './cricket-3d-assets'

type Mode = 'MATCH INTRO' | 'INNINGS SUMMARY' | 'WINNER'

type Broadcast3DProps = {
  mode: Mode
  state: MatchState
  homeColor?: string
  awayColor?: string
  homeLabel?: string
  awayLabel?: string
  homeLogoUrl?: string
  awayLogoUrl?: string
  reducedMotion?: boolean
  /** Render on a transparent canvas so the scene composites as AR over a live camera feed. */
  transparent?: boolean
}

function hex(value: string) {
  return new THREE.Color(value)
}

function Arena({ state, mode, homeColor, awayColor, homeLabel, awayLabel, homeLogoUrl, awayLogoUrl, reducedMotion, transparent }: Broadcast3DProps) {
  const ring = useRef<THREE.Group>(null)
  const home = useMemo(() => hex(homeColor ?? '#e9a928'), [homeColor])
  const away = useMemo(() => hex(awayColor ?? '#65a8e8'), [awayColor])
  useFrame((_, delta) => {
    if (!ring.current || reducedMotion) return
    ring.current.rotation.y += delta * 0.16
  })
  const summary = mode === 'INNINGS SUMMARY'
  const winner = mode === 'WINNER'
  const title = winner ? 'MATCH WINNER' : summary ? 'INNINGS SUMMARY' : 'MATCH NIGHT'
  const detail = winner
    ? state.result ?? `${state.batting} ${state.runs}-${state.wickets}`
    : summary
      ? `${state.batting} ${state.runs}-${state.wickets} · ${Math.floor(state.legalBalls / 6)}.${state.legalBalls % 6} OVERS`
      : `${homeLabel ?? state.home}  v  ${awayLabel ?? state.away}`

  const homeActive = !winner || detail.includes(homeLabel ?? state.home)
  const awayActive = !winner || detail.includes(awayLabel ?? state.away)
  const winningLogo = winner ? (homeActive ? homeLogoUrl : awayActive ? awayLogoUrl : undefined) : undefined

  return (
    <>
      {/* Solid backdrop only in studio mode — the AR camera-feed variant stays
          transparent so the live video shows through behind the 3D graphics. */}
      {!transparent && <color attach="background" args={['#08111f']} />}
      {!transparent && <fog attach="fog" args={['#08111f', 7, 18]} />}
      <ambientLight intensity={transparent ? 2.2 : 1.4} />
      <pointLight position={[-4, 3, 3]} intensity={16} color={home} />
      <pointLight position={[4, 1, 2]} intensity={14} color={away} />
      <Suspense fallback={null}>
        <EventCricketAssets event={mode} accent={winner ? '#e9a928' : homeColor ?? '#8fb7e6'} />
      </Suspense>
      <group ref={ring} position={[0, -0.4, 0]}>
        {[2.6, 2.1, 1.6].map((radius, index) => (
          <mesh key={radius} rotation={[-Math.PI / 2, 0, 0]}>
            <torusGeometry args={[radius, 0.018 + index * 0.012, 12, 96]} />
            <meshStandardMaterial color={index % 2 ? away : home} emissive={index % 2 ? away : home} emissiveIntensity={3.4} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <Float speed={reducedMotion ? 0 : 1.2} rotationIntensity={reducedMotion ? 0 : 0.12} floatIntensity={reducedMotion ? 0 : 0.25}>
        <Text position={[0, 0.65, 0]} fontSize={0.42} letterSpacing={0.08} anchorX="center" color="#f5f7fb" outlineWidth={transparent ? 0.01 : 0} outlineColor="#000000">
          {title}
        </Text>
        <Text position={[0, 0.05, 0]} fontSize={0.19} letterSpacing={0.03} anchorX="center" color={winner ? '#f4bb3e' : '#b9c9dc'} outlineWidth={transparent ? 0.006 : 0} outlineColor="#000000">
          {detail}
        </Text>
        {winningLogo ? (
          <group position={[0, 1.15, 0]}>
            <Suspense fallback={null}>
              <LogoBadge url={winningLogo} size={0.62} />
            </Suspense>
          </group>
        ) : null}
      </Float>
      <TeamPlate label={homeLabel ?? state.home} color={home} logoUrl={homeLogoUrl} position={[-3.05, -0.05, 0]} active={homeActive} />
      <TeamPlate label={awayLabel ?? state.away} color={away} logoUrl={awayLogoUrl} position={[3.05, -0.05, 0]} active={awayActive} />
      {!transparent && (
        <mesh position={[0, -1.15, -0.5]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[14, 8]} />
          <meshStandardMaterial color="#0b1728" roughness={0.88} metalness={0.18} />
        </mesh>
      )}
      <Html center position={[0, -1.4, 0]} distanceFactor={5}>
        <div className="pointer-events-none whitespace-nowrap text-[10px] font-bold tracking-[0.42em] text-white/70 [text-shadow:0_1px_4px_rgba(0,0,0,0.85)]">{transparent ? 'LIVE · AR BROADCAST OVERLAY' : 'LIVE BROADCAST PACKAGE'}</div>
      </Html>
    </>
  )
}

// A single circular badge textured with the team's uploaded logo, used above
// the winner text and inside each team plate. Falls back to rendering nothing
// if no logo has been uploaded for that team.
function LogoBadge({ url, size }: { url: string; size: number }) {
  const texture = useTexture(url)
  return (
    <mesh>
      <circleGeometry args={[size, 32]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} />
    </mesh>
  )
}

function TeamPlate({ label, color, logoUrl, position, active }: { label: string; color: THREE.Color; logoUrl?: string; position: [number, number, number]; active: boolean }) {
  return (
    <group position={position}>
      <mesh rotation={[0, 0, 0]}>
        <boxGeometry args={[2.15, 0.72, 0.12]} />
        <meshStandardMaterial color="#101d30" emissive={color} emissiveIntensity={active ? 0.9 : 0.1} metalness={0.75} roughness={0.3} />
      </mesh>
      {logoUrl ? (
        <group position={[-0.78, -0.02, 0.09]}>
          <Suspense fallback={null}>
            <LogoBadge url={logoUrl} size={0.24} />
          </Suspense>
        </group>
      ) : null}
      <Text position={[logoUrl ? 0.14 : 0, -0.02, 0.09]} fontSize={0.2} anchorX="center" color={active ? '#ffffff' : '#708096'}>
        {label}
      </Text>
      <mesh position={[0, -0.38, 0]}>
        <boxGeometry args={[1.1, 0.025, 0.025]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </group>
  )
}

export function Broadcast3D(props: Broadcast3DProps) {
  const { transparent } = props
  return (
    <div className={`absolute inset-0 overflow-hidden ${transparent ? '' : 'bg-[#08111f]'}`}>
      <Canvas
        camera={{ position: [0, 1, 7.6], fov: 38 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: transparent, powerPreference: 'high-performance' }}
        {...(transparent ? { onCreated: ({ gl }: { gl: THREE.WebGLRenderer }) => gl.setClearColor(0x000000, 0) } : {})}
        fallback={<div className="flex h-full items-center justify-center bg-[#08111f] text-xs font-bold tracking-[0.3em] text-white/60">3D GRAPHICS UNAVAILABLE</div>}
      >
        <Suspense fallback={null}>
          <Arena {...props} />
        </Suspense>
        <OrbitControls enablePan={false} enableZoom={false} enableRotate={false} />
      </Canvas>
    </div>
  )
}

export type { Mode as Broadcast3DMode }
