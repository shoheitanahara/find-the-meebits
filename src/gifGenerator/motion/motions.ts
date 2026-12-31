import type { CaptionPosition, CaptionStyle } from '../caption/drawCaption'
import { GIF_GENERATOR } from '../config'
import type { VRM } from '@pixiv/three-vrm'
import { applyVRMLocomotion } from '../../avatar/VRMLocomotion'
import { applyClubMove, CLUB_MOVE_LOOP_SECONDS, type ClubMoveId } from '../../hiphopClub/show/clubDance'
import { PHOTO_STUDIO, type PhotoStudioBackgroundId } from '../../photoStudio/config'
import { resetCustomPoseBones } from '../../photoStudio/customPose/customPoseModel'
import { arc, keys, TAU, wrap01 } from './curves'
import {
  beckon,
  beckonCaption,
  happyCaption,
  happySway,
  nice,
  niceCaption,
  nope,
  nopeCaption,
  openArms,
  openArmsCaption,
  peek,
  peekCaption,
  shrug,
  shrugCaption,
  yooo,
  yoooCaption,
} from './meebinMotions'
import { NEW_YEAR_SECONDS, newYear, newYearCaption } from './newYear'
import { applyMotionPose, createMotionPose, type MotionBody, type PoseFn } from './motionPose'

/**
 * GIF の動き。どれも「位相 t（0..1）→ 姿勢」だけの関数で、前のフレームに依存しない。
 * だからプレビューと書き出しが一致し、最後のフレームが必ず最初につながる。
 *
 * 作るときの約束:
 * - 溜め（しゃがむ・引く）→ 動作 → 余韻（行き過ぎ・沈み込み）の 3 段にする
 * - 頭・ひじ・手首は体より少し遅らせる（t - 0.03 など）
 */

/** 立ち: ゆっくりした呼吸と重心移動、見回し */
const idle: PoseFn = (p, t) => {
  const breath = -Math.cos(TAU * t)
  const sway = Math.sin(TAU * t)
  p.crouch = 0.05 - breath * 0.012
  p.shift = sway * 0.022
  p.hipsZ = sway * 0.025
  p.spineX = breath * 0.012
  p.chestX = breath * 0.022
  p.chestZ = -sway * 0.012
  p.headX = Math.sin(TAU * (2 * t - 0.1)) * 0.02
  p.headY = Math.sin(TAU * (t - 0.12)) * 0.12
  p.headZ = -sway * 0.02
  p.armUpL = p.armUpR = 0.02 + breath * 0.025
  p.armFwdL = 0.04 + Math.sin(TAU * (t - 0.08)) * 0.035
  p.armFwdR = 0.04 - Math.sin(TAU * (t - 0.08)) * 0.035
  p.elbowL = p.elbowR = 0.16 + breath * 0.02
}

/** 手を振る: ひじから先を振り、手首が遅れてついてくる。体も軽く乗る */
const wave: PoseFn = (p, t) => {
  const swing = Math.sin(TAU * 2 * t)
  const late = Math.sin(TAU * (2 * t - 0.12))
  const sway = Math.sin(TAU * t)
  p.crouch = 0.08 + 0.05 * (0.5 - 0.5 * Math.cos(TAU * 2 * t))
  p.shift = 0.02 + sway * 0.03
  p.hipsZ = sway * 0.03
  p.chestZ = -0.03 - sway * 0.035
  p.chestY = swing * 0.03
  p.headX = 0.05
  p.headY = 0.1
  p.headZ = -0.06 + sway * 0.06
  // 腕の形はパークと Photo Booth の Wave と同じ
  p.armFwdR = Math.PI / 2
  p.armTwistR = -0.35
  p.armUpR = 1.0 + swing * 0.12
  p.elbowR = 0.8 + swing * 0.3
  p.handR = late * 0.3
  p.armFwdL = 0.05 - sway * 0.06
  p.armUpL = 0.04
  p.elbowL = 0.25
}

