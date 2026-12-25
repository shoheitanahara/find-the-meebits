/**
 * 美術館の彫刻の形。どれも y=0 が台座の上面で、高さは約 1.5〜2m。
 * 古代〜近代彫刻でおなじみの類型（トルソ・円柱・横たわる像・有孔の抽象など）を幾何で作る。
 */
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  LatheGeometry,
  SplineCurve,
  Vector2,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { buildSdfGeometry, ellipsoid, limb, smoothSubtract, smoothUnion, type Sdf } from './sdfGeometry'

const CELL = 0.042

/** 陰を焼いていない形に、下ほどわずかに暗い頂点カラーを付ける */
function withBaseShade(geometry: BufferGeometry, shade?: (x: number, y: number, z: number) => number) {
  const position = geometry.getAttribute('position')
  const colors = new Float32Array(position.count * 3)
  for (let i = 0; i < position.count; i += 1) {
    const y = position.getY(i)
    const ground = 0.62 + 0.38 * Math.min(1, Math.max(0, y) / 0.22)
    const value = ground * (shade?.(position.getX(i), y, position.getZ(i)) ?? 1)
    colors.fill(value, i * 3, i * 3 + 3)
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3))
  geometry.deleteAttribute('uv')
  return geometry
}

/** 横たわる人体（ヘンリー・ムーア風の有機的なかたまり） */
const recliningFigure: Sdf = (x, y, z) => {
  const k = 0.17
  let d = limb(x, y, z, [0.2, 0.3, 0], [-0.42, 0.64, 0], 0.23, 0.2)
  d = smoothUnion(d, limb(x, y, z, [-0.42, 0.72, 0.2], [-0.42, 0.72, -0.2], 0.15, 0.15), k)
  d = smoothUnion(d, limb(x, y, z, [-0.45, 0.72, 0.22], [-0.82, 0.12, 0.24], 0.12, 0.1), 0.12)
  d = smoothUnion(d, limb(x, y, z, [-0.82, 0.1, 0.24], [-0.38, 0.09, 0.32], 0.1, 0.08), 0.1)
  d = smoothUnion(d, limb(x, y, z, [-0.4, 0.72, -0.24], [-0.02, 0.62, -0.36], 0.11, 0.09), 0.12)
  d = smoothUnion(d, limb(x, y, z, [-0.02, 0.62, -0.36], [0.4, 0.62, -0.2], 0.09, 0.08), 0.12)
  d = smoothUnion(d, limb(x, y, z, [-0.46, 0.8, 0], [-0.55, 1.06, 0], 0.1, 0.08), 0.1)
  d = smoothUnion(d, ellipsoid(x, y, z, -0.58, 1.17, 0, 0.13, 0.16, 0.12), 0.06)
  d = smoothUnion(d, limb(x, y, z, [0.22, 0.32, -0.1], [0.66, 0.82, -0.16], 0.21, 0.13), k)
  d = smoothUnion(d, limb(x, y, z, [0.66, 0.82, -0.16], [0.92, 0.1, -0.18], 0.13, 0.09), 0.12)
  d = smoothUnion(d, limb(x, y, z, [0.22, 0.26, 0.12], [0.78, 0.36, 0.26], 0.2, 0.13), k)
  d = smoothUnion(d, limb(x, y, z, [0.78, 0.36, 0.26], [1.05, 0.1, 0.12], 0.12, 0.09), 0.12)
  return d
}

