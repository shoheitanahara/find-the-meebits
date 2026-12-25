import { useMemo } from 'react'
import { getMuseumSurfaceLook } from '../game/venueConfig'
import { getRepeatedSlabFloor, getSlabFloorTexture } from './museumTextures'

const TERRACE_SIZE = 132
const TERRACE_SLAB = 3.3

/** 館の外のテラス。中より大きな石板で敷く */
export function Ground() {
  const look = getMuseumSurfaceLook()
  const terrace = useMemo(
    () =>
      getRepeatedSlabFloor(
        getSlabFloorTexture(look.groundJointColor, look.groundInnerColor, look.groundOuterColor),
        TERRACE_SIZE,
        TERRACE_SLAB,
      ),
    [look],
  )

  return (
    <group>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 0]}>
        <planeGeometry args={[144, 144]} />
        <meshStandardMaterial color={look.groundOuterColor} roughness={0.94} />
      </mesh>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <planeGeometry args={[TERRACE_SIZE, TERRACE_SIZE]} />
        <meshStandardMaterial map={terrace} roughness={0.92} />
      </mesh>
    </group>
  )
}
