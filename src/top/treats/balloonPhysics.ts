import { MathUtils, Quaternion, Vector3 } from 'three'

/**
 * ひもでつないだ風船 1 個の動き。
 *  - 浮力で上へ、空気抵抗で後ろへ。歩くほど後ろへなびき、止まると行き過ぎてからゆっくり戻る
 *  - ひもは張ったときだけ引く（わずかに伸びる）ので、歩みの上下が小さく伝わる
 *  - 頭と体は避けて回り込む
 * 固定の刻みで進めるので、フレームレートが違っても同じ動きになる。
 */
const STEP = 1 / 120
/** 浮力（m/s²）。大きいほど真上へ戻る力が強い */
const LIFT = 9
/** 空気抵抗。速いほど頭打ちになり、走っても寝きらない */
const DRAG = 1.9
const DRAG_SOFTEN = 0.24
/** 手に対する揺れの収まり。急に走り出す・止まるときほど強く効かせ、振り回されないようにする */
const SWING_DAMP = 0.6
const SWING_DAMP_FAST = 1.4
/** ひもの張り（ばねと減衰） */
const STRING_STIFF = 190
const STRING_DAMP = 11
const STRING_MAX_STRETCH = 1.07
/** 何もないときに、手から外側へずれて浮く距離（m） */
const REST_OUT = 0.36
/** 体の中心から外向きにこれより内側へ来たら、やわらかく外へ戻す */
const SOFT_SIDE = 0.45
/** 頭・体を避ける円柱（風船の半径込み） */
const BODY_RADIUS = 0.46
const BODY_TOP = 1.95
/** これ以上動いたら瞬間移動とみなして作り直す */
const TELEPORT = 2.5

const UP = new Vector3(0, 1, 0)
const air = new Vector3()
const force = new Vector3()
const rope = new Vector3()
const hand = new Vector3()
const mid = new Vector3()
const stepV = new Vector3()
const handV = new Vector3()

export type BalloonSim = {
  ready: boolean
  /** 風船の結び目（ワールド） */
  p: Vector3
  v: Vector3
  /** 風船の軸（遅れてひもの向きにそろう） */
  axis: Vector3
  axisV: Vector3
  /** ひもの中ほど（少し遅れて揺れる） */
  slack: Vector3
  slackV: Vector3
  yaw: number
  yawV: number
  prevHand: Vector3
  /** 手の速さ（ならした値。向き直りの一瞬の跳びで風船を弾かない） */
  handV: Vector3
  carry: number
}

export function createBalloonSim(): BalloonSim {
  return {
    ready: false,
    p: new Vector3(),
    v: new Vector3(),
    axis: new Vector3(0, 1, 0),
    axisV: new Vector3(),
    slack: new Vector3(),
    slackV: new Vector3(),
    yaw: 0,
    yawV: 0,
    prevHand: new Vector3(),
    handV: new Vector3(),
    carry: 0,
  }
}