/** 古典彫刻のトルソ（頭と腕の失われた胴） */
const classicalTorso: Sdf = (x, y, z) => {
  // 片脚に重心をかけた、ゆるい S 字
  const sway = 0.06 * Math.sin((y - 0.2) * 2.6)
  const px = x - sway
  const pz = z - 0.03 * Math.cos(y * 2.2)
  let d = ellipsoid(px, y, pz, 0, 1.28, 0, 0.35, 0.34, 0.21)
  d = smoothUnion(d, ellipsoid(px, y, pz, 0, 0.95, 0, 0.25, 0.32, 0.17), 0.18)
  d = smoothUnion(d, ellipsoid(px, y, pz, 0, 0.68, -0.01, 0.31, 0.22, 0.21), 0.16)
  d = smoothUnion(d, limb(px, y, pz, [-0.36, 1.45, 0], [0.36, 1.45, 0], 0.13, 0.13), 0.14)
  d = smoothUnion(d, limb(px, y, pz, [-0.4, 1.42, 0], [-0.5, 1.12, -0.03], 0.125, 0.1), 0.08)
  d = smoothUnion(d, limb(px, y, pz, [0.4, 1.42, 0], [0.47, 1.28, 0.03], 0.125, 0.11), 0.08)
  d = smoothUnion(d, limb(px, y, pz, [0, 1.5, 0], [0.02, 1.74, 0.03], 0.13, 0.1), 0.1)
  d = smoothUnion(d, limb(px, y, pz, [-0.15, 0.6, 0], [-0.17, 0.02, 0.05], 0.18, 0.135), 0.08)
  d = smoothUnion(d, limb(px, y, pz, [0.15, 0.6, 0], [0.19, 0.12, 0.1], 0.18, 0.14), 0.08)
  // 胸・背筋・腹の起伏
  d = smoothUnion(d, ellipsoid(px, y, pz, -0.145, 1.36, 0.14, 0.15, 0.12, 0.085), 0.07)
  d = smoothUnion(d, ellipsoid(px, y, pz, 0.145, 1.36, 0.14, 0.15, 0.12, 0.085), 0.07)
  d = smoothSubtract(d, limb(px, y, pz, [0, 1.42, 0.245], [0, 0.82, 0.215], 0.025, 0.022), 0.06)
  d = smoothSubtract(d, limb(px, y, pz, [0, 1.45, -0.235], [0, 0.8, -0.21], 0.03, 0.025), 0.07)
  return d
}

/** 襞のある衣をまとった立像（古代ギリシアのコレー風） */
const drapedFigure: Sdf = (x, y, z) => {
  const angle = Math.atan2(z, x)
  const t = Math.max(0, Math.min(1, y / 1.12))
  const folds = 0.02 * Math.cos(angle * 15 + 0.7 * Math.sin(y * 2.4)) * (1 - t * 0.55)
  const radius = 0.38 - 0.17 * Math.sin(t * Math.PI * 0.5) + folds
  let d = Math.max((Math.hypot(x, z * 1.22) - radius) * 0.86, y - 1.12, -y)
  d = smoothUnion(d, ellipsoid(x, y, z, 0, 1.25, 0, 0.23, 0.29, 0.16), 0.1)
  d = smoothUnion(d, limb(x, y, z, [-0.21, 1.46, 0], [0.21, 1.46, 0], 0.09, 0.09), 0.1)
  // 片腕は体側、もう片腕は胸の前へ
  d = smoothUnion(d, limb(x, y, z, [-0.27, 1.44, 0], [-0.32, 1.08, 0.02], 0.085, 0.07), 0.05)
  d = smoothUnion(d, limb(x, y, z, [-0.32, 1.08, 0.02], [-0.3, 0.78, 0.1], 0.068, 0.055), 0.04)
  d = smoothUnion(d, limb(x, y, z, [0.27, 1.44, 0], [0.33, 1.12, 0.04], 0.085, 0.07), 0.05)
  d = smoothUnion(d, limb(x, y, z, [0.33, 1.12, 0.04], [0.05, 1.22, 0.2], 0.068, 0.055), 0.04)
  // 首・頭・結った髪
  d = smoothUnion(d, limb(x, y, z, [0, 1.5, 0], [0, 1.68, 0.01], 0.075, 0.065), 0.05)
  d = smoothUnion(d, ellipsoid(x, y, z, 0, 1.82, 0.02, 0.115, 0.155, 0.13), 0.04)
  d = smoothUnion(d, ellipsoid(x, y, z, 0, 1.87, -0.02, 0.14, 0.125, 0.145), 0.03)
  d = smoothUnion(d, ellipsoid(x, y, z, 0, 1.86, -0.17, 0.075, 0.075, 0.07), 0.04)
  d = smoothUnion(d, limb(x, y, z, [0, 1.84, 0.145], [0, 1.79, 0.165], 0.014, 0.02), 0.02)
  return d
}

