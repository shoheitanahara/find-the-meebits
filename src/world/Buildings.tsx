import { useMemo } from 'react'
import { SHELF_SCULPTURE_VARIANT_COUNT, ShelfSculpture } from './MuseumSculptures'
import { getPlasterTexture } from './museumTextures'
import { mergeStatic, staticBox } from './staticGeometry'

type Building = {
  position: [number, number, number]
  size: [number, number, number]
  color: string
  roofColor: string
}

const CENTER_CORRIDOR_GAP = 6

function createSplitWingBuildings(
  z: number,
  totalWidth: number,
  height: number,
  depth: number,
  color: string,
  roofColor: string,
  gap = CENTER_CORRIDOR_GAP,
): Building[] {
  const wingWidth = (totalWidth - gap) / 2
  const offsetX = gap / 2 + wingWidth / 2
  const y = height / 2

  return [
    { position: [-offsetX, y, z], size: [wingWidth, height, depth], color, roofColor },
    { position: [offsetX, y, z], size: [wingWidth, height, depth], color, roofColor },
  ]
}

const buildings: Building[] = [
  { position: [-32, 0.625, -27], size: [15, 1.25, 4], color: '#fafaf9', roofColor: '#34302c' },
  { position: [32, 0.75, -26], size: [14, 1.5, 4], color: '#e7e5e4', roofColor: '#38332f' },
  { position: [-36, 0.575, 29], size: [16, 1.15, 4], color: '#d6d3d1', roofColor: '#302c29' },
  { position: [35, 0.675, 30], size: [15, 1.35, 4], color: '#f5f5f4', roofColor: '#3c3733' },
  ...createSplitWingBuildings(-43, 28, 1.1, 3.5, '#fafaf9', '#302c29'),
  ...createSplitWingBuildings(44, 28, 1.1, 3.5, '#e7e5e4', '#302c29'),
]

/** 天板の厚みと張り出し */
const SLAB_HEIGHT = 0.12
const SLAB_OVERHANG = 0.2
/** 足元の引っ込み（壁が床から浮いて見える影の目地） */
const KICK_HEIGHT = 0.1
const KICK_INSET = 0.1
/** 壁を割る縦目地のおおよその間隔 */
const PANEL_WIDTH = 2.4

/** 展示壁すべて（本体・足元・縦目地・天板）を 1 メッシュにまとめる */
function buildDisplayWalls() {
  return mergeStatic(
    buildings.flatMap(({ position: [x, y, z], size: [w, h, d], color, roofColor }) => {
      const panels = Math.max(2, Math.round(w / PANEL_WIDTH))
      const joints = Array.from({ length: panels - 1 }, (_, i) => x - w / 2 + (w / panels) * (i + 1))
      return [
        staticBox([w - KICK_INSET * 2, KICK_HEIGHT + 0.04, d - KICK_INSET * 2], [x, KICK_HEIGHT / 2 + 0.02, z], '#2a2724'),
        staticBox([w, h - KICK_HEIGHT, d], [x, y + KICK_HEIGHT / 2, z], color),
        // 目地は壁面から 6mm だけ出した細い線
        ...joints.map((jointX) =>
          staticBox([0.025, h - KICK_HEIGHT - 0.04, d + 0.012], [jointX, y + KICK_HEIGHT / 2, z], '#a39d94'),
        ),
        staticBox(
          [w + SLAB_OVERHANG * 2, SLAB_HEIGHT, d + SLAB_OVERHANG * 2],
          [x, y + h / 2 + SLAB_HEIGHT / 2, z],
          roofColor,
        ),
      ]
    }),
  )
}

function getShelfDecorCount(width: number) {
  if (width >= 14) return 3
  if (width >= 9) return 2
  return 1
}

/** 台の上の小品。隣り合う台でも同じ形が続かないよう通し番号で割り当てる */
function buildShelfPlacements() {
  let variant = 0
  return buildings.flatMap(({ position: [x, y, z], size: [w, h] }) => {
    const count = getShelfDecorCount(w)
    const span = Math.max(0, w / 2 - 1.45)
    return Array.from({ length: count }, (_, index) => {
      const offset = count === 1 ? 0 : -span + ((span * 2) / (count - 1)) * index
      const placement = {
        position: [x + offset, y + h / 2 + SLAB_HEIGHT, z] as [number, number, number],
        variant: variant % SHELF_SCULPTURE_VARIANT_COUNT,
      }
      variant += 1
      return placement
    })
  })
}

export function Buildings() {
  const walls = useMemo(() => buildDisplayWalls(), [])
  const shelf = useMemo(() => buildShelfPlacements(), [])

  return (
    <group>
      <mesh castShadow receiveShadow geometry={walls}>
        <meshStandardMaterial vertexColors map={getPlasterTexture()} roughness={0.82} />
      </mesh>
      {shelf.map(({ position, variant }) => (
        <group key={position.join('-')} position={position}>
          <ShelfSculpture variant={variant} />
        </group>
      ))}
    </group>
  )
}
