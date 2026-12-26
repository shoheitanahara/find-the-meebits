/** Trait Hunt の会場（宇宙ステーション）。設備はすべて KitModel にまとめ、描画は数回で済ませる */
import { useEffect, useMemo } from 'react'
import { BackSide, BufferAttribute, Color, PlaneGeometry, RepeatWrapping } from 'three'
import { KitModel, type ModelKit } from './modelKit'
import { DISPLAY_WALL_HEIGHT, DISPLAY_WALLS, GALLERY_COLUMNS, GALLERY_ROWS, type GalleryId, getGalleryAt } from './museumGalleries'
import { MuseumSigns } from './MuseumSigns'
import { getDeckTexture, getStarTexture } from './museumTextures'
import { PlazaGlassWalls } from './PlazaGlassWalls'
import { mergeStatic } from './staticGeometry'
import { getStationExhibits, STATION_LOOKS, type StationExhibit } from './stationLandmarks'
import { VrmSculpture } from './VrmSculpture'
import { VrmSculpturePreloader } from './VrmSculpturePreloader'
import { Text } from './WorldText'
import { BENCH_POSITIONS, VRM_SCULPTURE_PLACEMENTS } from './worldLandmarks'

const HULL = '#dfe6ea'
const PANEL = '#8d9ba7'
const DARK = '#27313b'
const STEEL = '#b4c0c9'

/** 床の金属板 1 枚の大きさ（m） */
const DECK_PLATE = 2.5
/** 館の外の甲板の一辺（m） */
const OUTER_SIZE = 144

function buildDeck() {
  const color = new Color()
  return mergeStatic(
    GALLERY_COLUMNS.slice(1).flatMap((x1, column) =>
      GALLERY_ROWS.slice(1).map((z1, row) => {
        const x0 = GALLERY_COLUMNS[column]
        const z0 = GALLERY_ROWS[row]
        const cell = new PlaneGeometry(x1 - x0, z1 - z0)
        cell.rotateX(-Math.PI / 2)
        cell.translate((x0 + x1) / 2, 0, (z0 + z1) / 2)
        const position = cell.getAttribute('position')
        const uv = cell.getAttribute('uv')
        const colors = new Float32Array(position.count * 3)
        color.set(STATION_LOOKS[getGalleryAt((x0 + x1) / 2, (z0 + z1) / 2)].floor)
        for (let i = 0; i < position.count; i += 1) {
          uv.setXY(i, position.getX(i) / (DECK_PLATE * 4), -position.getZ(i) / (DECK_PLATE * 4))
          color.toArray(colors, i * 3)
        }
        cell.setAttribute('color', new BufferAttribute(colors, 3))
        return cell
      }),
    ),
  )
}

/** 星空の天球と、星が透けて見える外の甲板 */
function Space() {
  const [sky, floor] = useMemo(() => {
    const make = (x: number, y: number) => {
      const texture = getStarTexture().clone()
      texture.wrapS = RepeatWrapping
      texture.wrapT = RepeatWrapping
      texture.repeat.set(x, y)
      return texture
    }
    return [make(6, 3), make(3, 3)]
  }, [])
  useEffect(() => () => [sky, floor].forEach((texture) => texture.dispose()), [sky, floor])
  return (
    <group>
      <mesh>
        <sphereGeometry args={[215, 24, 16]} />
        <meshBasicMaterial map={sky} side={BackSide} fog={false} depthWrite={false} />
      </mesh>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]}>
        <planeGeometry args={[OUTER_SIZE, OUTER_SIZE]} />
        <meshStandardMaterial color="#141d2a" emissive="#ffffff" emissiveMap={floor} emissiveIntensity={0.85} roughness={0.5} />
      </mesh>
    </group>
  )
}

