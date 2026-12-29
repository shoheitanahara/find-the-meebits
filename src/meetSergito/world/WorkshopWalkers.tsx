import { useMemo, useRef, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group, MathUtils } from 'three'
import { applyVRMLocomotion, getNpcWalkPhaseOffset } from '../../avatar/VRMLocomotion'
import { MeebitSilhouette } from '../../avatar/MeebitSilhouette'
import { useVRMModel } from '../../avatar/useVRMModel'
import { VRM_WORLD_SCALE } from '../../game/gameConfig'
import { distanceToSergito, isWorkshopPositionWalkable, isWorkshopWalkerPositionWalkable } from '../collisions'
import { MEET_SERGITO } from '../config'
import { useNpcAvoidPlayer } from '../../npc/useNpcAvoidPlayer'
import { hasNpcSpace, removeNpcPosition, reportNpcPosition, stepAvoidingNpcs } from '../../npc/npcAvoidance'
import { meetSergitoPlayerWorld } from '../playerWorld'
import {
  endNpcSocial,
  getNpcSocial,
  markNpcSocialArrived,
  reportSocialAgent,
  resetNpcSocial,
  tickNpcSocial,
  turnToward,
} from '../../top/npcSocial'
import { applySocialChat, relaxSocialGesture } from '../../top/npcSocialGestures'
import { useMeetSergitoStore } from '../store'
import { getWorkshopWalkerMeebitIds } from './workshopFigureLayout'

const WALKER_WALK_SPEED = 1.15
const WALKER_RADIUS = 0.36

/** 立ち話は同時に 1 組まで、たまに起きるくらいの頻度にする */
const WALKER_SOCIAL_OPTIONS = { chatOnly: true, maxConcurrent: 1, startChance: 0.4 } as const

/** Sergito の会話スペースへは入らない（すでに中にいるときは、離れる向きだけ許す） */
function canWalkerStep(fromX: number, fromZ: number, toX: number, toZ: number) {
  if (!isWorkshopPositionWalkable(toX, toZ, WALKER_RADIUS)) return false
  const nextDist = distanceToSergito(toX, toZ)
  return nextDist >= MEET_SERGITO.sergitoKeepAwayRadius || nextDist >= distanceToSergito(fromX, fromZ)
}

/** パーク TopNpc と同じ歩行パターン */
const WALKER_PATTERNS = [
  { walkSeconds: [4.5, 8] as const, idleSeconds: [0.8, 1.8] as const, turnSpread: Math.PI * 0.35 },
  { walkSeconds: [3, 6] as const, idleSeconds: [1.5, 3] as const, turnSpread: Math.PI * 0.65 },
  { walkSeconds: [2, 4.5] as const, idleSeconds: [3, 5.5] as const, turnSpread: Math.PI * 0.5 },
] as const

type WalkerSpawn = {
  meebitNumber: number
  x: number
  z: number
  rotationY: number
  walkPattern: 0 | 1 | 2
}

function createWalkerSpawns(meebitIds: readonly number[]): WalkerSpawn[] {
  const spawns: WalkerSpawn[] = []
  let attempts = 0
  const maxAttempts = meebitIds.length * 100

  while (spawns.length < meebitIds.length && attempts < maxAttempts) {
    attempts += 1
    const x = MathUtils.randFloat(-6.5, 6.5)
    const z = MathUtils.randFloat(-4.5, 7.5)

    if (!isWorkshopWalkerPositionWalkable(x, z, WALKER_RADIUS)) continue
    if (spawns.some((spawn) => Math.hypot(spawn.x - x, spawn.z - z) < 2.0)) continue
    if (Math.hypot(x - MEET_SERGITO.playerStart.x, z - MEET_SERGITO.playerStart.z) < 2.2) continue

    const meebitNumber = meebitIds[spawns.length]
    if (meebitNumber === undefined) break

    spawns.push({
      meebitNumber,
      x,
      z,
      rotationY: Math.random() * Math.PI * 2,
      walkPattern: (spawns.length % WALKER_PATTERNS.length) as 0 | 1 | 2,
    })
  }

  while (spawns.length < meebitIds.length) {
    const meebitNumber = meebitIds[spawns.length]
    if (meebitNumber === undefined) break
    const index = spawns.length
    const angle = (index / meebitIds.length) * Math.PI * 2
    const x = Math.cos(angle) * 3.5
    const z = 1.5 + Math.sin(angle) * 2.5
    spawns.push({
      meebitNumber,
      x,
      z,
      rotationY: angle + Math.PI,
      walkPattern: (index % WALKER_PATTERNS.length) as 0 | 1 | 2,
    })
  }

  return spawns
}