/** 喜ぶ: 両手を上げて 2 回跳ねる。跳ぶたびに左右へ傾く */
const cheer: PoseFn = (p, t) => {
  const b = wrap01(t * 2)
  const side = Math.sin(TAU * t)
  p.hop = arc(b, 0.24, 0.76, 0.15)
  p.crouch = keys(b, [
    [0, 0.5],
    [0.24, 0],
    [0.5, 0.05],
    [0.76, 0.02],
  ])
  const pump = keys(b - 0.05, [
    [0, 0],
    [0.42, 1],
    [0.7, 0.7],
  ])
  p.liftL = p.liftR = Math.max(0, p.hop) * 1.6
  p.spineX = -0.03 - p.crouch * 0.16
  p.chestZ = side * 0.07
  p.spineZ = side * 0.04
  p.headX = 0.02 + pump * 0.12
  p.headZ = -side * 0.08
  p.armFwdL = p.armFwdR = 0.28
  p.armUpL = 1.35 + pump * 0.6 - side * 0.12
  p.armUpR = 1.35 + pump * 0.6 + side * 0.12
  p.elbowL = p.elbowR = 0.95 - pump * 0.7
}

/** ガッツポーズ: 構えて溜め → 一気に引き下ろす → 余韻 */
const fistPump: PoseFn = (p, t) => {
  const pull = keys(t, [
    [0, 0],
    [0.2, -0.12],
    [0.34, 1.06],
    [0.42, 0.94],
    [0.68, 1],
    [0.95, 0],
  ])
  const late = keys(t - 0.035, [
    [0, 0],
    [0.2, -0.12],
    [0.34, 1.1],
    [0.42, 0.94],
    [0.68, 1],
    [0.95, 0],
  ])
  const shake = Math.sin(TAU * 7 * t) * keys(t, [[0.36, 0], [0.44, 1], [0.66, 0]])
  p.crouch = 0.05 + Math.max(0, pull) * 0.42
  p.spineX = 0.05 - pull * 0.17
  p.chestX = 0.03 - pull * 0.1 + shake * 0.012
  p.headX = 0.12 - late * 0.26
  p.headZ = shake * 0.015
  p.armFwdL = p.armFwdR = 1.5 - pull * 1.25 + shake * 0.03
  p.armUpL = p.armUpR = 0.02 + pull * 0.16
  p.elbowL = p.elbowR = 1.25 + late * 0.6
}

/** うなずく: 大きく 1 回、小さく 1 回。胸が少し遅れて動く */
const nod: PoseFn = (p, t) => {
  const curve = (x: number) =>
    keys(x, [
      [0, 0],
      [0.1, 0.12],
      [0.25, -1],
      [0.4, 0.05],
      [0.54, -0.6],
      [0.72, 0],
    ])
  const head = curve(t)
  const body = curve(t - 0.04)
  p.crouch = 0.05 - body * 0.08
  p.spineX = body * 0.03
  p.chestX = body * 0.05
  p.headX = head * 0.34
  p.armFwdL = p.armFwdR = 0.05 - body * 0.05
  p.elbowL = p.elbowR = 0.18 - body * 0.08
  p.armUpL = p.armUpR = 0.03
}

/** 首を横に振る: 胸は逆へ少しだけ残る */
const shakeHead: PoseFn = (p, t) => {
  const curve = (x: number) =>
    keys(x, [
      [0, 0],
      [0.14, 1],
      [0.32, -1],
      [0.5, 0.8],
      [0.66, -0.45],
      [0.82, 0],
    ])
  p.crouch = 0.06
  p.headY = curve(t) * 0.5
  p.headX = -0.07
  p.chestY = curve(t - 0.05) * 0.07
  p.shift = curve(t - 0.07) * 0.015
  p.armFwdL = 0.05 + curve(t - 0.09) * 0.05
  p.armFwdR = 0.05 - curve(t - 0.09) * 0.05
  p.armUpL = p.armUpR = 0.03
  p.elbowL = p.elbowR = 0.18
}

