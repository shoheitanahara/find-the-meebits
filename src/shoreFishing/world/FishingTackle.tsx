import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  MathUtils,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { playSfx } from '../../ui/sfx'
import { SHORE_FISHING } from '../config'
import { isOnIslandFootprint } from '../islandTiles'
import { clearShoreBobberWorld, setShoreBobberWorld, shorePlayerWorld } from '../playerWorld'
import { useShoreFishingStore, type CastPhase } from '../store'
import { FIGHT_PART, fishPull } from './fishingMotion'
import { getFishModel, type FishModel } from './fishModels'
import { rippleAt, splashAt } from './seaFx'
import { SEA_LEVEL } from './SeaSurface'
import { VoxelFish, type FishMotionState } from './VoxelFish'

const LINE_POINTS = 18
/** 竿を振り始めてから糸を放すまで（秒）。着水の時刻は変えない */
const RELEASE_DELAY = 0.1
/** 持ち歩き中、浮きを穂先から垂らす長さ */
const HANG = 0.2

const tip = new Vector3()
const land = new Vector3()
const water = new Vector3()
const target = new Vector3()
const mouth = new Vector3()
const lineEnd = new Vector3()
const fightQuat = new Quaternion()
const showQuat = new Quaternion()
const spinQuat = new Quaternion()
const basis = new Matrix4()
const axisX = new Vector3()
const axisY = new Vector3()
const axisZ = new Vector3()
const up = new Vector3(0, 1, 0)

/** 頭（+Z）と背（+Y）の向きから姿勢を作る */
function poseFrom(quat: Quaternion, head: Vector3, back: Vector3) {
  axisZ.copy(head).normalize()
  axisX.crossVectors(back, axisZ).normalize()
  axisY.crossVectors(axisZ, axisX)
  return quat.setFromRotationMatrix(basis.makeBasis(axisX, axisY, axisZ))
}

/** 釣り上げた魚の見せ場。カメラはいつも +Z 側にあるので、体側がそちらを向くようにする */
function showPose(model: FishModel, sway: number) {
  if (model.display === 'hang') poseFrom(showQuat, axisZ.set(0, 1, 0), axisX.set(1, 0, 0))
  else if (model.display === 'hangFlat') poseFrom(showQuat, axisZ.set(0, 1, 0), axisX.set(0, 0, 1))
  else poseFrom(showQuat, axisZ.set(-1, 0, 0), axisX.set(0, 1, 0))
  spinQuat.setFromAxisAngle(up, sway)
  showQuat.premultiply(spinQuat)

  if (model.display === 'cradle') {
    // 大物は前へ伸ばした両腕に載せる
    target.set(
      shorePlayerWorld.x + Math.sin(shorePlayerWorld.rotationY) * 0.62,
      1.3,
      shorePlayerWorld.z + Math.cos(shorePlayerWorld.rotationY) * 0.62,
    )
  } else {
    target.set(tip.x, tip.y - 0.28 - model.length / 2, tip.z)
  }
}

function createBobberGeometry() {
  const piece = (geometry: BufferGeometry, color: string, y: number) => {
    const c = new Color(color)
    geometry.translate(0, y, 0)
    const count = geometry.getAttribute('position').count
    geometry.setAttribute('color', new Float32BufferAttribute(Array.from({ length: count }, () => [c.r, c.g, c.b]).flat(), 3))
    return geometry
  }
  // 原点 = 喫水線
  return mergeGeometries([
    piece(new CylinderGeometry(0.012, 0.012, 0.13, 6), '#f4c542', 0.2),
    piece(new CylinderGeometry(0.045, 0.085, 0.07, 10), '#e23b34', 0.1),
    piece(new CylinderGeometry(0.085, 0.09, 0.04, 10), '#e23b34', 0.045),
    piece(new CylinderGeometry(0.092, 0.092, 0.022, 10), '#2b2b2f', 0.014),
    piece(new CylinderGeometry(0.09, 0.05, 0.09, 10), '#f4f1e8', -0.042),
    piece(new CylinderGeometry(0.012, 0.012, 0.08, 6), '#8a8d90', -0.12),
  ])
}

