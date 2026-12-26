/**
 * 動物をなでる仕草（パークのプレイヤー）。
 * 右手を上から頭へ伸ばし、頭に沿ってゆっくりなで、少し浮かせて戻す（時間割は jungleAnimalPet）。
 * 上体を少しかがめ、頭はうつむいて動物を見る。小さな動物には片膝をつく。
 *
 * 腕は「肩・肘・手首」の2本の骨として、横から見た面（体の前後と上下）だけで届かせる。
 * 立ち位置は jungleAnimalPet で、右肩が頭の正面に来るように決めてある。
 *
 * 回転の向き（Photo Booth の poses.ts と同じ決まり）:
 * - UpperArm: Z = 腕を下ろす（右は -1.56 で真下）、X 正 = 前へ振り上げる（π/2 で水平）
 * - 右の LowerArm: Y 正 = 肘を前へ曲げる
 * - Spine / Chest: X 負 = 前かがみ、Head: X 負 = うつむく
 */
import { VRMHumanBoneName, type VRM } from '@pixiv/three-vrm'
import { MathUtils, Vector3, type Object3D } from 'three'
import {
  getPetKneel,
  getPetReach,
  getPetStroke,
  junglePetSession,
  PET_GROUND_Y,
  PET_STYLES,
  parkPlayerRig,
} from './jungleAnimalPet'

const RIGHT_ARM_DOWN_Z = -1.56
const LEFT_ARM_DOWN_Z = 1.56
/** 手首から手のひらの中心までの長さと、手の厚みの半分（m） */
const PALM_LENGTH = 0.06
const PALM_THICKNESS = 0.05
/** 戻すときに手を浮かせる高さ（m） */
const STROKE_LIFT = 0.06
/** 手首を反らす最大の角度 */
const WRIST_MAX = 0.6

const shoulder = new Vector3()
const knee = new Vector3()
const ankle = new Vector3()
const parentScale = new Vector3()
/** 腰の元の高さ（normalized の Hips のローカル y）。膝をつくときはここから下げる */
const hipsRestY = new WeakMap<VRM, number>()
const elbow = new Vector3()
const wrist = new Vector3()
const target = new Vector3()

function bone(vrm: VRM, name: VRMHumanBoneName) {
  return vrm.humanoid.getNormalizedBoneNode(name)
}

/**
 * 片膝をつく（小さな動物をなでるとき）。右膝を地面につき、左足は前に立てる。
 * 腰はすねの長さぶん下げる（脚の回転は歩行モーションが毎フレーム上書きするので、重みで混ぜるだけ）。
 * 向き: UpperLeg X 正 = 太ももを前へ、LowerLeg X 負 = すねを後ろへ曲げる（Photo Booth の座りと同じ）
 */
function applyKneel(vrm: VRM, hips: Object3D | null, weight: number) {
  const set = (name: VRMHumanBoneName, x: number) => {
    const node = bone(vrm, name)
    if (node) node.rotation.set(MathUtils.lerp(node.rotation.x, x, weight), node.rotation.y * (1 - weight), node.rotation.z * (1 - weight))
  }
  // 左足: 太ももを水平に、すねは真下
  set(VRMHumanBoneName.LeftUpperLeg, 1.5)
  set(VRMHumanBoneName.LeftLowerLeg, -1.5)
  set(VRMHumanBoneName.LeftFoot, 0)
  // 右足: 太ももは真下（膝が地面）、すねは後ろへ寝かせる
  set(VRMHumanBoneName.RightUpperLeg, 0.05)
  set(VRMHumanBoneName.RightLowerLeg, -1.5)
  set(VRMHumanBoneName.RightFoot, 0.6)
  if (!hips) return
  const rest = hipsRestY.get(vrm) ?? hips.position.y
  // すねの長さはワールド。腰の親の拡大で割ってローカルへ
  hips.parent?.getWorldScale(parentScale)
  const scaleY = parentScale.y || 1
  hips.position.y = rest - (parkPlayerRig.shinLength / scaleY) * weight
}

