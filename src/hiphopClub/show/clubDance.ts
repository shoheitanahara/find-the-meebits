/**
 * クラブの踊り（ヒップホップ系の 6 種）。NPC は applyClubDance、プレイヤーは applySoloDance。
 * applyVRMLocomotion（立ち）のあと、vrm.update の前に重ねる。
 *
 * 音は YouTube の埋め込みで波形が取れないため、曲とは同期しない。
 * 代わりに全員が同じ拍に乗るので、フロア全体がそろって揺れて見える。
 *
 * 骨の向き（正規化ボーン）: 右腕 = +X・正面 = -Z。
 * 上体の X は負で前かがみ、ももの X は正で前、右ひじの Y は正（左は負）で前に曲がる。
 */
import type { VRM } from '@pixiv/three-vrm'
import { VRMHumanBoneName } from '@pixiv/three-vrm'
import { MathUtils } from 'three'
import { VRM_WORLD_SCALE } from '../../game/gameConfig'

const BEATS_PER_SECOND = 94 / 60
/** この拍数ごとに次の踊りへ */
const BEATS_PER_MOVE = 8
/** 次の踊りへ移るのにかける拍数 */
const MOVE_BLEND_BEATS = 1

const createPose = () => ({
  /** 両ひざの曲げ（足裏は床についたまま、腰が下がる） */
  crouch: 0,
  /** 片足を持ち上げる量 */
  liftL: 0,
  liftR: 0,
  /** 腰の左右移動（m, +が体の右）。足は床に残る */
  shift: 0,
  hipsZ: 0,
  spineX: 0,
  spineY: 0,
  chestX: 0,
  chestY: 0,
  chestZ: 0,
  headX: 0,
  headY: 0,
  /** 腕（左右とも、前 = 正 / 上がる = 正 / ひじの曲げ = 正） */
  armFwdL: 0,
  armFwdR: 0,
  armUpL: 0,
  armUpR: 0,
  elbowL: 0,
  elbowR: 0,
})
type DancePose = ReturnType<typeof createPose>
const POSE_KEYS = Object.keys(createPose()) as (keyof DancePose)[]

/** b = 拍（小数）。down は拍の頭で 1、alt は 2 拍で左右に 1 往復 */
type Move = (p: DancePose, b: number, down: number, alt: number) => void

/** ひざでリズムを取りながら左右に揺れる */
const groove: Move = (p, _b, down, alt) => {
  p.crouch = 0.12 + down * 0.24
  p.shift = alt * 0.07
  p.hipsZ = alt * 0.05
  p.spineX = -0.05 - down * 0.07
  p.chestZ = -alt * 0.07
  p.headX = -down * 0.14
  p.armFwdL = 0.1 + alt * 0.22
  p.armFwdR = 0.1 - alt * 0.22
  p.armUpL = p.armUpR = 0.12
  p.elbowL = p.elbowR = 0.95 + down * 0.3
}

/** 左右へのステップ。寄せる足を軽く上げ、腕も大きく振る */
const twoStep: Move = (p, _b, down, alt) => {
  p.crouch = 0.12 + down * 0.16
  p.shift = alt * 0.13
  p.liftL = Math.max(0, alt) * 0.4
  p.liftR = Math.max(0, -alt) * 0.4
  p.spineX = -0.06
  p.spineY = alt * 0.16
  p.chestY = alt * 0.12
  p.headY = -alt * 0.18
  p.headX = -down * 0.08
  p.armFwdL = 0.15 + alt * 0.5
  p.armFwdR = 0.15 - alt * 0.5
  p.armUpL = p.armUpR = 0.2
  p.elbowL = p.elbowR = 0.8
}

/** 片手を上げて、拍に合わせて前へ振る */
const handUp: Move = (p, _b, down, alt) => {
  p.crouch = 0.1 + down * 0.28
  p.shift = alt * 0.04
  p.spineX = -0.03 - down * 0.06
  p.chestZ = 0.06
  p.headX = 0.05 - down * 0.12
  p.armUpR = 2.35 - down * 0.2
  p.elbowR = 0.35 + down * 0.6
  p.armFwdL = 0.15
  p.armUpL = 0.15
  p.elbowL = 0.9 + down * 0.3
}

/** その場でひざを交互に上げ、腕を前後に振る */
const kneeUp: Move = (p, _b, down, alt) => {
  p.crouch = 0.1 + down * 0.14
  p.liftL = Math.max(0, alt) * 0.95
  p.liftR = Math.max(0, -alt) * 0.95
  p.shift = alt * 0.05
  p.spineX = -0.1
  p.chestY = alt * 0.14
  p.headX = -down * 0.08
  p.armFwdL = -alt * 0.6
  p.armFwdR = alt * 0.6
  p.armUpL = p.armUpR = 0.15
  p.elbowL = p.elbowR = 1.45
}

