/**
 * 8th Street の街並み。壁を実際に切り抜いて、奥行きのある窓とドアをはめる。
 * すべて素材ごとに 1 メッシュへまとめるので、細部を足しても描画回数は増えない。
 */
import { EIGHT_STREET, NIGHT_MOOD } from '../config'
import {
  buildStorefrontMounts,
  buildWallStrips,
  collectLamps,
  hash01,
  type LampMount,
  type WallMount,
  type WallStrip,
} from './streetLayout'
import { StreetMeshBuilder, type Frame } from './streetMeshBuilder'
import { STREET_TILE, type PaneKind } from './streetTextures'

const BRICKS = ['#cf8e78', '#b59484', '#c9a88a', '#b98a80'] as const
const STONE = '#aca398'
const STONE_DARK = '#837b72'
const PAVING = ['#7d7a76', '#73706d', '#87837d', '#6a6866'] as const
const TIMBERS = ['#48706a', '#864c42', '#4c5f80', '#7a5f46'] as const
const AWNINGS = ['#944450', '#446e64', '#a08050'] as const
const IRON = '#3a3d42'
const BRASS = '#b08a4e'
const LIT_ROOMS: readonly PaneKind[] = ['curtains', 'shelves', 'plant', 'blind']

const GROUND_FLOOR = 3.55
const DEFAULT_HEIGHT = 8.5
/** 開口の奥行き */
const REVEAL = 0.34
const PAVEMENT = 0.55

type Hole = { s0: number; s1: number; y0: number; y1: number }

type Builders = {
  brick: StreetMeshBuilder
  trim: StreetMeshBuilder
  iron: StreetMeshBuilder
  pane: StreetMeshBuilder
  ground: StreetMeshBuilder
  glow: StreetMeshBuilder
}

const pick = <T,>(items: readonly T[], key: string) => items[Math.floor(hash01(key) * items.length) % items.length]

/** ワールド座標を、壁に沿った距離に直す */
function toStrip(strip: WallStrip, x: number, z: number) {
  const dx = x - strip.x
  const dz = z - strip.z
  return {
    s: dx * Math.cos(strip.yaw) - dz * Math.sin(strip.yaw),
    n: dx * Math.sin(strip.yaw) + dz * Math.cos(strip.yaw),
  }
}

/** 壁の切り抜きと、その内側の見込み */
function cutOpening(b: Builders, f: Frame, holes: Hole[], s: number, y0: number, w: number, h: number) {
  holes.push({ s0: s - w / 2, s1: s + w / 2, y0, y1: y0 + h })
  const n = -REVEAL / 2 - 0.004
  for (const side of [-1, 1]) b.trim.box(f, [0.06, h + 0.12, REVEAL], [s + side * (w / 2 + 0.03), y0 + h / 2, n], STONE_DARK)
  b.trim.box(f, [w, 0.06, REVEAL], [s, y0 + h + 0.03, n], STONE_DARK)
  b.trim.box(f, [w, 0.06, REVEAL], [s, y0 - 0.03, n], STONE_DARK)
}

/** 木の窓枠と桟 */
function addSash(b: Builders, f: Frame, s: number, y0: number, w: number, h: number, cols: number, rows: number, n: number, color: string) {
  const bar = 0.07
  for (const side of [-1, 1]) b.trim.box(f, [bar, h, 0.09], [s + side * (w / 2 - bar / 2), y0 + h / 2, n], color)
  for (const y of [y0 + bar / 2, y0 + h - bar / 2]) b.trim.box(f, [w - bar * 2, bar, 0.08], [s, y, n], color)
  for (let i = 1; i < cols; i += 1) b.trim.box(f, [0.045, h - bar * 2, 0.055], [s - w / 2 + (w * i) / cols, y0 + h / 2, n], color)
  for (let i = 1; i < rows; i += 1) b.trim.box(f, [w - bar * 2, 0.045, 0.045], [s, y0 + (h * i) / rows, n], color)
}

