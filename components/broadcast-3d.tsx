'use client'

import { Canvas, useFrame } from '@react-three/fiber'
import { Float, Html, OrbitControls, Text } from '@react-three/drei'
import { Suspense, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { MatchState } from '@/lib/cricket'

type Mode = 'MATCH INTRO' | 'INNINGS SUMMARY' | 'WINNER'

type Broadcast3DProps = {
  mode: Mode
  state: MatchState
  homeColor?: string
  awayColor?: string
  homeLabel?: string
  awayLabel?: string
  reducedMotion?: boolean
}

function hex(value: string) {
  return new THREE.Color(value)
}

function Arena({ state, mode, homeColor, awayColor, homeLabel, awayLabel, reducedMotion }: Broadcast3DProps) {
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

  return (
    <>
      <color attach="background" args={['#08111f']} />
      <fog attach="fog" args={['#08111f', 7, 18]} />
      <ambientLight intensity={1.4} />
      <pointLight position={[-4, 3, 3]} intensity={16} color={home} />
      <pointLight position={[4, 1, 2]} intensity={14} color={away} />
      <group ref={ring} position={[0, -0.4, 0]}>
        {[2.6, 2.1, 1.6].map((radius, index) => (
          <mesh key={radius} rotation={[-Math.PI / 2, 0, 0]}>
            <torusGeometry args={[radius, 0.018 + index * 0.012, 12, 96]} />
            <meshStandardMaterial color={index % 2 ? away : home} emissive={index % 2 ? away : home} emissiveIntensity={3.4} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <Float speed={reducedMotion ? 0 : 1.2} rotationIntensity={reducedMotion ? 0 : 0.12} floatIntensity={reducedMotion ? 0 : 0.25}>
        <Text position={[0, 0.65, 0]} fontSize={0.42} letterSpacing={0.08} anchorX="center" color="#f5f7fb">
          {title}
        </Text>
        <Text position={[0, 0.05, 0]} fontSize={0.19} letterSpacing={0.03} anchorX="center" color={winner ? '#f4bb3e' : '#b9c9dc'}>
          {detail}
        </Text>
      </Float>
      <TeamPlate label={homeLabel ?? state.home} color={home} position={[-3.05, -0.05, 0]} active={!winner || detail.includes(homeLabel ?? state.home)} />
      <TeamPlate label={awayLabel ?? state.away} color={away} position={[3.05, -0.05, 0]} active={!winner || detail.includes(awayLabel ?? state.away)} />
      <mesh position={[0, -1.15, -0.5]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[14, 8]} />
        <meshStandardMaterial color="#0b1728" roughness={0.88} metalness={0.18} />
      </mesh>
      <Html center position={[0, -1.4, 0]} distanceFactor={5}>
        <div className="pointer-events-none whitespace-nowrap text-[10px] font-bold tracking-[0.42em] text-white/40">LIVE BROADCAST PACKAGE</div>
      </Html>
    </>
  )
}

function TeamPlate({ label, color, position, active }: { label: string; color: THREE.Color; position: [number, number, number]; active: boolean }) {
  return (
    <group position={position}>
      <mesh rotation={[0, 0, 0]}>
        <boxGeometry args={[2.15, 0.72, 0.12]} />
        <meshStandardMaterial color="#101d30" emissive={color} emissiveIntensity={active ? 0.9 : 0.1} metalness={0.75} roughness={0.3} />
      </mesh>
      <Text position={[0, -0.02, 0.09]} fontSize={0.2} anchorX="center" color={active ? '#ffffff' : '#708096'}>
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
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#08111f]">
      <Canvas camera={{ position: [0, 1, 7.6], fov: 38 }} dpr={[1, 1.5]} gl={{ antialias: true, powerPreference: 'high-performance' }} fallback={<div className="flex h-full items-center justify-center bg-[#08111f] text-xs font-bold tracking-[0.3em] text-white/60">3D GRAPHICS UNAVAILABLE</div>}>
        <Suspense fallback={null}>
          <Arena {...props} />
        </Suspense>
        <OrbitControls enablePan={false} enableZoom={false} enableRotate={false} />
      </Canvas>
    </div>
  )
}

export type { Mode as Broadcast3DMode }
