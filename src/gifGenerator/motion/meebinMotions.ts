import { keys, TAU } from './curves'
import { reachRightArm, type PoseFn } from './motionPose'

/**
 * GIPHY の Meebits 公式「Meebin」シリーズ風の動き。胸から上の構図・正面向きで見せる前提。
 * 文字（caption）は動きと同じ位相で出し入れする。0 = 頭のうしろに隠れる / 1 = 頭の上に出きる。
 */

/** 腕を胸の前で組む。c = 0 で下ろした腕、1 で組みきり */
function crossArms(p: Parameters<PoseFn>[0], c: number) {
  p.armFwdL = 0.05 + c * 0.6
  p.armFwdR = 0.05 + c * 0.38
  p.armTwistL = p.armTwistR = -c * 1.15
  p.armUpL = p.armUpR = 0.03 - c * 0.02
  p.elbowL = 0.16 + c * 1.5
  p.elbowR = 0.16 + c * 1.45
}

/** 横向きから正面へ振り向き、腕を組んで止まる */
export const yooo: PoseFn = (p, t) => {
  const turn = (x: number) =>
    keys(x, [
      [0, 1],
      [0.05, 1.04],
      [0.34, -0.07],
      [0.43, 0],
      [0.62, 0],
      [0.94, 1],
    ])
  const cross = keys(t, [
    [0.08, 0],
    [0.36, 1.06],
    [0.44, 1],
    [0.62, 1],
    [0.86, 0],
  ])
  p.yaw = turn(t) * 1.35
  p.headY = (turn(t - 0.03) - turn(t)) * 0.5
  p.crouch = 0.05 + keys(t, [[0.1, 0], [0.24, 0.16], [0.4, 0], [0.7, 0], [0.8, 0.1]])
  p.headX = 0.03 + cross * 0.07
  p.headZ = cross * 0.05
  p.chestX = cross * 0.04
  crossArms(p, cross)
}
export const yoooCaption = (t: number) =>
  keys(t, [
    [0.14, 0],
    [0.4, 1.14],
    [0.5, 1],
    [0.6, 1.02],
    [0.8, 0],
  ])

/** 0 = 手を差し出す / 1 = 引き寄せきる。素早く引き寄せ、ゆっくり戻す */
const beckonCurl = (t: number) =>
  keys(t, [
    [0.02, 0],
    [0.34, 1],
    [0.46, 1],
    [0.88, 0],
  ])

/**
 * MEEBIN の手招き: 手を斜め前へ差し出す → ひじから先だけを起こす。
 * 体はほぼ止めたまま、頭が「のぞき込む ↔ 顎を上げる」で大きく動く。
 */
export const beckon: PoseFn = (p, t) => {
  const curl = beckonCurl(t)
  const late = beckonCurl(t - 0.03)
  // 最初の構図は画面の右を向くので、手を出す左側へ体を戻す
  p.yaw = -0.25
  p.crouch = 0.08 + (1 - curl) * 0.05
  p.spineX = -0.05 + curl * 0.05
  p.chestZ = (curl - 0.5) * 0.04
  p.chestY = (curl - 0.5) * 0.06
  p.headX = -0.2 + late * 0.38
  p.headZ = -0.1 + late * 0.12
  // 顔はずっと手を出したほうへ向ける
  p.headY = -0.3 - late * 0.12
  reachRightArm(p, 1.12 - curl * 0.12, 0.08 + curl * 0.28)
  p.elbowR = 0.06 + late * 1.6
  p.armFwdL = 0.02 + curl * 0.06
  p.armTwistL = -0.75
  p.armUpL = 0.12 + curl * 0.1
  p.elbowL = 0.22 + late * 1.25
}
export const beckonCaption = (t: number) => 1.18 - 0.66 * beckonCurl(t - 0.02)

/** 体ごと左右へ大きく揺れ、こぶしを交互に出す */
export const happySway: PoseFn = (p, t) => {
  const s = Math.sin(TAU * t)
  const late = Math.sin(TAU * (t - 0.06))
  const bounce = 0.5 + 0.5 * Math.cos(TAU * 2 * t)
  p.crouch = 0.08 + bounce * 0.16
  p.shift = s * 0.08
  p.hipsZ = s * 0.05
  p.spineZ = -s * 0.1
  p.chestZ = -s * 0.12
  p.chestY = s * 0.12
  p.headZ = -late * 0.13
  p.headX = 0.03 - bounce * 0.06
  p.armFwdL = 0.5 + late * 0.42
  p.armFwdR = 0.5 - late * 0.42
  p.armTwistL = p.armTwistR = -0.25
  p.armUpL = 0.22 + late * 0.14
  p.armUpR = 0.22 - late * 0.14
  p.elbowL = p.elbowR = 1.75
}
export const happyCaption = (t: number) => 1 + 0.09 * Math.cos(TAU * 2 * (t - 0.04))