/** おじぎ: 腰から倒れ、頭が遅れて下がり、起きるときは最後に上がる */
const bow: PoseFn = (p, t) => {
  const curve = (x: number) =>
    keys(x, [
      [0, 0],
      [0.08, 0],
      [0.34, 1],
      [0.52, 1],
      [0.82, 0],
    ])
  const lean = curve(t)
  const late = curve(t - 0.05)
  p.crouch = 0.04 + lean * 0.06
  p.hipsX = -lean * 0.42
  p.spineX = -lean * 0.24
  p.chestX = -lean * 0.14
  p.headX = -late * 0.22
  // 腕は体の横に沿わせたまま、少しだけ前へ垂れる
  p.armFwdL = p.armFwdR = 0.03 + late * 0.3
  p.armUpL = p.armUpR = -0.08
  p.elbowL = p.elbowR = 0.12
}

/** 指差し: 腕を引いて → 突き出す（少し行き過ぎて戻る）→ 止める */
const point: PoseFn = (p, t) => {
  const out = keys(t, [
    [0, 0],
    [0.14, -0.18],
    [0.28, 1.07],
    [0.36, 0.97],
    [0.44, 1],
    [0.7, 1],
    [0.94, 0],
  ])
  const late = keys(t - 0.04, [
    [0, 0],
    [0.14, -0.1],
    [0.3, 1.05],
    [0.44, 1],
    [0.7, 1],
    [0.94, 0],
  ])
  p.crouch = 0.06 + Math.max(0, out) * 0.1
  p.shift = 0.03 * out
  p.spineY = out * 0.08
  p.chestY = out * 0.13
  p.spineX = -out * 0.04
  p.headX = late * 0.05
  p.headY = -out * 0.12
  p.headZ = -late * 0.07
  p.armFwdR = 0.15 + out * 1.42
  p.armUpR = 0.04 - Math.max(0, out) * 0.22
  p.elbowR = Math.max(0, 1.1 * (1 - out))
  p.armFwdL = 0.05 - out * 0.12
  p.armUpL = 0.05
  p.elbowL = 0.2 + late * 0.2
}

/** 笑う: 肩を揺らし、のけぞり気味に 4 回 */
const laugh: PoseFn = (p, t) => {
  const beat = 0.5 - 0.5 * Math.cos(TAU * 4 * t)
  const late = 0.5 - 0.5 * Math.cos(TAU * (4 * t - 0.15))
  const sway = Math.sin(TAU * t)
  p.crouch = 0.12 + beat * 0.09
  p.shift = sway * 0.02
  p.spineX = 0.04 - beat * 0.05
  p.chestX = 0.05 - beat * 0.07
  p.chestZ = sway * 0.05
  p.headX = 0.16 + late * 0.1
  p.headZ = sway * 0.09
  // 両手をお腹の前に
  p.armFwdL = p.armFwdR = 0.32 + late * 0.05
  p.armUpL = p.armUpR = -0.02 + beat * 0.06
  p.elbowL = p.elbowR = 1.55 + late * 0.12
}

/** GM: マグを持ち上げて一口 → 戻して一息 */
const gm: PoseFn = (p, t) => {
  const sip = gmSip(t)
  const breath = -Math.cos(TAU * 2 * t)
  p.crouch = 0.05 - breath * 0.01
  p.shift = Math.sin(TAU * t) * 0.012
  p.chestX = breath * 0.018 + sip * 0.03
  p.headX = 0.02 + keys(t - 0.04, GM_SIP_KEYS) * 0.12
  p.headY = 0.06
  // 腕の形は Photo Booth の GM と同じ（ひじを曲げてマグを胸の前に）。ひじの開きと口へ運ぶ腕は player/gmSip.ts が決める
  p.armFwdR = 0.3
  p.armUpR = -0.21
  p.elbowR = 2.1
  p.armFwdL = 0.05
  p.armUpL = -0.1 + breath * 0.02
  p.elbowL = 0.15
}
const GM_SIP_KEYS = [
  [0, 0],
  [0.12, 0],
  [0.34, 1],
  [0.54, 1],
  [0.78, 0],
] as const
export function gmSip(t: number) {
  return keys(t, GM_SIP_KEYS)
}