function addWindow(
  b: Builders, f: Frame, holes: Hole[],
  { s, y0, w, h, cols, rows, room, timber, light = 1 }: {
    s: number; y0: number; w: number; h: number; cols: number; rows: number
    room: PaneKind; timber: string; light?: number
  },
) {
  cutOpening(b, f, holes, s, y0, w, h)
  b.pane.pane(f, [s, y0 + h / 2, -REVEAL + 0.01], w, h, room, light)
  addSash(b, f, s, y0, w, h, cols, rows, -0.15, timber)
  // 窓台（下の持ち送り付き）と、まぐさ石・要石
  b.trim.box(f, [w + 0.28, 0.09, 0.3], [s, y0 - 0.035, -0.02], STONE)
  b.trim.box(f, [w + 0.16, 0.06, 0.1], [s, y0 - 0.11, 0.03], STONE_DARK)
  b.trim.box(f, [w + 0.34, 0.2, 0.12], [s, y0 + h + 0.1, 0.005], STONE)
  b.trim.box(f, [0.18, 0.27, 0.16], [s, y0 + h + 0.115, 0.015], STONE)
}

/** ドア本体。枠・鏡板・ガラス・金物・上がり段 */
function addDoorLeaf(b: Builders, f: Frame, s: number, w: number, h: number, room: PaneKind, timber: string, n: number) {
  const y0 = 0.13
  const leaf = h - y0
  const front = n + 0.035
  b.trim.box(f, [w, leaf, 0.07], [s, y0 + leaf / 2, n], timber)
  // 上はガラス、下は 2 枚の鏡板
  const glassH = leaf * 0.38
  const glassY = y0 + leaf - 0.17 - glassH / 2
  const glassW = w - 0.32
  b.pane.pane(f, [s, glassY, front + 0.006], glassW, glassH, room)
  for (const side of [-1, 1]) b.trim.box(f, [0.05, glassH + 0.1, 0.045], [s + side * (glassW / 2 + 0.025), glassY, front + 0.01], timber)
  for (const side of [-1, 1]) b.trim.box(f, [glassW, 0.05, 0.04], [s, glassY + side * (glassH / 2 + 0.025), front + 0.01], timber)
  b.trim.box(f, [0.03, glassH, 0.03], [s, glassY, front + 0.01], timber)
  const panelW = (w - 0.4) / 2
  for (const side of [-1, 1]) {
    b.trim.box(f, [panelW + 0.06, 0.66, 0.03], [s + side * (panelW / 2 + 0.05), y0 + 0.63, front + 0.004], '#1b1a1a')
    b.trim.box(f, [panelW, 0.6, 0.04], [s + side * (panelW / 2 + 0.05), y0 + 0.63, front + 0.012], timber)
  }
  // 蹴り板・郵便受け・握り玉
  b.iron.box(f, [w - 0.12, 0.17, 0.02], [s, y0 + 0.13, front + 0.008], BRASS)
  b.iron.box(f, [0.26, 0.06, 0.03], [s, y0 + 1.04, front + 0.012], BRASS)
  b.iron.box(f, [0.055, 0.2, 0.02], [s + w / 2 - 0.08, y0 + 1.04, front + 0.01], BRASS)
  b.iron.box(f, [0.06, 0.06, 0.09], [s + w / 2 - 0.08, y0 + 1.07, front + 0.05], BRASS)
}

