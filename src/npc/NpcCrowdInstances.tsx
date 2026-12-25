import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import {
  CanvasTexture,
  type Group,
  type InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
} from 'three'
import { SILHOUETTE_GEOMETRY, SILHOUETTE_MATERIALS } from '../avatar/MeebitSilhouette'
import { VRM_FEET_Y_OFFSET, VRM_WORLD_SCALE } from '../game/gameConfig'
import { isNpcInView } from './npcView'

type CrowdMember = {
  root: Group
  /** VRM 読み込み前・遠方のシルエットとして描く */
  silhouette: boolean
  /** 本物の影を落とさないので、足元に接地影を描く */
  contactShadow: boolean
}

const members = new Map<string, CrowdMember>()

export function registerCrowdMember(id: string, member: CrowdMember) {
  members.set(id, member)
  return () => {
    if (members.get(id) === member) members.delete(id)
  }
}

const dummy = new Object3D()

/** 床の装飾（最大 y≒0.045）より上・足裏（0.06）より下 */
const CONTACT_SHADOW_Y = 0.052
const CONTACT_SHADOW_SIZE = 1.25

const SHADOW_GEOMETRY = new PlaneGeometry(CONTACT_SHADOW_SIZE, CONTACT_SHADOW_SIZE).rotateX(-Math.PI / 2)
let shadowMaterial: MeshBasicMaterial | null = null

function getShadowMaterial() {
  if (shadowMaterial) return shadowMaterial
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    gradient.addColorStop(0, 'rgba(0,0,0,0.42)')
    gradient.addColorStop(0.45, 'rgba(0,0,0,0.24)')
    gradient.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, size, size)
  }
  shadowMaterial = new MeshBasicMaterial({
    map: new CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
  })
  return shadowMaterial
}

/** シルエット全員と接地影全員を、それぞれ 1 回の描画にまとめる */
export function NpcCrowdInstances({ capacity }: { capacity: number }) {
  const silhouetteRef = useRef<InstancedMesh>(null)
  const shadowRef = useRef<InstancedMesh>(null)
  const material = useMemo(() => getShadowMaterial(), [])

  useFrame(() => {
    const silhouettes = silhouetteRef.current
    const shadows = shadowRef.current
    if (!silhouettes || !shadows) return

    let silhouetteCount = 0
    let shadowCount = 0

    for (const { root, silhouette, contactShadow } of members.values()) {
      const { x, y, z } = root.position
      if (!isNpcInView(x, z)) continue

      if (silhouette && silhouetteCount < capacity) {
        dummy.position.set(x, y + VRM_FEET_Y_OFFSET, z)
        dummy.rotation.y = root.rotation.y
        dummy.scale.setScalar(VRM_WORLD_SCALE)
        dummy.updateMatrix()
        silhouettes.setMatrixAt(silhouetteCount, dummy.matrix)
        silhouetteCount += 1
      }
      if (contactShadow && shadowCount < capacity) {
        dummy.position.set(x, CONTACT_SHADOW_Y, z)
        dummy.rotation.y = 0
        dummy.scale.setScalar(1)
        dummy.updateMatrix()
        shadows.setMatrixAt(shadowCount, dummy.matrix)
        shadowCount += 1
      }
    }

    silhouettes.count = silhouetteCount
    silhouettes.visible = silhouetteCount > 0
    silhouettes.instanceMatrix.needsUpdate = true
    shadows.count = shadowCount
    shadows.visible = shadowCount > 0
    shadows.instanceMatrix.needsUpdate = true
  })

  return (
    <group dispose={null}>
      <instancedMesh
        key={`silhouettes-${capacity}`}
        ref={silhouetteRef}
        args={[SILHOUETTE_GEOMETRY, SILHOUETTE_MATERIALS.default, capacity]}
        frustumCulled={false}
        receiveShadow
      />
      <instancedMesh
        key={`shadows-${capacity}`}
        ref={shadowRef}
        args={[SHADOW_GEOMETRY, material, capacity]}
        frustumCulled={false}
        renderOrder={1}
      />
    </group>
  )
}