/** 甲板の骨組み・部屋の境目の灯り・遠くの惑星 */
function buildShell(kit: ModelKit) {
  const half = OUTER_SIZE / 2
  // 外の甲板: ガラスを支える枠
  for (let i = -12; i <= 12; i += 1) {
    const at = i * 6
    for (const [axis, inside] of [['x', Math.abs(at) < 50], ['z', Math.abs(at) < 50]] as const) {
      const spans = inside ? [[-half, -50], [50, half]] : [[-half, half]]
      for (const [from, to] of spans) {
        const length = to - from
        const mid = (from + to) / 2
        if (axis === 'x') kit.box([0.16, 0.03, length], [at, -0.03, mid], '#3f4d5b')
        else kit.box([length, 0.03, 0.16], [mid, -0.036, at], '#3f4d5b')
      }
    }
  }
  for (const side of [-1, 1]) {
    kit.box([1.2, 0.3, OUTER_SIZE + 1.2], [side * half, 0.05, 0], PANEL, 'metal')
    kit.box([OUTER_SIZE - 1.2, 0.3, 1.2], [0, 0.05, side * half], PANEL, 'metal')
  }

  // 部屋の境目。細い灯りを金属の溝にはめる
  const seam = (x: number, z: number, w: number, d: number, glow: string) => {
    kit.box([w + 0.3, 0.02, d + 0.3], [x, 0.022, z], DARK, 'metal')
    kit.box([w, 0.02, d], [x, 0.03, z], glow, 'glow')
  }
  const [west, x0, x1, east] = GALLERY_COLUMNS
  const [north, z1, z2, z3, south] = GALLERY_ROWS
  const inner = x1 - x0 - 0.7
  for (const [x, look] of [[x0, STATION_LOOKS.blue], [x1, STATION_LOOKS.red]] as const) {
    seam(x, 0, 0.1, south - north - 1.2, look.glow)
  }
  seam(0, z1, inner, 0.1, STATION_LOOKS.green.glow)
  seam(0, z2, inner, 0.1, STATION_LOOKS.yellow.glow)
  seam(0, z3, inner, 0.1, STATION_LOOKS.yellow.glow)

  // 入口から続く誘導灯
  for (let z = 58; z > -46; z -= 4) {
    if (Math.abs(z + 36) < 3) continue
    for (const side of [-1, 1]) {
      kit.box([0.09, 0.02, 0.8], [side * 1.7, 0.035, z], '#d5efff', 'glow')
    }
  }
  // 部屋ごとの淡い灯り
  const wash = (id: GalleryId, x: number, z: number, w: number, d: number) =>
    kit.pool(w, d, [x, 0.045, z], STATION_LOOKS[id].glow, 0.09)
  for (const z of [-32, 0, 32]) {
    wash('blue', (west + x0) / 2, z, 30, 34)
    wash('red', (x1 + east) / 2, z, 30, 34)
  }
  wash('center', 0, -10, 52, 34)
  wash('green', 0, -38, 48, 28)
  wash('yellow', 0, 20, 48, 32)
}

function buildPlanet(kit: ModelKit) {
  kit.sphere(46, [0, 0, 0], '#3f78a8')
  kit.sphere(46.5, [2.4, 1.4, 1.5], '#5d93b8')
}

/** 下部を絞った設備の台。正面に部屋の名前が入る */
function moduleBase(kit: ModelKit, w: number, d: number, id: GalleryId) {
  const { wall, glow } = STATION_LOOKS[id]
  const h = DISPLAY_WALL_HEIGHT
  kit.box([w - 0.4, 0.16, d - 0.4], [0, 0.08, 0], '#151c23')
  kit.box([w, h - 0.14, d], [0, 0.14 + (h - 0.14) / 2, 0], DARK)
  // 名前の面と、左右の点検パネル
  kit.box([w * 0.7, h - 0.4, 0.04], [0, h / 2 + 0.05, d / 2], wall)
  for (const side of [-1, 1]) {
    const x = side * (w * 0.425)
    kit.box([w * 0.11, h - 0.4, 0.04], [x, h / 2 + 0.05, d / 2], PANEL, 'metal')
    for (const y of [0.45, 0.6, 0.75]) kit.box([w * 0.07, 0.05, 0.02], [x, y, d / 2 + 0.025], DARK)
    kit.box([0.14, 0.06, 0.02], [x, 0.94, d / 2 + 0.025], glow, 'glow')
    kit.box([0.12, h + 0.04, d + 0.06], [side * (w / 2 - 0.02), h / 2 + 0.03, 0], STEEL, 'metal')
  }
  kit.box([w + 0.16, 0.1, d + 0.16], [0, h + 0.05, 0], STEEL, 'metal')
  kit.box([w - 0.6, 0.03, 0.03], [0, 0.17, d / 2 + 0.01], glow, 'glow')
  kit.pool(w + 5, 5.5, [0, 0.05, d / 2 + 1], glow, 0.26)
}

const TOP = DISPLAY_WALL_HEIGHT + 0.1

