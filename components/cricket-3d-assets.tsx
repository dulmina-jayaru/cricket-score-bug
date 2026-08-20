'use client'

import { Clone, useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

const MODELS = {
  bat: '/models/cricket-bat-4.glb',
  ball: '/models/cricket-ball-new.glb',
  stump: '/models/cricket-stump.glb',
  bail: '/models/cricket-bail.glb',
  pitch: '/models/cricket-pitch-2.glb',
} as const

type AssetKind = keyof typeof MODELS

function NormalizedModel({ kind, target = 1 }: { kind: AssetKind; target?: number }) {
  const { scene } = useGLTF(MODELS[kind])
  const scale = useMemo(() => {
    const size = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3())
    return target / Math.max(size.x, size.y, size.z, 0.001)
  }, [scene, target])
  return <Clone object={scene} scale={scale} />
}

export function EventCricketAssets({ event, accent }: { event: string; accent: string }) {
  const rig = useRef<THREE.Group>(null)
  const ball = useRef<THREE.Group>(null)
  const eventName = event.toUpperCase()
  const wicketEvent = ['WICKET', 'OUT', 'REVIEW'].includes(eventName)
  const boundaryEvent = ['FOUR', 'SIX', 'FIFTY', 'CENTURY'].includes(eventName)
  const pitchEvent = ['MATCH INTRO', 'INNINGS SUMMARY', 'WINNER', 'RESULT', 'TOSS', 'INNINGS BREAK'].includes(eventName)

  useFrame((state, delta) => {
    if (rig.current) rig.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.65) * 0.12
    if (ball.current) {
      ball.current.rotation.x += delta * 2.8
      ball.current.rotation.z += delta * 1.7
      const t = state.clock.elapsedTime
      ball.current.position.y = Math.sin(t * 1.7) * 0.12
      ball.current.position.x = Math.cos(t * 0.9) * 0.14
    }
  })

  return (
    <group ref={rig}>
      {pitchEvent ? (
        <group position={[0, -1.15, -0.45]} rotation={[0.08, 0, 0]}>
          <NormalizedModel kind="pitch" target={4.4} />
        </group>
      ) : null}

      <group ref={ball} position={boundaryEvent ? [2.15, 0.72, 0.35] : [-2.05, 0.65, 0.35]}>
        <NormalizedModel kind="ball" target={boundaryEvent ? 0.52 : 0.4} />
        <pointLight color={accent} intensity={9} distance={3} />
      </group>

      {wicketEvent ? (
        <group position={[1.5, -0.45, 0.1]} rotation={[0, -0.2, 0]}>
          <NormalizedModel kind="stump" target={1.65} />
          <group position={[0, 0.88, 0]} rotation={[0, 0, 0.24]}><NormalizedModel kind="bail" target={0.52} /></group>
        </group>
      ) : (
        <group position={boundaryEvent ? [-2.05, -0.18, 0.05] : [2, -0.25, 0.05]} rotation={[0.1, 0, boundaryEvent ? -0.5 : 0.44]}>
          <NormalizedModel kind="bat" target={1.85} />
        </group>
      )}
    </group>
  )
}

Object.values(MODELS).forEach((url) => useGLTF.preload(url))
