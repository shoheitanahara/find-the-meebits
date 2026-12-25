import { useCallback, useMemo, useRef } from 'react'
import type { Group, Vector3 } from 'three'
import type { VRM } from '@pixiv/three-vrm'
import { PopcornBucket } from '../../world/popcorn/PopcornBucket'
import { POPCORN_FLAVOR_IDS, type PopcornFlavorId } from '../../world/popcorn/popcornFlavors'
import {
  applyBalloonArmPose,
  applyPopcornArmPose,
  getLeftSideOfBody,
  getLeftWristWorld,
  placeDrinkAtHand,
  placePopcornAtHand,
} from '../../world/popcorn/usePopcornCarry'
import { TetheredBalloon } from './TetheredBalloon'
import { DrinkCan, HAND_CAN_SCALE } from './TreatProps'
import { BALLOON_COLORS, DRINKS, type BalloonColorId, type DrinkId } from './treatConfig'

/**
 * 施設の中の NPC（観客・歩く人）の持ち物。1 人 1 つまで（ポップコーン・缶・風船のどれか）。
 * 番号ごとに固定なので、リロードしても同じ人が同じ物を持つ。
 *
 * 使い方（useFrame 内）: ポーズ → carry.apply(vrm) → update(dt) → carry.place(vrm, root)
 * JSX: NPC の root の子に <NpcCarryProps carry={carry} />（VRM が出てから）
 */
export type NpcCarryKind = 'popcorn' | 'drink' | 'balloon'

export type NpcCarryRates = { popcorn: number; drink: number; balloon: number }

/** 観客（座っている人）向け。風船は視界をふさがないよう少なめ */
export const AUDIENCE_CARRY_RATES: NpcCarryRates = { popcorn: 0.22, drink: 0.16, balloon: 0.06 }
/** 歩いている人向け */
export const WALKER_CARRY_RATES: NpcCarryRates = { popcorn: 0.14, drink: 0.14, balloon: 0.12 }

function hash01(n: number, salt: number) {
  const v = Math.sin((n + salt * 7919) * 45.164) * 43758.5453
  return v - Math.floor(v)
}

const DRINK_IDS = Object.keys(DRINKS) as DrinkId[]
const BALLOON_IDS = Object.keys(BALLOON_COLORS) as BalloonColorId[]

export function pickNpcCarry(meebitNumber: number, rates: NpcCarryRates, salt = 1) {
  const u = hash01(meebitNumber, salt + 11)
  const kind: NpcCarryKind | null =
    u < rates.popcorn
      ? 'popcorn'
      : u < rates.popcorn + rates.drink
        ? 'drink'
        : u < rates.popcorn + rates.drink + rates.balloon
          ? 'balloon'
          : null
  const pick = <T,>(list: readonly T[], s: number) => list[Math.floor(hash01(meebitNumber, s) * list.length)]
  return {
    kind,
    flavor: pick(POPCORN_FLAVOR_IDS, salt + 13) as PopcornFlavorId,
    drink: pick(DRINK_IDS, salt + 17),
    balloon: pick(BALLOON_IDS, salt + 19),
  }
}

export function useNpcCarry(meebitNumber: number, rates: NpcCarryRates, salt = 1) {
  const picked = useMemo(() => pickNpcCarry(meebitNumber, rates, salt), [meebitNumber, rates, salt])
  const popcornRef = useRef<Group>(null)
  const drinkRef = useRef<Group>(null)
  const latest = useRef<{ vrm: VRM | null; root: Group | null }>({ vrm: null, root: null })

  const apply = (vrm: VRM | null) => {
    if (picked.kind === 'popcorn' || picked.kind === 'drink') applyPopcornArmPose(vrm, 1)
    if (picked.kind === 'balloon') applyBalloonArmPose(vrm, 1)
  }
  const place = (vrm: VRM | null, root: Group | null) => {
    latest.current = { vrm, root }
    if (picked.kind === 'popcorn' && popcornRef.current) placePopcornAtHand(vrm, root, popcornRef.current)
    if (picked.kind === 'drink' && drinkRef.current) placeDrinkAtHand(vrm, root, drinkRef.current)
  }
  const getAnchor = useCallback((out: Vector3) => getLeftWristWorld(latest.current.vrm, out), [])
  const getBody = useCallback(
    (center: Vector3, outward: Vector3) => getLeftSideOfBody(latest.current.root, center, outward),
    [],
  )

  return { ...picked, popcornRef, drinkRef, apply, place, getAnchor, getBody }
}

export function NpcCarryProps({ carry, seed = 0 }: { carry: ReturnType<typeof useNpcCarry>; seed?: number }) {
  if (carry.kind === 'popcorn') {
    return (
      <group ref={carry.popcornRef}>
        <PopcornBucket flavor={carry.flavor} />
      </group>
    )
  }
  if (carry.kind === 'drink') {
    return (
      <group ref={carry.drinkRef}>
        <DrinkCan drink={carry.drink} scale={HAND_CAN_SCALE} />
      </group>
    )
  }
  if (carry.kind === 'balloon') {
    return (
      <TetheredBalloon
        colorId={carry.balloon}
        getAnchor={carry.getAnchor}
        getBody={carry.getBody}
        seed={seed}
        length={1.2}
      />
    )
  }
  return null
}