const MODULES: Record<Exclude<GalleryId, 'center'>, (kit: ModelKit, w: number, d: number) => void> = {
  // 実験台: 画面と試験管
  blue(kit) {
    for (const x of [-3.1, 0, 3.1]) {
      kit.box([2.7, 1.1, 0.14], [x, TOP + 0.6, 0], DARK)
      kit.box([2.5, 0.92, 0.02], [x, TOP + 0.62, 0.075], '#0d2b46', 'glow')
      const line = x === 0 ? '#ffd38a' : '#7fe0ff'
      for (let i = 0; i < 9; i += 1) {
        const y = Math.sin(i * 1.3 + x) * 0.2
        if (x === 0) kit.box([0.15, 0.24 + y, 0.02], [x - 0.96 + i * 0.24, TOP + 0.36 + y / 2, 0.092], line, 'glow')
        else kit.box([0.2, 0.05, 0.02], [x - 0.96 + i * 0.24, TOP + 0.62 + y, 0.092], line, 'glow')
      }
    }
    const liquids = ['#7dffb0', '#ff9ad5', '#ffd166', '#6cc4ff']
    for (const side of [-1, 1]) {
      kit.box([1.7, 0.08, 0.5], [side * 6, TOP + 0.04, 0.5], STEEL, 'metal')
      liquids.forEach((liquid, i) => {
        const x = side * 6 - 0.6 + i * 0.4
        kit.cylinder(0.1, 0.1, 0.4 + (i % 2) * 0.16, [x, TOP + 0.3, 0.5], liquid, 'glow')
        kit.cylinder(0.12, 0.12, 0.06, [x, TOP + 0.6 + (i % 2) * 0.08, 0.5], STEEL, 'metal')
      })
      kit.box([1.5, 0.7, 0.8], [side * 6, TOP + 0.35, -0.8], HULL)
      kit.box([0.9, 0.3, 0.02], [side * 6, TOP + 0.42, -0.39], '#0d2b46', 'glow')
    }
  },
  // 機関: 太い配管とタンク
  red(kit) {
    const flat = [0, 0, Math.PI / 2] as const
    kit.cylinder(0.34, 0.34, 9.6, [0, TOP + 0.42, 0.3], '#c9d2d8', 'metal', flat, 18)
    kit.cylinder(0.2, 0.2, 9.6, [0, TOP + 0.32, 1.1], '#d28a3e', 'metal', flat, 14)
    kit.cylinder(0.24, 0.24, 9.6, [0, TOP + 0.95, -0.4], '#a8473a', 'metal', flat, 16)
    for (const x of [-3.6, -1.2, 1.2, 3.6]) {
      kit.cylinder(0.42, 0.42, 0.16, [x, TOP + 0.42, 0.3], DARK, 'metal', flat, 18)
      kit.cylinder(0.27, 0.27, 0.12, [x, TOP + 0.32, 1.1], DARK, 'metal', flat, 14)
    }
    for (const x of [-2.4, 2.4]) {
      kit.cylinder(0.05, 0.05, 0.5, [x, TOP + 0.95, 0.3], STEEL, 'metal')
      kit.torus(0.3, 0.05, [x, TOP + 1.18, 0.3], '#e6533c', 'metal', [Math.PI / 2, 0, 0])
      kit.box([0.6, 0.04, 0.05], [x, TOP + 1.18, 0.3], '#e6533c', 'metal')
    }
    for (const side of [-1, 1]) {
      kit.cylinder(0.95, 0.95, 0.8, [side * 6, TOP + 0.4, 0], HULL, 'metal', undefined, 22)
      kit.sphere(0.95, [side * 6, TOP + 0.8, 0], HULL, 'metal', 0.42, 0.5)
      kit.cylinder(0.97, 0.97, 0.12, [side * 6, TOP + 0.5, 0], '#ff8a4c', 'glow', undefined, 22)
    }
    for (const x of [-0.5, 0, 0.5]) {
      kit.cylinder(0.19, 0.19, 0.08, [x, TOP + 0.95, 0.62], '#f4f1e8', 'matte', [Math.PI / 2, 0, 0], 16)
      kit.box([0.03, 0.14, 0.02], [x + 0.03, TOP + 0.99, 0.67], '#c33a2c', 'matte', [0, 0, -0.6])
    }
  },
  // 水耕栽培の棚
  green(kit, w, d) {
    kit.box([w - 0.8, 0.22, d - 1], [0, TOP + 0.11, 0], HULL)
    kit.box([w - 1, 0.04, d - 1.2], [0, TOP + 0.22, 0], '#4a3426')
    const leaves = ['#3f8f4d', '#57ab57', '#2f7a48', '#79bf5c']
    for (let i = 0; i < 9; i += 1) {
      for (const [k, z] of [-0.75, 0, 0.75].entries()) {
        const x = -4.8 + i * 1.2
        const leaf = leaves[(i * 3 + k) % 4]
        if (k === 1) {
          // 背の高い茎と実
          kit.cylinder(0.03, 0.04, 0.66, [x, TOP + 0.56, z], '#4f8a43')
          kit.sphere(0.24, [x, TOP + 0.82, z], leaf, 'matte', 0.8)
          for (const dx of [-0.14, 0.14]) kit.sphere(0.075, [x + dx, TOP + 0.68, z + 0.18], i % 2 ? '#e8513d' : '#f2b233')
        } else {
          for (let a = 0; a < 5; a += 1) {
            const angle = a * 1.257 + i
            kit.box([0.12, 0.03, 0.38], [x + Math.sin(angle) * 0.14, TOP + 0.34, z + Math.cos(angle) * 0.14], leaf, 'matte', [-0.6, angle, 0])
          }
        }
      }
    }
    // 育成灯
    for (const side of [-1, 1]) kit.box([0.08, 1.3, 0.08], [side * (w / 2 - 0.5), TOP + 0.65, -0.95], STEEL, 'metal')
    kit.box([w - 0.9, 0.1, 0.36], [0, TOP + 1.3, -0.95], STEEL, 'metal')
    kit.box([w - 1.1, 0.03, 0.26], [0, TOP + 1.24, -0.95], '#ffd9f2', 'glow')
    kit.pool(w, d, [0, TOP + 0.3, 0], '#ffc4e8', 0.22)
  },
  // 積み荷
  yellow(kit) {
    const crate = (x: number, y: number, z: number, w: number, h: number, d: number, value: string) => {
      kit.box([w, h, d], [x, TOP + y + h / 2, z], value)
      const ribs = Math.max(2, Math.round(w / 0.42))
      for (let i = 0; i < ribs; i += 1) {
        kit.box([0.07, h - 0.16, 0.04], [x - w / 2 + (w / ribs) * (i + 0.5), TOP + y + h / 2, z + d / 2 + 0.012], DARK)
      }
      for (const side of [-1, 1]) kit.box([0.1, h + 0.04, d + 0.06], [x + side * (w / 2 - 0.035), TOP + y + h / 2, z], STEEL, 'metal')
    }
    crate(-4.2, 0, 0, 2.6, 0.95, 1.8, '#d8a433')
    crate(-1.35, 0, 0.1, 2.2, 0.7, 1.6, '#cfd6da')
    crate(1.5, 0, -0.1, 2.6, 0.95, 1.8, '#c5702f')
    crate(4.4, 0, 0, 2, 0.62, 1.7, '#4f7fa3')
    crate(-1.5, 0.72, 0, 1.4, 0.45, 1.2, '#d8a433')
    crate(4.4, 0.64, 0, 1.4, 0.5, 1.2, '#cfd6da')
    for (const x of [-4.7, -3.7]) kit.cylinder(0.26, 0.26, 0.5, [x, TOP + 1.2, 0], '#e9edf0', 'metal', undefined, 16)
  },
  // 受付の操作卓とヘルメット
  entrance(kit) {
    for (const x of [-3.4, 0, 3.4]) {
      kit.box([2.6, 0.12, 1.2], [x, TOP + 0.3, 0.6], HULL, 'matte', [0.42, 0, 0])
      kit.box([1.3, 0.03, 0.7], [x - 0.45, TOP + 0.385, 0.62], '#0d3350', 'glow', [0.42, 0, 0])
      ;['#ff8a6b', '#ffd166', '#7dffb0', '#6cc4ff'].forEach((button, i) => {
        kit.box([0.17, 0.05, 0.17], [x + 0.55 + (i % 2) * 0.32, TOP + 0.44 - Math.floor(i / 2) * 0.13, 0.48 + Math.floor(i / 2) * 0.3], button, 'glow', [0.42, 0, 0])
      })
    }
    for (const x of [-4.4, -1.7, 1.7, 4.4]) {
      kit.cylinder(0.36, 0.4, 0.14, [x, TOP + 0.07, -0.8], STEEL, 'metal', undefined, 18)
      kit.sphere(0.42, [x, TOP + 0.5, -0.8], '#f3f6f7', 'metal')
      kit.sphere(0.36, [x, TOP + 0.5, -0.66], '#e0a13c', 'metal', 0.82)
    }
  },
}