function addDoor(b: Builders, f: Frame, holes: Hole[], s: number, mount: WallMount, timber: string) {
  const w = 1.2
  const h = 2.62
  const doorH = 2.16
  cutOpening(b, f, holes, s, 0, w, h)
  const room: PaneKind = mount.lit ? 'curtains' : 'dark'
  for (const side of [-1, 1]) b.trim.box(f, [0.09, h, 0.12], [s + side * (w / 2 - 0.045), h / 2, -0.17], timber)
  b.trim.box(f, [w - 0.18, 0.08, 0.13], [s, doorH + 0.04, -0.17], timber)
  addDoorLeaf(b, f, s, w - 0.18, doorH, room, timber, -0.2)
  // 欄間窓
  b.pane.pane(f, [s, (doorH + h) / 2 + 0.04, -0.22], w - 0.18, h - doorH - 0.08, mount.lit ? 'lamp' : 'dark', mount.lit ? 0.75 : 1)
  for (const dx of [-0.17, 0.17]) b.trim.box(f, [0.035, h - doorH - 0.08, 0.05], [s + dx, (doorH + h) / 2 + 0.04, -0.18], timber)

  // 石の枠・ひさし・上がり段
  for (const side of [-1, 1]) {
    b.trim.box(f, [0.2, h, 0.12], [s + side * (w / 2 + 0.1), h / 2, 0.02], STONE)
    b.trim.box(f, [0.26, 0.3, 0.2], [s + side * (w / 2 + 0.1), 0.15, 0.03], STONE_DARK)
    b.trim.box(f, [0.14, 0.24, 0.26], [s + side * (w / 2 + 0.1), h + 0.08, 0.1], STONE_DARK)
  }
  b.trim.box(f, [w + 0.4, 0.2, 0.14], [s, h + 0.1, 0.022], STONE)
  b.trim.box(f, [w + 0.62, 0.1, 0.46], [s, h + 0.25, 0.2], STONE)
  b.trim.box(f, [w + 0.5, 0.06, 0.38], [s, h + 0.33, 0.17], STONE_DARK)
  b.trim.box(f, [w - 0.01, 0.13, 0.32], [s, 0.065, -0.14], STONE)
  b.trim.box(f, [w + 0.5, 0.09, 0.36], [s, 0.045, 0.2], STONE)
}

/** 木造りの店構え。左にドア、右に飾り窓 */
function addShop(b: Builders, f: Frame, holes: Hole[], s: number, mount: WallMount, timber: string, awning: boolean) {
  const w = 2.6
  const h = 2.72
  const n = -0.17
  cutOpening(b, f, holes, s, 0, w, h)
  const doorW = 0.86
  const doorS = s - w / 2 + 0.13 + doorW / 2
  const winS0 = doorS + doorW / 2 + 0.13
  const winS1 = s + w / 2 - 0.13
  const winS = (winS0 + winS1) / 2
  const winW = winS1 - winS0
  for (const post of [s - w / 2 + 0.065, winS0 - 0.065, s + w / 2 - 0.065]) {
    b.trim.box(f, [0.13, h, 0.18], [post, h / 2, n + 0.02], timber)
    b.trim.box(f, [0.17, 0.22, 0.22], [post, 0.11, n + 0.02], timber)
  }
  const shopRoom: PaneKind = mount.lit ? (hash01(`${mount.key}:room`) < 0.5 ? 'shop' : 'cafe') : 'dark'
  addDoorLeaf(b, f, doorS, doorW, 2.2, mount.lit ? 'curtains' : 'dark', timber, n)
  b.trim.box(f, [w - 0.02, 0.1, 0.15], [s, 2.25, n + 0.01], timber)
  b.pane.pane(f, [s, 2.5, n - 0.05], w - 0.1, 0.42, mount.lit ? 'lamp' : 'dark', mount.lit ? 0.7 : 1)
  for (let i = 1; i < 6; i += 1) b.trim.box(f, [0.04, 0.42, 0.06], [s - w / 2 + (w * i) / 6, 2.5, n], timber)
  // 腰板と飾り窓
  b.trim.box(f, [winW, 0.62, 0.1], [winS, 0.31, n], timber)
  for (const side of [-1, 1]) b.trim.box(f, [winW / 2 - 0.14, 0.36, 0.05], [winS + side * (winW / 4), 0.34, n + 0.05], timber)
  b.trim.box(f, [winW + 0.04, 0.07, 0.24], [winS, 0.655, n + 0.02], STONE)
  b.pane.pane(f, [winS, 1.445, -REVEAL + 0.01], winW, 1.51, shopRoom)
  for (const dx of [-winW / 6, winW / 6]) b.trim.box(f, [0.04, 1.51, 0.05], [winS + dx, 1.445, n], timber)
  b.trim.box(f, [w, 0.12, 0.3], [s, 0.06, -0.12], STONE)

  // 看板板と軒。字は入れない（通りの番号標識を目立たせる）
  b.trim.box(f, [w + 0.24, 0.34, 0.12], [s, h + 0.17, 0.04], timber)
  b.trim.box(f, [w + 0.04, 0.2, 0.03], [s, h + 0.17, 0.105], '#231f1d')
  b.trim.box(f, [w + 0.36, 0.08, 0.24], [s, h + 0.38, 0.09], STONE)
  if (awning) {
    const color = pick(AWNINGS, `${mount.key}:awning`)
    b.trim.box(f, [w + 0.1, 0.035, 0.74], [s, h - 0.12, 0.4], color, { tilt: 0.42 })
    const lip = 0.735
    for (let i = 0; i < 9; i += 1) {
      const segment = (w + 0.1) / 9
      b.trim.box(f, [segment - 0.015, 0.13, 0.025], [s - (w + 0.1) / 2 + segment * (i + 0.5), h - 0.31, lip], color)
    }
  }
}