/** 立ち位置を決めるための寸法を、骨から測っておく（なでていないとき） */
function measureRig(vrm: VRM, root: Object3D) {
  const upper = bone(vrm, VRMHumanBoneName.RightUpperArm)
  const lower = bone(vrm, VRMHumanBoneName.RightLowerArm)
  const hand = bone(vrm, VRMHumanBoneName.RightHand)
  if (!upper || !lower || !hand) return
  upper.getWorldPosition(shoulder)
  lower.getWorldPosition(elbow)
  hand.getWorldPosition(wrist)
  parkPlayerRig.armLength = shoulder.distanceTo(elbow) + elbow.distanceTo(wrist)
  const lowerLeg = bone(vrm, VRMHumanBoneName.RightLowerLeg)
  const foot = bone(vrm, VRMHumanBoneName.RightFoot)
  if (lowerLeg && foot) {
    lowerLeg.getWorldPosition(knee)
    foot.getWorldPosition(ankle)
    parkPlayerRig.shinLength = knee.distanceTo(ankle)
  }
  root.worldToLocal(shoulder)
  parkPlayerRig.shoulderX = shoulder.x
  parkPlayerRig.shoulderY = shoulder.y
}

/**
 * 歩行・待機ポーズのあとに毎フレーム呼ぶ。なでていないときは寸法を測るだけ。
 * root はプレイヤーの root（位置と向きだけ。拡大なし）。
 * keepLeftArm: 左手にポップコーンなどを持っているときは、左腕を触らない。
 */
