/**
 * 来場者どうしの交流の身振り（右腕・頭）。
 * applyVRMLocomotion のあと、vrm.update の前に重ねる。
 * 左手はポップコーン・缶・風船で使うので、身振りは右手だけ。
 */
import { MathUtils } from 'three'
import type { VRM } from '@pixiv/three-vrm'
import { VRMHumanBoneName } from '@pixiv/three-vrm'

function bone(vrm: VRM, name: VRMHumanBoneName) {
  return vrm.humanoid.getNormalizedBoneNode(name)
}

/** 右手を顔の横へ上げて左右に振る（Photo Booth の Wave と同じ腕の形） */
export function applySocialWave(vrm: VRM | null, t: number, weight: number) {
  if (!vrm || weight < 0.001) return
  const upper = bone(vrm, VRMHumanBoneName.RightUpperArm)
  const lower = bone(vrm, VRMHumanBoneName.RightLowerArm)
  const hand = bone(vrm, VRMHumanBoneName.RightHand)
  const swing = Math.sin(t * 9)
  if (upper) {
    upper.rotation.x = MathUtils.lerp(upper.rotation.x, Math.PI / 2, weight)
    upper.rotation.y = MathUtils.lerp(upper.rotation.y, 0.35, weight)
    upper.rotation.z = MathUtils.lerp(upper.rotation.z, -0.35 + swing * 0.16, weight)
  }
  if (lower) {
    lower.rotation.x = MathUtils.lerp(lower.rotation.x, 0, weight)
    lower.rotation.y = MathUtils.lerp(lower.rotation.y, 0.8 + swing * 0.18, weight)
  }
  if (hand) hand.rotation.z = MathUtils.lerp(hand.rotation.z, swing * 0.25, weight)
  const head = bone(vrm, VRMHumanBoneName.Head)
  if (head) head.rotation.x = MathUtils.lerp(head.rotation.x, -0.06, weight)
}

/**
 * 話している身振り。右手を腰の前に出し、肘を曲げ伸ばしして手を動かす。
 * 体も少しだけ左右にひねる。
 */
export function applySocialTalk(vrm: VRM | null, t: number, weight: number, seed: number) {
  if (!vrm || weight < 0.001) return
  const upper = bone(vrm, VRMHumanBoneName.RightUpperArm)
  const lower = bone(vrm, VRMHumanBoneName.RightLowerArm)
  const hand = bone(vrm, VRMHumanBoneName.RightHand)
  const chest = bone(vrm, VRMHumanBoneName.Chest)
  const head = bone(vrm, VRMHumanBoneName.Head)
  // 速い動きと遅い動きを混ぜて、同じ動きの繰り返しに見えないように
  const a = Math.sin(t * 3.1 + seed)
  const b = Math.sin(t * 1.7 + seed * 1.9)
  if (upper) {
    upper.rotation.x = MathUtils.lerp(upper.rotation.x, 0.18 + b * 0.12, weight)
    upper.rotation.y = MathUtils.lerp(upper.rotation.y, 0, weight)
    upper.rotation.z = MathUtils.lerp(upper.rotation.z, -1.25 + a * 0.12, weight)
  }
  if (lower) {
    lower.rotation.x = MathUtils.lerp(lower.rotation.x, 0, weight)
    lower.rotation.y = MathUtils.lerp(lower.rotation.y, 1.15 + a * 0.3, weight)
  }
  if (hand) hand.rotation.z = MathUtils.lerp(hand.rotation.z, b * 0.3, weight)
  if (chest) chest.rotation.y = MathUtils.lerp(chest.rotation.y, b * 0.08, weight)
  if (head) {
    head.rotation.x = MathUtils.lerp(head.rotation.x, Math.sin(t * 2.3 + seed) * 0.05, weight)
    head.rotation.z = MathUtils.lerp(head.rotation.z, a * 0.04, weight)
  }
}

/** 聞いている人のうなずき（ときどき 2 回うなずく） */
export function applySocialNod(vrm: VRM | null, t: number, weight: number, seed: number) {
  if (!vrm || weight < 0.001) return
  const head = bone(vrm, VRMHumanBoneName.Head)
  if (!head) return
  // 約 2.6 秒ごとに、0.7 秒だけうなずく
  const cycle = (t + seed) % 2.6
  const nod = cycle < 0.7 ? Math.sin((cycle / 0.7) * Math.PI * 2) * 0.12 : 0
  // 正 X = 顎上げ（Photo Booth と同じ）。うなずきは負へ
  head.rotation.x = MathUtils.lerp(head.rotation.x, -0.04 - Math.abs(nod), weight)
  head.rotation.z = MathUtils.lerp(head.rotation.z, Math.sin(t * 0.7 + seed) * 0.05, weight)
}

/** 立ち話の最初に手を振り合う秒数 */
const CHAT_GREET_SECONDS = 1.3

/** 立ち話の身振り: あいさつ → 2.8 秒ごとに話し手が交代し、聞き手はうなずく */
export function applySocialChat(vrm: VRM | null, t: number, actTime: number, role: 0 | 1, seed: number) {
  if (actTime < CHAT_GREET_SECONDS) {
    const fadeIn = Math.min(1, actTime / 0.35)
    const fadeOut = Math.min(1, Math.max(0, (CHAT_GREET_SECONDS - actTime) / 0.3))
    applySocialWave(vrm, t, Math.min(fadeIn, fadeOut))
    return
  }
  const turn = Math.floor((actTime - CHAT_GREET_SECONDS) / 2.8 + seed)
  const weight = Math.min(1, (actTime - CHAT_GREET_SECONDS) / 0.4)
  if (turn % 2 === role) applySocialTalk(vrm, t, weight, seed + role)
  else applySocialNod(vrm, t, weight, seed + role * 1.3)
}

/**
 * 身振りで使った向きを戻す（交流していないフレームで毎回呼ぶ）。
 * 歩き・立ちのポーズは上腕・前腕の Y と手首の Z を触らないので、
 * 戻さないと手を振ったあとの右腕がひねれたまま歩いてしまう。
 */
export function relaxSocialGesture(vrm: VRM | null, dt: number) {
  if (!vrm) return
  const k = Math.exp(-dt * 10)
  const upper = bone(vrm, VRMHumanBoneName.RightUpperArm)
  const lower = bone(vrm, VRMHumanBoneName.RightLowerArm)
  const hand = bone(vrm, VRMHumanBoneName.RightHand)
  if (upper) upper.rotation.y = Math.abs(upper.rotation.y) < 1e-4 ? 0 : upper.rotation.y * k
  if (lower) lower.rotation.y = Math.abs(lower.rotation.y) < 1e-4 ? 0 : lower.rotation.y * k
  if (hand) hand.rotation.z = Math.abs(hand.rotation.z) < 1e-4 ? 0 : hand.rotation.z * k
}