/** 穴を避けて壁の表面を張る */
function addWallSkin(b: Builders, f: Frame, s0: number, s1: number, height: number, color: string, holes: Hole[]) {
  const inside = holes.filter((h) => h.s1 > s0 && h.s0 < s1)
  const sorted = (values: number[]) => [...new Set(values)].sort((a, c) => a - c)
  const cutsS = sorted([s0, s1, ...inside.flatMap((h) => [h.s0, h.s1])])
  const cutsY = sorted([0, 1.1, GROUND_FLOOR - 0.5, GROUND_FLOOR, height - 0.7, height, ...inside.flatMap((h) => [h.y0, h.y1])])
  // 地面ぎわと、帯石・軒の下を少し暗くする
  const shade = (y: number) => {
    if (y < 1.1) return 0.6 + (y / 1.1) * 0.4
    if (y > height - 0.7) return 1 - ((y - height + 0.7) / 0.7) * 0.4
    return y > GROUND_FLOOR - 0.5 && y <= GROUND_FLOOR ? 1 - ((y - GROUND_FLOOR + 0.5) / 0.5) * 0.25 : 1
  }
  for (let i = 1; i < cutsS.length; i += 1) {
    for (let j = 1; j < cutsY.length; j += 1) {
      const s = (cutsS[i - 1] + cutsS[i]) / 2
      const y = (cutsY[j - 1] + cutsY[j]) / 2
      if (inside.some((h) => s > h.s0 && s < h.s1 && y > h.y0 && y < h.y1)) continue
      b.brick.wall(f, cutsS[i - 1], cutsS[i], cutsY[j - 1], cutsY[j], color, shade)
    }
  }
}

/** 長い壁を 2 間ごとの建物に分ける位置。街灯と番号標識は避ける */
function splitBuildings(strip: WallStrip, centers: number[], lamps: number[], keepOut: Array<[number, number]>) {
  const cuts: number[] = []
  for (let i = 1; i < centers.length; i += 2) {
    if (i + 1 >= centers.length || centers[i + 1] - centers[i] < 3.6) continue
    const middle = (centers[i] + centers[i + 1]) / 2
    const spot = [0, 0.4, -0.4].map((d) => middle + d).find((s) =>
      lamps.every((lamp) => Math.abs(lamp - s) > 0.65) && keepOut.every(([a, z]) => s < a || s > z))
    if (spot !== undefined && spot > 2 && spot < strip.length - 2) cuts.push(spot)
  }
  return cuts
}