/** ワールド空間の浮き・糸・掛かった魚。 */
export function FishingWorldFx() {
  const bobberRef = useRef<Group>(null)
  const fishRef = useRef<Group>(null)
  const motionRef = useRef<FishMotionState>({ amount: 0, speed: 0 })
  const run = useRef({
    phase: 'ready' as CastPhase,
    dip: 0,
    dipVelocity: 0,
    nibble: 0,
    released: false,
    landed: false,
    leapt: false,
    nextSplash: 0,
    nextRipple: 0,
    start: new Vector3(),
    leapFrom: new Vector3(),
    caughtAt: 0,
  })

  const pendingFishId = useShoreFishingStore((s) => s.pendingFishId)

  const { bobberGeometry, bobberMaterial, line } = useMemo(() => {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(LINE_POINTS * 3), 3))
    const line = new Line(geometry, new LineBasicMaterial({ color: '#f4f1e6', transparent: true, opacity: 0.8 }))
    line.frustumCulled = false
    line.visible = false
    return {
      bobberGeometry: createBobberGeometry(),
      bobberMaterial: new MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }),
      line,
    }
  }, [])
  useEffect(() => () => {
    bobberGeometry.dispose()
    bobberMaterial.dispose()
    line.geometry.dispose()
    ;(line.material as LineBasicMaterial).dispose()
  }, [bobberGeometry, bobberMaterial, line])

  useFrame(({ clock }, delta) => {
    const bobber = bobberRef.current
    const fish = fishRef.current
    if (!bobber || !fish) return
    const store = useShoreFishingStore.getState()
    const { castPhase, bobberLand, castOrigin, animStartedAt, nibbleIndex } = store
    const fishId = store.pendingFishId
    const r = run.current
    const now = performance.now()
    const time = clock.elapsedTime
    const dt = Math.min(delta, 0.05)
    const entered = r.phase !== castPhase
    r.phase = castPhase

    fish.visible = false
    if (store.phase !== 'playing' && store.phase !== 'countdown') {
      bobber.visible = false
      line.visible = false
      clearShoreBobberWorld()
      return
    }

    tip.set(shorePlayerWorld.tipX, shorePlayerWorld.tipY, shorePlayerWorld.tipZ)
    if (bobberLand) land.set(bobberLand.x, SEA_LEVEL, bobberLand.z)
    /** カメラが追う「投げ出し中」か。持ち歩き中の浮きでは動かさない */
    const castOut = Boolean(bobberLand && castOrigin) && castPhase !== 'ready'
    /** 糸のたるみ（m） */
    let sag = 0.02
    bobber.visible = true
    bobber.rotation.set(0, 0, 0)

    if (castPhase === 'casting' && castOut && animStartedAt) {
      if (entered) {
        r.released = false
        r.landed = false
        playSfx('castWhoosh')
      }
      const releaseAt = SHORE_FISHING.castWindupSec + RELEASE_DELAY
      const elapsed = (now - animStartedAt) / 1000
      if (elapsed < releaseAt) {
        bobber.position.set(tip.x, tip.y - HANG, tip.z)
      } else {
        if (!r.released) {
          r.start.set(tip.x, tip.y - HANG * 0.5, tip.z)
          r.released = true
        }
        const u = MathUtils.clamp((elapsed - releaseAt) / (SHORE_FISHING.castFlightSec - RELEASE_DELAY), 0, 1)
        // 横は少しずつ失速、縦は放物線
        bobber.position.lerpVectors(r.start, land, u * (1.18 - 0.18 * u))
        bobber.position.y = MathUtils.lerp(r.start.y, land.y, u * u * 0.6 + u * 0.4) + Math.sin(u * Math.PI) * 1.05
        bobber.rotation.set(u * 5, 0, u * 3)
        sag = 0.12 + Math.sin(u * Math.PI) * 0.3
      }
      r.dip = 0
      r.dipVelocity = 0
    } else if ((castPhase === 'approach' || castPhase === 'nibble' || castPhase === 'bite') && castOut) {
      if (!r.landed) {
        r.landed = true
        r.dipVelocity = 1.7
        splashAt(land.x, land.z, 0.55)
        playSfx('waterPlop')
      }
      if (castPhase === 'nibble' && nibbleIndex !== r.nibble) {
        r.dipVelocity += 1.5
        rippleAt(land.x, land.z, 0.55)
      }
      if (castPhase === 'bite') {
        if (entered) {
          splashAt(land.x, land.z, 0.8)
          playSfx('waterSplash')
          r.nextRipple = now + 180
        }
        if (now > r.nextRipple) {
          rippleAt(land.x, land.z, 0.8)
          r.nextRipple = now + 210
        }
      }
      // 浮力のばね。本食いの間は引き込まれて小刻みに震える
      const rest = castPhase === 'bite' ? 0.24 + Math.sin(time * 26) * 0.035 : 0
      r.dipVelocity += ((rest - r.dip) * 150 - r.dipVelocity * 9) * dt
      r.dip = MathUtils.clamp(r.dip + r.dipVelocity * dt, -0.05, 0.34)
      const bob = castPhase === 'bite' ? 0 : Math.sin(time * 2.1) * 0.014
      bobber.position.set(land.x, land.y - r.dip + bob, land.z)
      bobber.rotation.set(Math.sin(time * 1.7) * 0.1 + r.dip * 1.4, 0, Math.cos(time * 1.3) * 0.1)
      sag = castPhase === 'bite' ? 0.02 : castPhase === 'nibble' ? 0.2 : 0.34
    } else if (castPhase === 'reeling' && castOut && animStartedAt) {
      const t = MathUtils.clamp((now - animStartedAt) / (SHORE_FISHING.reelSec * 1000), 0, 1)
      if (entered) {
        r.leapt = false
        r.nextSplash = 0
        r.start.set(bobberLand!.x, Math.max(bobberLand!.y, SEA_LEVEL), bobberLand!.z)
        if (!fishId && r.landed) {
          splashAt(land.x, land.z, 0.4)
          playSfx('waterPlop')
        }
      }
      if (fishId) {
        const model = getFishModel(fishId)
        const power = fishPull(fishId)
        fish.visible = true
        bobber.visible = false
        if (t < FIGHT_PART) {
          // 水面で左右に走って抵抗する
          const u = t / FIGHT_PART
          const dx = shorePlayerWorld.x - land.x
          const dz = shorePlayerWorld.z - land.z
          const far = Math.hypot(dx, dz) || 1
          const run1 = Math.sin(u * Math.PI * 3) * (0.3 + power * 0.22) * (1 - u * 0.4)
          water.set(land.x + (dx / far) * u * 0.35 - (dz / far) * run1, 0, land.z + (dz / far) * u * 0.35 + (dx / far) * run1)
          if (isOnIslandFootprint(water.x, water.z)) water.copy(land)
          water.y = SEA_LEVEL - 0.04 + Math.abs(Math.sin(u * Math.PI * 4)) * 0.12 * power
          const heading = Math.cos(u * Math.PI * 3)
          mouth.set(dx / far - (dz / far) * heading * 0.9, 0.35, dz / far + (dx / far) * heading * 0.9)
          poseFrom(fightQuat, mouth, up)
          spinQuat.setFromAxisAngle(axisZ.set(0, 0, 1), Math.sin(u * Math.PI * 6) * 0.5)
          fightQuat.multiply(spinQuat)
          fish.position.copy(water)
          fish.quaternion.copy(fightQuat)
          r.leapFrom.copy(water)
          motionRef.current.amount = 1.5
          motionRef.current.speed = 34
          if (now > r.nextSplash) {
            splashAt(water.x, water.z, power * (entered ? 1.1 : 0.6))
            playSfx('waterSplash')
            r.nextSplash = now + 170
          }
        } else {
          // 水面を割って飛び出し、手元へ
          if (!r.leapt) {
            r.leapt = true
            splashAt(r.leapFrom.x, r.leapFrom.z, power * 1.35)
            playSfx(power > 1 ? 'waterSplashBig' : 'waterSplash')
          }
          const v = (t - FIGHT_PART) / (1 - FIGHT_PART)
          const ease = MathUtils.smoothstep(v, 0, 1)
          showPose(model, 0)
          fish.position.lerpVectors(r.leapFrom, target, ease)
          fish.position.y = MathUtils.lerp(r.leapFrom.y, target.y, 1 - (1 - v) ** 2) + Math.sin(v * Math.PI) * 0.75
          fish.quaternion.slerpQuaternions(fightQuat, showQuat, MathUtils.smoothstep(v, 0.1, 0.95))
          // 空中で身をよじる
          spinQuat.setFromAxisAngle(axisZ.set(0, 0, 1), Math.sin(v * Math.PI * 2) * 0.7 * (1 - v))
          fish.quaternion.multiply(spinQuat)
          motionRef.current.amount = 1.6 - v * 0.6
          motionRef.current.speed = 26
        }
        sag = 0
      } else {
        const ease = 1 - (1 - t) * (1 - t)
        target.set(tip.x, tip.y - HANG, tip.z)
        bobber.position.lerpVectors(r.start, target, ease)
        bobber.position.y += Math.sin(ease * Math.PI) * 0.8
        bobber.rotation.set(t * 7, 0, t * 4)
        sag = 0.12 * (1 - t)
      }
      r.landed = false
    } else if (castPhase === 'caught' && castOut && fishId) {
      if (entered) r.caughtAt = now
      const age = (now - r.caughtAt) / 1000
      const model = getFishModel(fishId)
      showPose(model, Math.sin(age * 5.5) * 0.28 * Math.exp(-age * 1.1))
      fish.visible = true
      bobber.visible = false
      fish.position.copy(target)
      fish.position.y += Math.sin(age * 9) * 0.05 * Math.exp(-age * 3)
      fish.quaternion.copy(showQuat)
      // 時々ばたつく
      const flap = 0.35 + 0.95 * Math.max(0, Math.sin(age * 7.5)) * Math.exp(-age * 0.7)
      motionRef.current.amount = flap
      motionRef.current.speed = 12 + flap * 14
      sag = 0
    } else {
      // 待機・持ち歩き: 穂先から垂らした浮きが揺れる
      const swing = shorePlayerWorld.isMoving ? 0.07 : 0.025
      bobber.position.set(tip.x + Math.sin(time * 4.3) * swing, tip.y - HANG, tip.z + Math.cos(time * 3.7) * swing)
      r.landed = false
      r.dip = 0
    }
    r.nibble = castPhase === 'nibble' ? nibbleIndex : 0

    const focus = fish.visible ? fish.position : bobber.position
    if (castOut) setShoreBobberWorld(focus.x, focus.y, focus.z)
    else clearShoreBobberWorld()

    // 糸。魚が掛かっているときは口元へ
    if (fish.visible && fishId) {
      const model = getFishModel(fishId)
      lineEnd.set(0, model.motion === 'sway' ? model.length * 0.42 : 0, model.motion === 'sway' ? 0 : model.headZ)
        .applyQuaternion(fish.quaternion).add(fish.position)
    } else {
      lineEnd.set(0, 0.24, 0).applyQuaternion(bobber.quaternion).add(bobber.position)
    }
    line.visible = true
    const points = line.geometry.getAttribute('position')
    for (let i = 0; i < LINE_POINTS; i += 1) {
      const u = i / (LINE_POINTS - 1)
      const drop = 4 * u * (1 - u) * sag
      const y = MathUtils.lerp(tip.y, lineEnd.y, u) - drop
      points.setXYZ(i, MathUtils.lerp(tip.x, lineEnd.x, u), Math.max(y, Math.min(lineEnd.y, SEA_LEVEL + 0.015)), MathUtils.lerp(tip.z, lineEnd.z, u))
    }
    points.needsUpdate = true
  })

  return (
    <group>
      <group ref={bobberRef} visible={false}>
        <mesh geometry={bobberGeometry} material={bobberMaterial} castShadow />
      </group>
      <primitive object={line} />
      <group ref={fishRef} visible={false}>
        {pendingFishId ? <VoxelFish key={pendingFishId} fishId={pendingFishId} motionRef={motionRef} /> : null}
      </group>
    </group>
  )
}
