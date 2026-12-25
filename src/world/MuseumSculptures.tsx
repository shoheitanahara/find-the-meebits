import { type BufferGeometry, MeshStandardMaterial } from 'three'
import { getSculptureGeometry, type SculptureShape } from './sculptures/sculptureShapes'
import { mergeStatic, staticBox } from './staticGeometry'
import { SCULPTURE_POSITIONS } from './worldLandmarks'

/** 白い大理石と黒いブロンズ。陰は頂点カラーに焼いてある */
const MARBLE = new MeshStandardMaterial({ color: '#ded8cd', roughness: 0.5, vertexColors: true })
const BRONZE = new MeshStandardMaterial({
  color: '#453d36',
  roughness: 0.36,
  metalness: 0,
  vertexColors: true,
})
const PLINTH = new MeshStandardMaterial({ roughness: 0.7, vertexColors: true })

/** 会話のヒントが「黒い彫刻／白い彫刻」を案内するので、偶数番＝黒・奇数番＝白を守る */
const LARGE_SHAPES: readonly SculptureShape[] = [
  'reclining',
  'draped',
  'bird',
  'column',
  'pierced',
  'torso',
  'ring',
  'cycladic',
]

const PLINTH_TOP = 0.62
const plinthCache = new Map<'light' | 'dark', BufferGeometry>()

/** 低い基壇＋細い目地＋展示台＋作品札 */
function getPlinthGeometry(tone: 'light' | 'dark') {
  let geometry = plinthCache.get(tone)
  if (geometry) return geometry
  const body = tone === 'dark' ? '#4a4642' : '#ece8e0'
  const base = tone === 'dark' ? '#35312e' : '#d5d0c7'
  geometry = mergeStatic([
    staticBox([2.6, 0.12, 2.6], [0, 0.06, 0], base),
    staticBox([2.2, 0.06, 1.54], [0, 0.14, 0], '#1f1d1b'),
    staticBox([2.3, PLINTH_TOP - 0.16, 1.64], [0, 0.16 + (PLINTH_TOP - 0.16) / 2, 0], body),
    staticBox([0.42, 0.2, 0.03], [0.78, 0.4, 0.83], tone === 'dark' ? '#d8d2c6' : '#3a3632'),
    // 作品札の文字に見える細い線（無地の札だと貼り忘れに見える）
    ...[0.3, 0.22, 0.26].map((width, i) =>
      staticBox(
        [width, i === 0 ? 0.022 : 0.012, 0.008],
        [0.62 + width / 2, 0.45 - i * 0.045, 0.845],
        tone === 'dark' ? '#4a4540' : '#c9c2b6',
      ),
    ),
  ])
  plinthCache.set(tone, geometry)
  return geometry
}

/** 屋内の彫刻 8 体 */
export function MuseumSculptures() {
  return (
    <group dispose={null}>
      {SCULPTURE_POSITIONS.map(([x, y, z], index) => {
        const isDark = index % 2 === 0
        return (
          <group key={`${x}-${z}`} position={[x, y, z]} rotation={[0, Math.atan2(-x, -z), 0]}>
            <mesh
              castShadow
              receiveShadow
              geometry={getPlinthGeometry(isDark ? 'dark' : 'light')}
              material={PLINTH}
            />
            <mesh
              castShadow
              position={[0, PLINTH_TOP, 0]}
              geometry={getSculptureGeometry(LARGE_SHAPES[index % LARGE_SHAPES.length])}
              material={isDark ? BRONZE : MARBLE}
            />
          </group>
        )
      })}
    </group>
  )
}

const SHELF_SHAPES: readonly SculptureShape[] = [
  'amphora', 'torso', 'endless', 'cycladic', 'vase', 'pierced', 'column', 'bird', 'draped', 'ring',
]

export const SHELF_SCULPTURE_VARIANT_COUNT = SHELF_SHAPES.length

const SHELF_SCALE = 0.52
const SHELF_PLINTH_HEIGHT = 0.16
let shelfPlinth: BufferGeometry | null = null

/** 低い展示壁の上に並ぶ小品 */
export function ShelfSculpture({ variant }: { variant: number }) {
  shelfPlinth ??= staticBox(
    [0.72, SHELF_PLINTH_HEIGHT, 0.56],
    [0, SHELF_PLINTH_HEIGHT / 2, 0],
    '#ddd8ce',
  )
  return (
    <group dispose={null}>
      <mesh castShadow geometry={shelfPlinth} material={PLINTH} />
      <mesh
        castShadow
        position={[0, SHELF_PLINTH_HEIGHT, 0]}
        scale={SHELF_SCALE}
        geometry={getSculptureGeometry(SHELF_SHAPES[variant % SHELF_SHAPES.length])}
        material={MARBLE}
      />
    </group>
  )
}