/** ジャンプ: 溜め → 踏み切り → 滞空（パークのジャンプと同じ形）→ 着地で沈む → 戻る */
const JUMP = { takeoff: 0.32, land: 0.68 } as const
const jump: PoseFn = (p, t) => {
  const air = keys(t, [
    [0.3, 0],
    [0.46, 1],
    [0.56, 1],
    [0.69, 0],
  ])
  p.hop = arc(t, JUMP.takeoff, JUMP.land, 0.36)
  p.crouch = keys(t, [
    [0, 0.05],
    [0.2, 0.72],
    [JUMP.takeoff, 0],
    [JUMP.land, 0.04],
    [0.77, 0.66],
    [0.94, 0.05],
  ])
  p.liftL = air * 0.98
  p.liftR = air * 0.9
  const lean = air * 0.24
  p.hipsX = -lean * 0.7
  p.spineX = -lean - p.crouch * 0.26
  p.chestX = -lean * 0.55 - p.crouch * 0.1
  p.headX = p.crouch * 0.22 - air * 0.02
  // 溜めで後ろへ引き、踏み切りで前上へ振り上げる
  const swing = keys(t - 0.01, [
    [0, 0.05],
    [0.2, -0.75],
    [0.42, 0.55],
    [0.6, 0.4],
    [0.78, -0.2],
    [0.94, 0.05],
  ])
  p.armFwdL = p.armFwdR = swing
  p.armUpL = p.armUpR = 0.05 + air * 0.5 + p.crouch * 0.16
  p.elbowL = p.elbowR = 0.2 + p.crouch * 0.4
}

/** バク宙: 深く溜めて踏み切り、抱え込んで 1 回転、着地で受け止める */
const FLIP = { takeoff: 0.3, land: 0.72 } as const
const backflip: PoseFn = (p, t) => {
  const u = Math.min(1, Math.max(0, (t - FLIP.takeoff) / (FLIP.land - FLIP.takeoff)))
  // 空中の回転は、出だしと着地の直前だけ少しゆっくり
  const turn = u + (0.55 * Math.sin(TAU * (u - 0.5))) / TAU
  p.hop = arc(t, FLIP.takeoff, FLIP.land, 0.72)
  p.flip = -TAU * turn
  const tuck = keys(t, [
    [0.32, 0],
    [0.46, 1],
    [0.56, 1],
    [0.69, 0],
  ])
  p.crouch = keys(t, [
    [0, 0.05],
    [0.19, 0.85],
    [FLIP.takeoff, 0],
    [FLIP.land, 0.06],
    [0.81, 0.78],
    [0.96, 0.05],
  ])
  p.liftL = p.liftR = tuck * 1.35
  p.spineX = -p.crouch * 0.3 - tuck * 0.3
  p.chestX = -p.crouch * 0.12 - tuck * 0.15
  p.headX = p.crouch * 0.25 + keys(t, [[0.24, 0], [0.34, 0.25], [0.48, -0.1], [0.62, 0]])
  p.armFwdL = p.armFwdR = keys(t, [
    [0, 0.05],
    [0.19, -0.85],
    [0.33, 2.4],
    [0.5, 0.9],
    [0.7, 0.9],
    [0.84, 0.35],
    [0.96, 0.05],
  ])
  p.armUpL = p.armUpR = 0.06 + tuck * 0.05 + p.crouch * 0.18
  p.elbowL = p.elbowR = 0.2 + tuck * 0.9 + p.crouch * 0.3
}

/** 360°: 直立のまま一定の速さで一周（服や髪を見せる用） */
const turntable: PoseFn = (p, t) => {
  p.yaw = -TAU * t
  p.armUpL = p.armUpR = -0.21
}

