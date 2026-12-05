import { useRef } from 'react'
import { MathUtils, Vector3, type Group, type Object3D } from 'three'
import { VRMHumanBoneName, type VRM } from '@pixiv/three-vrm'
import { applyHandPropFit } from '../../avatar/vrmHandPropFit'
import { usePopcornCarryStore } from './popcornCarryStore'

/** 手持ちバケツ（左手）の構えと位置（プレイヤー root local。X は右手基準で書き、左手へ反転して使う） */
export const POPCORN_HAND_PROP = {
  handOffsetX: 0.02,
  /** 手のひらで底を支える高さ（- で下げる） */
  handOffsetY: -0.07,
  handOffsetZ: 0.07,
  /** 前腕を前へ曲げる量（rad） */
  elbowBend: 1.35,
  /** 上腕の前振り（rad） */
  upperArmForward: 0.12,
  /** 上腕の脇の閉じ具合（右腕基準の値。armRest の右 -1.35 より閉じる。左腕は符号反転） */
  upperArmZ: -1.42,
  /** 持ち替えのなめらかさ（1/s） */
  blendRate: 9,
  /** VRM 読み込み前の仮位置（左手側 = +X） */
  fallbackPosition: [0.3, 0.85, 0.3] as const,
} as const

const handWorld = new Vector3()

/**
 * 左腕をバケツを持つ構えへ寄せる（歩行・座りポーズの上から）。weight 0..1。
 * プレイヤー・NPC 共通。
 */
export function applyPopcornArmPose(vrm: VRM | null, weight: number) {
  // 下ろしきったら触らない（座りポーズなど他の腕ポーズに任せる）
  if (!vrm || weight < 0.001) return
  const upper = vrm.humanoid.getNormalizedBoneNode(VRMHumanBoneName.LeftUpperArm)
  const lower = vrm.humanoid.getNormalizedBoneNode(VRMHumanBoneName.LeftLowerArm)
  if (upper) {
    upper.rotation.x = MathUtils.lerp(upper.rotation.x, POPCORN_HAND_PROP.upperArmForward, weight)
    // 左腕は Z が右腕の符号反転
    upper.rotation.z = MathUtils.lerp(upper.rotation.z, -POPCORN_HAND_PROP.upperArmZ, weight)
  }
  if (lower) {
    // 左の LowerArm は Y 負で肘が前へ曲がる（Photo Booth の setArm と同じ向き）
    lower.rotation.y = -POPCORN_HAND_PROP.elbowBend * weight
  }
}

/** バケツ（root の子）を左手の位置へ。向きは体に合わせて常に直立。vrm.update() のあとに呼ぶ */
export function placePopcornAtHand(vrm: VRM | null, root: Object3D | null, prop: Object3D) {
  const hand =
    vrm?.humanoid.getNormalizedBoneNode(VRMHumanBoneName.LeftHand) ??
    vrm?.humanoid.getNormalizedBoneNode(VRMHumanBoneName.LeftLowerArm)
  if (!vrm || !root || !hand) {
    const [x, y, z] = POPCORN_HAND_PROP.fallbackPosition
    prop.position.set(x, y, z)
    return
  }
  hand.getWorldPosition(handWorld)
  root.worldToLocal(handWorld)
  applyHandPropFit(vrm, root, {
    handLocal: handWorld,
    target: prop.position,
    handOffsetX: POPCORN_HAND_PROP.handOffsetX,
    handOffsetY: POPCORN_HAND_PROP.handOffsetY,
    handOffsetZ: POPCORN_HAND_PROP.handOffsetZ,
  })
  // 体型フィットは右手用（+X が内側）。左手なので手からの X のずれを左右反転する
  prop.position.x = handWorld.x - (prop.position.x - handWorld.x)
}

/**
 * プレイヤーの左手にポップコーンを持たせる共通処理（パーク／各アトラクション）。
 *
 * useFrame 内で次の順に呼ぶ:
 *   applyLocomotion → carry.applyArm(vrm, dt, active) → update(dt) → carry.follow(vrm, root, active)
 * JSX ではプレイヤー root の子に `<group ref={carry.propRef}><PopcornBucket flavor={carry.flavor} /></group>` を置く。
 *
 * 座っていても持ったまま。active=false（両手を使う等）のあいだだけ腕を戻してバケツを隠す。
 */
export function usePopcornCarry() {
  const propRef = useRef<Group>(null)
  const weightRef = useRef(0)
  const holding = usePopcornCarryStore((state) => state.holding)
  const flavor = usePopcornCarryStore((state) => state.flavor)

  const applyArm = (vrm: VRM | null, delta: number, active = true) => {
    const show = active && usePopcornCarryStore.getState().holding
    const k = 1 - Math.exp(-Math.min(delta, 0.05) * POPCORN_HAND_PROP.blendRate)
    weightRef.current = MathUtils.lerp(weightRef.current, show ? 1 : 0, k)
    applyPopcornArmPose(vrm, weightRef.current)
  }

  const follow = (vrm: VRM | null, root: Group | null, active = true) => {
    const prop = propRef.current
    if (!prop) return
    const show = active && usePopcornCarryStore.getState().holding
    prop.visible = show
    if (show) placePopcornAtHand(vrm, root, prop)
  }

  return { propRef, holding, flavor, applyArm, follow }
}

/** NPC がポップコーンを持つか（番号ごとに固定。だいたい rate の割合） */
export function npcHoldsPopcorn(meebitNumber: number, rate = 0.18, salt = 0): boolean {
  const v = Math.sin((meebitNumber + salt * 7919) * 78.233) * 43758.5453
  return v - Math.floor(v) < rate
}
