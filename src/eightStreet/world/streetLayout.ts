/** 8th Street の壁・街灯・店先の配置（見た目だけ。当たり判定は config.ts の clampToAlley） */
import { EIGHT_STREET, NIGHT_MOOD } from '../config'

export type FacadeKind = 'door' | 'window' | 'shop'

/** Stable pseudo-random from a string key (no Math.random flicker on remount). */
export function hash01(key: string) {
  let h = 2166136261
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967295
}

export type WallMount = {
  key: string
  x: number
  z: number
  yaw: number
  kind: FacadeKind
  lit: boolean
}

function sampleCenters(from: number, to: number, spacing: number, skip?: (t: number) => boolean) {
  const lo = Math.min(from, to)
  const hi = Math.max(from, to)
  const out: number[] = []
  for (let t = lo + spacing * 0.55; t < hi - spacing * 0.4; t += spacing) {
    if (skip?.(t)) continue
    out.push(t)
  }
  return out
}

export type LampMount = { x: number; z: number; /** 通り側を向く法線 */ nx: number; nz: number }

/** 街灯の位置。左右の壁に交互に付ける */
export function collectLamps(): LampMount[] {
  const { halfWidth, returnEndZ, corner1Z, corner2X, exitZ } = EIGHT_STREET
  const spacing = NIGHT_MOOD.lampSpacing
  const wall = halfWidth - NIGHT_MOOD.lampInset
  const lamps: LampMount[] = []

  const along = (from: number, to: number, margin = 2.4) => {
    const lo = Math.min(from, to) + margin
    const hi = Math.max(from, to) - margin
    if (hi <= lo) return [(lo + hi) / 2]
    const points: number[] = []
    for (let t = lo; t <= hi + 0.001; t += spacing) points.push(t)
    return points
  }

  along(returnEndZ, corner1Z + halfWidth + 1).forEach((z, i) => {
    const side = i % 2 === 0 ? -1 : 1
    lamps.push({ x: side * wall, z, nx: -side, nz: 0 })
  })
  along(halfWidth + 1, corner2X - halfWidth - 1, 1.8).forEach((x, i) => {
    const side = i % 2 === 0 ? -1 : 1
    lamps.push({ x, z: corner1Z + side * wall, nx: 0, nz: -side })
  })
  along(corner1Z - halfWidth - 1, exitZ - 8).forEach((z, i) => {
    const side = i % 2 === 0 ? -1 : 1
    lamps.push({ x: corner2X + side * wall, z, nx: -side, nz: 0 })
  })
  return lamps
}

function nearLamp(x: number, z: number, lamps: Array<{ x: number; z: number }>, radius = 1.35) {
  const r2 = radius * radius
  return lamps.some((l) => {
    const dx = l.x - x
    const dz = l.z - z
    return dx * dx + dz * dz < r2
  })
}

/** Transition veils — no storefronts inside the wrap fog banks. */
function nearTransition(x: number, z: number) {
  const hw = EIGHT_STREET.halfWidth
  const returnCenterZ = EIGHT_STREET.returnTransitionZ + 1.2
  // Forward veil sits at −33−1.5 and stretches deep into the exit.
  const forwardCenterZ = EIGHT_STREET.forwardTransitionZ - 1.5 - 3.5
  // Match TransitionVeil length (10 / ~20) with a little padding.
  const returnPad = 5.8
  const forwardPad = 11

  if (Math.abs(x) <= hw + 0.4 && Math.abs(z - returnCenterZ) < returnPad) return true
  if (
    Math.abs(x - EIGHT_STREET.corner2X) <= hw + 0.4 &&
    Math.abs(z - forwardCenterZ) < forwardPad
  ) {
    return true
  }
  return false
}

export function buildStorefrontMounts(): WallMount[] {
  const hw = EIGHT_STREET.halfWidth
  const { returnEndZ, corner1Z, corner2X, exitZ } = EIGHT_STREET
  const face = hw
  const exitEndZ = exitZ - 8
  const kinds: FacadeKind[] = ['shop', 'window', 'door', 'window', 'shop', 'door']
  const lamps = collectLamps()
  const mounts: WallMount[] = []

  const push = (key: string, x: number, z: number, yaw: number, i: number) => {
    if (nearLamp(x, z, lamps)) return
    if (nearTransition(x, z)) return

    const roll = hash01(key)
    let kind = kinds[i % kinds.length]
    // Keep roughly half of door-bearing units (door / shop); rest become windows.
    if ((kind === 'door' || kind === 'shop') && roll < 0.5) {
      kind = 'window'
    }

    mounts.push({
      key,
      x,
      z,
      yaw,
      kind,
      lit: i % 5 !== 2,
    })
  }

  // Leg A — skip street-sign / rules board zone on the west wall (~z -7…-2).
  sampleCenters(corner1Z + hw + 1.5, returnEndZ - 1.2, 4.6, (z) => z > -8.2 && z < -1.6).forEach(
    (z, i) => push(`aw-${i}`, -face, z, Math.PI / 2, i),
  )
  sampleCenters(corner1Z + hw + 1.5, returnEndZ - 1.2, 4.8).forEach((z, i) =>
    push(`ae-${i}`, face, z, -Math.PI / 2, i + 1),
  )

  // Leg B
  sampleCenters(hw + 2, corner2X - hw - 2, 4.7).forEach((x, i) => {
    push(`bs-${i}`, x, corner1Z - face, 0, i + 2)
    push(`bn-${i}`, x, corner1Z + face, Math.PI, i + 3)
  })

  // Leg C
  sampleCenters(exitEndZ + 1.5, corner1Z - hw - 1.5, 4.8).forEach((z, i) => {
    push(`cw-${i}`, corner2X - face, z, Math.PI / 2, i)
    push(`ce-${i}`, corner2X + face, z, -Math.PI / 2, i + 2)
  })

  // 曲がり角の突き当たりと、最後の通りの手前（霧の前）が無地の壁にならないように足す
  const extra = (key: string, x: number, z: number, yaw: number, kind: FacadeKind) =>
    mounts.push({ key, x, z, yaw, kind, lit: true })
  extra('corner-a', -face, corner1Z, Math.PI / 2, 'window')
  extra('corner-c', corner2X + face, corner1Z, -Math.PI / 2, 'shop')
  extra('exit-e', corner2X + face, corner1Z - 4.7, -Math.PI / 2, 'window')
  extra('exit-w', corner2X - face, corner1Z - 3.4, Math.PI / 2, 'door')

  ensureSpawnDoors(mounts, hw)
  return mounts
}