/** 八角の展示台 */
function pad(kit: ModelKit, glow: string) {
  kit.cylinder(1.36, 1.45, 0.22, [0, 0.11, 0], DARK, 'matte', [0, Math.PI / 8, 0], 8)
  kit.cylinder(1.38, 1.38, 0.05, [0, 0.235, 0], glow, 'glow', [0, Math.PI / 8, 0], 8)
  kit.cylinder(1.28, 1.32, 0.14, [0, 0.29, 0], STEEL, 'metal', [0, Math.PI / 8, 0], 8)
  kit.pool(6.5, 6.5, [0, 0.055, 0.4], glow, 0.4)
}
const PAD_TOP = 0.36

const EXHIBIT_MODELS: Record<StationExhibit, (kit: ModelKit) => void> = {
  satellite(kit) {
    kit.cylinder(0.09, 0.16, 1.2, [0, PAD_TOP + 0.6, 0], STEEL, 'metal')
    kit.box([1, 1.25, 1], [0, 2.15, 0], '#d9a23a', 'metal')
    for (const y of [1.62, 2.15, 2.68]) kit.box([1.05, 0.06, 1.05], [0, y, 0], HULL, 'metal')
    for (const side of [-1, 1]) {
      kit.rod([side * 0.5, 2.2, 0], [side * 0.8, 2.2, 0], 0.05, STEEL)
      kit.box([1.5, 1.15, 0.06], [side * 1.5, 2.2, 0], HULL, 'metal')
      for (let i = 0; i < 4; i += 1) {
        for (let k = 0; k < 3; k += 1) {
          kit.box([0.33, 0.33, 0.02], [side * 1.5 + (i - 1.5) * 0.36, 2.2 + (k - 1) * 0.36, 0.035], (i + k) % 2 ? '#2456a8' : '#2f68c2', 'metal')
        }
      }
    }
    kit.rod([0, 2.75, 0], [0, 3.1, 0.12], 0.05, STEEL)
    kit.cylinder(0.62, 0.14, 0.24, [0, 3.22, 0.18], HULL, 'matte', [0.6, 0, 0], 22)
    kit.rod([0, 3.22, 0.18], [0, 3.6, 0.44], 0.025, STEEL)
    kit.sphere(0.07, [0, 3.62, 0.46], '#ff8a6b', 'glow')
  },
  capsule(kit) {
    for (let i = 0; i < 4; i += 1) {
      const a = Math.PI / 4 + (i * Math.PI) / 2
      kit.rod([Math.cos(a) * 0.8, 1, Math.sin(a) * 0.8], [Math.cos(a) * 1.12, 0.42, Math.sin(a) * 1.12], 0.06, STEEL)
      kit.cylinder(0.18, 0.2, 0.06, [Math.cos(a) * 1.12, 0.39, Math.sin(a) * 1.12], DARK, 'metal')
    }
    kit.sphere(1.16, [0, 1.02, 0], '#3a2c26', 'matte', 0.28)
    kit.cylinder(1.18, 1.18, 0.14, [0, 1.06, 0], '#b86a38', 'metal', undefined, 26)
    kit.cylinder(0.5, 1.12, 1.4, [0, 1.8, 0], HULL, 'matte', undefined, 26)
    kit.cylinder(0.52, 0.56, 0.12, [0, 2.42, 0], '#d8622f', 'metal', undefined, 22)
    kit.cylinder(0.36, 0.48, 0.34, [0, 2.65, 0], STEEL, 'metal', undefined, 20)
    kit.cylinder(0.2, 0.2, 0.16, [0, 2.88, 0], DARK, 'metal')
    const tilt = [Math.PI / 2 - 0.42, 0, 0] as const
    kit.cylinder(0.36, 0.36, 0.1, [0, 1.8, 0.8], STEEL, 'metal', tilt, 22)
    kit.cylinder(0.27, 0.27, 0.12, [0, 1.805, 0.81], '#8fdcff', 'glow', tilt, 22)
    for (const a of [-0.95, 0.95]) kit.cylinder(0.14, 0.14, 0.1, [Math.sin(a) * 0.84, 1.7, Math.cos(a) * 0.84], DARK, 'metal', [Math.PI / 2 - 0.42, a, 0])
  },
  rocket(kit) {
    kit.cylinder(0.3, 0.46, 0.4, [0, PAD_TOP + 0.35, 0], DARK, 'metal', undefined, 20)
    kit.cylinder(0.62, 0.52, 0.7, [0, 1.2, 0], '#f2f4f5', 'matte', undefined, 26)
    kit.cylinder(0.56, 0.62, 1.5, [0, 2.3, 0], '#f2f4f5', 'matte', undefined, 26)
    kit.cylinder(0.625, 0.625, 0.22, [0, 1.5, 0], '#d23b2f', 'metal', undefined, 26)
    kit.cylinder(0.32, 0.56, 0.6, [0, 3.35, 0], '#d23b2f', 'matte', undefined, 26)
    kit.cylinder(0.02, 0.32, 0.55, [0, 3.92, 0], '#d23b2f', 'matte', undefined, 26)
    kit.torus(0.24, 0.05, [0, 2.4, 0.6], STEEL, 'metal')
    kit.cylinder(0.22, 0.22, 0.06, [0, 2.4, 0.59], '#8fdcff', 'glow', [Math.PI / 2, 0, 0], 20)
    for (let i = 0; i < 4; i += 1) {
      kit.at(0, 0, (i * Math.PI) / 2 + Math.PI / 4, () => {
        kit.box([0.62, 0.9, 0.1], [0.78, 1.02, 0], '#d23b2f', 'matte', [0, 0, -0.32])
        kit.box([0.14, 0.5, 0.12], [1.05, 0.62, 0], '#a62c23')
      })
    }
  },
  reactor(kit) {
    kit.cylinder(1.05, 1.15, 0.5, [0, PAD_TOP + 0.25, 0], DARK, 'metal', undefined, 24)
    kit.cylinder(0.5, 0.5, 1.9, [0, 1.8, 0], '#ff9a52', 'glow', undefined, 22)
    for (const y of [1.15, 1.6, 2.05, 2.5]) kit.torus(0.66, 0.07, [0, y, 0], STEEL, 'metal', [Math.PI / 2, 0, 0])
    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI) / 3
      kit.cylinder(0.08, 0.08, 1.95, [Math.cos(a) * 0.86, 1.8, Math.sin(a) * 0.86], '#8a3a2e', 'metal')
    }
    kit.cylinder(0.9, 1.05, 0.4, [0, 2.95, 0], DARK, 'metal', undefined, 24)
    kit.cylinder(1.07, 1.07, 0.06, [0, 2.76, 0], '#ff9a52', 'glow', undefined, 24)
    kit.sphere(0.5, [0, 3.12, 0], STEEL, 'metal', 0.6, 0.5)
    kit.pool(9, 9, [0, 0.06, 0], '#ff8a4c', 0.5)
  },
  dome(kit) {
    kit.cylinder(1.2, 1.25, 0.4, [0, PAD_TOP + 0.2, 0], HULL, 'matte', undefined, 26)
    kit.cylinder(1.1, 1.1, 0.06, [0, 0.77, 0], '#5a8a4a', 'matte', undefined, 26)
    kit.cylinder(0.12, 0.18, 1, [0, 1.28, 0], '#7a5236')
    kit.rod([0, 1.4, 0], [0.4, 1.85, 0.1], 0.06, '#7a5236', 'matte')
    kit.sphere(0.55, [0, 2.15, 0], '#4f9a52', 'matte', 0.85)
    kit.sphere(0.4, [0.45, 1.95, 0.12], '#66b058', 'matte', 0.85)
    kit.sphere(0.38, [-0.42, 1.92, -0.05], '#3f8a4c', 'matte', 0.85)
    for (const [x, z] of [[0.6, 0.6], [-0.65, 0.55], [0.1, 0.85]]) kit.sphere(0.09, [x, 0.86, z], '#ffd9ec')
    // ドームの骨
    for (let i = 0; i < 4; i += 1) kit.torus(1.2, 0.035, [0, 1.55, 0], HULL, 'metal', [0, (i * Math.PI) / 4, 0], Math.PI)
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4
      kit.cylinder(0.035, 0.035, 0.85, [Math.cos(a) * 1.2, 1.15, Math.sin(a) * 1.2], HULL, 'metal')
    }
    kit.torus(1.2, 0.035, [0, 1.55, 0], HULL, 'metal', [Math.PI / 2, 0, 0])
    kit.torus(0.85, 0.03, [0, 2.4, 0], HULL, 'metal', [Math.PI / 2, 0, 0])
    kit.sphere(0.1, [0, 2.78, 0], '#7dffb0', 'glow')
  },
  telescope(kit) {
    kit.cylinder(0.5, 0.75, 0.5, [0, PAD_TOP + 0.25, 0], DARK, 'metal', undefined, 22)
    for (const side of [-1, 1]) {
      kit.box([0.16, 1.4, 0.5], [side * 0.68, 1.5, 0], '#5b86ad')
      kit.cylinder(0.2, 0.2, 0.12, [side * 0.78, 2.05, 0], STEEL, 'metal', [0, 0, Math.PI / 2])
    }
    kit.box([1.5, 0.16, 0.6], [0, 0.94, 0], '#5b86ad')
    // 斜め上を向いた鏡筒（傾きに沿って並べる）
    const tilt = 0.75
    const along = (t: number) => [0, 2.05 + Math.cos(tilt) * t, Math.sin(tilt) * t] as const
    kit.cylinder(0.52, 0.52, 2.2, along(0.1), '#f4f6f7', 'matte', [tilt, 0, 0], 26)
    kit.cylinder(0.57, 0.57, 0.16, along(1.2), STEEL, 'metal', [tilt, 0, 0], 26)
    kit.cylinder(0.46, 0.46, 0.04, along(1.27), '#163b66', 'metal', [tilt, 0, 0], 26)
    kit.cylinder(0.56, 0.56, 0.14, along(-0.3), '#5b86ad', 'metal', [tilt, 0, 0], 26)
    kit.cylinder(0.2, 0.3, 0.4, along(-1.18), DARK, 'metal', [tilt, 0, 0], 18)
    kit.cylinder(0.09, 0.09, 0.9, [0.4, 2.62, 0.05], DARK, 'metal', [tilt, 0, 0])
  },
  rover(kit) {
    for (const side of [-1, 1]) {
      for (const z of [-0.85, 0, 0.85]) {
        kit.cylinder(0.32, 0.32, 0.26, [side * 0.98, PAD_TOP + 0.32, z], '#2b3138', 'matte', [0, 0, Math.PI / 2], 18)
        kit.cylinder(0.15, 0.15, 0.28, [side * 0.98, PAD_TOP + 0.32, z], '#d8a433', 'metal', [0, 0, Math.PI / 2], 12)
      }
      kit.rod([side * 0.8, 0.95, -0.85], [side * 0.8, 1.05, 0.85], 0.06, STEEL)
    }
    kit.box([1.35, 0.42, 1.9], [0, 1.2, 0], HULL)
    kit.box([1.4, 0.08, 1.95], [0, 1.02, 0], '#d8a433', 'metal')
    kit.box([1.7, 0.06, 1.2], [0, 1.52, -0.4], STEEL, 'metal')
    for (let i = 0; i < 4; i += 1) for (let k = 0; k < 3; k += 1) kit.box([0.37, 0.02, 0.35], [(i - 1.5) * 0.41, 1.56, -0.78 + k * 0.38], '#2456a8', 'metal')
    // カメラの首
    kit.cylinder(0.06, 0.08, 1, [0.38, 1.9, 0.62], STEEL, 'metal')
    kit.box([0.62, 0.3, 0.34], [0.38, 2.5, 0.66], HULL)
    for (const x of [0.24, 0.52]) kit.cylinder(0.09, 0.09, 0.06, [x, 2.5, 0.85], '#8fdcff', 'glow', [Math.PI / 2, 0, 0])
    kit.rod([-0.45, 1.4, 0.75], [-0.6, 1.75, 1.05], 0.05, STEEL)
    kit.rod([-0.6, 1.75, 1.05], [-0.45, 1.3, 1.3], 0.045, STEEL)
    kit.cylinder(0.42, 0.1, 0.14, [-0.42, 1.95, -0.6], HULL, 'matte', [0.5, 0, 0.2], 18)
  },
  planet(kit) {
    kit.cylinder(0.12, 0.5, 0.9, [0, PAD_TOP + 0.45, 0], DARK, 'metal', undefined, 20)
    kit.sphere(0.98, [0, 2.2, 0], '#e0a868')
    for (const [y, tone] of [[-0.45, '#c98a4e'], [-0.1, '#f0cd98'], [0.25, '#cf9558'], [0.55, '#f0cd98']] as const) {
      const radius = Math.sqrt(0.98 ** 2 - y ** 2)
      kit.cylinder(radius + 0.005, radius + 0.012, 0.12, [0, 2.2 + y, 0], tone, 'matte', undefined, 30)
    }
    for (const [radius, tone] of [[1.28, '#f3dcb4'], [1.42, '#c9a273'], [1.55, '#e9cfa4']] as const) {
      kit.torus(radius, 0.045, [0, 2.2, 0], tone, 'metal', [Math.PI / 2 - 0.32, 0.18, 0])
    }
  },
}

