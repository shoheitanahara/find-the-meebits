import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { type Group, MathUtils } from 'three'
import { MeebitSilhouette } from '../avatar/MeebitSilhouette'
import { applyVRMLocomotion } from '../avatar/VRMLocomotion'
import { useVRMModel } from '../avatar/useVRMModel'
import { VRM_WORLD_SCALE } from '../game/gameConfig'
import { turnToward } from '../top/npcSocial'
import { ParkInteractionPin } from '../top/ParkInteractionPin'
import { PopcornCartModel } from '../top/PopcornCart'
import { VendingMachineModel } from '../top/treats/TreatProps'
import { OCCLUDER_USER_DATA } from '../world/CameraOcclusionFader'
import { BakedModel } from './BakedModel'
import { BarCounter } from './BarCounter'
import {
  BAR,
  CONCESSIONS,
  type ConcessionStand,
  type ConcessionVenue,
  findConcession,
  POPCORN_ATTENDANT,
} from './concessionConfig'
import { getAttendantMeebitId, isConcessionOpen, useConcessionStore } from './concessionStore'

export type ConcessionPlayer = { x: number; z: number; ready: boolean }

/** この距離まで来たら、店員がプレイヤーの方を向く */
const LOOK_DISTANCE = 4.5
/** 店員が向きを変える最大の角度（カウンターに背を向けない） */
const LOOK_MAX = 1
/** 自販機の上の赤い印の高さ */
const VENDING_PIN_Y = 2.6

/** 施設の売店一式。player は各施設のプレイヤー座標（毎フレーム書き換わるオブジェクト） */
export function ConcessionStands({ venue, player }: { venue: ConcessionVenue; player: ConcessionPlayer }) {
  useFrame(() => {
    if (!player.ready || isConcessionOpen()) return
    useConcessionStore.getState().setNear(venue, findConcession(venue, player.x, player.z))
  })

  const near = useConcessionStore((state) => state.near)

  return (
    <>
      {CONCESSIONS[venue].map((stand) => (
        <group key={stand.id} position={[stand.x, 0, stand.z]} rotation={[0, stand.rotationY, 0]}>
          <group userData={OCCLUDER_USER_DATA}>
            <StandModel stand={stand} />
          </group>
          {stand.kind === 'vending' ? null : (
            <Attendant
              stand={stand}
              meebitNumber={getAttendantMeebitId(venue, stand.id)}
              x={stand.kind === 'bar' ? 0 : POPCORN_ATTENDANT.x}
              z={stand.kind === 'bar' ? BAR.bartenderZ : POPCORN_ATTENDANT.z}
              isNear={near === stand}
              player={player}
            />
          )}
          {stand.kind === 'vending' && near === stand ? <ParkInteractionPin y={VENDING_PIN_Y} /> : null}
          <pointLight
            // ワゴンは店員のいる入口側から照らす
            position={stand.kind === 'popcorn' ? [1.7, 2.3, 1.4] : [0, 2.4, stand.kind === 'bar' ? 0.7 : 1.3]}
            intensity={stand.kind !== 'bar' ? 4 : stand.style === 'neon' ? 7 : 4}
            distance={5.5}
            decay={2}
            color="#ffe0b8"
          />
        </group>
      ))}
    </>
  )
}

function StandModel({ stand }: { stand: ConcessionStand }) {
  if (stand.kind === 'bar') return <BarCounter menu={stand.menu} halfX={stand.halfX} style={stand.style} />
  return (
    <BakedModel>
      {stand.kind === 'popcorn' ? (
        <PopcornCartModel flavor={stand.flavor} />
      ) : (
        <VendingMachineModel drink={stand.menu[0]!} menu={stand.menu} night />
      )}
    </BakedModel>
  )
}

function Attendant({
  stand,
  meebitNumber,
  x,
  z,
  isNear,
  player,
}: {
  stand: ConcessionStand
  meebitNumber: number
  x: number
  z: number
  isNear: boolean
  player: ConcessionPlayer
}) {
  const groupRef = useRef<Group>(null)
  const timeRef = useRef(1.3)
  const world = useMemo(() => {
    const cos = Math.cos(stand.rotationY)
    const sin = Math.sin(stand.rotationY)
    return { x: stand.x + x * cos + z * sin, z: stand.z - x * sin + z * cos }
  }, [stand, x, z])
  const { vrmRef, vrmScene, update } = useVRMModel(meebitNumber, true, 60, true, true)

  useFrame((_, delta) => {
    const group = groupRef.current
    if (!group) return
    const dt = Math.min(Math.max(delta, 0), 0.05)
    timeRef.current += dt
    const dx = player.x - world.x
    const dz = player.z - world.z
    let yaw = 0
    if (player.ready && Math.hypot(dx, dz) < LOOK_DISTANCE) {
      const local = Math.atan2(dx, dz) - stand.rotationY
      yaw = MathUtils.clamp(Math.atan2(Math.sin(local), Math.cos(local)), -LOOK_MAX, LOOK_MAX)
    }
    group.rotation.y = turnToward(group.rotation.y, yaw, dt, 5)
    applyVRMLocomotion(vrmRef.current, {
      elapsedTime: timeRef.current,
      isMoving: false,
      isRunning: false,
      idleOffset: x + 0.7,
    })
    update(dt)
  })

  return (
    <group ref={groupRef} position={[x, 0.01, z]}>
      {vrmScene ? <primitive object={vrmScene} scale={VRM_WORLD_SCALE} /> : <MeebitSilhouette />}
      {isNear ? <ParkInteractionPin /> : null}
    </group>
  )
}