export function stepBalloon(
  s: BalloonSim,
  anchor: Vector3,
  body: Vector3,
  outward: Vector3,
  length: number,
  time: number,
  delta: number,
) {
  const heading = Math.atan2(-outward.z, outward.x)
  if (!s.ready || s.prevHand.distanceTo(anchor) > TELEPORT) {
    s.p.copy(anchor).addScaledVector(outward, REST_OUT)
    s.p.y += Math.sqrt(Math.max(0.01, length * length - REST_OUT * REST_OUT))
    s.v.set(0, 0, 0)
    s.axis.copy(s.p).sub(anchor).normalize()
    s.axisV.set(0, 0, 0)
    s.slack.copy(anchor).lerp(s.p, 0.5)
    s.slackV.set(0, 0, 0)
    s.yaw = heading
    s.yawV = 0
    s.prevHand.copy(anchor)
    s.handV.set(0, 0, 0)
    s.carry = 0
    s.ready = true
    return
  }

  s.carry += Math.min(delta, 0.1)
  const steps = Math.floor(s.carry / STEP)
  s.carry -= steps * STEP
  // 外側へ浮かせる力（つり合いの位置が REST_OUT になる）
  const outForce = (LIFT * REST_OUT) / Math.sqrt(Math.max(0.05, length * length - REST_OUT * REST_OUT))

  if (steps > 0) handV.copy(anchor).sub(s.prevHand).multiplyScalar(1 / (steps * STEP))
  for (let i = 1; i <= steps; i += 1) {
    hand.lerpVectors(s.prevHand, anchor, i / steps)
    // そよ風（ゆっくりした 2 つの波）
    air.set(
      Math.sin(time * 0.63) * 0.3 + Math.sin(time * 1.47 + 1.3) * 0.13,
      Math.sin(time * 0.91 + 0.6) * 0.08,
      Math.cos(time * 0.52 + 2.1) * 0.28 + Math.sin(time * 1.71) * 0.11,
    ).sub(s.v)
    force.copy(air).multiplyScalar(DRAG / (1 + air.length() * DRAG_SOFTEN))
    s.handV.addScaledVector(stepV.copy(handV).sub(s.handV), 14 * STEP)
    stepV.copy(s.handV).sub(s.v).clampLength(0, 8)
    force.addScaledVector(stepV, SWING_DAMP + SWING_DAMP_FAST * stepV.length())
    force.y += LIFT
    force.addScaledVector(outward, outForce)

    const side = (s.p.x - body.x) * outward.x + (s.p.z - body.z) * outward.z
    if (side < SOFT_SIDE) force.addScaledVector(outward, (SOFT_SIDE - side) * 9)

    rope.copy(s.p).sub(hand)
    const dist = rope.length() || 1e-4
    rope.multiplyScalar(1 / dist)
    if (dist > length) {
      const pull = (dist - length) * STRING_STIFF + Math.max(0, s.v.dot(rope)) * STRING_DAMP
      force.addScaledVector(rope, -pull)
    }
    s.v.addScaledVector(force, STEP)
    s.p.addScaledVector(s.v, STEP)

    const max = length * STRING_MAX_STRETCH
    rope.copy(s.p).sub(hand)
    const reach = rope.length()
    if (reach > max) {
      rope.multiplyScalar(1 / reach)
      s.p.copy(hand).addScaledVector(rope, max)
      const away = s.v.dot(rope)
      if (away > 0) s.v.addScaledVector(rope, -away)
    }

    // 頭・体には入らず、表面に沿って回り込む
    if (s.p.y < body.y + BODY_TOP) {
      let nx = s.p.x - body.x
      let nz = s.p.z - body.z
      const r = Math.hypot(nx, nz)
      if (r < BODY_RADIUS) {
        if (r < 0.02) {
          nx = outward.x
          nz = outward.z
        } else {
          nx /= r
          nz /= r
        }
        // 1 刻みの戻し量を抑えて、急に飛び出さないようにする
        const push = Math.min(BODY_RADIUS - r, 0.05)
        s.p.x += nx * push
        s.p.z += nz * push
        const into = s.v.x * nx + s.v.z * nz
        if (into < 0) {
          s.v.x -= nx * into
          s.v.z -= nz * into
        }
      }
    }

    // 軸はひもの向きへ、少し揺れながらそろう
    rope.copy(s.p).sub(hand).normalize()
    s.axisV.addScaledVector(stepV.copy(rope).sub(s.axis), 60 * STEP).multiplyScalar(1 - 5 * STEP)
    s.axis.addScaledVector(s.axisV, STEP).normalize()

    // ひもの中ほど: 軽い重みで少し下がり、動きに遅れてついてくる
    mid.copy(hand).lerp(s.p, 0.5)
    mid.y -= 0.03 + Math.max(0, length - reach) * 0.5
    s.slackV.addScaledVector(stepV.copy(mid).sub(s.slack), 170 * STEP)
    // 手と風船の動きには付いていき、ずれだけを揺らす
    s.slackV.addScaledVector(stepV.copy(s.handV).add(s.v).multiplyScalar(0.5).sub(s.slackV), 11 * STEP)
    s.slack.addScaledVector(s.slackV, STEP)

    // ひものねじれ: 体の向きへゆっくり追いつき、少し行き過ぎる
    const diff = MathUtils.euclideanModulo(heading + Math.sin(time * 0.4) * 0.5 - s.yaw + Math.PI, Math.PI * 2) - Math.PI
    s.yawV = (s.yawV + diff * 5 * STEP) * (1 - 1.5 * STEP)
    s.yaw += s.yawV * STEP
  }
  if (steps > 0) s.prevHand.copy(anchor)
}

const spin = new Quaternion()

/** 風船の向き（軸の傾き＋ねじれ） */
export function balloonQuaternion(s: BalloonSim, out: Quaternion) {
  out.setFromUnitVectors(UP, s.axis)
  return out.multiply(spin.setFromAxisAngle(UP, s.yaw))
}
