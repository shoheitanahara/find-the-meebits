import { BufferGeometry, Float32BufferAttribute } from 'three'

/** 角の丸み（m） */
const CORNER = 0.13
/** 上面の縁の丸み（m） */
const BEVEL = 0.12

/**
 * 断面が角丸の四角柱。
 * - cap: 上から 1m ぶん。上の縁も丸い（y = 0 が上面、-1 が下端）
 * - shaft: その下の胴。y = -0.5〜0.5 を縦に伸ばして使う
 * 上面の高さと 1m 四方の幅は当たり判定と同じ。
 */
export function createJellyGeometry(part: 'cap' | 'shaft', segments: number) {
  /** 断面の輪郭（角の中心と外向き） */
  const outline: Array<{ cx: number; cz: number; nx: number; nz: number }> = []
  const inner = 0.5 - CORNER
  for (let corner = 0; corner < 4; corner += 1) {
    const angle = (corner * Math.PI) / 2
    const signX = Math.sign(Math.cos(angle + Math.PI / 4))
    const signZ = Math.sign(Math.sin(angle + Math.PI / 4))
    for (let i = 0; i <= segments; i += 1) {
      const a = angle + ((Math.PI / 2) * i) / segments
      outline.push({ cx: signX * inner, cz: signZ * inner, nx: Math.cos(a), nz: Math.sin(a) })
    }
  }

  const positions: number[] = []
  const normals: number[] = []
  const index: number[] = []
  const count = outline.length
  const addRing = (y: number, radius: number, tilt: number) => {
    for (const p of outline) {
      positions.push(p.cx + p.nx * radius, y, p.cz + p.nz * radius)
      normals.push(p.nx * Math.cos(tilt), Math.sin(tilt), p.nz * Math.cos(tilt))
    }
  }

  let rings = 2
  if (part === 'shaft') {
    addRing(-0.5, CORNER, 0)
    addRing(0.5, CORNER, 0)
  } else {
    addRing(-1, CORNER, 0)
    const steps = segments + 1
    for (let i = 0; i <= steps; i += 1) {
      const tilt = ((Math.PI / 2) * i) / steps
      addRing(-BEVEL + Math.sin(tilt) * BEVEL, CORNER - BEVEL + Math.cos(tilt) * BEVEL, tilt)
    }
    rings = steps + 2
  }

  for (let ring = 0; ring < rings - 1; ring += 1) {
    for (let i = 0; i < count; i += 1) {
      const a = ring * count + i
      const b = ring * count + ((i + 1) % count)
      index.push(a, a + count, b, b, a + count, b + count)
    }
  }
  if (part === 'cap') {
    const first = (rings - 1) * count
    for (let i = 1; i < count - 1; i += 1) index.push(first, first + i + 1, first + i)
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geometry.setIndex(index)
  return geometry
}