/** 両手を前に出して、大きく円を描く */
const armCircle: Move = (p, b, down, alt) => {
  const turn = Math.PI * b
  p.crouch = 0.14 + down * 0.18
  p.shift = Math.cos(turn) * 0.06
  p.spineX = -0.04 + Math.sin(turn) * 0.07
  p.chestY = Math.cos(turn) * 0.24
  p.headY = -Math.cos(turn) * 0.16
  p.headX = -down * 0.07
  p.hipsZ = alt * 0.03
  p.armFwdL = p.armFwdR = 0.7 + Math.sin(turn) * 0.25
  p.armUpL = p.armUpR = 0.12
  p.elbowL = p.elbowR = 1.0 + Math.cos(turn) * 0.3
}

/** 腰を落とし、上体を左右にひねって肩で乗る */
const shoulderRock: Move = (p, _b, down, alt) => {
  p.crouch = 0.3 + down * 0.14
  p.shift = -alt * 0.05
  p.spineX = -0.14
  p.spineY = alt * 0.2
  p.chestY = alt * 0.2
  p.chestX = down * 0.08
  p.chestZ = -alt * 0.1
  p.headY = -alt * 0.3
  p.headX = 0.04 - down * 0.1
  p.armFwdL = 0.1 + alt * 0.12
  p.armFwdR = 0.1 - alt * 0.12
  p.armUpL = p.armUpR = 0.42
  p.elbowL = p.elbowR = 0.7 + down * 0.25
}

const MOVES = { groove, twoStep, handUp, kneeUp, armCircle, shoulderRock }
export type ClubMoveId = keyof typeof MOVES
const ALL_MOVES: readonly Move[] = Object.values(MOVES)
/** ダンスフロアの外では、控えめに体を揺らすだけ */
const CALM_MOVES: readonly Move[] = [groove, shoulderRock, groove, handUp]

function pickMove(moves: readonly Move[], slot: number, seed: number) {
  // 並びを順に進める（同じ踊りが続かない）。歩幅は人ごとに変える
  const length = moves.length
  const stride = length === 6 && Math.floor(seed) % 2 === 0 ? 5 : 1
  return moves[(Math.floor(seed) + slot * stride) % length]
}

const poseA = createPose()
const poseB = createPose()

function sample(move: Move, out: DancePose, b: number) {
  for (const key of POSE_KEYS) out[key] = 0
  move(out, b, 0.5 + 0.5 * Math.cos(Math.PI * 2 * b), Math.sin(Math.PI * b))
}

export type ClubDanceOptions = {
  /** クラブ共通の時計（秒） */
  time: number
  /** 0..1（踊り始め・踊り終わりのなじませ） */
  weight: number
  /** 踊りの順番の種（同じ種なら同じ振り付けになる） */
  seed: number
  /** ダンスフロアの外など、控えめに踊る */
  calm: boolean
  /** 左手に何か持っている（左腕は動かさない） */
  leftArmBusy: boolean
}

/** 腰のずれ（m）。モデルを包む group の position に入れる */
export type ClubDanceOffset = { x: number; y: number }

function legLength(vrm: VRM) {
  const knee = vrm.humanoid.getNormalizedBoneNode(VRMHumanBoneName.LeftLowerLeg)
  const foot = vrm.humanoid.getNormalizedBoneNode(VRMHumanBoneName.LeftFoot)
  return (Math.abs(knee?.position.y ?? 0.35) + Math.abs(foot?.position.y ?? 0.35)) * VRM_WORLD_SCALE
}

export function applyClubDance(vrm: VRM | null, options: ClubDanceOptions, offset: ClubDanceOffset) {
  offset.x = 0
  offset.y = 0
  if (!vrm) return

  // 人ごとにほんの少しだけ拍をずらす（機械的にそろいすぎないように）
  const b = options.time * BEATS_PER_SECOND + (options.seed % 1) * 0.12
  const slot = Math.floor(b / BEATS_PER_MOVE)
  const inSlot = b - slot * BEATS_PER_MOVE
  const moves = options.calm ? CALM_MOVES : ALL_MOVES
  const p = poseA
  sample(pickMove(moves, slot, options.seed), p, b)
  if (inSlot < MOVE_BLEND_BEATS && slot > 0) {
    sample(pickMove(moves, slot - 1, options.seed), poseB, b)
    const k = MathUtils.smoothstep(inSlot, 0, MOVE_BLEND_BEATS)
    for (const key of POSE_KEYS) p[key] = MathUtils.lerp(poseB[key], p[key], k)
  }
  if (options.calm) {
    p.crouch *= 0.75
    p.shift *= 0.7
  }
  applyDancePose(vrm, p, options.weight, options.leftArmBusy, offset)
}

/** プレイヤーが同じ踊りを続ける拍数（過ぎたら自動で次の踊りへ） */
const SOLO_BEATS_PER_MOVE = 16
const SOLO_BLEND_SECONDS = 0.45

/** プレイヤー 1 人ぶんの踊りの状態 */
export type SoloDance = {
  move: number
  startedAt: number
  /** 切り替えた瞬間の姿勢。ここから新しい踊りへなじませる */
  from: DancePose
  pose: DancePose
}

export function createSoloDance(): SoloDance {
  return { move: -1, startedAt: 0, from: createPose(), pose: createPose() }
}

