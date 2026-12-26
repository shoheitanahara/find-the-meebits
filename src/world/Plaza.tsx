import { useEffect, useMemo } from 'react'
import { BufferAttribute, Color, PlaneGeometry } from 'three'
import { getMuseumSurfaceLook } from '../game/venueConfig'
import { GALLERY_COLUMNS, GALLERY_LOOKS, GALLERY_ROWS, getGalleryAt } from './museumGalleries'
import { getRepeatedSlabFloor, getSlabFloorTexture } from './museumTextures'
import { mergeStatic } from './staticGeometry'
import { PlazaGlassWalls } from './PlazaGlassWalls'
import { PLAZA_HALF } from './plazaGlassWallConfig'

const PLAZA_SIZE = PLAZA_HALF * 2
const SLAB_SIZE = 2.5

/** 展示室ごとに色を変えた床。境目に隙間が出ないよう、縦横とも通しの格子で割る */
function buildGalleryFloor() {
  const color = new Color()
  const cells = GALLERY_COLUMNS.slice(1).flatMap((x1, column) =>
    GALLERY_ROWS.slice(1).map((z1, row) => {
      const x0 = GALLERY_COLUMNS[column]
      const z0 = GALLERY_ROWS[row]
      const cell = new PlaneGeometry(x1 - x0, z1 - z0)
      cell.rotateX(-Math.PI / 2)
      cell.translate((x0 + x1) / 2, 0, (z0 + z1) / 2)
      const position = cell.getAttribute('position')
      const uv = cell.getAttribute('uv')
      const look = GALLERY_LOOKS[getGalleryAt((x0 + x1) / 2, (z0 + z1) / 2)]
      color.set(look.floor)
      const colors = new Float32Array(position.count * 3)
      for (let i = 0; i < position.count; i += 1) {
        uv.setXY(i, position.getX(i) / PLAZA_SIZE + 0.5, 0.5 - position.getZ(i) / PLAZA_SIZE)
        color.toArray(colors, i * 3)
      }
      cell.setAttribute('color', new BufferAttribute(colors, 3))
      return cell
    }),
  )
  return mergeStatic(cells)
}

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

  const galleryFloor = useMemo(() => buildGalleryFloor(), [])
  useEffect(() => () => galleryFloor.dispose(), [galleryFloor])

  return (
    <group>
      <mesh receiveShadow geometry={galleryFloor} position={[0, 0.02, 0]}>
        <meshStandardMaterial map={floor} vertexColors roughness={0.82} />
      </mesh>

      <GalleryFrame />
      <PlazaGlassWalls />
    </group>
  )
}

/** 中央ホールの縁取り（展示室の境目に合わせる） */
function GalleryFrame() {
  const thickness = 0.18
  const x0 = GALLERY_COLUMNS[1]
  const x1 = GALLERY_COLUMNS[2]
  const z0 = GALLERY_ROWS[1]
  const z1 = GALLERY_ROWS[2]
  const width = x1 - x0 + thickness
  const depth = z1 - z0 - thickness

  return (
    <group position={[0, 0.04, 0]}>
      <FrameBar position={[0, 0, z0]} size={[width, thickness]} />
      <FrameBar position={[0, 0, z1]} size={[width, thickness]} />
      <FrameBar position={[x0, 0, (z0 + z1) / 2]} size={[thickness, depth]} />
      <FrameBar position={[x1, 0, (z0 + z1) / 2]} size={[thickness, depth]} />
    </group>
  )
}

function FrameBar({
  position,
  size,
}: {
  position: [number, number, number]
  size: [number, number]
}) {
  return (
    <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={position}>
      <planeGeometry args={size} />
      <meshStandardMaterial color="#1c1917" roughness={0.9} />
    </mesh>
  )
}