/** 穴のあいた卵形（バーバラ・ヘップワース風の抽象） */
const piercedForm: Sdf = (x, y, z) => {
  const lean = (y - 0.9) * 0.14
  const px = x - lean
  let d = ellipsoid(px, y, z, 0, 0.92, 0, 0.62, 0.9, 0.36)
  d = Math.max(d, -y)
  // 奥へ少し斜めに抜ける大きな穴と、上の浅いくぼみ
  const hx = px + 0.06 - z * 0.35
  const hy = y - 1.06 - z * 0.2
  const funnel = 0.21 + 0.45 * z * z
  d = smoothSubtract(d, Math.hypot(hx, hy * 0.86) - funnel, 0.12)
  d = smoothSubtract(d, ellipsoid(px, y, z, 0.2, 0.48, 0.42, 0.2, 0.26, 0.2), 0.12)
  return d
}

/** キクラデス文明の石偶の頭部（のっぺりした面に鼻だけ） */
const cycladicHead: Sdf = (x, y, z) => {
  // 上ほど後ろへ反る
  const pz = z + (y - 0.6) * 0.24
  const taper = 1 + (y - 1.1) * 0.22
  let d = ellipsoid(x / taper, y, pz, 0, 1.12, 0, 0.4, 0.62, 0.2) * 0.9
  d = Math.max(d, y - 1.66)
  d = smoothUnion(d, limb(x, y, pz, [0, 1.44, 0.13], [0, 1.1, 0.205], 0.035, 0.05), 0.09)
  d = smoothUnion(d, limb(x, y, z, [0, 0.7, -0.02], [0, 0.04, 0], 0.19, 0.23), 0.1)
  return Math.max(d, -y)
}

const FIGURE_BOUNDS = { min: [-0.72, -0.1, -0.5], max: [0.72, 2.12, 0.5] } satisfies Parameters<typeof buildSdfGeometry>[1]

/** 空へ伸びる細い紡錘形（ブランクーシ「空間の鳥」風） */
function buildBird() {
  const profile = new SplineCurve([
    new Vector2(0.17, 0),
    new Vector2(0.15, 0.06),
    new Vector2(0.06, 0.24),
    new Vector2(0.055, 0.36),
    new Vector2(0.12, 0.72),
    new Vector2(0.185, 1.2),
    new Vector2(0.17, 1.62),
    new Vector2(0.09, 2.0),
    new Vector2(0.004, 2.24),
  ]).getPoints(48)
  const geometry = new LatheGeometry(profile, 28)
  const position = geometry.getAttribute('position')
  for (let i = 0; i < position.count; i += 1) {
    const y = position.getY(i)
    position.setX(i, position.getX(i) + 0.07 * Math.sin(Math.max(0, y - 0.3) * 1.5))
  }
  geometry.computeVertexNormals()
  return withBaseShade(geometry)
}

