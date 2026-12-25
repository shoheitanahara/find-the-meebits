/**
 * 数式で書いた形（符号付き距離関数）を滑らかなメッシュにする。
 * くぼみの陰（アンビエントオクルージョン）も頂点カラーに焼くので、描画時の追加負荷はない。
 */
import { BufferAttribute, BufferGeometry } from 'three'

/** 表面までの距離。内側が負 */
export type Sdf = (x: number, y: number, z: number) => number

type Bounds = { min: [number, number, number]; max: [number, number, number] }

/** 距離関数の誤差（潰した球など）を見込んだ、粗い判定の余裕 */
const COARSE_MARGIN = 1.6
const COARSE = 4
const AO_STEPS = [0.05, 0.12, 0.24] as const

/** 台座の上（y=0）に置いたときの陰の濃さ。1 = 陰なし */
export function sampleOcclusion(sdf: Sdf, p: readonly number[], n: readonly number[]) {
  let occlusion = 0
  for (const h of AO_STEPS) {
    const y = p[1] + n[1] * h
    const d = Math.min(sdf(p[0] + n[0] * h, y, p[2] + n[2] * h), Math.max(0, y))
    occlusion += Math.max(0, 1 - d / h) / AO_STEPS.length
  }
  return 1 - 0.62 * Math.min(1, occlusion)
}

export function buildSdfGeometry(sdf: Sdf, { min, max }: Bounds, cell: number): BufferGeometry {
  const nx = Math.ceil((max[0] - min[0]) / cell / COARSE) * COARSE + 1
  const ny = Math.ceil((max[1] - min[1]) / cell / COARSE) * COARSE + 1
  const nz = Math.ceil((max[2] - min[2]) / cell / COARSE) * COARSE + 1
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k)
  const values = new Float32Array(nx * ny * nz).fill(1)

  // 表面から遠いブロックは中身を計算しない（計算量がおよそ 1/5 になる）
  const reach = (COARSE * cell * Math.sqrt(3) * COARSE_MARGIN) / 2
  for (let k = 0; k < nz; k += COARSE) {
    for (let j = 0; j < ny; j += COARSE) {
      for (let i = 0; i < nx; i += COARSE) {
        const half = (COARSE * cell) / 2
        const center = sdf(min[0] + i * cell + half, min[1] + j * cell + half, min[2] + k * cell + half)
        const near = Math.abs(center) < reach + half
        for (let c = k; c < Math.min(k + COARSE, nz); c += 1) {
          for (let b = j; b < Math.min(j + COARSE, ny); b += 1) {
            for (let a = i; a < Math.min(i + COARSE, nx); a += 1) {
              values[at(a, b, c)] = near
                ? sdf(min[0] + a * cell, min[1] + b * cell, min[2] + c * cell)
                : center
            }
          }
        }
      }
    }
  }

  const vertexAt = new Int32Array(values.length).fill(-1)
  const positions: number[] = []
  for (let k = 0; k < nz - 1; k += 1) {
    for (let j = 0; j < ny - 1; j += 1) {
      for (let i = 0; i < nx - 1; i += 1) {
        let sx = 0
        let sy = 0
        let sz = 0
        let crossings = 0
        const edge = (a: number, b: number, c: number, da: number, db: number, dc: number) => {
          const v0 = values[at(i + a, j + b, k + c)]
          const v1 = values[at(i + a + da, j + b + db, k + c + dc)]
          if (v0 < 0 === v1 < 0) return
          const t = v0 / (v0 - v1)
          sx += a + da * t
          sy += b + db * t
          sz += c + dc * t
          crossings += 1
        }
        for (let a = 0; a < 2; a += 1) {
          for (let b = 0; b < 2; b += 1) {
            edge(0, a, b, 1, 0, 0)
            edge(a, 0, b, 0, 1, 0)
            edge(a, b, 0, 0, 0, 1)
          }
        }
        if (crossings === 0) continue
        vertexAt[at(i, j, k)] = positions.length / 3
        positions.push(
          min[0] + (i + sx / crossings) * cell,
          min[1] + (j + sy / crossings) * cell,
          min[2] + (k + sz / crossings) * cell,
        )
      }
    }
  }

  const indices: number[] = []
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return
    if (flip) indices.push(a, c, b, a, d, c)
    else indices.push(a, b, c, a, c, d)
  }
  for (let k = 1; k < nz - 1; k += 1) {
    for (let j = 1; j < ny - 1; j += 1) {
      for (let i = 1; i < nx - 1; i += 1) {
        const inside = values[at(i, j, k)] < 0
        const v = (a: number, b: number, c: number) => vertexAt[at(i - a, j - b, k - c)]
        if (inside !== values[at(i + 1, j, k)] < 0) {
          quad(v(0, 1, 1), v(0, 0, 1), v(0, 0, 0), v(0, 1, 0), !inside)
        }
        if (inside !== values[at(i, j + 1, k)] < 0) {
          quad(v(1, 0, 1), v(1, 0, 0), v(0, 0, 0), v(0, 0, 1), !inside)
        }
        if (inside !== values[at(i, j, k + 1)] < 0) {
          quad(v(1, 1, 0), v(0, 1, 0), v(0, 0, 0), v(1, 0, 0), !inside)
        }
      }
    }
  }

  const count = positions.length / 3
  const normals = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const e = cell * 0.6
  for (let v = 0; v < count; v += 1) {
    const x = positions[v * 3]
    const y = positions[v * 3 + 1]
    const z = positions[v * 3 + 2]
    const gx = sdf(x + e, y, z) - sdf(x - e, y, z)
    const gy = sdf(x, y + e, z) - sdf(x, y - e, z)
    const gz = sdf(x, y, z + e) - sdf(x, y, z - e)
    const length = Math.hypot(gx, gy, gz) || 1
    const normal = [gx / length, gy / length, gz / length]
    normals.set(normal, v * 3)
    colors.fill(sampleOcclusion(sdf, [x, y, z], normal), v * 3, v * 3 + 3)
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('normal', new BufferAttribute(normals, 3))
  geometry.setAttribute('color', new BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  return geometry
}

// ---- 形の部品 ----

export function smoothUnion(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - (h * h * k) / 4
}

export function smoothSubtract(a: number, b: number, k: number) {
  return -smoothUnion(-a, b, k)
}

export function ellipsoid(
  x: number, y: number, z: number,
  cx: number, cy: number, cz: number,
  rx: number, ry: number, rz: number,
) {
  const px = x - cx
  const py = y - cy
  const pz = z - cz
  const k0 = Math.hypot(px / rx, py / ry, pz / rz)
  const k1 = Math.hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz))
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1
}

/** 太さが変わる棒（手足・首） */
export function limb(
  x: number, y: number, z: number,
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  ra: number, rb: number,
) {
  const bx = b[0] - a[0]
  const by = b[1] - a[1]
  const bz = b[2] - a[2]
  const px = x - a[0]
  const py = y - a[1]
  const pz = z - a[2]
  const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)))
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t)
}
