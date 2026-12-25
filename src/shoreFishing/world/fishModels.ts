/**
 * 釣れる魚のボクセルモデル。
 * 体は「長さ方向の断面」から細かいボクセルで組み、ヒレは多角形をボクセルに起こす。
 * 向きは頭が +Z、背が +Y。1 種類 1 ジオメトリ（表面の面だけ）にまとめる。
 */
import { BufferGeometry, Color, Float32BufferAttribute } from 'three'
import type { FishKindId } from '../config'

/** [鼻先からの割合, 半幅, 背の高さ, 腹の深さ]（単位はボクセル） */
type Section = readonly [number, number, number, number]
type Point = readonly [number, number]
type Paint = (x: number, y: number, t: number) => string

export type FishMotion = 'swim' | 'flap' | 'sway'

export type FishModel = {
  geometry: BufferGeometry
  /** 見た目の全長（m）。タツノオトシゴは高さ */
  length: number
  /** 頭から尾までの z の範囲。しならせる計算に使う */
  headZ: number
  tailZ: number
  halfSpan: number
  motion: FishMotion
  /** 釣り上げたときの見せ方 */
  display: 'hang' | 'hangFlat' | 'upright' | 'cradle'
}

class VoxelGrid {
  private cells = new Map<string, [number, number, number, string]>()

  set(x: number, y: number, z: number, color: string) {
    this.cells.set(`${x},${y},${z}`, [x, y, z, color])
  }

  /** すでにあるボクセルだけ塗り替える */
  paint(x: number, y: number, z: number, color: string) {
    const cell = this.cells.get(`${x},${y},${z}`)
    if (cell) cell[3] = color
  }

  has(x: number, y: number, z: number) {
    return this.cells.has(`${x},${y},${z}`)
  }

  /** その高さ・前後位置で、いちばん外側にある x */
  outer(y: number, z: number) {
    for (let x = 14; x >= 0; x -= 1) if (this.has(x, y, z)) return x
    return -1
  }

  top(x: number, z: number) {
    for (let y = 16; y >= -16; y -= 1) if (this.has(x, y, z)) return y
    return 0
  }

  values() {
    return this.cells.values()
  }
}

const smooth = (t: number) => t * t * (3 - 2 * t)

function sectionAt(sections: readonly Section[], t: number) {
  let i = 1
  while (i < sections.length - 1 && sections[i][0] < t) i += 1
  const a = sections[i - 1]
  const b = sections[i]
  const k = smooth(Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))))
  return [1, 2, 3].map((n) => a[n] + (b[n] - a[n]) * k)
}

/** 断面を積んで体を作る。鼻先が z = length - 1 */
function carveBody(grid: VoxelGrid, length: number, sections: readonly Section[], paint: Paint, roundness = 2.3) {
  for (let i = 0; i < length; i += 1) {
    const t = (i + 0.5) / length
    const [w, up, down] = sectionAt(sections, t)
    for (let y = -Math.ceil(down); y <= Math.ceil(up); y += 1) {
      const h = y >= 0 ? up : down
      for (let x = 0; x <= Math.ceil(w); x += 1) {
        const inside = (x / Math.max(w, 0.35)) ** roundness + (Math.abs(y) / Math.max(h, 0.35)) ** roundness <= 1
        if (!inside && !(x === 0 && y === 0)) continue
        const color = paint(x, y, t)
        grid.set(x, y, length - 1 - i, color)
        grid.set(-x, y, length - 1 - i, color)
      }
    }
  }
}

function insidePolygon(u: number, v: number, points: readonly Point[]) {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [ui, vi] = points[i]
    const [uj, vj] = points[j]
    if (vi > v !== vj > v && u < ((uj - ui) * (v - vi)) / (vj - vi) + ui) inside = !inside
  }
  return inside
}

function eachInside(points: readonly Point[], visit: (u: number, v: number) => void) {
  const us = points.map((p) => p[0])
  const vs = points.map((p) => p[1])
  for (let u = Math.floor(Math.min(...us)); u <= Math.max(...us); u += 1) {
    for (let v = Math.floor(Math.min(...vs)); v <= Math.max(...vs); v += 1) {
      if (insidePolygon(u + 0.01, v + 0.01, points)) visit(u, v)
    }
  }
}