function addStrip(b: Builders, strip: WallStrip, mounts: WallMount[], lampMounts: LampMount[]) {
  const onStrip = <T extends { x: number; z: number }>(items: T[]) => items
    .map((item) => ({ item, ...toStrip(strip, item.x, item.z) }))
    .filter(({ s, n }) => Math.abs(n) < 0.2 && s > 0.3 && s < strip.length - 0.3)
  const alongX = Math.abs(Math.cos(strip.yaw)) > 0.5
  const doors = onStrip(mounts).filter(({ item }) => Math.cos(item.yaw - strip.yaw) > 0.9)
  const lamps = onStrip(lampMounts).map(({ s }) => s)
  const bays = strip.upperBays
    .map((at) => (alongX ? toStrip(strip, at, strip.z) : toStrip(strip, strip.x, at)).s)
    .sort((a, c) => a - c)
  const signs: Array<[number, number]> = strip.key === 'aw'
    ? [[toStrip(strip, strip.x, -2.2).s, toStrip(strip, strip.x, -7.6).s]]
    : strip.key === 'bs' ? [[1.3, 4.7]] : []
  const cuts = splitBuildings(strip, bays, lamps, signs)
  const edges = [0, ...cuts, strip.length]
  const holes: Hole[] = []

  for (const { item, s } of doors) {
    const timber = pick(TIMBERS, `${item.key}:timber`)
    const lampGap = Math.min(...lamps.map((lamp) => Math.abs(lamp - s)), 99)
    if (item.kind === 'door') addDoor(b, strip, holes, s, item, timber)
    else if (item.kind === 'shop' && lampGap > 1.6) addShop(b, strip, holes, s, item, timber, lampGap > 1.9)
    else {
      addWindow(b, strip, holes, {
        s, y0: 0.95, w: 1.8, h: 1.5, cols: 3, rows: 2, timber,
        room: item.lit ? pick(LIT_ROOMS, `${item.key}:room`) : 'dark',
      })
    }
    if (item.lit && item.kind !== 'door') {
      const [x, z] = [strip.x + s * Math.cos(strip.yaw) + 0.95 * Math.sin(strip.yaw), strip.z - s * Math.sin(strip.yaw) + 0.95 * Math.cos(strip.yaw)]
      b.glow.ground(x - 1.7, x + 1.7, z - 1.7, z + 1.7, 0.055, true)
    }
  }

  for (let i = 1; i < edges.length; i += 1) {
    const [s0, s1] = [edges[i - 1], edges[i]]
    const key = `${strip.key}:${i}`
    const interior = i > 1 && i < edges.length - 1
    const height = interior ? [7.4, 8.5, 9.3][Math.floor(hash01(`${key}:h`) * 3)] : DEFAULT_HEIGHT
    const brickIndex = Math.floor(hash01(strip.key) * BRICKS.length) + i
    const brick = BRICKS[brickIndex % BRICKS.length]
    const timber = pick(TIMBERS, `${key}:upper`)
    for (const bay of bays.filter((s) => s > s0 && s < s1)) {
      for (const side of [-1, 1]) {
        const s = bay + side * 0.72
        const id = `${key}:${bay.toFixed(1)}:${side}`
        if (s < 0.8 || s > strip.length - 0.8) continue
        const lit = hash01(id) < 0.45
        addWindow(b, strip, holes, {
          s, y0: 4.3, w: 0.88, h: 1.45, cols: 2, rows: 2, timber,
          room: lit ? pick(LIT_ROOMS, `${id}:room`) : 'dark', light: lit ? 0.85 : 1,
        })
        if (height >= DEFAULT_HEIGHT) {
          addWindow(b, strip, holes, {
            s, y0: 6.5, w: 0.88, h: 1.05, cols: 2, rows: 1, timber,
            room: hash01(`${id}:top`) < 0.25 ? 'blind' : 'dark', light: 0.8,
          })
        }
      }
    }
    addWallSkin(b, strip, s0, s1, height, brick, holes)

    // 軒と歯飾り
    const c0 = s0 - (i === 1 && strip.extendStart ? 0.3 : 0)
    const c1 = s1 + (i === edges.length - 1 && strip.extendEnd ? 0.3 : 0)
    b.trim.box(strip, [c1 - c0, 0.16, 0.6], [(c0 + c1) / 2, height + 0.02, 0], STONE)
    b.trim.box(strip, [c1 - c0, 0.12, 0.44], [(c0 + c1) / 2, height - 0.12, 0], STONE_DARK)
    const count = Math.floor((s1 - s0 - 0.5) / 0.42)
    for (let k = 0; k <= count; k += 1) {
      b.trim.box(strip, [0.16, 0.15, 0.17], [s0 + 0.25 + (k * (s1 - s0 - 0.5)) / count, height - 0.25, 0.08], STONE)
    }

    // 隣と高さが違うとき、段差の側面をふさぐ
    for (const [edge, side] of [[s0, 1], [s1, -1]] as const) {
      if (edge > 0 && edge < strip.length) b.brick.box(strip, [0.3, height - 6.5, 3], [edge + side * 0.15, 6.5 + (height - 6.5) / 2, -1.52], brick)
    }
    // 建物の境目の付け柱と雨どい
    if (i < edges.length - 1) {
      b.brick.box(strip, [0.44, 7.0, 0.1], [s1, 3.6, 0.03], brick)
      // 街灯の柱と並ばない側に通す
      const pipe = s1 + (lamps.some((lamp) => lamp > s1 && lamp - s1 < 1.4) ? -0.36 : 0.36)
      b.iron.box(strip, [0.09, 6.9, 0.09], [pipe, 3.6, 0.085], IRON)
      b.iron.box(strip, [0.2, 0.2, 0.16], [pipe, 7.05, 0.09], IRON)
      for (const y of [0.9, 2.6, 4.9, 6.2]) b.iron.box(strip, [0.17, 0.05, 0.13], [pipe, y, 0.075], IRON)
      b.iron.box(strip, [0.1, 0.1, 0.24], [pipe, 0.2, 0.16], IRON)
    }
  }

  // 帯石と腰石。腰石はドアと店の前で切る
  const e0 = strip.extendStart ? 0.09 : 0
  const e1 = strip.extendEnd ? 0.09 : 0
  b.trim.box(strip, [strip.length + e0 + e1, 0.15, 0.14], [(strip.length + e1 - e0) / 2, GROUND_FLOOR, 0.02], STONE)
  b.trim.box(strip, [strip.length + e0 + e1, 0.06, 0.1], [(strip.length + e1 - e0) / 2, GROUND_FLOOR - 0.1, 0.02], STONE_DARK)
  const gaps = holes.filter((h) => h.y0 === 0).sort((a, c) => a.s0 - c.s0)
  let from = -e0
  for (const gap of [...gaps, { s0: strip.length + e1, s1: 0 }]) {
    const to = gap.s0 - (gap.s1 ? 0.2 : 0)
    if (to - from > 0.05) {
      b.trim.box(strip, [to - from, 0.42, 0.1], [(from + to) / 2, 0.21, 0.025], STONE_DARK)
      b.trim.box(strip, [to - from, 0.07, 0.14], [(from + to) / 2, 0.45, 0.02], STONE)
    }
    from = gap.s1 + 0.2
  }

  // 壁ぎわの敷石
  const p0 = strip.insetStart ? PAVEMENT : strip.extendStart ? -PAVEMENT : 0
  const p1 = strip.length - (strip.insetEnd ? PAVEMENT : strip.extendEnd ? -PAVEMENT : 0)
  const slabs = Math.max(1, Math.round((p1 - p0) / 0.9))
  const slab = (p1 - p0) / slabs
  for (let i = 0; i < slabs; i += 1) {
    b.trim.box(strip, [slab - 0.02, 0.08, PAVEMENT - 0.14], [p0 + slab * (i + 0.5), 0, (PAVEMENT - 0.14) / 2], pick(PAVING, `${strip.key}:${i}`))
    b.trim.box(strip, [slab - 0.012, 0.09, 0.12], [p0 + slab * (i + 0.5), 0, PAVEMENT - 0.07], STONE)
  }
}