/** 縦溝のあるドーリア式円柱。上端は折れて斜めに欠けている */
function buildFlutedColumn() {
  const flutes = 18
  const perFlute = 6
  const radial = flutes * perFlute
  const rows = 14
  const height = 1.86
  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []

  const breakHeight = (angle: number) =>
    height + 0.13 * Math.cos(angle - 0.8) + 0.045 * Math.sin(angle * 3 + 1) + 0.025 * Math.sin(angle * 7)

  for (let row = 0; row <= rows; row += 1) {
    for (let i = 0; i <= radial; i += 1) {
      const angle = (i / radial) * Math.PI * 2
      const phase = (i % perFlute) / perFlute
      const groove = Math.sin(phase * Math.PI)
      const t = row / rows
      const y = 0.2 + t * (breakHeight(angle) - 0.2)
      const radius = 0.4 - 0.055 * t + 0.012 * Math.sin(t * Math.PI) - groove * 0.035
      positions.push(Math.cos(angle) * radius, y, Math.sin(angle) * radius)
      const shade = (1 - groove * 0.42) * (0.75 + 0.25 * Math.min(1, t * 6))
      colors.push(shade, shade, shade)
    }
  }
  const stride = radial + 1
  for (let row = 0; row < rows; row += 1) {
    for (let i = 0; i < radial; i += 1) {
      const a = row * stride + i
      indices.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1)
    }
  }
  const shaft = new BufferGeometry()
  shaft.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  shaft.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
  shaft.setIndex(indices)
  shaft.computeVertexNormals()

  // 折れ口（中央がわずかに盛り上がる）
  const capPositions: number[] = [0.04, height + 0.05, -0.03]
  const capIndices: number[] = []
  for (let i = 0; i <= radial; i += 1) {
    const v = (rows * stride + i) * 3
    capPositions.push(positions[v], positions[v + 1], positions[v + 2])
    if (i < radial) capIndices.push(0, i + 2, i + 1)
  }
  const cap = new BufferGeometry()
  cap.setAttribute('position', new BufferAttribute(new Float32Array(capPositions), 3))
  cap.setAttribute('color', new BufferAttribute(new Float32Array(capPositions.length).fill(0.86), 3))
  cap.setIndex(capIndices)
  cap.computeVertexNormals()

  const base = withBaseShade(
    new LatheGeometry(
      [
        [0.001, 0], [0.52, 0], [0.55, 0.03], [0.55, 0.08], [0.51, 0.115], [0.46, 0.125], [0.44, 0.15],
        [0.46, 0.18], [0.45, 0.21], [0.36, 0.225],
      ].map(([x, y]) => new Vector2(x, y)),
      40,
    ),
  )
  return mergeGeometries([shaft, cap, base])
}

/** 断面がひねられながら一周する輪 */
function buildTwistedRing() {
  const segments = 120
  const sides = 24
  const curve = new CatmullRomCurve3(
    Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2
      return new Vector3(Math.sin(a) * 0.66, 0.98 + Math.cos(a) * 0.72, Math.sin(a * 2) * 0.13)
    }),
    true,
  )
  const positions: number[] = []
  const indices: number[] = []
  for (let s = 0; s <= segments; s += 1) {
    const t = s / segments
    const p = curve.getPointAt(t % 1)
    const tangent = curve.getTangentAt(t % 1)
    const outward = new Vector3(p.x, p.y - 0.98, 0).normalize()
    outward.addScaledVector(tangent, -outward.dot(tangent)).normalize()
    const side = new Vector3().crossVectors(tangent, outward)
    // 楕円断面は半回転で元に戻るので、継ぎ目なく閉じる
    const twist = t * Math.PI * 2
    for (let i = 0; i < sides; i += 1) {
      const a = (i / sides) * Math.PI * 2
      const u = Math.cos(a) * 0.25
      const v = Math.sin(a) * 0.075
      const x = u * Math.cos(twist) - v * Math.sin(twist)
      const y = u * Math.sin(twist) + v * Math.cos(twist)
      positions.push(
        p.x + outward.x * x + side.x * y,
        p.y + outward.y * x + side.y * y,
        p.z + outward.z * x + side.z * y,
      )
    }
  }
  for (let s = 0; s < segments; s += 1) {
    for (let i = 0; i < sides; i += 1) {
      const a = s * sides + i
      const b = s * sides + ((i + 1) % sides)
      indices.push(a, b, a + sides, b, b + sides, a + sides)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return withBaseShade(geometry)
}

function buildVase(points: ReadonlyArray<readonly [number, number]>) {
  const profile = new SplineCurve(points.map(([x, y]) => new Vector2(x, y))).getPoints(44)
  return withBaseShade(new LatheGeometry(profile, 32))
}

/** 両側に取っ手のある壺（アンフォラ） */
function buildAmphora() {
  const body = buildVase([
    [0.2, 0], [0.21, 0.05], [0.1, 0.13], [0.2, 0.34], [0.41, 0.8], [0.43, 1.05], [0.3, 1.32],
    [0.14, 1.46], [0.12, 1.68], [0.2, 1.8], [0.2, 1.85], [0.13, 1.82],
  ])
  const handles = [-1, 1].map((side) => {
    const curve = new CatmullRomCurve3([
      new Vector3(side * 0.12, 1.7, 0),
      new Vector3(side * 0.33, 1.72, 0),
      new Vector3(side * 0.41, 1.52, 0),
      new Vector3(side * 0.34, 1.22, 0),
    ])
    const points = curve.getPoints(14)
    const positions: number[] = []
    const indices: number[] = []
    points.forEach((p, s) => {
      const tangent = curve.getTangent(s / 14)
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2
        const u = Math.cos(a) * 0.036
        positions.push(p.x - tangent.y * u, p.y + tangent.x * u, p.z + Math.sin(a) * 0.05)
        if (s === 14) continue
        const v = s * 8 + i
        const w = s * 8 + ((i + 1) % 8)
        indices.push(v, v + 8, w, w, v + 8, w + 8)
      }
    })
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    return withBaseShade(geometry)
  })
  return mergeGeometries([body, ...handles])
}