/** 今と違う踊りをランダムに選ぶ */
export function pickSoloDance(dance: SoloDance, time: number) {
  const count = ALL_MOVES.length
  dance.move =
    dance.move < 0
      ? Math.floor(Math.random() * count)
      : (dance.move + 1 + Math.floor(Math.random() * (count - 1))) % count
  dance.startedAt = time
  Object.assign(dance.from, dance.pose)
}

/** プレイヤーの踊り。拍は NPC と共通なので、フロアの人たちとそろう */
export function applySoloDance(
  vrm: VRM | null,
  dance: SoloDance,
  options: { time: number; weight: number; leftArmBusy: boolean },
  offset: ClubDanceOffset,
) {
  offset.x = 0
  offset.y = 0
  if (!vrm || dance.move < 0) return
  if ((options.time - dance.startedAt) * BEATS_PER_SECOND > SOLO_BEATS_PER_MOVE) pickSoloDance(dance, options.time)
  sample(ALL_MOVES[dance.move], dance.pose, options.time * BEATS_PER_SECOND)
  const k = MathUtils.smoothstep(options.time - dance.startedAt, 0, SOLO_BLEND_SECONDS)
  if (k < 1) for (const key of POSE_KEYS) dance.pose[key] = MathUtils.lerp(dance.from[key], dance.pose[key], k)
  applyDancePose(vrm, dance.pose, options.weight, options.leftArmBusy, offset)
}

/** どの踊りも左右 1 往復（2 拍）でちょうど元の姿勢に戻る */
const MOVE_LOOP_BEATS = 2
export const CLUB_MOVE_LOOP_SECONDS = MOVE_LOOP_BEATS / BEATS_PER_SECOND

/** 踊りを 1 つだけ、位相 t（0..1 で一周）で当てる（GIF ジェネレーター用） */
export function applyClubMove(vrm: VRM, id: ClubMoveId, t: number, offset: ClubDanceOffset) {
  sample(MOVES[id], poseA, t * MOVE_LOOP_BEATS)
  applyDancePose(vrm, poseA, 1, false, offset)
}

function applyDancePose(vrm: VRM, p: DancePose, w: number, leftArmBusy: boolean, offset: ClubDanceOffset) {
  const leg = legLength(vrm)
  offset.x = p.shift * w
  offset.y = -leg * (1 - Math.cos(p.crouch * w))

  const bone = (name: VRMHumanBoneName) => vrm.humanoid.getNormalizedBoneNode(name)
  const mix = (name: VRMHumanBoneName, x: number, y: number, z: number) => {
    const r = bone(name)?.rotation
    if (r) r.set(MathUtils.lerp(r.x, x, w), MathUtils.lerp(r.y, y, w), MathUtils.lerp(r.z, z, w))
  }
  /** Y（と、ももの Z）は立ち・歩きのポーズが触らないので、重みをそのまま掛けて 0 へ戻す */
  const mixLimb = (name: VRMHumanBoneName, x: number, y: number, z: number, ownsZ: boolean) => {
    const r = bone(name)?.rotation
    if (r) r.set(MathUtils.lerp(r.x, x, w), y * w, ownsZ ? z * w : MathUtils.lerp(r.z, z, w))
  }

  mix(VRMHumanBoneName.Hips, 0, 0, p.hipsZ)
  mix(VRMHumanBoneName.Spine, p.spineX, p.spineY, -p.hipsZ)
  mix(VRMHumanBoneName.Chest, p.chestX, p.chestY, p.chestZ)
  mix(VRMHumanBoneName.Head, p.headX, p.headY, -p.chestZ * 0.6)

  // 腰が動いたぶん、ももを逆へ傾けて足を床に残す
  const legZ = -p.shift / leg - p.hipsZ
  mixLimb(VRMHumanBoneName.LeftUpperLeg, p.crouch + p.liftL, 0, legZ, true)
  mixLimb(VRMHumanBoneName.RightUpperLeg, p.crouch + p.liftR, 0, legZ, true)
  mix(VRMHumanBoneName.LeftLowerLeg, -p.crouch * 2 - p.liftL * 1.5, 0, 0)
  mix(VRMHumanBoneName.RightLowerLeg, -p.crouch * 2 - p.liftR * 1.5, 0, 0)
  mix(VRMHumanBoneName.LeftFoot, p.crouch + p.liftL * 0.4, 0, 0)
  mix(VRMHumanBoneName.RightFoot, p.crouch + p.liftR * 0.4, 0, 0)

  mixLimb(VRMHumanBoneName.RightUpperArm, p.armFwdR, 0, -1.35 + p.armUpR, false)
  mixLimb(VRMHumanBoneName.RightLowerArm, 0, p.elbowR, 0, false)
  if (!leftArmBusy) {
    mixLimb(VRMHumanBoneName.LeftUpperArm, p.armFwdL, 0, 1.35 - p.armUpL, false)
    mixLimb(VRMHumanBoneName.LeftLowerArm, 0, -p.elbowL, 0, false)
  }
}
