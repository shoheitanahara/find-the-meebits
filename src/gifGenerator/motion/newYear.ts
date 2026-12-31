import { arc, keys, TAU, wrap01 } from './curves'
import type { PoseFn } from './motionPose'

/**
 * 年越し: 静かに待つ → しゃがんで溜める → 数字が転がって年が明け、跳んで両手を上げる → 左右に揺れて喜ぶ。
 * 動き・文字・数字・花火（player/newYearStage.ts）は、全部この時間割に合わせる。
 */
export const NEW_YEAR_SECONDS = 4.4

/** GIF の最初のコマは、動かない表示でも新年だと分かるように「おめでとう」の場面から始める */
const FIRST_FRAME = 0.09
export const newYearTime = (t: number) => wrap01(t + FIRST_FRAME)

/** もうすぐ来る（または来たばかりの）年。年の後半からは次の年 */
export function getNewYear(now = new Date()) {
  return now.getFullYear() + (now.getMonth() >= 6 ? 1 : 0)
}

const ease = (from: number, to: number, time: number) => {
  const x = Math.min(1, Math.max(0, (time - from) / (to - from)))
  return x * x * (3 - 2 * x)
}

/** 数字の転がり。0 = 新しい年 / 1 = 古い年 / 2 = 新しい年（いつも同じ向きに転がる） */
export const newYearRoll = (time: number) => ease(0.665, 0.735, time) + ease(0.865, 0.92, time)

/** 年が明けた瞬間に、数字が少しふくらむ */
export const newYearSwell = (time: number) =>
  1 + keys(time, [[0, 0.02], [0.08, 0], [0.88, 0], [0.945, 0.08]])

export const newYearCaption = (t: number) =>
  keys(newYearTime(t), [[0, 1.08], [0.05, 1], [0.6, 1], [0.67, 0], [0.915, 0]])

export const newYear: PoseFn = (p, t) => {
  const time = newYearTime(t)
  const up = keys(time, [[0.04, 1], [0.58, 1], [0.72, 0], [0.84, -0.12], [0.93, 1.06]])
  const raised = Math.max(0, up)
  const party = keys(time, [[0.06, 0], [0.12, 1], [0.56, 1], [0.66, 0]])
  const sway = Math.sin(TAU * 4 * time) * party
  const late = Math.sin(TAU * (4 * time - 0.12)) * party
  const beat = 0.5 - 0.5 * Math.cos(TAU * 8 * time)

  p.hop = arc(time - 0.5, 0.385, 0.505, 0.13)
  p.crouch =
    0.05 +
    keys(time, [[0, 0.03], [0.04, 0.42], [0.1, 0.04], [0.7, 0], [0.8, 0.08], [0.86, 0.55], [0.89, 0]]) +
    party * beat * 0.12
  p.liftL = p.hop * 1.5
  p.liftR = p.hop * 1.2
  p.shift = sway * 0.045
  p.hipsZ = sway * 0.03
  p.spineX = -0.02 - p.crouch * 0.2
  p.chestZ = -sway * 0.06
  p.headX = 0.03 + raised * 0.1 - p.crouch * 0.05
  p.headZ = -late * 0.09
  p.armFwdL = p.armFwdR = 0.05 + raised * 0.23
  p.armUpL = 0.05 + up * 1.75 + late * 0.16
  p.armUpR = 0.05 + up * 1.75 - late * 0.16
  p.elbowL = p.elbowR = 0.2 + raised * 0.15
}