export function applyPetGesture(vrm: VRM | null, root: Object3D | null, keepLeftArm: boolean) {
  if (!vrm || !root) return
  const hips = bone(vrm, VRMHumanBoneName.Hips)
  if (hips && !hipsRestY.has(vrm)) hipsRestY.set(vrm, hips.position.y)
  if (!junglePetSession.active) {
    if (hips) hips.position.y = hipsRestY.get(vrm) ?? hips.position.y
    measureRig(vrm, root)
    return
  }
  const style = PET_STYLES[junglePetSession.species]
  const kneel = getPetKneel()
  if (kneel > 0.001) applyKneel(vrm, hips, kneel)
  const reach = getPetReach()
  if (reach < 0.001 && kneel < 0.001) return

  const upper = bone(vrm, VRMHumanBoneName.RightUpperArm)
  const lower = bone(vrm, VRMHumanBoneName.RightLowerArm)
  const hand = bone(vrm, VRMHumanBoneName.RightHand)
  const spine = bone(vrm, VRMHumanBoneName.Spine)
  const chest = bone(vrm, VRMHumanBoneName.Chest)
  const head = bone(vrm, VRMHumanBoneName.Head)
  if (!upper || !lower || !hand) return

  // 腰から上を少しかがめて、動物を見る。首だけを深く折らない
  const lean = style.lean * reach
  // （歩行側は前フレームの角度から補間するので、足さずに重みで置き換える）
  const engage = MathUtils.smoothstep(Math.max(reach, kneel), 0, 0.12)
  const setPitch = (node: Object3D | null, x: number) => {
    if (node) node.rotation.x = MathUtils.lerp(node.rotation.x, x, engage)
  }
  setPitch(spine, -lean * 0.6)
  setPitch(chest, -lean * 0.4)
  setPitch(head, -0.05 * reach - 0.08 * kneel)
  if (!keepLeftArm) applyLeftArm(vrm, lean, kneel, engage)
  if (reach < 0.001) return

  root.updateWorldMatrix(true, false)
  // 姿勢を変えたあとの肩の位置（前かがみを反映）。骨の長さは向きに関係ないのでワールドで測る
  upper.getWorldPosition(shoulder)
  lower.getWorldPosition(elbow)
  hand.getWorldPosition(wrist)
  const upperLength = shoulder.distanceTo(elbow)
  const lowerLength = elbow.distanceTo(wrist)
  const armLength = upperLength + lowerLength
  root.worldToLocal(shoulder)

  // 手のひらが触れる点（頭の表面）
  const { along, lift } = getPetStroke()
  const onHead = MathUtils.lerp(style.start.forward, style.end.forward, along)
  const height = MathUtils.lerp(style.start.y, style.end.y, along)
  const { animalX, animalZ, animalYaw } = junglePetSession
  target.set(animalX + Math.sin(animalYaw) * onHead, PET_GROUND_Y + height, animalZ + Math.cos(animalYaw) * onHead)
  root.worldToLocal(target)
  // 手首の位置。てっぺんなら手前の上、正面（牛）なら手前の下に置く
  if (style.surface === 'top') {
    target.z -= PALM_LENGTH
    target.y += PALM_THICKNESS + lift * STROKE_LIFT
  } else {
    target.z -= PALM_THICKNESS + 0.03 + lift * STROKE_LIFT
    target.y -= PALM_LENGTH
  }

  // 下ろした手 → 体の前へ持ち上げる → 上から頭へ、の弧で動かす（顔を突き抜けない）
  const restZ = shoulder.z + 0.04
  const restY = shoulder.y - armLength * 0.98
  const viaZ = shoulder.z + armLength * 0.36
  const viaY = target.y + (style.surface === 'top' ? 0.16 : 0.02)
  const inv = 1 - reach
  const handZ = inv * inv * restZ + 2 * inv * reach * viaZ + reach * reach * target.z
  const handY = inv * inv * restY + 2 * inv * reach * viaY + reach * reach * target.y

  // 横から見た面での、肩 → 手首の向き（0 = 真下、π/2 = 真正面）と距離
  const forward = Math.max(0.03, handZ - shoulder.z)
  const down = shoulder.y - handY
  const distance = MathUtils.clamp(
    Math.hypot(forward, down),
    Math.abs(upperLength - lowerLength) + 0.02,
    armLength * 0.995,
  )
  const direction = Math.atan2(forward, down)
  // 余弦定理で、上腕の振り上げ角と肘の曲げ角を出す
  const shoulderAngle = Math.acos(
    MathUtils.clamp(
      (upperLength * upperLength + distance * distance - lowerLength * lowerLength) / (2 * upperLength * distance),
      -1,
      1,
    ),
  )
  const elbowInner = Math.acos(
    MathUtils.clamp(
      (upperLength * upperLength + lowerLength * lowerLength - distance * distance) / (2 * upperLength * lowerLength),
      -1,
      1,
    ),
  )
  const upperAngle = direction - shoulderAngle
  const bend = Math.PI - elbowInner
  // 手のひらを頭に沿わせる（てっぺんは水平、正面は指を上へ）
  const palm = style.surface === 'top' ? Math.PI / 2 : Math.PI * 0.85
  const wristBend = MathUtils.clamp(palm - (upperAngle + bend), -WRIST_MAX, WRIST_MAX) * reach

  // 動き始めだけ歩き・待機の腕から混ぜ、あとは弧に任せる
  const weight = MathUtils.smoothstep(reach, 0, 0.12)
  const mix = (from: number, to: number) => MathUtils.lerp(from, to, weight)
  // 上体の前かがみぶん、腕の角度を戻す
  upper.rotation.set(mix(upper.rotation.x, upperAngle + lean), 0, mix(upper.rotation.z, RIGHT_ARM_DOWN_Z))
  // 肘の Y は歩行側が触らないので、0 から混ぜる（終わったあとに曲がったまま残さない）
  lower.rotation.set(mix(lower.rotation.x, 0), bend * weight, mix(lower.rotation.z, 0))
  hand.rotation.set(0, wristBend, 0)
}

/** 左手。立っているときは自然に垂らし、膝をついたら立てた膝に置く */
function applyLeftArm(vrm: VRM, lean: number, kneel: number, engage: number) {
  const upper = bone(vrm, VRMHumanBoneName.LeftUpperArm)
  const lower = bone(vrm, VRMHumanBoneName.LeftLowerArm)
  if (upper) {
    upper.rotation.x = MathUtils.lerp(upper.rotation.x, MathUtils.lerp(lean, -0.12, kneel), engage)
    upper.rotation.z = MathUtils.lerp(upper.rotation.z, LEFT_ARM_DOWN_Z, kneel)
  }
  // 左の LowerArm は Y 負 = 肘を前へ曲げる
  if (lower) lower.rotation.y = -1.2 * kneel
}
