import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils, type Group } from 'three'
import { applyVRMLocomotion, getNpcWalkPhaseOffset } from '../../avatar/VRMLocomotion'
import { useVRMModel } from '../../avatar/useVRMModel'
import { MeebitSilhouette } from '../../avatar/MeebitSilhouette'
import { VRM_WORLD_SCALE } from '../../game/gameConfig'
import { useNpcAvoidPlayer } from '../../npc/useNpcAvoidPlayer'
import { removeNpcPosition, reportNpcPosition, stepAvoidingNpcs } from '../../npc/npcAvoidance'
import { clubPlayerWorld } from '../playerWorld'
import { isNpcInView, setNpcRendered, updateNpcView } from '../../npc/npcView'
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
import { AUDIENCE_CARRY_RATES, NpcCarryProps, useNpcCarry } from '../../top/treats/npcCarry'
import { isClubPositionWalkable } from '../collisions'
import { createClubNpcSpawns, type ClubNpcSpawn } from '../clubDancers'
import { CLUB } from '../config'
import { useClubStore } from '../store'
import { applyClubDance, type ClubDanceOffset } from './clubDance'

const NPC_WALK_SPEED = 1.05
/** 踊り続ける秒数・次の場所へ歩く秒数 */
const DANCE_SECONDS = [14, 28] as const
const WALK_SECONDS = [2.5, 5.5] as const
/** 踊り始める前に、ほかの人とこれだけ離れていること（m） */
const DANCE_SPACE = 1.2
/** 踊りだして（または踊りをやめて）なじむまでの速さ（1/秒） */
const DANCE_FADE_SPEED = 2.2
const SOCIAL_OPTIONS = { chatOnly: true, maxConcurrent: 2, startChance: 0.5 } as const
/** 読み込み直後はこの回数だけ画面外でもポーズを当て、T ポーズのまま映り込むのを防ぐ */
const INITIAL_POSE_FRAMES = 40

type FloorSpot = { x: number; z: number }

function isOnDanceFloor(x: number, z: number) {
  const { halfX, halfZ, z: centerZ } = CLUB.danceFloor
  return Math.abs(x) < halfX && Math.abs(z - centerZ) < halfZ
}

function hasSpace(spots: readonly FloorSpot[], self: number, x: number, z: number) {
  return spots.every((spot, i) => i === self || Math.hypot(spot.x - x, spot.z - z) >= DANCE_SPACE)
}

/** 踊る向き: おおむねスクリーンの方（人ごとに左右へばらける） */
function pickDanceYaw(x: number, z: number) {
  return Math.atan2(CLUB.screen.x - x, CLUB.screen.z - z) + MathUtils.randFloatSpread(Math.PI * 0.9)
}

/** 踊る → 少し歩いて場所を変える、を繰り返す。ときどき近くの人と立ち話をする */
export function ClubAudience() {
  useNpcAvoidPlayer(clubPlayerWorld)
  const audienceIds = useClubStore((state) => state.audienceIds)
  const phase = useClubStore((state) => state.phase)

  // ID は日次固定。位置・向きは入場ごとにランダム（パークと同じ）
  const spawns = useMemo(() => createClubNpcSpawns(audienceIds), [audienceIds])
  /** 全員の今の位置（踊る場所が重ならないように見る） */
  const spots = useMemo<FloorSpot[]>(() => spawns.map(({ x, z }) => ({ x, z })), [spawns])

  useEffect(() => {
    resetNpcSocial()
    return () => resetNpcSocial()
  }, [])

  useFrame((state, delta) => {
    if (phase !== 'playing') return
    updateNpcView(state.camera)
    tickNpcSocial(
      Math.min(Math.max(delta, 0), 0.05),
      state.clock.elapsedTime,
      isClubPositionWalkable,
      SOCIAL_OPTIONS,
    )
  })

  if (phase !== 'playing') return null

  return (
    <group>
      {spawns.map((spawn, index) => (
        <FloorGuest
          key={`npc-${spawn.meebitNumber}-${index}`}
          spawn={spawn}
          index={index}
          spots={spots}
        />
      ))}
    </group>
  )
}