function buildStation(kit: ModelKit) {
  for (const { x, z, width, depth, gallery } of DISPLAY_WALLS) {
    if (gallery === 'center') continue
    kit.at(x, z, 0, () => {
      moduleBase(kit, width, depth, gallery)
      MODULES[gallery](kit, width, depth)
    })
  }
  for (const { id, position: [x, , z] } of getStationExhibits()) {
    kit.at(x, z, -Math.sign(x) * 0.22, () => {
      pad(kit, STATION_LOOKS[getGalleryAt(x, z)].glow)
      EXHIBIT_MODELS[id](kit)
    })
  }
  // ホログラムの投影台
  for (const { position: [x, , z] } of VRM_SCULPTURE_PLACEMENTS) {
    kit.at(x, z, 0, () => {
      kit.cylinder(1.2, 1.32, 0.2, [0, 0.1, 0], DARK, 'matte', undefined, 28)
      kit.torus(1.12, 0.05, [0, 0.21, 0], '#7fe9ff', 'glow', [Math.PI / 2, 0, 0])
      kit.cylinder(0.85, 0.85, 0.06, [0, 0.22, 0], '#12384a', 'metal', undefined, 28)
      kit.pool(6.5, 6.5, [0, 0.06, 0.4], '#62dcff', 0.42)
    })
  }
  // 腰掛け
  for (const [x, , z] of BENCH_POSITIONS) {
    kit.at(x, z, 0, () => {
      kit.box([3.2, 0.16, 0.82], [0, 0.44, 0], HULL)
      kit.box([3, 0.08, 0.66], [0, 0.55, 0], '#3d4c5a')
      for (const side of [-1, 1]) kit.box([0.5, 0.36, 0.6], [side * 1.05, 0.18, 0], DARK, 'metal')
      kit.box([2.8, 0.03, 0.03], [0, 0.37, 0.4], STATION_LOOKS[getGalleryAt(x, z)].glow, 'glow')
    })
  }
}

