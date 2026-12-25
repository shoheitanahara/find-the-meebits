/** 箱と四角形を 1 つのジオメトリに積む。向きは「壁に沿って s、上に y、通り側に n」 */
import { BufferGeometry, Color, Float32BufferAttribute } from 'three'
import { PANE_COLS, PANE_ROWS, PANES, type PaneKind } from './streetTextures'

export type Vec3 = readonly [number, number, number]

/** 壁に置くときの原点と向き */
export type Frame = { x: number; z: number; yaw: number }

type BoxOptions = {
  /** 上端を手前／奥に倒す角度 */
  tilt?: number
  /** 壁に向かって左右の向き */
  spin?: number
}

const scratch = new Color()

const FACES: ReadonlyArray<{ normal: Vec3; u: Vec3; v: Vec3 }> = [
  { normal: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
  { normal: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { normal: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] },
  { normal: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { normal: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { normal: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
]

export class StreetMeshBuilder {
  private positions: number[] = []
  private normals: number[] = []
  private uvs: number[] = []
  private colors: number[] = []
  private indices: number[] = []

  constructor(private readonly tile = 1) {}

  private vertex(frame: Frame, p: Vec3, n: Vec3, u: number, v: number, color: Color, shade: number) {
    const cos = Math.cos(frame.yaw)
    const sin = Math.sin(frame.yaw)
    this.positions.push(frame.x + p[0] * cos + p[2] * sin, p[1], frame.z - p[0] * sin + p[2] * cos)
    this.normals.push(n[0] * cos + n[2] * sin, n[1], -n[0] * sin + n[2] * cos)
    this.uvs.push(u, v)
    this.colors.push(color.r * shade, color.g * shade, color.b * shade)
  }

  private face() {
    const i = this.positions.length / 3
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }

  box(frame: Frame, size: Vec3, center: Vec3, color: string, { tilt = 0, spin = 0 }: BoxOptions = {}) {
    scratch.set(color)
    const half = [size[0] / 2, size[1] / 2, size[2] / 2]
    const turn = (p: Vec3): Vec3 => {
      const y = p[1] * Math.cos(tilt) - p[2] * Math.sin(tilt)
      const z = p[1] * Math.sin(tilt) + p[2] * Math.cos(tilt)
      return [p[0] * Math.cos(spin) + z * Math.sin(spin), y, -p[0] * Math.sin(spin) + z * Math.cos(spin)]
    }
    for (const { normal, u, v } of FACES) {
      this.face()
      const n = turn(normal)
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const local = [0, 1, 2].map((i) => (normal[i] + u[i] * a + v[i] * b) * half[i]) as unknown as Vec3
        const p = turn(local)
        const at: Vec3 = [p[0] + center[0], p[1] + center[1], p[2] + center[2]]
        // 模様の起点をずらさないよう、面に沿った座標をそのまま使う
        const pu = u[0] ? local[0] * u[0] + center[0] : local[2] * u[2] + center[2]
        const pv = v[1] ? local[1] + center[1] : local[2] * v[2] + center[2]
        this.vertex(frame, at, n, pu / this.tile, pv / this.tile, scratch, 1)
      }
    }
  }

  /** 壁の表面。shade(y) で下ほど暗くするなどの陰影を焼き込む */
  wall(frame: Frame, s0: number, s1: number, y0: number, y1: number, color: string, shade: (y: number) => number) {
    scratch.set(color)
    this.face()
    for (const [s, y] of [[s0, y0], [s1, y0], [s1, y1], [s0, y1]]) {
      this.vertex(frame, [s, y, 0], [0, 0, 1], s / this.tile, y / this.tile, scratch, shade(y))
    }
  }

  /** 地面の四角形（ワールド座標） */
  ground(x0: number, x1: number, z0: number, z1: number, y = 0, fullUv = false) {
    scratch.set('#ffffff')
    this.face()
    const origin = { x: 0, z: 0, yaw: 0 }
    for (const [x, z, u, v] of [[x0, z1, 0, 0], [x1, z1, 1, 0], [x1, z0, 1, 1], [x0, z0, 0, 1]]) {
      this.vertex(origin, [x, y, z], [0, 1, 0], fullUv ? u : x / this.tile, fullUv ? v : -z / this.tile, scratch, 1)
    }
  }

  /** 窓の中の絵。1 マスを width × height に貼る */
  pane(frame: Frame, center: Vec3, width: number, height: number, kind: PaneKind, light = 1) {
    scratch.setRGB(light, light, light)
    this.face()
    const col = PANES[kind] % PANE_COLS
    const row = Math.floor(PANES[kind] / PANE_COLS)
    // 縮小時に隣のマスの色がにじまないよう、少し内側を使う
    const inset = 0.03
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const u = (col + inset + a * (1 - inset * 2)) / PANE_COLS
      const v = 1 - (row + 1 - inset - b * (1 - inset * 2)) / PANE_ROWS
      this.vertex(frame, [center[0] + (a - 0.5) * width, center[1] + (b - 0.5) * height, center[2]], [0, 0, 1], u, v, scratch, 1)
    }
  }

  build() {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3))
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2))
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    geometry.setIndex(this.indices)
    return geometry
  }
}