function FloorGuest({ spawn, index, spots }: { spawn: ClubNpcSpawn; index: number; spots: FloorSpot[] }) {
  const groupRef = useRef<Group>(null)
  /** 踊りの腰の動き（モデルだけを動かし、立ち位置は変えない） */
  const bodyRef = useRef<Group>(null)
  const isDancingRef = useRef(index % 5 !== 4)
  const behaviorTimerRef = useRef(
    isDancingRef.current
      ? // フロアの外で始まった人は、早めにフロアへ向かう
        4 + ((index * 0.37) % 1) * (isOnDanceFloor(spawn.x, spawn.z) ? DANCE_SECONDS[1] : 5)
      : WALK_SECONDS[0],
  )
  const danceWeightRef = useRef(0)
  const danceSeedRef = useRef(Math.random() * 100)
  const danceOffsetRef = useRef<ClubDanceOffset>({ x: 0, y: 0 })
  const rotationYRef = useRef(spawn.rotationY)
  const targetRotationYRef = useRef(isDancingRef.current ? pickDanceYaw(spawn.x, spawn.z) : spawn.rotationY)
  const chatSeedRef = useRef<number | null>(null)
  const localTimeRef = useRef(index * 0.37)
  const posedFramesRef = useRef(0)
  const socialId = `club-guest-${index}`
  useEffect(() => {
    reportNpcPosition(socialId, spawn.x, spawn.z)
    return () => removeNpcPosition(socialId)
  }, [socialId, spawn.x, spawn.z])
  const walkPhaseOffset = getNpcWalkPhaseOffset(spawn.walkPattern)
  const { vrmRef, vrmScene, update } = useVRMModel(spawn.meebitNumber, true, 120 + index, true, true)
  /** 持ち物は 1 人 1 つまで（ポップコーン・缶・風船のどれか。番号ごとに固定） */
  const carry = useNpcCarry(spawn.meebitNumber, AUDIENCE_CARRY_RATES)

  useLayoutEffect(() => {
    posedFramesRef.current = 0
  }, [vrmScene])

  const startDance = (seed: number) => {
    isDancingRef.current = true
    danceSeedRef.current = seed
    behaviorTimerRef.current = MathUtils.randFloat(DANCE_SECONDS[0], DANCE_SECONDS[1])
  }

  const startWalk = (x: number, z: number) => {
    isDancingRef.current = false
    behaviorTimerRef.current = MathUtils.randFloat(WALK_SECONDS[0], WALK_SECONDS[1])
    // フロアのどこかへ向かう（歩き回るうちに壁ぎわへ偏らないように）
    const { halfX, halfZ, z: centerZ } = CLUB.danceFloor
    const tx = MathUtils.randFloatSpread(halfX * 1.5)
    const tz = centerZ + MathUtils.randFloatSpread(halfZ * 1.5)
    targetRotationYRef.current = Math.atan2(tx - x, tz - z)
  }

  useFrame((state, delta) => {
    const group = groupRef.current
    if (!group) return
    const safeDelta = Math.min(Math.max(delta, 0), 0.05)
    const now = state.clock.elapsedTime
    const { position } = group
    localTimeRef.current += safeDelta

    if (vrmScene) reportSocialAgent(socialId, position.x, position.z, rotationYRef.current, true, now)
    const social = getNpcSocial(socialId)
    let moving = false

    if (social) {
      const { interaction, role } = social
      chatSeedRef.current = interaction.phase === 'act' ? interaction.seed : null
      isDancingRef.current = false
      if (interaction.phase === 'approach' && !interaction.arrived[role]) {
        // 立ち位置へ歩いて向かう
        const slot = interaction.slots[role]
        const tx = slot.x - position.x
        const tz = slot.z - position.z
        const distance = Math.hypot(tx, tz)
        if (distance < 0.12) {
          markNpcSocialArrived(socialId)
        } else {
          rotationYRef.current = turnToward(rotationYRef.current, Math.atan2(tx, tz), safeDelta, 5)
          const step = Math.min(distance, NPC_WALK_SPEED * safeDelta)
          const next = stepAvoidingNpcs(
            socialId,
            position.x,
            position.z,
            (tx / distance) * step,
            (tz / distance) * step,
            safeDelta,
            (x, z) => isClubPositionWalkable(x, z),
            interaction.ids[role === 0 ? 1 : 0],
          )
          // 間に人が入って進めないときは、立ち話をあきらめる
          if (next && !next.blocked) {
            position.x = next.x
            position.z = next.z
            moving = true
          } else {
            endNpcSocial(socialId, now)
          }
        }
      } else {
        // 相手のほうを向いて立つ
        const other = interaction.slots[role === 0 ? 1 : 0]
        const faceYaw = Math.atan2(other.x - position.x, other.z - position.z)
        rotationYRef.current = turnToward(rotationYRef.current, faceYaw, safeDelta, 4)
      }
      targetRotationYRef.current = rotationYRef.current
      behaviorTimerRef.current = 0
    } else {
      if (chatSeedRef.current !== null) {
        // 話し終わったら、半分は向かい合ったまま同じ振り付けで踊り、残りは歩き出す
        const seed = chatSeedRef.current
        chatSeedRef.current = null
        if (seed % 1 < 0.5) startDance(seed)
        else startWalk(position.x, position.z)
      }

      behaviorTimerRef.current -= safeDelta
      if (behaviorTimerRef.current <= 0) {
        if (isDancingRef.current) {
          startWalk(position.x, position.z)
        } else if (hasSpace(spots, index, position.x, position.z)) {
          startDance(Math.random() * 100)
          targetRotationYRef.current = pickDanceYaw(position.x, position.z)
        } else {
          // ほかの人と近すぎるので、もう少し歩いてから踊る
          behaviorTimerRef.current = 0.6
        }
      }

      rotationYRef.current = turnToward(rotationYRef.current, targetRotationYRef.current, safeDelta, 2.4)
      // 踊りの動きが落ち着いてから歩き出す
      if (!isDancingRef.current && danceWeightRef.current < 0.3) {
        const next = stepAvoidingNpcs(
          socialId,
          position.x,
          position.z,
          Math.sin(rotationYRef.current) * NPC_WALK_SPEED * safeDelta,
          Math.cos(rotationYRef.current) * NPC_WALK_SPEED * safeDelta,
          safeDelta,
          (x, z) => isClubPositionWalkable(x, z),
        )
        moving = true
        if (next) {
          position.x = next.x
          position.z = next.z
          rotationYRef.current += next.turn
          targetRotationYRef.current += next.turn
        } else {
          rotationYRef.current += MathUtils.randFloat(Math.PI * 0.55, Math.PI * 1.15)
          targetRotationYRef.current = rotationYRef.current
        }
      }
    }

    reportNpcPosition(socialId, position.x, position.z)
    spots[index].x = position.x
    spots[index].z = position.z
    danceWeightRef.current = MathUtils.clamp(
      danceWeightRef.current + (isDancingRef.current ? 1 : -1) * DANCE_FADE_SPEED * safeDelta,
      0,
      1,
    )

    // 映っていない人は、位置だけ進めて骨の計算を止める
    const inView = isNpcInView(position.x, position.z)
    setNpcRendered(group, inView)
    if (!inView && posedFramesRef.current >= INITIAL_POSE_FRAMES) return
    if (vrmScene) posedFramesRef.current += 1

    const danceWeight = danceWeightRef.current
    group.rotation.y = rotationYRef.current
    position.y =
      CLUB.playerGroundY +
      0.06 +
      (moving ? Math.sin(localTimeRef.current * 1.6 + walkPhaseOffset) * 0.03 : 0)

    applyVRMLocomotion(vrmRef.current, {
      elapsedTime: localTimeRef.current,
      isMoving: moving,
      isRunning: false,
      idleOffset: index * 0.61,
      walkPhaseOffset,
    })
    if (social?.interaction.phase === 'act' && danceWeight === 0) {
      const { interaction, role } = social
      applySocialChat(vrmRef.current, localTimeRef.current, now - interaction.startedAt, role, interaction.seed)
    } else {
      relaxSocialGesture(vrmRef.current, safeDelta)
    }
    const offset = danceOffsetRef.current
    if (danceWeight > 0) {
      applyClubDance(
        vrmRef.current,
        {
          time: now,
          weight: MathUtils.smoothstep(danceWeight, 0, 1),
          seed: danceSeedRef.current,
          calm: !isOnDanceFloor(position.x, position.z),
          leftArmBusy: carry.kind !== null,
        },
        offset,
      )
    } else {
      offset.x = 0
      offset.y = 0
    }
    // モデルは正面が +Z になるよう裏返してあるので、体の右は -X
    bodyRef.current?.position.set(-offset.x, offset.y, 0)
    carry.apply(vrmRef.current)
    update(safeDelta)
    carry.place(vrmRef.current, group)
  })

  return (
    <group
      ref={groupRef}
      position={[spawn.x, CLUB.playerGroundY + 0.06, spawn.z]}
      rotation={[0, spawn.rotationY, 0]}
    >
      <group ref={bodyRef}>
        {vrmScene ? (
          <primitive object={vrmScene} scale={VRM_WORLD_SCALE} />
        ) : (
          <group position={[0, 0.05, 0]}>
            <MeebitSilhouette />
          </group>
        )}
      </group>
      {vrmScene ? <NpcCarryProps carry={carry} seed={spawn.meebitNumber % 17} /> : null}
    </group>
  )
}