/** 背・尾・尻ビレ（体の中心線上）。点は [z, y] */
function addFin(grid: VoxelGrid, points: readonly Point[], color: string, rays = color) {
  eachInside(points, (z, y) => {
    if (!grid.has(0, y, z)) grid.set(0, y, z, z % 3 === 0 ? rays : color)
  })
}

/** 胸・腹ビレ（左右対称）。点は [x, z]、外へ行くほど droop だけ下がる */
function addSideFins(grid: VoxelGrid, points: readonly Point[], y: number, droop: number, color: string, rays = color) {
  eachInside(points, (x, z) => {
    const at = Math.round(y - x * droop)
    for (const side of [-1, 1]) if (!grid.has(side * x, at, z)) grid.set(side * x, at, z, z % 3 === 0 ? rays : color)
  })
}

function addEyes(grid: VoxelGrid, z: number, y: number, ring: string, big = false) {
  const spots: Array<[number, number, string]> = big
    ? [[0, 0, '#0b0f14'], [1, 0, ring], [-1, 0, ring], [0, 1, ring], [0, -1, ring]]
    : [[0, 0, '#0b0f14'], [-1, 0, ring]]
  for (const [dz, dy, color] of spots) {
    const x = grid.outer(y + dy, z + dz)
    if (x < 0) continue
    grid.paint(x, y + dy, z + dz, color)
    grid.paint(-x, y + dy, z + dz, color)
  }
}

/** えらぶた・線などを体の側面に描く */
function paintSide(grid: VoxelGrid, z: number, y0: number, y1: number, color: string) {
  for (let y = y0; y <= y1; y += 1) {
    const x = grid.outer(y, z)
    if (x < 0) continue
    grid.paint(x, y, z, color)
    grid.paint(-x, y, z, color)
  }
}