/** パーク共通の動きは毎回 35% ずつ目標へ寄る作りなので、収束するまで当てる */
const PARK_SETTLE_ITERATIONS = 30

/** 歩く・走る: パークと同じ関数を、ちょうど 1 歩ぶん（左右）でループさせる */
function applyParkWalk(vrm: VRM, t: number, isRunning: boolean) {
  const elapsedTime = (TAU * t) / (isRunning ? 12 : 7)
  for (let i = 0; i < PARK_SETTLE_ITERATIONS; i += 1) {
    applyVRMLocomotion(vrm, { elapsedTime, isMoving: true, isRunning })
  }
}

type MotionDef = {
  id: string
  group: 'season' | 'meebin' | 'daily' | 'action' | 'dance'
  label: { en: string; ja: string }
  /** 等速のときの 1 ループの秒数 */
  seconds: number
  apply: (vrm: VRM, t: number, body: MotionBody) => void
  /**
   * 頭の上の文字の出方。0 = 頭のうしろに隠れる / 1 = 出きる（1 を超えると少し大きい）。
   * 省略すると、ずっと出たまま頭についていく
   */
  caption?: (t: number) => number
  /** 選んだときに入れる文字（Meebin シリーズ） */
  presetCaption: string
  /** この動きを選んだときの文字の出し方。省略すると頭の上（pop） */
  presetCaptionStyle?: CaptionStyle
  /** 平らな文字の位置。省略すると上 */
  presetCaptionPosition?: CaptionPosition
  /** この動きを選んだときの構図。省略すると defaultStage */
  presetStage?: GifStagePreset
  /** この動きを選んだときの背景。省略すると Photo Booth の最初の背景 */
  presetBackground?: PhotoStudioBackgroundId
}

export type GifStagePreset = { zoom: number; height: number; yaw: number }

/** 歩く・走るで共通の見せ方 */
const WALK_PRESET = {
  presetCaptionStyle: 'pixel',
  presetCaptionPosition: 'bottom',
  presetStage: GIF_GENERATOR.walkStage,
} as const

/** 1 ループに n 回、文字が軽くはずむ */
const pulse = (n: number) => (t: number) => 1 + 0.08 * Math.cos(TAU * n * t)
/** from で飛び出し始め、to で引っ込み終わる */
const popBetween = (from: number, to: number) => (t: number) =>
  keys(t, [
    [from, 0],
    [from + 0.14, 1.15],
    [from + 0.22, 1],
    [to - 0.16, 1],
    [to, 0],
  ])

const pose = createMotionPose()
const restPose = createMotionPose()

function fromPose(fn: PoseFn): MotionDef['apply'] {
  return (vrm, t, body) => {
    Object.assign(pose, restPose)
    fn(pose, t)
    applyMotionPose(vrm, pose, body)
  }
}

const dance = (id: ClubMoveId): Pick<MotionDef, 'group' | 'presetCaptionStyle' | 'seconds' | 'apply' | 'caption'> => ({
  group: 'dance',
  presetCaptionStyle: 'backdrop',
  caption: pulse(2),
  seconds: CLUB_MOVE_LOOP_SECONDS,
  apply: (vrm, t, body) => {
    applyClubMove(vrm, id, t, body)
    // クラブと同じく、体の右が画面では -X
    body.x = -body.x
  },
})

