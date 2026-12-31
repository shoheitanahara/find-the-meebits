/**
 * NPC が、ほかの NPC やプレイヤーと重ならないように歩くための、軽いよけ合い。
 *
 * 当たり判定ではない（プレイヤーの動きは変えず、これまでどおり NPC を通り抜けられる）。
 * プレイヤーの位置は useNpcAvoidPlayer などで PLAYER_AVOID_ID として知らせる。
 * - 前に人がいたら、早めに少しずつ向きを変えてよける
 * - 近づきすぎたら、相手へ向かう分の動きだけを消して、横をすり抜ける
 * - すでに重なっていたら、歩いている側がゆっくり離れる
 * 立ち止まっている人は動かさない（足がすべって見えるため）。よけるのは歩いている人だけ。
 */

type Point = {
  x: number
  z: number
  /** 体の半径。人は PERSON_RADIUS、動物などは実寸 */
  radius: number
  /** 人（プレイヤーを含む）か */
  person: boolean
}

const positions = new Map<string, Point>()

/** プレイヤーを表す ID */
export const PLAYER_AVOID_ID = 'player'

/** これより近づかない距離（中心間, m）。立ち話 1.15・ジョグ 1.0 の間隔より小さくする */
const PERSONAL_DISTANCE = 0.95
/** 人ひとりが占める半径（2 人ぶんで PERSONAL_DISTANCE） */
const PERSON_RADIUS = PERSONAL_DISTANCE / 2
/** この距離から、前にいる人をよけ始める（m） */
const LOOK_AHEAD = 2.6
/** すれ違うときに空けたい横の幅（m） */
const PASSING_WIDTH = 1.15
/** よけるときに向きを変える速さの上限（rad/s） */
const MAX_TURN_RATE = 1.8
/** 重なったとき離れる速さの上限（m/s） */
const MAX_PUSH_SPEED = 0.7

export function reportNpcPosition(id: string, x: number, z: number) {
  const point = positions.get(id)
  if (point) {
    point.x = x
    point.z = z
  } else {
    positions.set(id, { x, z, radius: PERSON_RADIUS, person: true })
  }
}

/**
 * 人以外でよけてほしいもの（動物など）の位置。長い体は、複数の円に分けて別々の ID で知らせる。
 * 消すときは removeNpcPosition を使う。
 */
export function reportAvoidCircle(id: string, x: number, z: number, radius: number) {
  const point = positions.get(id)
  if (point) {
    point.x = x
    point.z = z
  } else {
    positions.set(id, { x, z, radius, person: false })
  }
}

/** いまいる人（プレイヤーを含む）を順に見る */
export function forEachPerson(visit: (x: number, z: number, id: string) => void) {
  for (const [id, point] of positions) {
    if (point.person) visit(point.x, point.z, id)
  }
}

export function removeNpcPosition(id: string) {
  positions.delete(id)
}

/** (x, z) のまわりに、ignoreIds 以外の NPC や動物がいないか */
export function hasNpcSpace(x: number, z: number, ignoreIds: readonly string[], distance = PERSONAL_DISTANCE) {
  for (const [id, point] of positions) {
    if (ignoreIds.includes(id)) continue
    if (Math.hypot(point.x - x, point.z - z) < distance + point.radius - PERSON_RADIUS) return false
  }
  return true
}

export type NpcAvoidStep = {
  /** 実際に進む位置 */
  x: number
  z: number
  /** このフレームで足す向き（rad） */
  turn: number
  /** ほとんど進めなかった */
  blocked: boolean
}

/**
 * 1 歩（stepX, stepZ）を、まわりの NPC をよけた 1 歩に直す。
 * 壁などで歩けないときは null（呼び出し側がこれまでどおり向きを変える）。
 */
export function stepAvoidingNpcs(
  id: string,
  x: number,
  z: number,
  stepX: number,
  stepZ: number,
  dt: number,
  isWalkable: (x: number, z: number) => boolean,
  ignoreId?: string,
): NpcAvoidStep | null {
  const length = Math.hypot(stepX, stepZ)
  if (length < 1e-6) return { x, z, turn: 0, blocked: false }
  const forwardX = stepX / length
  const forwardZ = stepZ / length

  let moveX = stepX
  let moveZ = stepZ
  let pushX = 0
  let pushZ = 0
  let steer = 0

  for (const [otherId, other] of positions) {
    if (otherId === id || otherId === ignoreId) continue
    const dx = other.x - x
    const dz = other.z - z
    if (Math.abs(dx) > LOOK_AHEAD || Math.abs(dz) > LOOK_AHEAD) continue
    const distance = Math.hypot(dx, dz)
    if (distance > LOOK_AHEAD) continue

    /** 人より大きい（小さい）相手には、そのぶん広く（狭く）空ける */
    const extra = other.radius - PERSON_RADIUS
    const passingWidth = PASSING_WIDTH + extra
    const personalDistance = PERSONAL_DISTANCE + extra

    const ahead = dx * forwardX + dz * forwardZ
    // 正 = 相手は「向きを増やす側」にいる
    const lateral = dx * forwardZ - dz * forwardX
    if (ahead > 0 && Math.abs(lateral) < passingWidth) {
      // 真正面のときは必ず同じ側へよける（向かい合った 2 人が逆側に分かれる）
      const side = lateral > -0.02 ? -1 : 1
      steer += side * (1 - Math.abs(lateral) / passingWidth) * (1 - distance / LOOK_AHEAD) * 3
    }

    if (distance < personalDistance) {
      // ぴったり同じ場所なら、自分の後ろへ離れる
      const nx = distance > 1e-4 ? dx / distance : forwardX
      const nz = distance > 1e-4 ? dz / distance : forwardZ
      const toward = moveX * nx + moveZ * nz
      if (toward > 0) {
        moveX -= nx * toward
        moveZ -= nz * toward
      }
      const push = (1 - distance / personalDistance) * MAX_PUSH_SPEED * 2 * dt
      pushX -= nx * push
      pushZ -= nz * push
    }
  }

  const pushLength = Math.hypot(pushX, pushZ)
  const maxPush = MAX_PUSH_SPEED * dt
  if (pushLength > maxPush) {
    pushX *= maxPush / pushLength
    pushZ *= maxPush / pushLength
  }

  const blocked = Math.hypot(moveX, moveZ) < length * 0.25
  // 左右を人にふさがれて進めないときは、迷わず片側へ回る
  const turnRate = blocked ? -MAX_TURN_RATE : Math.max(-1, Math.min(1, steer)) * MAX_TURN_RATE
  const turn = turnRate * dt

  if (isWalkable(x + moveX + pushX, z + moveZ + pushZ)) {
    return { x: x + moveX + pushX, z: z + moveZ + pushZ, turn, blocked }
  }
  // 壁ぎわで壁へ押されているだけなら、離れる動きをやめて進む
  if (isWalkable(x + moveX, z + moveZ)) {
    return { x: x + moveX, z: z + moveZ, turn, blocked }
  }
  // 行く手をふさいでいるのが壁ではなく人なら、その場でゆっくり向きを変える（くるくる回らないように）
  if (isWalkable(x + stepX, z + stepZ)) {
    return { x, z, turn: -MAX_TURN_RATE * dt, blocked: true }
  }
  return null
}