const NEIGHBORS: ReadonlyArray<{ d: readonly [number, number, number]; corners: ReadonlyArray<readonly [number, number, number]> }> = [
  { d: [1, 0, 0], corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { d: [-1, 0, 0], corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { d: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { d: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { d: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { d: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
]

function toModel(grid: VoxelGrid, length: number, motion: FishMotion, display: FishModel['display']): FishModel {
  const cells = [...grid.values()]
  const min = [0, 1, 2].map((axis) => Math.min(...cells.map((c) => c[axis] as number)))
  const max = [0, 1, 2].map((axis) => Math.max(...cells.map((c) => c[axis] as number)) + 1)
  const center = [0.5, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]
  const along = motion === 'sway' ? 1 : 2
  const unit = length / (max[along] - min[along])

  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const color = new Color()
  for (const [x, y, z, hex] of cells) {
    color.set(hex)
    // ごくわずかな濃淡で、うろこのざらつきを出す
    const n = Math.sin(Math.abs(x) * 12.7 + y * 78.2 + z * 37.7) * 43758.5
    const tone = 0.95 + (n - Math.floor(n)) * 0.09
    for (const { d, corners } of NEIGHBORS) {
      if (grid.has(x + d[0], y + d[1], z + d[2])) continue
      const first = positions.length / 3
      for (const c of corners) {
        positions.push((x + c[0] - center[0]) * unit, (y + c[1] - center[1]) * unit, (z + c[2] - center[2]) * unit)
        normals.push(...d)
        colors.push(color.r * tone, color.g * tone, color.b * tone)
      }
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeBoundingSphere()
  return {
    geometry,
    length,
    headZ: (max[2] - center[2]) * unit,
    tailZ: (min[2] - center[2]) * unit,
    halfSpan: (max[0] - center[0]) * unit,
    motion,
    display,
  }
}

/** 背・体側・腹の塗り分け。境目は 1 段ぶん揺らす */
function countershade(back: string, side: string, belly: string, backY: number, bellyY: number): Paint {
  return (x, y, t) => {
    const wave = Math.round(Math.sin(t * 22 + x) * 0.5)
    if (y >= backY + wave) return back
    return y <= bellyY ? belly : side
  }
}

const builders: Record<FishKindId, () => FishModel> = {
  sardine: () => {
    const g = new VoxelGrid()
    const shade = countershade('#3d6c92', '#cfdde6', '#f2f5f4', 2, -2)
    carveBody(g, 27, [[0, 0.8, 0.8, 1], [0.12, 2, 2.2, 2.4], [0.38, 2.6, 3.2, 3.6], [0.7, 1.9, 2.2, 2.4], [0.92, 0.8, 1, 1], [1, 0.6, 1, 1]], shade)
    for (let z = 5; z < 20; z += 3) paintSide(g, z, 1, 1, '#2f4f68')
    paintSide(g, 21, -2, 1, '#a9bcc8')
    addFin(g, [[1, 0], [-6, 5], [-4, 0], [-6, -5], [1, 0]], '#6e8ba0', '#5b778c')
    addFin(g, [[15, 3], [10, 6], [9, 3]], '#6e8ba0', '#5b778c')
    addFin(g, [[8, -2], [5, -4], [4, -2]], '#a9bcc8')
    addSideFins(g, [[1, 20], [5, 16], [1, 17]], -2, 0.3, '#a9bcc8')
    addEyes(g, 24, 1, '#f4f4ea')
    return toModel(g, 0.62, 'swim', 'hang')
  },
  horseMackerel: () => {
    const g = new VoxelGrid()
    const shade = countershade('#4d8571', '#c3d3c6', '#f1f2ea', 2, -2)
    carveBody(g, 29, [[0, 0.8, 0.8, 1], [0.14, 2.2, 3, 3], [0.4, 2.9, 4.1, 4.2], [0.68, 2, 2.8, 2.8], [0.9, 0.8, 1, 1], [1, 0.8, 1, 1]], shade)
    // ぜいご（体側の硬いうろこ）
    for (let z = 2; z < 21; z += 1) paintSide(g, z, z > 13 ? 1 : 0, z > 13 ? 1 : 0, z % 2 ? '#d9b84e' : '#b9973a')
    paintSide(g, 22, -3, 2, '#8fa595')
    paintSide(g, 21, 1, 2, '#24382f')
    addFin(g, [[1, 0], [-6, 6], [-4, 0], [-6, -6], [1, 0]], '#c2a349', '#a5883a')
    addFin(g, [[21, 4], [17, 8], [15, 4]], '#6f8f80', '#587567')
    addFin(g, [[14, 4], [12, 6], [4, 2], [4, 1]], '#6f8f80', '#587567')
    addFin(g, [[13, -4], [11, -6], [4, -2], [4, -1]], '#b9c8bb')
    addSideFins(g, [[2, 21], [6, 15], [2, 17]], -1, 0.25, '#d6d8b8')
    addEyes(g, 25, 1, '#f3efcf', true)
    return toModel(g, 0.72, 'swim', 'hang')
  },
  seaBass: () => {
    const g = new VoxelGrid()
    const shade = countershade('#566b78', '#b9c5c9', '#eef0ec', 2, -2)
    carveBody(g, 36, [[0, 0.8, 0.6, 1], [0.12, 2.1, 2.2, 2.6], [0.36, 3.3, 4.4, 4.4], [0.68, 2.3, 3, 3], [0.88, 1, 1.6, 1.6], [1, 0.8, 1.6, 1.6]], shade)
    for (let z = 3; z < 27; z += 1) paintSide(g, z, 1, 1, '#4b5b64')
    for (let i = 0; i < 16; i += 1) paintSide(g, 6 + ((i * 7) % 19), 2 + (i % 2), 2 + (i % 2), '#33424b')
    paintSide(g, 27, -3, 2, '#7d8c93')
    paintSide(g, 35, -1, -1, '#2b2326')
    paintSide(g, 34, -1, -1, '#2b2326')
    addFin(g, [[2, 0], [-6, 6], [-5, 0], [-6, -6], [2, 0]], '#65757d', '#4f5e66')
    addFin(g, [[25, 4], [22, 9], [20, 7], [18, 8], [16, 4]], '#65757d', '#3f4d55')
    addFin(g, [[14, 4], [11, 7], [6, 3]], '#65757d', '#4f5e66')
    addFin(g, [[12, -3], [9, -7], [6, -2]], '#8d9a9f', '#74828a')
    addSideFins(g, [[2, 25], [7, 19], [2, 21]], -1, 0.35, '#93a1a5', '#7d8c93')
    addEyes(g, 31, 1, '#e9e3b8', true)
    return toModel(g, 0.98, 'swim', 'hang')
  },
  snapper: () => {
    const g = new VoxelGrid()
    const shade = countershade('#c8473f', '#ea8374', '#f8d9cc', 3, -4)
    carveBody(g, 31, [[0, 0.8, 0.6, 1.4], [0.1, 2, 3.4, 3], [0.32, 3.4, 7, 5.4], [0.62, 2.5, 4.6, 4], [0.87, 1, 1.6, 1.6], [1, 0.8, 1.6, 1.6]], shade, 2.1)
    // 青い斑点
    for (let i = 0; i < 22; i += 1) {
      const y = 1 + ((i * 3) % 5)
      paintSide(g, 6 + ((i * 7) % 17), y, y, '#6fc3dc')
    }
    paintSide(g, 23, -4, 3, '#a83a36')
    paintSide(g, 30, -1, -1, '#7a2626')
    addFin(g, [[2, 0], [-6, 7], [-4, 0], [-6, -7], [2, 0]], '#c94a40', '#a83a36')
    addFin(g, [[24, 5], [21, 11], [17, 10], [8, 7], [5, 3]], '#d65c4e', '#a83a36')
    addFin(g, [[11, -4], [9, -8], [5, -3]], '#d65c4e', '#a83a36')
    addSideFins(g, [[2, 22], [8, 14], [2, 17]], -2, 0.4, '#e58a78', '#d06a5a')
    addEyes(g, 26, 2, '#f6e7a2', true)
    return toModel(g, 0.92, 'swim', 'hang')
  },
  flounder: () => {
    const g = new VoxelGrid()
    const speckle: Paint = (x, y, t) => {
      if (y < 0) return '#f0e8d6'
      const n = Math.sin(x * 9.1 + Math.floor(t * 32) * 5.7) * 43.7
      const f = n - Math.floor(n)
      return f < 0.13 ? '#7c6136' : f > 0.9 ? '#e3d09a' : '#b79a5e'
    }
    carveBody(g, 30, [[0, 1.5, 1, 1], [0.15, 5, 1.7, 1], [0.45, 8.6, 2.3, 1.2], [0.75, 5, 1.8, 1], [0.94, 1.6, 1, 1], [1, 1.6, 1, 1]], speckle, 2)
    // ふちを取り巻くヒレ
    for (let z = 3; z < 27; z += 1) {
      const x = g.outer(0, z)
      for (const side of [-1, 1]) for (let i = 1; i <= 2; i += 1) g.set(side * (x + i), 0, z, (z + i) % 2 ? '#8f7544' : '#a98d57')
    }
    eachInside([[-2, 2], [2, 2], [5, -5], [-5, -5]], (x, z) => { if (!g.has(x, 0, z)) g.set(x, 0, z, x % 2 ? '#8f7544' : '#a98d57') })
    // 両目とも表側
    for (const [x, z] of [[1, 25], [-2, 24]]) {
      const y = g.top(x, z) + 1
      g.set(x, y, z, '#efe3ae')
      g.set(x, y, z + 1, '#0b0f14')
    }
    return toModel(g, 0.9, 'swim', 'hangFlat')
  },
  ray: () => {
    const g = new VoxelGrid()
    const length = 24
    for (let i = 0; i < length; i += 1) {
      const t = (i + 0.5) / length
      // 前縁は斜めに広がり、後縁はすばやくすぼむ
      const span = t < 0.55 ? 2.5 + smooth(t / 0.55) * 11.5 : 14 * (1 - ((t - 0.55) / 0.45) ** 1.5) + 1.5
      for (let x = 0; x <= span; x += 1) {
        const k = x / 14
        const thick = Math.max(0, Math.round(2.6 * (1 - k * 1.5) * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12))))
        const spot = Math.sin(x * 4.3 + i * 7.9) * 61.3
        const f = spot - Math.floor(spot)
        for (let y = -Math.min(1, thick); y <= thick; y += 1) {
          const color = y < 0 || (y === 0 && thick > 0 && x < span - 1) ? '#ece4dc' : f > 0.9 ? '#a99bbd' : k > 0.75 ? '#54476a' : '#66577c'
          g.set(x, y, length - 1 - i, color)
          g.set(-x, y, length - 1 - i, color)
        }
      }
    }
    for (let z = -1; z > -20; z -= 1) {
      g.set(0, 0, z, z % 4 === 0 ? '#3f3552' : '#54476a')
      if (z > -7) g.set(0, 1, z, '#54476a')
    }
    for (const side of [-1, 1]) {
      const y = g.top(side * 2, 19) + 1
      g.set(side * 2, y, 19, '#54476a')
      g.set(side * 2, y, 20, '#0b0f14')
    }
    return toModel(g, 1.75, 'flap', 'hangFlat')
  },
  tuna: () => {
    const g = new VoxelGrid()
    const shade: Paint = (x, y, t) => {
      if (y >= 2 + Math.round(Math.sin(t * 9))) return '#223f68'
      if (y === 1) return '#41699a'
      return y <= -2 ? '#eef1f2' : '#b7c5d0'
    }
    carveBody(g, 44, [[0, 0.8, 0.6, 0.8], [0.1, 2.8, 2.8, 2.8], [0.34, 5, 6, 6], [0.64, 3.4, 4, 4], [0.88, 1.1, 1.2, 1.2], [1, 0.8, 0.8, 0.8]], shade, 2.1)
    paintSide(g, 33, -4, 3, '#8a9caa')
    paintSide(g, 43, 0, 0, '#1b2430')
    // 尾の付け根まで並ぶ黄色い小ヒレ
    for (let z = 4; z < 17; z += 3) {
      const y = g.top(0, z)
      g.set(0, y + 1, z, '#efc23c')
      g.set(0, y + 1, z - 1, '#d9a52c')
      let low = 0
      while (g.has(0, low - 1, z)) low -= 1
      g.set(0, low - 1, z, '#efc23c')
    }
    addFin(g, [[2, 0], [-2, 5], [-7, 11], [-3, 2], [-3, -2], [-7, -11], [-2, -5], [2, 0]], '#25364d', '#1b293d')
    addFin(g, [[30, 5], [26, 10], [24, 6], [21, 5]], '#2d4566', '#223650')
    addFin(g, [[21, 5], [15, 12], [16, 4]], '#efc23c', '#d9a52c')
    addFin(g, [[18, -4], [12, -11], [13, -3]], '#efc23c', '#d9a52c')
    addSideFins(g, [[4, 32], [12, 20], [4, 27]], 0, 0.2, '#2d4566', '#223650')
    addEyes(g, 38, 1, '#e8eef2', true)
    return toModel(g, 1.75, 'swim', 'cradle')
  },
  seahorse: () => {
    const g = new VoxelGrid()
    // 横から見た形。数字は半分の厚み、c = 冠、f = 背ビレ、e = 目
    const rows = [
      '......c.c.....', '.....cccc.....', '.....1111.....', '....12221.....', '11112e221.....', '111122221.....',
      '....12221.....', '.....1221.....', '.....1221.....', '....12222.....', '...122222.....', '...1222222f...',
      '...12222222ff.', '...12222222fff', '...12222221ff.', '....1222221f..', '....122221....', '.....12221....',
      '.....1221.....', '......122.....', '......122.....', '......121.....', '.....122......', '....121.......',
      '...121..11....', '...12....1....', '...121..11....', '....11111.....',
    ]
    rows.forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch === '.') return
      const y = rows.length - 1 - r
      const z = 6 - c
      const half = ch === '2' ? 2 : ch === 'e' ? 2 : ch === '1' ? 1 : 0
      const ridge = r > 8 && r % 2 === 0
      const color = ch === 'c' ? '#f4c27c' : ch === 'f' ? '#f7d9a0' : ridge ? '#c97a38' : c < 5 && r > 9 && r < 17 ? '#fbdca6' : '#e89a50'
      for (let x = -half; x <= half; x += 1) g.set(x, y, z, ch === 'e' && Math.abs(x) === 2 ? '#0b0f14' : color)
    }))
    return toModel(g, 0.66, 'sway', 'upright')
  },
  hammerhead: () => {
    const g = new VoxelGrid()
    const shade = countershade('#65747f', '#8b99a2', '#eceff0', 1, -1)
    carveBody(g, 56, [[0, 1.4, 1, 1], [0.08, 2.6, 2, 2], [0.32, 4.6, 5.2, 4.6], [0.62, 3.2, 3.6, 3.2], [0.88, 1.2, 1.5, 1.4], [1, 0.8, 1.2, 1.2]], shade)
    // 金づち形の頭。前縁は中央がわずかにくぼむ
    for (let x = 0; x <= 12; x += 1) {
      const front = 56 - Math.round((x / 12) ** 2 * 2) + (x > 1 && x < 5 ? 1 : 0)
      const back = 50 + Math.round((x / 12) ** 2 * 1)
      for (let z = back; z <= front; z += 1) for (let y = -1; y <= 1; y += 1) for (const side of [-1, 1]) {
        g.set(side * x, y, z, y < 0 ? '#eceff0' : y > 0 ? '#65747f' : '#7c8a94')
      }
    }
    for (const side of [-1, 1]) {
      g.set(side * 13, 0, 53, '#0b0f14')
      g.set(side * 13, 0, 52, '#d9dcc8')
      g.set(side * 13, 0, 54, '#d9dcc8')
    }
    for (let i = 0; i < 5; i += 1) paintSide(g, 43 - i * 2, -1, 2, '#46525b')
    for (let x = -2; x <= 2; x += 1) g.set(x, -2, 49, '#2a1a20')
    addFin(g, [[38, 4], [27, 15], [26, 12], [28, 4]], '#5b6973', '#4c5962')
    addFin(g, [[12, 2], [8, 5], [8, 1]], '#5b6973')
    addFin(g, [[13, -2], [8, -5], [8, -1]], '#7c8a94')
    addFin(g, [[4, 0], [-9, 15], [-5, 3], [-7, -5], [2, -1]], '#5b6973', '#4c5962')
    addSideFins(g, [[4, 42], [14, 30], [12, 30], [4, 34]], -2, 0.3, '#6d7b85', '#5b6973')
    addEyes(g, 53, 0, '#d9dcc8')
    return toModel(g, 2.75, 'swim', 'cradle')
  },
  greatWhite: () => {
    const g = new VoxelGrid()
    const shade = countershade('#66767f', '#7d8c95', '#f3f2ec', 1, -1)
    carveBody(g, 58, [[0, 0.8, 0.8, 0.8], [0.08, 3, 2.8, 2.4], [0.2, 5.2, 5, 5], [0.42, 6, 6.6, 6], [0.68, 3.8, 4.2, 3.6], [0.89, 1.4, 1.6, 1.5], [1, 0.9, 1.3, 1.3]], shade, 2.2)
    for (let i = 0; i < 5; i += 1) paintSide(g, 44 - i * 2, -2, 3, '#46525b')
    // 開いた口と歯
    for (let z = 48; z <= 53; z += 1) {
      const half = 53 - z > 2 ? 3 : 2
      for (let x = -half; x <= half; x += 1) for (let y = -6; y <= -1; y += 1) {
        if (!g.has(x, y, z) || g.has(x, y - 1, z)) continue
        g.paint(x, y, z, Math.abs(x) === half || z === 53 ? (x + z) % 2 ? '#ffffff' : '#d9d2c6' : '#7c2c34')
      }
    }
    addFin(g, [[38, 6], [28, 17], [26, 15], [26, 5]], '#5b6973', '#4c5962')
    addFin(g, [[13, 2], [9, 5], [9, 1]], '#5b6973')
    addFin(g, [[14, -2], [9, -5], [9, -1]], '#7d8c95')
    addFin(g, [[4, 0], [-7, 14], [-4, 2], [-6, -10], [3, -1]], '#5b6973', '#4c5962')
    addSideFins(g, [[5, 43], [17, 28], [14, 28], [5, 33]], -3, 0.35, '#66767f', '#55636c')
    addSideFins(g, [[2, 22], [6, 16], [2, 17]], -3, 0.4, '#7d8c95')
    addEyes(g, 51, 1, '#4c5962')
    return toModel(g, 2.95, 'swim', 'cradle')
  },
}

const cache = new Map<FishKindId, FishModel>()

export function getFishModel(id: FishKindId): FishModel {
  let model = cache.get(id)
  if (!model) {
    model = builders[id]()
    cache.set(id, model)
  }
  return model
}
