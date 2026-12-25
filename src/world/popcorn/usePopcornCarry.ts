import { useCallback, useRef } from 'react'
import { MathUtils, Quaternion, Vector3, type Group, type Object3D } from 'three'
import { VRMHumanBoneName, type VRM } from '@pixiv/three-vrm'
import { usePopcornCarryStore } from './popcornCarryStore'
import { useTreatCarryStore } from '../../top/treats/treatCarryStore'

/** 手持ちバケツ（左手）の構えと位置（プレイヤー root local。X は右手基準で書き、左手へ反転して使う） */
export const POPCORN_HAND_PROP = {
  handOffsetX: 0.02,
  /** 手のひらで底を支える高さ（- で下げる） */
  handOffsetY: -0.07,
  handOffsetZ: 0.07,
  /** 女性の体（手が短い）用 */
  femaleHandOffsetY: -0.07,
  femaleHandOffsetZ: 0.03,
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

/** 風船のひもを握る左腕。ひじを軽く曲げ、腕の振りは小さく残す */
const BALLOON_ARM = { elbowBend: 1.05, upperArmForward: 0.1, upperArmZ: 1.36, steady: 0.7 } as const

/**
 * 左腕を持ち物の構えへ寄せる（歩行・座りポーズの上から）。重みは 0..1。
 * cup = ポップコーン・缶、balloon = 風船のひも。プレイヤー・NPC・Photo Booth 共通。
 */
export function applyCarryArmPose(vrm: VRM | null, cup: number, balloon: number) {
  // 下ろしきったら触らない（座りポーズなど他の腕ポーズに任せる）
  if (!vrm || (cup < 0.001 && balloon < 0.001)) return
  const upper = vrm.humanoid.getNormalizedBoneNode(VRMHumanBoneName.LeftUpperArm)
  const lower = vrm.humanoid.getNormalizedBoneNode(VRMHumanBoneName.LeftLowerArm)
  if (upper) {
    const hold = balloon * BALLOON_ARM.steady
    upper.rotation.x = MathUtils.lerp(upper.rotation.x, BALLOON_ARM.upperArmForward, hold)
    upper.rotation.z = MathUtils.lerp(upper.rotation.z, BALLOON_ARM.upperArmZ, balloon)
    upper.rotation.x = MathUtils.lerp(upper.rotation.x, POPCORN_HAND_PROP.upperArmForward, cup)
    // 左腕は Z が右腕の符号反転
    upper.rotation.z = MathUtils.lerp(upper.rotation.z, -POPCORN_HAND_PROP.upperArmZ, cup)
  }
  if (lower) {
    // 左の LowerArm は Y 負で肘が前へ曲がる（Photo Booth の setArm と同じ向き）
    lower.rotation.y = -(POPCORN_HAND_PROP.elbowBend * cup + BALLOON_ARM.elbowBend * balloon)
  }
}

/** ポップコーン・缶を持つ左腕 */
export function applyPopcornArmPose(vrm: VRM | null, weight: number) {
  applyCarryArmPose(vrm, weight, 0)
}

/** 風船のひもを握る左腕 */
export function applyBalloonArmPose(vrm: VRM | null, weight: number) {
  applyCarryArmPose(vrm, 0, weight)
}

/**
 * バケツ（root の子）を左手の位置へ。向きは体に合わせて常に直立。
 *
 * 体型フィット（vrmHandPropFit）は使わない。あれはメッシュの幅を「最初に測ったときの向き」の
 * ワールド座標で測ってキャッシュするため、横を向いた瞬間に初回計算されると幅を取り違え、
 * カップが前後左右にずれる（スマホで起きやすかった）。手の位置からの一定のずれだけで置く。
 */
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
  // X は右手基準（+ が体の内側）で書いてあるので、左手では符号を反転する
  // 女性の体は手（こぶし）が短いので、そのぶん手首の近くに置く
  const female = isFemaleBody(vrm)
  prop.position.set(
    handWorld.x - POPCORN_HAND_PROP.handOffsetX,
    handWorld.y + (female ? POPCORN_HAND_PROP.femaleHandOffsetY : POPCORN_HAND_PROP.handOffsetY),
    handWorld.z + (female ? POPCORN_HAND_PROP.femaleHandOffsetZ : POPCORN_HAND_PROP.handOffsetZ),
  )
}

const femaleCache = new WeakMap<VRM, boolean>()

/** 女性の体か（Meebits の VRM はメッシュ名に `_female_` が入る）。1 体 1 回だけ調べる */
export function isFemaleBody(vrm: VRM): boolean {
  const hit = femaleCache.get(vrm)
  if (hit !== undefined) return hit
  let female = false
  vrm.scene.traverse((obj) => {
    if (!female && /_female/i.test(obj.name)) female = true
  })
  femaleCache.set(vrm, female)
  return female
}

/** 缶（root の子。原点 = 缶の底）を左手へ。カップとほぼ同じ大きさなので、置き方もカップと同じ */
export function placeDrinkAtHand(vrm: VRM | null, root: Object3D | null, prop: Object3D) {
  placePopcornAtHand(vrm, root, prop)
}

const elbowWorld = new Vector3()

