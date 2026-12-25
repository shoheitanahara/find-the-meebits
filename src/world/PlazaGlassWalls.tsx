import { useMemo } from 'react'
import {
  getPlazaGlassCornerPosts,
  getPlazaGlassWallSegments,
  type PlazaGlassWallSegment,
} from './plazaGlassWallConfig'
import { mergeStatic, staticBox } from './staticGeometry'

const GLASS = '#b8e0f0'
const FRAME = '#e8eef2'
const FRAME_EDGE = '#94a3b8'

const RAIL = 0.08
/** 縦桟のおおよその間隔。長いガラスを 1 枚板に見せない */
const MULLION_SPACING = 3.2

/** 上下の枠・両端の柱・途中の縦桟 */
function buildFrameParts({ position: [x, y, z], size: [w, h, d] }: PlazaGlassWallSegment) {
  const alongX = w >= d
  const length = alongX ? w : d
  const thick = alongX ? d : w
  /** along = 壁に沿った位置 */
  const bar = (along: number, barY: number, barLength: number, height: number, depth: number, color: string) =>
    alongX
      ? staticBox([barLength, height, depth], [x + along, barY, z], color)
      : staticBox([depth, height, barLength], [x, barY, z + along], color)

  const panes = Math.max(1, Math.round(length / MULLION_SPACING))
  const mullions = Array.from({ length: panes - 1 }, (_, i) => -length / 2 + (length / panes) * (i + 1))

  return [
    bar(0, y + h / 2 - RAIL / 2, length + 0.04, RAIL, thick + 0.06, FRAME),
    bar(0, y - h / 2 + RAIL / 2, length + 0.04, RAIL, thick + 0.06, FRAME),
    bar(-length / 2, y, 0.07, h - 0.02, thick + 0.04, FRAME_EDGE),
    bar(length / 2, y, 0.07, h - 0.02, thick + 0.04, FRAME_EDGE),
    ...mullions.map((along) => bar(along, y, 0.05, h - 0.02, thick + 0.02, FRAME_EDGE)),
  ]
}

/**
 * プラザ外周のガラス壁。
 * 各辺に出入り口を複数空けて、浜〜館内を行き来しやすくする。
 * ガラス全体で 1 メッシュ、枠全体で 1 メッシュ。
 */
export function PlazaGlassWalls() {
  const { glass, frame } = useMemo(() => {
    const segments = getPlazaGlassWallSegments()
    return {
      glass: mergeStatic(segments.map(({ position, size }) => staticBox(size, position, GLASS))),
      frame: mergeStatic([
        ...segments.flatMap(buildFrameParts),
        ...getPlazaGlassCornerPosts().map(({ position: [x, y, z], size: [w, h, d] }) =>
          // 枠の上面と重ならないよう、角の柱はわずかに高くする
          staticBox([w, h + 0.06, d], [x, y + 0.03, z], FRAME_EDGE),
        ),
      ]),
    }
  }, [])

  return (
    <group>
      <mesh geometry={glass}>
        <meshStandardMaterial
          vertexColors
          transparent
          opacity={0.24}
          roughness={0.12}
          metalness={0.15}
          depthWrite={false}
        />
      </mesh>
      <mesh castShadow receiveShadow geometry={frame}>
        <meshStandardMaterial vertexColors roughness={0.45} metalness={0.3} />
      </mesh>
    </group>
  )
}
