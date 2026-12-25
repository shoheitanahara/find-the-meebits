import { useMemo } from 'react'
import { getMuseumSurfaceLook, isMatchHallVenue } from '../game/venueConfig'
import { getRepeatedSlabFloor, getSlabFloorTexture } from './museumTextures'
import { PlazaGlassWalls } from './PlazaGlassWalls'
import { PLAZA_HALF } from './plazaGlassWallConfig'

const PLAZA_SIZE = PLAZA_HALF * 2
const SLAB_SIZE = 2.5

export function Plaza() {
  const look = getMuseumSurfaceLook()
  const floor = useMemo(
    () =>
      getRepeatedSlabFloor(
        getSlabFloorTexture(look.plazaBaseColor, look.plazaTileA, look.plazaTileB),
        PLAZA_SIZE,
        SLAB_SIZE,
      ),
    [look],
  )

  return (
    <group>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <planeGeometry args={[PLAZA_SIZE, PLAZA_SIZE]} />
        <meshStandardMaterial map={floor} roughness={0.82} />
      </mesh>

      <GalleryFrame color={look.plazaFrameColor} neon={isMatchHallVenue()} />
      <PlazaGlassWalls />
    </group>
  )
}

function GalleryFrame({ color, neon }: { color: string; neon: boolean }) {
  const frameSize = 34
  const thickness = 0.5

  return (
    <group position={[0, 0.04, 0]}>
      <FrameBar
        position={[0, 0, -frameSize / 2]}
        size={[frameSize, thickness]}
        color={color}
        emissive={neon}
      />
      <FrameBar
        position={[0, 0, frameSize / 2]}
        size={[frameSize, thickness]}
        color={color}
        emissive={neon}
      />
      <FrameBar
        position={[-frameSize / 2, 0, 0]}
        size={[thickness, frameSize]}
        color={color}
        emissive={neon}
      />
      <FrameBar
        position={[frameSize / 2, 0, 0]}
        size={[thickness, frameSize]}
        color={color}
        emissive={neon}
      />
    </group>
  )
}

function FrameBar({
  position,
  size,
  color,
  emissive,
}: {
  position: [number, number, number]
  size: [number, number]
  color: string
  emissive: boolean
}) {
  return (
    <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={position}>
      <planeGeometry args={size} />
      <meshStandardMaterial
        color={emissive ? '#0d1822' : '#1c1917'}
        emissive={emissive ? color : '#000000'}
        emissiveIntensity={emissive ? 0.55 : 0}
        roughness={0.9}
      />
    </mesh>
  )
}