/** 同じ菱形が積み重なる柱（ブランクーシ「無限柱」風） */
function buildEndlessColumn() {
  const unit = 0.44
  const wide = 0.27
  const narrow = 0.15
  const profile = [new Vector2(0.001, 0), new Vector2(narrow, 0)]
  for (let i = 0; i < 4; i += 1) {
    profile.push(new Vector2(wide, unit * (i + 0.5)), new Vector2(narrow, unit * (i + 1)))
  }
  profile.push(new Vector2(0.001, unit * 4))
  const geometry = new LatheGeometry(profile, 4, Math.PI / 4).toNonIndexed()
  geometry.computeVertexNormals()
  return withBaseShade(geometry, (x, _y, z) => 0.72 + 0.28 * Math.min(1, Math.hypot(x, z) / wide))
}

const BUILDERS = {
  reclining: () =>
    buildSdfGeometry(recliningFigure, { min: [-1.05, -0.1, -0.6], max: [1.25, 1.45, 0.55] }, CELL),
  draped: () => buildSdfGeometry(drapedFigure, FIGURE_BOUNDS, CELL * 0.86),
  torso: () => buildSdfGeometry(classicalTorso, FIGURE_BOUNDS, CELL),
  pierced: () =>
    buildSdfGeometry(piercedForm, { min: [-0.95, -0.1, -0.5], max: [0.95, 1.95, 0.5] }, CELL * 1.1),
  cycladic: () =>
    buildSdfGeometry(cycladicHead, { min: [-0.6, -0.1, -0.6], max: [0.6, 1.85, 0.55] }, CELL),
  bird: buildBird,
  column: buildFlutedColumn,
  ring: buildTwistedRing,
  amphora: buildAmphora,
  endless: buildEndlessColumn,
  vase: () =>
    buildVase([
      [0.16, 0], [0.17, 0.05], [0.12, 0.1], [0.3, 0.46], [0.36, 0.84], [0.24, 1.14], [0.1, 1.28],
      [0.09, 1.42], [0.16, 1.54], [0.13, 1.53],
    ]),
} as const

export type SculptureShape = keyof typeof BUILDERS

const cache = new Map<SculptureShape, BufferGeometry>()

/** 形ごとに 1 回だけ組み立てて共有する */
export function getSculptureGeometry(shape: SculptureShape): BufferGeometry {
  let geometry = cache.get(shape)
  if (!geometry) {
    geometry = BUILDERS[shape]()
    geometry.computeBoundingSphere()
    cache.set(shape, geometry)
  }
  return geometry
}
