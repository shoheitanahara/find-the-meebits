import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { applyVRMSitPose, getAudienceBreathParams } from '../../avatar/VRMLocomotion'
import { useVRMModel } from '../../avatar/useVRMModel'
import { MeebitSilhouette } from '../../avatar/MeebitSilhouette'
import { AUDIENCE_CARRY_RATES, NpcCarryProps, useNpcCarry } from '../../top/treats/npcCarry'
import { VRM_WORLD_SCALE } from '../../game/gameConfig'
import { LEARN_ART_SEAT_Y, getLearnArtSeatSlot, getOccupiedSeatIndices } from '../learnArtSeats'
import { useLearnArtStore } from '../store'

/** スクリーン向き客席の観客（約60%占有） */
export function LearnArtAudience() {
  const audienceIds = useLearnArtStore((state) => state.audienceIds)
  const emptySeatIndices = useLearnArtStore((state) => state.emptySeatIndices)
  const phase = useLearnArtStore((state) => state.phase)

  const seats = useMemo(() => {
    const occupied = getOccupiedSeatIndices(emptySeatIndices)
    return occupied
      .map((seatIndex, audienceIndex) => {
        const slot = getLearnArtSeatSlot(seatIndex)
        const meebitNumber = audienceIds[audienceIndex]
        if (!slot || meebitNumber === undefined) return null
        return {
          seatIndex,
          meebitNumber,
          x: slot.x,
          z: slot.z,
          rotationY: slot.rotationY,
        }
      })
      .filter((seat): seat is NonNullable<typeof seat> => seat !== null)
  }, [audienceIds, emptySeatIndices])

  if (phase !== 'playing') return null

  return (
    <group>
      {seats.map((seat) => (
        <SeatedAudience
          key={`aud-${seat.seatIndex}-${seat.meebitNumber}`}
          meebitNumber={seat.meebitNumber}
          x={seat.x}
          z={seat.z}
          rotationY={seat.rotationY}
        />
      ))}
    </group>
  )
}

function SeatedAudience({
  meebitNumber,
  x,
  z,
  rotationY,
}: {
  meebitNumber: number
  x: number
  z: number
  rotationY: number
}) {
  const groupRef = useRef<Group>(null)
  const elapsedRef = useRef(0)
  const { vrmRef, vrmScene, update } = useVRMModel(meebitNumber, true, 200, true, true)
  const breathParams = useMemo(() => getAudienceBreathParams(meebitNumber), [meebitNumber])
  /** 持ち物は 1 人 1 つまで（ポップコーン・缶・風船のどれか。番号ごとに固定） */
  const carry = useNpcCarry(meebitNumber, AUDIENCE_CARRY_RATES)

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    elapsedRef.current += dt
    applyVRMSitPose(vrmRef.current, {
      elapsedTime: elapsedRef.current,
      ...breathParams,
    })
    carry.apply(vrmRef.current)
    update(dt)
    carry.place(vrmRef.current, groupRef.current)
  })

  return (
    <group ref={groupRef} position={[x, LEARN_ART_SEAT_Y, z]} rotation={[0, rotationY, 0]}>
      {vrmScene ? (
        <primitive object={vrmScene} scale={VRM_WORLD_SCALE} />
      ) : (
        <group position={[0, 0.05, 0]}>
          <MeebitSilhouette />
        </group>
      )}
      {vrmScene ? <NpcCarryProps carry={carry} seed={meebitNumber % 17} /> : null}
    </group>
  )
}
