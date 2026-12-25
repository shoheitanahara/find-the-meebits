/**
 * 釣りの動きの時間割。長さは store のタイミング（reelSec など）に合わせ、
 * ここでは「その中でどう動くか」だけを決める。
 */
import { MathUtils } from 'three'
import type { FishingAction } from '../../avatar/VRMLocomotion'
import { getFishKind, SHORE_FISHING, type FishKindId, type FishShadowSize } from '../config'
import type { CastPhase } from '../store'

/** 引き上げのうち、水面で暴れている割合 */
export const FIGHT_PART = 0.5

/** 魚の大きさによる手ごたえ（竿のしなり・しぶき） */
const PULL: Record<FishShadowSize, number> = { tiny: 0.4, small: 0.55, medium: 0.8, large: 1.25, huge: 1.7 }

export function fishPull(fishId: FishKindId | null) {
  return fishId ? PULL[getFishKind(fishId).shadow] : 0.25
}

export function fishingActionFromCast(castPhase: CastPhase): FishingAction {
  if (castPhase === 'casting') return 'cast'
  if (castPhase === 'approach' || castPhase === 'nibble' || castPhase === 'bite') return 'wait'
  if (castPhase === 'reeling') return 'reel'
  if (castPhase === 'caught') return 'catch'
  return 'carry'
}

function castTotalSec() {
  return SHORE_FISHING.castWindupSec + SHORE_FISHING.castFlightSec
}

/** 振りかぶりが全体の何割か（腕・竿・ルアーで共有） */
export function castWindupRatio() {
  return SHORE_FISHING.castWindupSec / castTotalSec()
}

/** 経過の割合（0〜1）。そのままの時間 */
export function fishingActionT(castPhase: CastPhase, animStartedAt: number | null): number {
  if (castPhase === 'caught') return 1
  if (!animStartedAt) return 0
  const total = castPhase === 'casting' ? castTotalSec() : castPhase === 'reeling' ? SHORE_FISHING.reelSec : 0
  return total ? MathUtils.clamp((performance.now() - animStartedAt) / (total * 1000), 0, 1) : 0
}

/** 竿と腕を起こす量。掛かっているときは、合わせて起こす → 引っ張り合う → 抜き上げる */
export function reelLift(t: number, hooked: boolean) {
  if (!hooked) return MathUtils.smoothstep(t, 0, 0.7)
  const strike = MathUtils.smoothstep(t, 0, 0.13) * 0.62
  const tug = t < FIGHT_PART ? Math.sin((t / FIGHT_PART) * Math.PI * 5) * 0.13 * MathUtils.smoothstep(t, 0.1, 0.2) : 0
  return strike - Math.max(0, tug) + MathUtils.smoothstep(t, FIGHT_PART - 0.04, FIGHT_PART + 0.26) * 0.38
}

/** 竿の角度。+ = 穂先が前へ倒れる */
export function rodPitchFor(action: FishingAction, actionT: number, hooked: boolean): number {
  if (action === 'cast') {
    const split = castWindupRatio()
    if (actionT < split) return MathUtils.lerp(0.55, -0.12, MathUtils.smoothstep(actionT / split, 0, 0.92))
    const u = (actionT - split) / (1 - split)
    // 一気に振り抜き、少し行き過ぎてから戻す
    return u < 0.24
      ? MathUtils.lerp(-0.12, 1.18, MathUtils.smoothstep(u, 0, 0.24))
      : MathUtils.lerp(1.18, 0.95, MathUtils.smoothstep(u, 0.24, 0.7))
  }
  if (action === 'wait') return 0.95
  if (action === 'reel') return MathUtils.lerp(0.95, 0.3, reelLift(actionT, hooked))
  if (action === 'catch') return 0.3
  return 0.55
}
