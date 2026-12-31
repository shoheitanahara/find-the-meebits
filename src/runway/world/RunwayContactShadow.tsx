import { useMemo } from 'react'
import type { CanvasTexture } from 'three'
import { RUNWAY } from '../config'
import { createContactShadowTexture } from './runwayTextures'

let sharedTexture: CanvasTexture | null = null

/** 床に置く柔らかい接地影。position は床上の XZ（ローカル） */
export function RunwayContactShadow({
  width,
  depth,
  x = 0,
  y = RUNWAY.contactShadow.y,
  z = 0,
}: {
  width: number
  depth: number
  x?: number
  y?: number
  z?: number
}) {
  const texture = useMemo(() => (sharedTexture ??= createContactShadowTexture()), [])
  return (
    <mesh position={[x, y, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[width, depth]} />
      <meshBasicMaterial
        map={texture}
        transparent
        opacity={RUNWAY.contactShadow.opacity}
        depthWrite={false}
      />
    </mesh>
  )
}