export function StationWorld() {
  const deck = useMemo(() => buildDeck(), [])
  useEffect(() => () => deck.dispose(), [deck])
  return (
    <group>
      <VrmSculpturePreloader />
      <Space />
      <mesh receiveShadow geometry={deck}>
        <meshStandardMaterial vertexColors map={getDeckTexture()} roughness={0.55} metalness={0.15} />
      </mesh>
      <KitModel build={buildShell} castShadow={false} />
      <group position={[-48, -26, -165]}>
        <KitModel build={buildPlanet} castShadow={false} />
      </group>
      <PlazaGlassWalls />
      <KitModel build={buildStation} />
      <MuseumSigns />
      {DISPLAY_WALLS.map(({ x, z, depth, gallery }) => {
        const { sign } = STATION_LOOKS[gallery]
        return sign ? (
          <Text
            key={`${x}-${z}`}
            color="#f2f8fb"
            fontSize={0.6}
            letterSpacing={0.05}
            anchorX="center"
            anchorY="middle"
            position={[x, DISPLAY_WALL_HEIGHT / 2 + 0.05, z + depth / 2 + 0.026]}
          >
            {sign}
          </Text>
        ) : null
      })}
      {VRM_SCULPTURE_PLACEMENTS.map(({ meebitId, pedestal, position }) => (
        <VrmSculpture
          key={`hologram-${meebitId}`}
          meebitId={meebitId}
          pedestal={pedestal}
          position={[position[0], 0.27, position[2]]}
          sculptureTone="hologram"
          hidePedestal
        />
      ))}
    </group>
  )
}
