import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { VRMUtils } from '@pixiv/three-vrm'
import { Group, Mesh, MeshStandardMaterial } from 'three'
import type { Object3D } from 'three'
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { PLAYER_START_POSITION, VRM_WORLD_SCALE } from '../game/gameConfig'
import {
  acquireVrmSculptureScene,
  releaseVrmSculptureScene,
} from './vrmSculptureCache'
import type { VrmSculpturePedestal } from './worldLandmarks'

export type SculptureTone = 'museum' | 'club' | 'copper' | 'wood' | 'hologram'

/** クラブ向け — 金色（環境マップがないので金属感は控えめ） */
const CLUB_SCULPTURE_MATERIAL = new MeshStandardMaterial({
  color: '#c9984a',
  roughness: 0.34,
  metalness: 0.25,
  emissive: '#5a3a12',
  emissiveIntensity: 0.35,
})

/** 公園の本日の主役向け — 明るめの艶のある銅。 */
const COPPER_SCULPTURE_MATERIAL = new MeshStandardMaterial({
  color: '#d99252',
  roughness: 0.14,
  metalness: 1,
  // emissive が強いと金属反射が潰れてプラスチックに見える
  emissive: '#8a4a22',
  emissiveIntensity: 0.12,
  envMapIntensity: 1.35,
})

/** 工房の木彫り像向け — 艶を抑えたウォールナット。 */
const WOOD_SCULPTURE_MATERIAL = new MeshStandardMaterial({
  color: '#a8703e',
  roughness: 0.62,
  metalness: 0,
  // 夜でも木肌の色が沈みすぎないよう少しだけ自己発光
  emissive: '#3a2210',
  emissiveIntensity: 0.25,
})

/** 宇宙ステーション向け — 走査線の入った立体映像 */
const HOLOGRAM_MATERIAL = new MeshStandardMaterial({
  color: '#2a90b8',
  emissive: '#1c86b0',
  emissiveIntensity: 0.75,
  roughness: 0.6,
  transparent: true,
  opacity: 0.82,
})
HOLOGRAM_MATERIAL.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying float vHoloY;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvHoloY = (modelMatrix * vec4(transformed, 1.0)).y;')
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vHoloY;')
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float line = 0.5 + 0.5 * sin(vHoloY * 62.0);
      totalEmissiveRadiance *= 0.6 + 0.8 * line;
      diffuseColor.a *= 0.7 + 0.3 * line;`,
    )
}
HOLOGRAM_MATERIAL.customProgramCacheKey = () => 'meebit-hologram'

/** 単色素材に置き換えるトーン（museum は元の色のまま） */
const TONE_MATERIALS: Partial<Record<SculptureTone, MeshStandardMaterial>> = {
  club: CLUB_SCULPTURE_MATERIAL,
  copper: COPPER_SCULPTURE_MATERIAL,
  wood: WOOD_SCULPTURE_MATERIAL,
  hologram: HOLOGRAM_MATERIAL,
}

function applySculptureMaterial(root: Object3D, material: MeshStandardMaterial) {
  root.traverse((object) => {
    if (object instanceof Mesh) {
      object.material = material
    }
  })
}

export function getEntranceFacingY(x: number, z: number) {
  const dx = PLAYER_START_POSITION[0] - x
  const dz = PLAYER_START_POSITION[2] - z
  return Math.atan2(dx, dz)
}

const SCULPTURE_PEDESTAL_TOP_Y = 0.44
/** 台座サイズはそのまま、VRM 本体だけ約1.5倍 */
export const SCULPTURE_VRM_SCALE = VRM_WORLD_SCALE * 1.5

const lightPedestalMaterial = (
  <meshStandardMaterial color="#ffffff" roughness={0.55} metalness={0.05} />
)
const lightPlinthMaterial = (
  <meshStandardMaterial color="#ffffff" roughness={0.45} metalness={0.05} />
)
const darkPedestalMaterial = (
  <meshStandardMaterial color="#1c1917" roughness={0.72} />
)
const darkPlinthMaterial = (
  <meshStandardMaterial color="#292524" roughness={0.68} />
)

function getPedestalMaterials(pedestal: VrmSculpturePedestal): {
  pedestalMaterial: ReactNode
  plinthMaterial: ReactNode
} {
  if (pedestal === 'dark') {
    return { pedestalMaterial: darkPedestalMaterial, plinthMaterial: darkPlinthMaterial }
  }

  return { pedestalMaterial: lightPedestalMaterial, plinthMaterial: lightPlinthMaterial }
}

function SculpturePedestal({ pedestal }: { pedestal: VrmSculpturePedestal }) {
  const { pedestalMaterial, plinthMaterial } = getPedestalMaterials(pedestal)

  return (
    <>
      <mesh castShadow receiveShadow position={[0, 0.09, 0]}>
        <boxGeometry args={[2.6, 0.18, 2.6]} />
        {pedestalMaterial}
      </mesh>
      <mesh castShadow receiveShadow position={[0, 0.24, 0]}>
        <boxGeometry args={[1.85, 0.16, 1.85]} />
        {plinthMaterial}
      </mesh>
      <mesh castShadow receiveShadow position={[0, 0.38, 0]}>
        <boxGeometry args={[1.15, 0.12, 1.15]} />
        {plinthMaterial}
      </mesh>
    </>
  )
}

type VrmSculptureProps = {
  meebitId: number
  position: [number, number, number]
  pedestal: VrmSculpturePedestal
  facingY?: number
  sculptureTone?: SculptureTone
  /** 台座を描画しない（外部で独自の台座を用意する場合に使う） */
  hidePedestal?: boolean
  /** 像の大きさ（省略時は館内の彫刻と同じ、NPC の 1.5 倍） */
  scale?: number
}

export function VrmSculpture({
  meebitId,
  position,
  pedestal,
  facingY,
  sculptureTone = 'museum',
  hidePedestal = false,
  scale = SCULPTURE_VRM_SCALE,
}: VrmSculptureProps) {
  const rotationY = facingY ?? getEntranceFacingY(position[0], position[2])
  const [sculptureScene, setSculptureScene] = useState<Group | null>(null)

  useEffect(() => {
    let activeScene: Group | null = null
    let ownsPoolRef = false
    let cancelled = false

    acquireVrmSculptureScene(meebitId).then((acquired) => {
      if (cancelled) {
        releaseVrmSculptureScene(meebitId, acquired)
        return
      }

      const toneMaterial = TONE_MATERIALS[sculptureTone]
      if (toneMaterial) {
        const clone = cloneSkeleton(acquired) as Group
        applySculptureMaterial(clone, toneMaterial)
        releaseVrmSculptureScene(meebitId, acquired)
        activeScene = clone
        ownsPoolRef = false
      } else {
        activeScene = acquired
        ownsPoolRef = true
      }

      setSculptureScene(activeScene)
    })

    return () => {
      cancelled = true
      if (!activeScene) {
        return
      }

      if (ownsPoolRef) {
        releaseVrmSculptureScene(meebitId, activeScene)
      } else {
        VRMUtils.deepDispose(activeScene)
      }

      setSculptureScene(null)
    }
  }, [meebitId, sculptureTone])

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {hidePedestal ? null : <SculpturePedestal pedestal={pedestal} />}
      {sculptureScene ? (
        <group position={[0, hidePedestal ? 0 : SCULPTURE_PEDESTAL_TOP_Y, 0]}>
          <primitive object={sculptureScene} scale={scale} />
        </group>
      ) : null}
    </group>
  )
}