/**
 * Spawn faces −Z: left wall = −X, right wall = +X.
 * Exactly one door per side on the first stretch of Leg A.
 */
function ensureSpawnDoors(mounts: WallMount[], hw: number) {
  const face = hw
  const lamps = collectLamps()

  const placeSideDoor = (side: 'left' | 'right') => {
    const wantX = side === 'left' ? -face : face
    const yaw = side === 'left' ? Math.PI / 2 : -Math.PI / 2
    const inBand = (m: WallMount) =>
      Math.abs(m.x - wantX) < 0.15 && m.z < 0.4 && m.z > -15

    const sideMounts = mounts.filter(inBand)
    const existingDoor = sideMounts.find((m) => m.kind === 'door' || m.kind === 'shop')
    if (existingDoor) {
      // Normalize to a plain door; demote other door-bearing units on this side.
      existingDoor.kind = 'door'
      for (const m of sideMounts) {
        if (m !== existingDoor && (m.kind === 'door' || m.kind === 'shop')) {
          m.kind = 'window'
        }
      }
      return
    }

    // Convert the nearest window (stable pick by hash).
    const windowPick = sideMounts
      .filter((m) => m.kind === 'window')
      .sort((a, b) => hash01(a.key) - hash01(b.key))[0]
    if (windowPick) {
      windowPick.kind = 'door'
      return
    }

    // No facade to convert — plant one door on a free wall spot.
    const zCandidates = side === 'left' ? [-11.2, -14.0, -3.5] : [-3.2, -12.8, -9.5]
    for (const z of zCandidates) {
      if (nearTransition(wantX, z) || nearLamp(wantX, z, lamps)) continue
      if (mounts.some((m) => Math.hypot(m.x - wantX, m.z - z) < 2.2)) continue
      mounts.push({
        key: `spawn-door-${side}`,
        x: wantX,
        z,
        yaw,
        kind: 'door',
        lit: true,
      })
      return
    }
  }

  placeSideDoor('left')
  placeSideDoor('right')
}

/**
 * 通りに面した壁 1 面。s は面に沿った距離で、yaw 回転後の +X 方向。
 * extendStart / extendEnd は、出隅で帯石や歩道を相手の面まで回り込ませる側。
 */
export type WallStrip = {
  key: string
  x: number
  z: number
  yaw: number
  length: number
  extendStart?: boolean
  extendEnd?: boolean
  /** 入隅で、直交する壁の歩道と重ならないように縮める側 */
  insetStart?: boolean
  insetEnd?: boolean
  /** 上階の窓を置く中心（ワールドの x または z） */
  upperBays: number[]
}

export function buildWallStrips(): WallStrip[] {
  const hw = EIGHT_STREET.halfWidth
  const { returnEndZ, corner1Z, corner2X, exitZ } = EIGHT_STREET
  const exitEnd = exitZ - 12
  const west = Math.PI / 2
  const east = -Math.PI / 2
  // 最後の角で Leg B に張り出しているレンガの塊（config.ts の getLastCornerSolids と同じ位置）
  const blockX = corner2X - hw - 3
  return [
    { key: 'aw', x: -hw, z: returnEndZ, yaw: west, length: returnEndZ - corner1Z + hw,
      upperBays: [-25.8, -14.37, -9.77, -5.17, 4.03, 8.63, 13.23] },
    { key: 'ae', x: hw, z: corner1Z + hw, yaw: east, length: returnEndZ - corner1Z - hw,
      upperBays: [-18.86, -14.06, -4.46, 0.34, 5.14, 12.6] },
    { key: 'bn', x: corner2X + hw, z: corner1Z + hw, yaw: Math.PI, length: corner2X, extendEnd: true, insetStart: true,
      upperBays: [7.585, 12.285, 16.985, 21.685, 27.6] },
    { key: 'bs', x: -hw, z: corner1Z - hw, yaw: 0, length: blockX + hw, insetStart: true, insetEnd: true,
      upperBays: [0, 7.585, 12.285, 16.985] },
    { key: 'block-w', x: blockX, z: corner1Z - hw, yaw: east, length: hw, upperBays: [] },
    { key: 'block-n', x: blockX, z: corner1Z, yaw: 0, length: 3, extendStart: true, extendEnd: true,
      upperBays: [blockX + 1.5] },
    { key: 'cw', x: corner2X - hw, z: corner1Z, yaw: west, length: corner1Z - exitEnd,
      upperBays: [-29.4, -34.2, -43.3] },
    { key: 'ce', x: corner2X + hw, z: exitEnd, yaw: east, length: corner1Z + hw - exitEnd,
      upperBays: [-43.3, -35.4, -30.7, -26] },
  ]
}