/** 出隅の角石。長短を交互に積む */
function addQuoins(b: Builders, x: number, z: number, inX: 1 | -1, inZ: 1 | -1) {
  const origin = { x, z, yaw: 0 }
  for (let i = 0; i < 18; i += 1) {
    const y = 0.72 + i * 0.42
    if (Math.abs(y - GROUND_FLOOR) < 0.2 || y > DEFAULT_HEIGHT - 0.4) continue
    const [w, d] = i % 2 ? [0.52, 0.34] : [0.34, 0.52]
    b.trim.box(origin, [w, 0.38, d], [inX * (w / 2 - 0.035), y, inZ * (d / 2 - 0.035)], i % 3 ? STONE : '#a0968a')
  }
}

function addLamp(b: Builders, lamp: LampMount) {
  // 腕木は鉄の角材、灯具は四角いランタン。光源の位置は LAMP_LIGHT と合わせる
  const f = { x: lamp.x, z: lamp.z, yaw: Math.atan2(lamp.nx, lamp.nz) }
  const top = NIGHT_MOOD.lampHeight * 0.96
  b.iron.box(f, [0.24, 0.34, 0.2], [0, 0.2, 0.06], IRON)
  b.iron.box(f, [0.17, 0.12, 0.15], [0, 0.43, 0.06], IRON)
  b.iron.box(f, [0.085, top - 0.3, 0.085], [0, top / 2 + 0.15, 0.06], IRON)
  for (const y of [1.3, 2.9]) b.iron.box(f, [0.13, 0.07, 0.13], [0, y, 0.06], IRON)
  b.iron.box(f, [0.07, 0.07, 0.72], [0, top, 0.36], IRON)
  b.iron.box(f, [0.045, 0.045, 0.62], [0, top - 0.24, 0.27], IRON, { tilt: -0.75 })
  b.iron.box(f, [0.12, 0.12, 0.12], [0, top + 0.03, 0.06], BRASS)
  const { y, n } = LAMP_LIGHT
  b.iron.box(f, [0.04, top - y - 0.1, 0.04], [0, (top + y) / 2 + 0.1, n], IRON)
  b.iron.box(f, [0.36, 0.05, 0.36], [0, y + 0.2, n], IRON)
  b.iron.box(f, [0.24, 0.07, 0.24], [0, y + 0.26, n], IRON)
  b.iron.box(f, [0.3, 0.05, 0.3], [0, y - 0.2, n], IRON)
  for (const sx of [-1, 1]) for (const sn of [-1, 1]) b.iron.box(f, [0.03, 0.36, 0.03], [sx * 0.125, y, n + sn * 0.125], IRON)
  for (let i = 0; i < 4; i += 1) {
    const yaw = (i * Math.PI) / 2
    const side = { x: f.x + n * Math.sin(f.yaw), z: f.z + n * Math.cos(f.yaw), yaw: f.yaw + yaw }
    b.pane.pane(side, [0, y, 0.115], 0.23, 0.35, 'lamp', 1.15)
  }
}