function WorkshopWalker({ spawn, index }: { spawn: WalkerSpawn; index: number }) {
  const groupRef = useRef<Group>(null)
  const walkPattern = WALKER_PATTERNS[spawn.walkPattern]
  const isWalkingRef = useRef((index * 17) % 10 > 3)
  const behaviorTimerRef = useRef(
    isWalkingRef.current
      ? walkPattern.walkSeconds[0] +
          ((index * 0.37) % 1) * (walkPattern.walkSeconds[1] - walkPattern.walkSeconds[0])
      : walkPattern.idleSeconds[0] +
          ((index * 0.53) % 1) * (walkPattern.idleSeconds[1] - walkPattern.idleSeconds[0]),
  )
  const rotationYRef = useRef(spawn.rotationY)
  const targetRotationYRef = useRef(spawn.rotationY)
  const localTimeRef = useRef(index * 0.37)
  const socialId = `workshop-walker-${index}`
  useEffect(() => {
    reportNpcPosition(socialId, spawn.x, spawn.z)
    return () => removeNpcPosition(socialId)
  }, [socialId, spawn.x, spawn.z])
  /** 前のフレームで立ち話をしていたか（終わったら歩き出す） */
  const wasSocialRef = useRef(false)
  const walkPhaseOffset = getNpcWalkPhaseOffset(spawn.walkPattern)
  const groundY = MEET_SERGITO.playerGroundY
  const { vrmRef, vrmScene, status, update } = useVRMModel(spawn.meebitNumber, true, 80 + index, true, true)
  const setWalkerVrmReady = useMeetSergitoStore((state) => state.setWalkerVrmReady)

  useEffect(() => {
    if (status === 'error' || (status === 'ready' && vrmScene)) {
      setWalkerVrmReady(index)
    }
  }, [index, setWalkerVrmReady, status, vrmScene])

  useFrame((state, delta) => {
    const safeDelta = Math.min(Math.max(delta, 0), 0.05)
    const group = groupRef.current
    localTimeRef.current += safeDelta
    if (group) reportNpcPosition(socialId, group.position.x, group.position.z)

    // 本人の見た目が出ている人だけ、立ち話の候補にする
    const now = state.clock.elapsedTime
    if (group && vrmScene) {
      reportSocialAgent(socialId, group.position.x, group.position.z, rotationYRef.current, true, now)
    }

    const social = getNpcSocial(socialId)
    if (social && group) {
      wasSocialRef.current = true
      const { interaction, role } = social
      let moving = false

      if (interaction.phase === 'approach' && !interaction.arrived[role]) {
        // 立ち位置へ歩いて向かう
        const slot = interaction.slots[role]
        const tx = slot.x - group.position.x
        const tz = slot.z - group.position.z
        const distance = Math.hypot(tx, tz)
        if (distance < 0.12) {
          markNpcSocialArrived(socialId)
        } else {
          rotationYRef.current = turnToward(rotationYRef.current, Math.atan2(tx, tz), safeDelta, 5)
          const step = Math.min(distance, WALKER_WALK_SPEED * safeDelta)
          const next = stepAvoidingNpcs(
            socialId,
            group.position.x,
            group.position.z,
            (tx / distance) * step,
            (tz / distance) * step,
            safeDelta,
            (x, z) => canWalkerStep(group.position.x, group.position.z, x, z),
            interaction.ids[role === 0 ? 1 : 0],
          )
          // 間に人が入って進めないときは、立ち話をあきらめる
          if (next && !next.blocked) {
            group.position.x = next.x
            group.position.z = next.z
            moving = true
          } else {
            endNpcSocial(socialId, now)
          }
        }
      } else {
        // 相手のほうを向いて立つ
        const other = interaction.slots[role === 0 ? 1 : 0]
        const faceYaw = Math.atan2(other.x - group.position.x, other.z - group.position.z)
        rotationYRef.current = turnToward(rotationYRef.current, faceYaw, safeDelta, 4)
      }
      targetRotationYRef.current = rotationYRef.current
      group.rotation.y = rotationYRef.current
      group.position.y =
        groundY + (moving ? Math.abs(Math.sin(localTimeRef.current * 10.5 + walkPhaseOffset)) * 0.02 : 0)

      applyVRMLocomotion(vrmRef.current, {
        elapsedTime: localTimeRef.current,
        isMoving: moving,
        isRunning: false,
        idleOffset: index * 0.61,
        walkPhaseOffset,
      })
      if (interaction.phase === 'act') {
        applySocialChat(vrmRef.current, localTimeRef.current, now - interaction.startedAt, role, interaction.seed)
      } else {
        relaxSocialGesture(vrmRef.current, safeDelta)
      }
      update(safeDelta)
      return
    }
    relaxSocialGesture(vrmRef.current, safeDelta)
    if (wasSocialRef.current) {
      // 話し終わったら、相手からそれた向きへ歩き出す
      wasSocialRef.current = false
      isWalkingRef.current = true
      behaviorTimerRef.current = MathUtils.randFloat(3, 5)
      targetRotationYRef.current = rotationYRef.current + MathUtils.randFloatSpread(Math.PI * 0.9) + Math.PI * 0.5
    }

    behaviorTimerRef.current -= safeDelta

    if (
      behaviorTimerRef.current <= 0 &&
      isWalkingRef.current &&
      group &&
      !hasNpcSpace(group.position.x, group.position.z, [socialId])
    ) {
      // 人のすぐそばでは立ち止まらず、もう少し歩く
      behaviorTimerRef.current = 0.5
    }

    if (behaviorTimerRef.current <= 0) {
      isWalkingRef.current = !isWalkingRef.current
      behaviorTimerRef.current = isWalkingRef.current
        ? MathUtils.randFloat(walkPattern.walkSeconds[0], walkPattern.walkSeconds[1])
        : MathUtils.randFloat(walkPattern.idleSeconds[0], walkPattern.idleSeconds[1])

      if (isWalkingRef.current) {
        targetRotationYRef.current += MathUtils.randFloatSpread(walkPattern.turnSpread)
      }
    }

    if (group && isWalkingRef.current) {
      const angleDelta = Math.atan2(
        Math.sin(targetRotationYRef.current - rotationYRef.current),
        Math.cos(targetRotationYRef.current - rotationYRef.current),
      )
      rotationYRef.current += angleDelta * (1 - Math.exp(-safeDelta * 2.4))

      const next = stepAvoidingNpcs(
        socialId,
        group.position.x,
        group.position.z,
        Math.sin(rotationYRef.current) * WALKER_WALK_SPEED * safeDelta,
        Math.cos(rotationYRef.current) * WALKER_WALK_SPEED * safeDelta,
        safeDelta,
        (x, z) => canWalkerStep(group.position.x, group.position.z, x, z),
      )
      if (next) {
        group.position.x = next.x
        group.position.z = next.z
        rotationYRef.current += next.turn
        targetRotationYRef.current += next.turn
      } else {
        rotationYRef.current += MathUtils.randFloat(Math.PI * 0.55, Math.PI * 1.15)
        targetRotationYRef.current = rotationYRef.current
        behaviorTimerRef.current = Math.min(behaviorTimerRef.current, 0.6)
      }
      group.rotation.y = rotationYRef.current
    }

    if (group) {
      group.position.y =
        groundY + (isWalkingRef.current ? Math.abs(Math.sin(localTimeRef.current * 10.5 + walkPhaseOffset)) * 0.02 : 0)
    }

    applyVRMLocomotion(vrmRef.current, {
      elapsedTime: localTimeRef.current,
      isMoving: isWalkingRef.current,
      isRunning: false,
      idleOffset: index * 0.61,
      walkPhaseOffset,
    })
    update(safeDelta)
  })

  return (
    <group ref={groupRef} position={[spawn.x, groundY, spawn.z]} rotation={[0, spawn.rotationY, 0]}>
      {vrmScene ? (
        <primitive object={vrmScene} scale={VRM_WORLD_SCALE} />
      ) : (
        <group position={[0, 0.05, 0]}>
          <MeebitSilhouette />
        </group>
      )}
    </group>
  )
}

/** 棚に並ぶフィギュアと同じ ID から 4 体が部屋を歩き回り、たまに 2 人で立ち話をする（動きだけ） */
export function WorkshopWalkers() {
  useNpcAvoidPlayer(meetSergitoPlayerWorld)
  const meebitIds = useMemo(() => getWorkshopWalkerMeebitIds(), [])
  const spawns = useMemo(() => createWalkerSpawns(meebitIds), [meebitIds])

  useEffect(() => {
    resetNpcSocial()
    return () => resetNpcSocial()
  }, [])

  useFrame((state, delta) => {
    tickNpcSocial(
      Math.min(Math.max(delta, 0), 0.05),
      state.clock.elapsedTime,
      (x, z) => isWorkshopWalkerPositionWalkable(x, z, WALKER_RADIUS),
      WALKER_SOCIAL_OPTIONS,
    )
  })

  return (
    <group>
      {spawns.map((spawn, index) => (
        <WorkshopWalker key={`walker-${spawn.meebitNumber}`} spawn={spawn} index={index} />
      ))}
    </group>
  )
}