/** 「いいね」: 手を胸の前へ出し、首をかしげて小さく 2 回うなずく */
export const nice: PoseFn = (p, t) => {
  const up = keys(t, [
    [0.06, 0],
    [0.32, 1.08],
    [0.4, 1],
    [0.66, 1],
    [0.9, 0],
  ])
  const bob = Math.sin(TAU * 4 * (t - 0.36)) * keys(t, [[0.34, 0], [0.42, 1], [0.6, 1], [0.7, 0]])
  p.crouch = 0.05 + up * 0.07 + bob * 0.03
  p.shift = up * 0.03
  p.spineZ = up * 0.05
  p.chestZ = up * 0.05
  p.headZ = keys(t - 0.04, [[0.1, 0], [0.42, 1], [0.62, 1], [0.88, 0]]) * 0.15
  p.headX = 0.02 - up * 0.03 + bob * 0.07
  p.armFwdR = 0.05 + up * 0.75 + bob * 0.07
  p.armTwistR = -up * 0.42
  p.armUpR = 0.03 + up * 0.02
  p.elbowR = 0.16 + up * 1.5
  p.armFwdL = 0.05
  p.armUpL = 0.04
  p.elbowL = 0.2
}
export const niceCaption = (t: number) =>
  keys(t, [
    [0.12, 0],
    [0.36, 0.85],
    [0.48, 1.16],
    [0.62, 1],
    [0.86, 0],
  ])

/** 両腕を抱え込んでから、一気に大きく広げる */
export const openArms: PoseFn = (p, t) => {
  const open = keys(t, [
    [0, 0],
    [0.14, -0.1],
    [0.36, 1.1],
    [0.45, 1],
    [0.7, 1],
    [0.94, 0],
  ])
  const pulse = Math.sin(TAU * 4 * t) * keys(t, [[0.4, 0], [0.48, 1], [0.66, 1], [0.74, 0]])
  const k = Math.max(0, open)
  p.crouch = 0.05 + keys(t, [[0, 0.1], [0.14, 0.32], [0.36, 0], [0.7, 0.03]]) + pulse * 0.03
  p.spineX = -0.14 * (1 - k) + k * 0.05
  p.chestX = -0.08 * (1 - k) + k * 0.06
  p.headX = -0.2 * (1 - k) + k * 0.14
  p.armFwdL = p.armFwdR = 0.7 + open * (Math.PI / 2 - 0.7)
  p.armTwistL = p.armTwistR = -0.75 * (1 - k) - 0.15 * k
  p.armUpL = p.armUpR = 0.05 + open * 1.0 + pulse * 0.07
  p.elbowL = p.elbowR = 1.6 - open * 1.0
}
export const openArmsCaption = (t: number) =>
  keys(t, [
    [0.16, 0],
    [0.38, 1.22],
    [0.47, 1],
    [0.7, 1.03],
    [0.9, 0],
  ])

/** 「ムリ」: 腕を組んだまま首を横に振る */
export const nope: PoseFn = (p, t) => {
  const shake = (x: number) => Math.sin(TAU * 2 * x)
  const lean = Math.sin(TAU * t)
  p.crouch = 0.06
  crossArms(p, 1)
  p.chestY = shake(t - 0.06) * 0.05
  p.chestZ = lean * 0.03
  p.headY = shake(t) * 0.42
  p.headX = -0.06
  p.headZ = shake(t - 0.05) * 0.05
}
export const nopeCaption = (t: number) => 1 + 0.08 * Math.cos(TAU * 4 * t)

/** 「さあ？」: 両手を外へ開いて首をかしげる */
export const shrug: PoseFn = (p, t) => {
  const curve = (x: number) =>
    keys(x, [
      [0.04, 0],
      [0.28, 1.08],
      [0.36, 1],
      [0.62, 1],
      [0.84, 0],
    ])
  const up = curve(t)
  const late = curve(t - 0.05)
  p.crouch = 0.1 - up * 0.06
  p.spineX = up * 0.03
  p.chestX = up * 0.05
  p.headX = -0.02 + late * 0.04
  p.headZ = late * 0.24
  p.headY = -late * 0.1
  p.armFwdL = p.armFwdR = 0.08 + up * 0.3
  p.armTwistL = p.armTwistR = up * 0.65
  p.armUpL = p.armUpR = 0.04 + up * 0.22
  p.elbowL = p.elbowR = 0.18 + up * 1.35
}
export const shrugCaption = (t: number) =>
  keys(t, [
    [0.1, 0],
    [0.34, 1.12],
    [0.44, 1],
    [0.62, 1],
    [0.8, 0],
  ])

/** 画面の外からひょこっと出て、手を振って戻る */
export const peek: PoseFn = (p, t) => {
  const curve = (x: number) =>
    keys(x, [
      [0.02, 0],
      [0.26, 1.06],
      [0.33, 1],
      [0.72, 1],
      [0.96, 0],
    ])
  const enter = curve(t)
  const speed = curve(t) - curve(t - 0.05)
  const wave = keys(t, [[0.22, 0], [0.34, 1], [0.66, 1], [0.8, 0]])
  const swing = Math.sin(TAU * 5 * t)
  p.slide = (1 - enter) * 1.7
  p.crouch = 0.08 + Math.abs(speed) * 0.3
  p.spineZ = enter * 0.09 - speed * 0.25
  p.chestZ = enter * 0.08 + wave * swing * 0.02
  p.headZ = enter * 0.1 + speed * 0.3
  p.headX = 0.05
  p.armFwdR = 0.05 + wave * (Math.PI / 2 - 0.05)
  p.armTwistR = -0.35 * wave
  p.armUpR = 0.05 + wave * (0.98 + swing * 0.12)
  p.elbowR = 0.2 + wave * (0.62 + swing * 0.3)
  p.handR = wave * Math.sin(TAU * (5 * t - 0.12)) * 0.3
  p.armFwdL = 0.08
  p.armUpL = 0.06
  p.elbowL = 0.3
}
export const peekCaption = (t: number) =>
  keys(t, [
    [0.24, 0],
    [0.42, 1.14],
    [0.5, 1],
    [0.66, 1],
    [0.78, 0],
  ])