export const GIF_MOTIONS = [
  {
    id: 'beckon',
    group: 'meebin',
    label: { en: 'Meebin', ja: 'Meebin' },
    seconds: 0.75,
    apply: fromPose(beckon),
    caption: beckonCaption,
    presetCaption: 'MEEBIN',
  },
  {
    id: 'yooo',
    group: 'meebin',
    label: { en: 'Yooo', ja: '振り向き腕組み' },
    seconds: 1.7,
    apply: fromPose(yooo),
    caption: yoooCaption,
    presetCaption: 'YOOO!',
  },
  {
    id: 'happySway',
    group: 'meebin',
    label: { en: 'Happy', ja: 'ゆらゆら' },
    seconds: 1.2,
    apply: fromPose(happySway),
    caption: happyCaption,
    presetCaption: 'Happy',
  },
  {
    id: 'nice',
    group: 'meebin',
    label: { en: 'Nice', ja: 'いいね' },
    seconds: 1.7,
    apply: fromPose(nice),
    caption: niceCaption,
    presetCaption: 'NICE',
  },
  {
    id: 'openArms',
    group: 'meebin',
    label: { en: 'Open arms', ja: '両手を広げる' },
    seconds: 1.8,
    apply: fromPose(openArms),
    caption: openArmsCaption,
    presetCaption: "LET'S GO",
  },
  {
    id: 'nope',
    group: 'meebin',
    label: { en: 'Nope', ja: 'ムリ' },
    seconds: 1.3,
    apply: fromPose(nope),
    caption: nopeCaption,
    presetCaption: 'NOPE',
  },
  {
    id: 'shrug',
    group: 'meebin',
    label: { en: 'Shrug', ja: 'さあ？' },
    seconds: 1.8,
    apply: fromPose(shrug),
    caption: shrugCaption,
    presetCaption: 'IDK',
  },
  {
    id: 'peek',
    group: 'meebin',
    label: { en: 'Welcome', ja: 'Welcome' },
    seconds: 2.4,
    apply: fromPose(peek),
    caption: peekCaption,
    presetCaption: 'WELCOME',
    presetCaptionStyle: 'backdrop',
  },
  {
    id: 'newYear',
    group: 'season',
    label: { en: 'Happy New Year', ja: 'Happy New Year' },
    seconds: NEW_YEAR_SECONDS,
    apply: fromPose(newYear),
    caption: newYearCaption,
    presetCaption: 'HAPPY NEW YEAR',
    presetCaptionStyle: 'backdrop',
    presetStage: GIF_GENERATOR.newYearStage,
    presetBackground: 'navy',
  },
  { id: 'wave', group: 'daily', label: { en: 'Wave', ja: '手を振る' }, presetCaption: 'HI!', seconds: 1.4, apply: fromPose(wave), caption: pulse(2) },
  { id: 'gm', group: 'daily', label: { en: 'GM', ja: 'GM' }, presetCaption: 'GM', presetCaptionStyle: 'backdrop', seconds: 3.2, apply: fromPose(gm) },
  { id: 'idle', group: 'daily', label: { en: 'Idle', ja: '立ち' }, presetCaption: 'HMM...', seconds: 4, apply: fromPose(idle) },
  { id: 'nod', group: 'daily', label: { en: 'Yes', ja: 'うなずく' }, presetCaption: 'YES', presetCaptionStyle: 'backdrop', seconds: 1.6, apply: fromPose(nod), caption: pulse(1) },
  { id: 'shakeHead', group: 'daily', label: { en: 'No', ja: '首を振る' }, presetCaption: 'NO', presetCaptionStyle: 'backdrop', seconds: 1.7, apply: fromPose(shakeHead), caption: pulse(1) },
  { id: 'bow', group: 'daily', label: { en: 'Bow', ja: 'おじぎ' }, presetCaption: 'THANKS', presetCaptionStyle: 'backdrop', seconds: 2.6, apply: fromPose(bow), caption: popBetween(0.12, 0.86) },
  { id: 'point', group: 'daily', label: { en: 'Point', ja: '指差し' }, presetCaption: 'YOU!', seconds: 1.8, apply: fromPose(point), caption: popBetween(0.16, 0.92) },
  { id: 'laugh', group: 'daily', label: { en: 'Laugh', ja: '笑う' }, presetCaption: 'LOL', seconds: 1.5, apply: fromPose(laugh), caption: pulse(4) },
  {
    id: 'walk',
    group: 'action',
    label: { en: 'Walk', ja: '歩く' },
    presetCaption: 'ON MY WAY',
    ...WALK_PRESET,
    seconds: TAU / 7,
    apply: (vrm, t) => applyParkWalk(vrm, t, false),
  },
  {
    id: 'run',
    group: 'action',
    label: { en: 'Run', ja: '走る' },
    presetCaption: 'HURRY!',
    ...WALK_PRESET,
    seconds: TAU / 12,
    apply: (vrm, t) => applyParkWalk(vrm, t, true),
  },
  { id: 'jump', group: 'action', label: { en: 'Jump', ja: 'ジャンプ' }, presetCaption: 'LFG', presetCaptionStyle: 'backdrop', seconds: 1.3, apply: fromPose(jump), caption: popBetween(0.34, 0.98) },
  { id: 'cheer', group: 'action', label: { en: 'Cheer', ja: '喜ぶ' }, presetCaption: 'YAY!', seconds: 1.2, apply: fromPose(cheer), caption: pulse(2) },
  { id: 'fistPump', group: 'action', label: { en: 'Yes!!', ja: 'ガッツポーズ' }, presetCaption: 'YES!!', seconds: 1.7, apply: fromPose(fistPump), caption: popBetween(0.22, 0.94) },
  { id: 'backflip', group: 'action', label: { en: 'Backflip', ja: 'バク宙' }, presetCaption: 'WOW', presetCaptionStyle: 'backdrop', seconds: 1.7, apply: fromPose(backflip), caption: popBetween(0.68, 1.12) },
  { id: 'turntable', group: 'action', label: { en: '360°', ja: '360°' }, presetCaption: 'MEEBITS', presetCaptionStyle: 'backdrop', seconds: 3.6, apply: fromPose(turntable) },
  { id: 'groove', label: { en: 'Groove', ja: 'グルーヴ' }, presetCaption: 'VIBES', ...dance('groove') },
  { id: 'twoStep', label: { en: 'Two Step', ja: 'ツーステップ' }, presetCaption: 'FRIDAY!', ...dance('twoStep') },
  { id: 'handUp', label: { en: 'Hand Up', ja: 'ハンズアップ' }, presetCaption: 'HANDS UP', ...dance('handUp') },
  { id: 'kneeUp', label: { en: 'Knee Up', ja: 'ニーアップ' }, presetCaption: 'HYPE', ...dance('kneeUp') },
  { id: 'armCircle', label: { en: 'Arm Circle', ja: 'アームサークル' }, presetCaption: 'WOOO!', ...dance('armCircle') },
  { id: 'shoulderRock', label: { en: 'Shoulder Rock', ja: 'ショルダーロック' }, presetCaption: 'SMOOTH', ...dance('shoulderRock') },
] as const satisfies readonly MotionDef[]