/** 女性の体は、こぶしが前腕のメッシュの先で終わる（手のボーンより少し手前）。結び目を前腕側へ戻す量 */
const FEMALE_KNOT_BACK = 0.07
/** ほかの体は、手のボーン（手首）からこぶしの中ほどまで出す量 */
const KNOT_FORWARD = 0.07

/** 風船のひもの結び目（左手のこぶしの中）のワールド位置。VRM がなければ false */
export function getLeftWristWorld(vrm: VRM | null, out: Vector3): boolean {
  if (!vrm) return false
  // 実際に描かれている骨（raw）で測る。normalized の骨は、置き場所によってはワールド位置が追従しない
  const hand = vrm.humanoid.getRawBoneNode(VRMHumanBoneName.LeftHand)
  if (!hand) return false
  hand.getWorldPosition(out)
  const lower = vrm.humanoid.getRawBoneNode(VRMHumanBoneName.LeftLowerArm)
  if (lower) {
    // 前腕の向きに沿って、こぶしの中へ（女性の体はひじ側へ戻し、ほかは指先側へ出す）
    lower.getWorldPosition(elbowWorld)
    elbowWorld.sub(out)
    const len = elbowWorld.length()
    const shift = isFemaleBody(vrm) ? Math.min(FEMALE_KNOT_BACK, len * 0.5) : -KNOT_FORWARD
    if (len > 1e-4) out.addScaledVector(elbowWorld, shift / len)
  }
  return true
}

const rootQuat = new Quaternion()

/** 体の中心（足もと）と、外向き（左手の側）の水平な単位ベクトル */
export function getLeftSideOfBody(root: Object3D | null, center: Vector3, outward: Vector3) {
  if (!root) return
  root.getWorldPosition(center)
  center.y = 0
  root.getWorldQuaternion(rootQuat)
  outward.set(1, 0, 0).applyQuaternion(rootQuat)
  outward.y = 0
  if (outward.lengthSq() < 1e-6) outward.set(1, 0, 0)
  outward.normalize()
}

/**
 * プレイヤーの左手にポップコーン・缶を持たせ、風船を左手首に結ぶ共通処理（パーク／各アトラクション）。
 * 持てるのはどれか 1 つ（パークで手にしたものを sessionStorage で持ち越す）。
 *
 * useFrame 内で次の順に呼ぶ:
 *   applyLocomotion → carry.applyArm(vrm, dt, active) → update(dt) → carry.follow(vrm, root, active)
 * JSX ではプレイヤー root の子に `<group ref={carry.propRef}><PopcornBucket flavor={carry.flavor} /></group>` と
 * `<CarriedTreats carry={carry} />`（缶と風船）を置く。
 *
 * 座っていても持ったまま。active=false（両手を使う等）のあいだだけ腕を戻してバケツを隠す。
 */
export function usePopcornCarry() {
  const propRef = useRef<Group>(null)
  const weightRef = useRef(0)
  const balloonWeightRef = useRef(0)
  const holding = usePopcornCarryStore((state) => state.holding)
  const flavor = usePopcornCarryStore((state) => state.flavor)
  const drink = useTreatCarryStore((state) => state.drink)
  const balloon = useTreatCarryStore((state) => state.balloon)
  const drinkRef = useRef<Group>(null)
  const latest = useRef<{ vrm: VRM | null; root: Group | null; active: boolean }>({ vrm: null, root: null, active: true })

  const getBalloonAnchor = useCallback((out: Vector3) => {
    const { vrm, active } = latest.current
    return active && getLeftWristWorld(vrm, out)
  }, [])
  const getBalloonBody = useCallback((center: Vector3, outward: Vector3) => {
    getLeftSideOfBody(latest.current.root, center, outward)
  }, [])

  const applyArm = (vrm: VRM | null, delta: number, active = true) => {
    const show =
      active && (usePopcornCarryStore.getState().holding || useTreatCarryStore.getState().drink != null)
    const k = 1 - Math.exp(-Math.min(delta, 0.05) * POPCORN_HAND_PROP.blendRate)
    weightRef.current = MathUtils.lerp(weightRef.current, show ? 1 : 0, k)
    const showBalloon = active && useTreatCarryStore.getState().balloon != null
    balloonWeightRef.current = MathUtils.lerp(balloonWeightRef.current, showBalloon ? 1 : 0, k)
    applyCarryArmPose(vrm, weightRef.current, balloonWeightRef.current)
  }

  const follow = (vrm: VRM | null, root: Group | null, active = true) => {
    latest.current = { vrm, root, active }
    const prop = propRef.current
    if (!prop) return
    const show = active && usePopcornCarryStore.getState().holding
    prop.visible = show
    if (show) placePopcornAtHand(vrm, root, prop)
    const can = drinkRef.current
    if (can) {
      const showCan = active && useTreatCarryStore.getState().drink != null
      can.visible = showCan
      if (showCan) placeDrinkAtHand(vrm, root, can)
    }
  }

  return {
    propRef,
    holding,
    flavor,
    applyArm,
    follow,
    drinkRef,
    drink,
    balloon,
    getBalloonAnchor,
    getBalloonBody,
  }
}

export { PARK_NPC_POPCORN_RATE, npcHoldsPopcorn } from './npcPopcorn'