/** 街灯のランタンの中心（柱の根元から） */
export const LAMP_LIGHT = { y: NIGHT_MOOD.lampHeight * 0.82 - 0.22, n: 0.64 } as const

function addCrate(b: Builders, x: number, z: number, yaw: number) {
  const f = { x, z, yaw }
  b.trim.box(f, [0.5, 0.36, 0.4], [0, 0.24, 0], '#4a3220')
  for (const y of [0.11, 0.24, 0.37]) for (const side of [-1, 1]) {
    b.trim.box(f, [0.54, 0.1, 0.03], [0, y, side * 0.21], '#8a6540')
    b.trim.box(f, [0.03, 0.1, 0.42], [side * 0.265, y, 0], '#80603c')
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.trim.box(f, [0.06, 0.4, 0.06], [sx * 0.265, 0.245, sz * 0.215], '#6b4c2e')
  for (const dz of [-0.14, 0, 0.14]) b.trim.box(f, [0.52, 0.03, 0.115], [0, 0.435, dz], '#94704a')
}

function addTrashBag(b: Builders, x: number, z: number, scale: number, color: string) {
  const f = { x, z, yaw: x * 3 }
  const k = scale
  b.trim.box(f, [0.42 * k, 0.26 * k, 0.4 * k], [0, 0.04 + 0.13 * k, 0], color)
  b.trim.box(f, [0.32 * k, 0.14 * k, 0.3 * k], [0.01, 0.04 + 0.32 * k, 0], color)
  b.trim.box(f, [0.1 * k, 0.1 * k, 0.1 * k], [0.01, 0.04 + 0.43 * k, 0], color)
}

/** 室外機。壁に金具で留める */
function addAirConditioner(b: Builders, x: number, y: number, z: number, yaw: number) {
  const f = { x, z, yaw }
  b.trim.box(f, [0.86, 0.56, 0.32], [0, y, 0.24], '#8b8e8c')
  b.iron.box(f, [0.46, 0.46, 0.02], [-0.14, y, 0.405], '#26282b')
  for (let i = -3; i <= 3; i += 1) b.iron.box(f, [0.46, 0.02, 0.02], [-0.14, y + i * 0.065, 0.42], '#a0a3a2')
  b.iron.box(f, [0.18, 0.3, 0.015], [0.28, y, 0.404], '#6d706f')
  for (const side of [-1, 1]) {
    b.iron.box(f, [0.05, 0.05, 0.42], [side * 0.32, y - 0.31, 0.21], IRON)
    b.iron.box(f, [0.05, 0.3, 0.04], [side * 0.32, y - 0.45, 0.02], IRON)
  }
}

function addManhole(b: Builders, x: number, z: number, yaw: number) {
  const f = { x, z, yaw }
  b.iron.box(f, [0.74, 0.03, 0.74], [0, 0, 0], '#4a4b4d')
  for (let i = -2; i <= 2; i += 1) b.iron.box(f, [0.6, 0.012, 0.06], [0, 0.018, i * 0.125], '#5f6062')
}

export function buildStreetGeometry() {
  const b: Builders = {
    brick: new StreetMeshBuilder(STREET_TILE),
    trim: new StreetMeshBuilder(STREET_TILE),
    iron: new StreetMeshBuilder(STREET_TILE),
    pane: new StreetMeshBuilder(),
    ground: new StreetMeshBuilder(STREET_TILE),
    glow: new StreetMeshBuilder(),
  }
  const { halfWidth: hw, corner1Z, corner2X, exitZ, returnEndZ } = EIGHT_STREET
  const mounts = buildStorefrontMounts()
  const lamps = collectLamps()
  for (const strip of buildWallStrips()) addStrip(b, strip, mounts, lamps)
  lamps.forEach((lamp) => addLamp(b, lamp))

  addQuoins(b, hw, corner1Z + hw, 1, 1)
  addQuoins(b, corner2X - hw - 3, corner1Z, 1, -1)
  addQuoins(b, corner2X - hw, corner1Z, -1, -1)

  b.ground.ground(-hw, hw, corner1Z + hw, returnEndZ)
  b.ground.ground(-hw, corner2X + hw, corner1Z - hw, corner1Z + hw)
  b.ground.ground(corner2X - hw, corner2X + hw, exitZ - 12, corner1Z - hw)
  addManhole(b, 0.7, -8.4, 0.1)
  addManhole(b, 14.6, corner1Z - 0.6, 0)

  addTrashBag(b, -hw + 0.4, 0.2, 0.95, '#2b323b')
  addTrashBag(b, -hw + 0.62, 0.58, 0.75, '#3a424c')
  addTrashBag(b, corner2X + hw - 0.75, corner1Z - 18.2, 0.8, '#2b323b')
  addCrate(b, hw - 0.42, -2.2, 0.3)
  addCrate(b, -hw + 0.42, -16.6, -0.25)
  addCrate(b, 10, corner1Z - hw + 0.45, 0.4)
  addCrate(b, corner2X + hw - 0.6, corner1Z - 10, 0.2)
  addCrate(b, corner2X - hw + 0.55, (corner1Z + exitZ) / 2, -0.15)

  addAirConditioner(b, -hw, 4.75, -12.05, Math.PI / 2)
  addAirConditioner(b, 9.9, 4.75, corner1Z + hw, Math.PI)
  addAirConditioner(b, corner2X - hw, 4.75, corner1Z - 5.8, Math.PI / 2)

  return {
    brick: b.brick.build(),
    trim: b.trim.build(),
    iron: b.iron.build(),
    pane: b.pane.build(),
    ground: b.ground.build(),
    glow: b.glow.build(),
  }
}