export type GifMotionId = (typeof GIF_MOTIONS)[number]['id']

export function getMotion(id: GifMotionId): MotionDef {
  return GIF_MOTIONS.find((motion) => motion.id === id) ?? GIF_MOTIONS[0]
}

export function applyMotion(vrm: VRM, id: GifMotionId, t: number, body: MotionBody) {
  body.x = body.y = body.yaw = body.flip = body.slide = 0
  // 前の動きの向きが残らないよう、毎回まっさらから当てる
  resetCustomPoseBones(vrm)
  getMotion(id).apply(vrm, wrap01(t), body)
}

/** この動きを選んだときの、文字と構図の最初の値 */
export function getMotionPreset(id: GifMotionId) {
  const motion = getMotion(id)
  return {
    caption: motion.presetCaption,
    captionStyle: motion.presetCaptionStyle ?? 'pop',
    captionPosition: motion.presetCaptionPosition ?? 'top',
    stage: motion.presetStage ?? GIF_GENERATOR.defaultStage,
    background: motion.presetBackground ?? PHOTO_STUDIO.backgrounds[0].id,
  }
}

/** 文字の大きさの倍率（0 = 隠れている） */
export function getCaptionScale(id: GifMotionId, t: number) {
  return Math.max(0, getMotion(id).caption?.(wrap01(t)) ?? 1)
}
