import { useEffect, useMemo, useRef, type MutableRefObject, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  MathUtils,
  type Mesh,
  MeshStandardMaterial,
  Quaternion,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { VRMHumanBoneName, type VRM } from '@pixiv/three-vrm'
import { applyHandPropFit } from '../../avatar/vrmHandPropFit'
import type { FishingAction } from '../../avatar/VRMLocomotion'
import { SHORE_FISHING } from '../config'
import { setShoreRodTip, shorePlayerWorld } from '../playerWorld'
import { useShoreFishingStore } from '../store'
import { fishingActionFromCast, fishingActionT, fishPull, rodPitchFor } from './fishingMotion'

const ROD_LENGTH = SHORE_FISHING.rodHand.length
const REEL_Y = 0.17

const handWorld = new Vector3()
const tipLocal = new Vector3()
const pull = new Vector3()
const shaftQuat = new Quaternion()

let rodGeometry: BufferGeometry | null = null
let handleGeometry: BufferGeometry | null = null

function part(geometry: BufferGeometry, color: string, x = 0, y = 0, z = 0) {
  const c = new Color(color)
  geometry.translate(x, y, z)
  const count = geometry.getAttribute('position').count
  geometry.setAttribute('color', new Float32BufferAttribute(Array.from({ length: count }, () => [c.r, c.g, c.b]).flat(), 3))
  return geometry
}

/** 竿 1 本を 1 ジオメトリに。+Y が穂先、+Z が糸を通す側 */
function getRodGeometry() {
  if (rodGeometry) return rodGeometry
  const guides = [0.36, 0.52, 0.67, 0.8, 0.91, 0.99]
  rodGeometry = mergeGeometries([
    // コルクの握り（掌に少し食い込ませる）と金具
    part(new CylinderGeometry(0.03, 0.034, 0.2, 10), '#c59a68', -0.006, -0.02, 0.004),
    part(new CylinderGeometry(0.037, 0.037, 0.03, 10), '#2a2a2e', -0.006, -0.13, 0.004),
    part(new CylinderGeometry(0.027, 0.029, 0.14, 10), '#2a2a2e', 0, 0.15, 0),
    part(new CylinderGeometry(0.031, 0.031, 0.018, 10), '#c8a24e', 0, 0.225, 0),
    // 竿本体。しなりが滑らかに見えるよう縦に細かく割る
    part(new CylinderGeometry(0.0065, 0.022, ROD_LENGTH - 0.22, 7, 18), '#27455c', 0, 0.22 + (ROD_LENGTH - 0.22) / 2, 0),
    ...guides.flatMap((g, i) => {
      const size = 0.032 - i * 0.0042
      const radius = MathUtils.lerp(0.022, 0.0065, g)
      return [
        part(new TorusGeometry(size, 0.0045, 5, 10).rotateX(Math.PI / 2), '#d9dde0', 0, g * ROD_LENGTH, radius + size),
        part(new CylinderGeometry(radius + 0.003, radius + 0.004, 0.035, 7), '#c04a3a', 0, g * ROD_LENGTH, 0),
      ]
    }),
    part(new CylinderGeometry(0.0085, 0.0085, 0.07, 6), '#f0e2c0', 0, ROD_LENGTH - 0.05, 0),
    // リール本体と糸巻き
    part(new BoxGeometry(0.02, 0.05, 0.06), '#3c4148', 0, REEL_Y, 0.05),
    part(new CylinderGeometry(0.042, 0.042, 0.05, 12), '#3c4148', 0, REEL_Y, 0.105),
    part(new CylinderGeometry(0.03, 0.03, 0.06, 12), '#ece6d6', 0, REEL_Y + 0.05, 0.105),
    part(new CylinderGeometry(0.042, 0.042, 0.012, 12), '#c8a24e', 0, REEL_Y + 0.085, 0.105),
  ])
  return rodGeometry
}

/** 左手側で回すハンドル（軸は X） */
function getHandleGeometry() {
  handleGeometry ??= mergeGeometries([
    part(new CylinderGeometry(0.008, 0.008, 0.06, 6).rotateZ(Math.PI / 2), '#c9ced2', 0.03, 0, 0),
    part(new BoxGeometry(0.012, 0.11, 0.016), '#c9ced2', 0.06, 0.045, 0),
    part(new BoxGeometry(0.045, 0.028, 0.028), '#2a2a2e', 0.085, 0.095, 0),
  ])
  return handleGeometry
}

/** 根元を固定して穂先ほど大きく曲げる。JS 側の穂先位置と同じ式にする */
function createRodMaterial(bend: { value: Vector2 }) {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.15 })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBend = bend
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uBend;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float along = max(position.y, 0.0) / ${ROD_LENGTH.toFixed(3)};
        transformed.xz += uBend * along * along;
        transformed.y -= dot(uBend, uBend) * 0.6 * along * along * along;`)
  }
  material.customProgramCacheKey = () => 'shore-rod'
  return material
}

type FishingRodProps = {
  vrmRef: MutableRefObject<VRM | null>
  rootRef: RefObject<Group | null>
  /** true ならストア phase に関係なく常時表示（NPC 用） */
  alwaysShow?: boolean
  /** ポーズ上書き（毎フレーム読む。NPC 用） */
  actionOverrideRef?: MutableRefObject<FishingAction>
  /** プレイヤーの竿か。穂先の公開と、糸の引きによるしなりを行う */
  publishTip?: boolean
}

/** 右手に追従する釣り竿。糸の引きと振りの勢いでしなる。 */
export function FishingRod({ vrmRef, rootRef, alwaysShow = false, actionOverrideRef, publishTip = true }: FishingRodProps) {
  const rodRef = useRef<Group>(null)
  const shaftRef = useRef<Group>(null)
  const handleRef = useRef<Mesh>(null)
  const motion = useRef({ pitch: 0.55, velocity: new Vector2(), nibble: 0, time: Math.random() * 10 })
  const bend = useMemo(() => ({ value: new Vector2() }), [])
  const material = useMemo(() => createRodMaterial(bend), [bend])
  useEffect(() => () => material.dispose(), [material])

  useFrame((_, delta) => {
    const rod = rodRef.current
    const shaft = shaftRef.current
    const root = rootRef.current
    const vrm = vrmRef.current
    if (!rod || !shaft || !root) return

    const store = useShoreFishingStore.getState()
    const show = alwaysShow || store.phase === 'playing' || store.phase === 'countdown'
    rod.visible = show
    if (!show) return

    const dt = Math.min(delta, 0.05)
    const m = motion.current
    m.time += dt
    const action = actionOverrideRef?.current ?? fishingActionFromCast(store.castPhase)
    const actionT = actionOverrideRef ? 0 : fishingActionT(store.castPhase, store.animStartedAt)
    const hooked = publishTip && store.castPhase === 'reeling' && Boolean(store.pendingFishId)

    // 右手ボーンへ追従
    const hand = vrm
      ? vrm.humanoid.getNormalizedBoneNode(VRMHumanBoneName.RightHand)
        ?? vrm.humanoid.getNormalizedBoneNode(VRMHumanBoneName.RightLowerArm)
      : null
    if (vrm && hand) {
      hand.getWorldPosition(handWorld)
      root.worldToLocal(handWorld)
      applyHandPropFit(vrm, root, {
        handLocal: handWorld,
        target: rod.position,
        handOffsetX: SHORE_FISHING.rodHand.handOffsetX,
        handOffsetY: SHORE_FISHING.rodHand.handOffsetY,
        handOffsetZ: SHORE_FISHING.rodHand.handOffsetZ,
      })
    } else {
      rod.position.set(...SHORE_FISHING.rodHand.fallbackPosition)
    }

    const before = m.pitch
    m.pitch = MathUtils.lerp(m.pitch, rodPitchFor(action, actionT, hooked), 1 - Math.exp(-dt * 26))
    shaft.rotation.x = m.pitch
    shaft.rotation.z = action === 'carry' ? -0.08 : -0.04

    // しなり: 糸に引かれる向き ＋ 振りの勢いの遅れ。ばねで揺れ戻す
    let targetX = 0
    let targetZ = action === 'carry' ? 0.03 : 0.05
    if (publishTip && shorePlayerWorld.bobberActive) {
      let tension = 0.05
      if (store.castPhase === 'bite') tension = 0.3 + Math.sin(m.time * 24) * 0.06
      else if (store.castPhase === 'reeling') {
        const power = fishPull(store.pendingFishId)
        tension = actionT < 0.5
          ? power * (0.4 + Math.sin(m.time * 27) * 0.07)
          : power * 0.4 * (1 - MathUtils.smoothstep(actionT, 0.5, 0.95)) + power * 0.1
      } else if (store.castPhase === 'caught') tension = fishPull(store.pendingFishId) * 0.13
      else if (store.castPhase === 'casting') tension = 0
      if (store.castPhase === 'nibble' && store.nibbleIndex !== m.nibble) m.velocity.y += 1.9
      pull.set(
        shorePlayerWorld.bobberX - shorePlayerWorld.tipX,
        shorePlayerWorld.bobberY - shorePlayerWorld.tipY,
        shorePlayerWorld.bobberZ - shorePlayerWorld.tipZ,
      ).normalize().applyQuaternion(shaft.getWorldQuaternion(shaftQuat).invert())
      targetX += pull.x * tension
      targetZ += pull.z * tension
    }
    m.nibble = store.castPhase === 'nibble' ? store.nibbleIndex : 0
    targetZ -= MathUtils.clamp(((m.pitch - before) / Math.max(dt, 0.001)) * 0.05, -0.42, 0.42)
    const steps = 2
    for (let i = 0; i < steps; i += 1) {
      const h = dt / steps
      m.velocity.x += ((targetX - bend.value.x) * 420 - m.velocity.x * 20) * h
      m.velocity.y += ((targetZ - bend.value.y) * 420 - m.velocity.y * 20) * h
      bend.value.x = MathUtils.clamp(bend.value.x + m.velocity.x * h, -0.75, 0.75)
      bend.value.y = MathUtils.clamp(bend.value.y + m.velocity.y * h, -0.75, 0.75)
    }

    if (handleRef.current && action === 'reel') handleRef.current.rotation.x += dt * (hooked ? 15 : 24)

    if (publishTip) {
      tipLocal.set(bend.value.x, ROD_LENGTH - bend.value.lengthSq() * 0.6, bend.value.y)
      shaft.localToWorld(tipLocal)
      setShoreRodTip(tipLocal.x, tipLocal.y, tipLocal.z)
    }
  })

  return (
    <group ref={rodRef} visible={false}>
      <group ref={shaftRef}>
        <mesh geometry={getRodGeometry()} material={material} castShadow frustumCulled={false} />
        <mesh ref={handleRef} geometry={getHandleGeometry()} material={material} position={[0.02, REEL_Y, 0.105]} />
      </group>
    </group>
  )
}
