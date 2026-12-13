/**
 * 動物をなでる仕草（パークのプレイヤー）。
 * 右手を動物の頭のてっぺんへ伸ばし、前後にゆっくりなでる。頭は少しうつむいて動物を見る。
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
import { getPetHandWeight, junglePetSession, parkPlayerRig } from './jungleAnimalPet'

const RIGHT_ARM_DOWN_Z = -1.56
/** なでる速さ（往復/秒）と、前後の幅（m） */
const STROKE_RATE = 1.4
const STROKE_FORWARD = 0.07

const shoulder = new Vector3()
const elbow = new Vector3()
const wrist = new Vector3()
const target = new Vector3()

function bone(vrm: VRM, name: VRMHumanBoneName) {
  return vrm.humanoid.getNormalizedBoneNode(name)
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
  root.worldToLocal(shoulder)
  parkPlayerRig.shoulderX = shoulder.x
  parkPlayerRig.shoulderY = shoulder.y
}

/**
 * 歩行・待機ポーズのあとに毎フレーム呼ぶ。なでていないときは寸法を測るだけ。
 * root はプレイヤーの root（位置と向きだけ。拡大なし）。
 */
export function applyPetGesture(vrm: VRM | null, root: Object3D | null) {
  if (!vrm || !root) return
  if (!junglePetSession.active) {
    measureRig(vrm, root)
    return
  }
  const weight = getPetHandWeight(junglePetSession.elapsed)
  if (weight < 0.001) return

  const upper = bone(vrm, VRMHumanBoneName.RightUpperArm)
  const lower = bone(vrm, VRMHumanBoneName.RightLowerArm)
  const hand = bone(vrm, VRMHumanBoneName.RightHand)
  const spine = bone(vrm, VRMHumanBoneName.Spine)
  const chest = bone(vrm, VRMHumanBoneName.Chest)
  const head = bone(vrm, VRMHumanBoneName.Head)
  if (!upper || !lower || !hand) return

  root.updateWorldMatrix(true, false)
  target.set(junglePetSession.headX, junglePetSession.headY, junglePetSession.headZ)
  root.worldToLocal(target)

  // 腕だけで届かない・頭が低いときは、少し前かがみになる
  const shoulderToHead = parkPlayerRig.shoulderY - target.y
  const reachNeeded = Math.hypot(target.z, shoulderToHead)
  const lean =
    MathUtils.clamp(
      (reachNeeded - parkPlayerRig.armLength * 0.9) * 1.4 + Math.max(0, shoulderToHead - 0.2) * 0.4,
      0,
      0.32,
    ) * weight
  if (spine) spine.rotation.x = MathUtils.lerp(spine.rotation.x, -lean * 0.6, weight)
  if (chest) chest.rotation.x = MathUtils.lerp(chest.rotation.x, -lean * 0.4, weight)
  if (head) head.rotation.x = MathUtils.lerp(head.rotation.x, -0.12 - lean * 0.8, weight)

  // 前後になでる（なで始めは手を置くところから）
  const strokeTime = Math.max(0, junglePetSession.elapsed - 0.5)
  target.z += Math.sin(strokeTime * Math.PI * 2 * STROKE_RATE) * STROKE_FORWARD

  // 姿勢を変えたあとの肩の位置（前かがみを反映）。骨の長さは向きに関係ないのでワールドで測る
  upper.getWorldPosition(shoulder)
  lower.getWorldPosition(elbow)
  hand.getWorldPosition(wrist)
  const upperLength = shoulder.distanceTo(elbow)
  const lowerLength = elbow.distanceTo(wrist)
  root.worldToLocal(shoulder)

  // 横から見た面での、肩 → 頭の向き（0 = 真下、π/2 = 真正面）と距離
  const forward = Math.max(0.05, target.z - shoulder.z)
  const down = shoulder.y - target.y
  const reachMin = Math.abs(upperLength - lowerLength) + 0.02
  const reachMax = (upperLength + lowerLength) * 0.999
  const distance = MathUtils.clamp(Math.hypot(forward, down), reachMin, reachMax)
  const direction = Math.atan2(forward, down)
  // 余弦定理で、上腕の振り上げ角と肘の曲げ角を出す
  const shoulderAngle = Math.acos(
    MathUtils.clamp(
      (upperLength * upperLength + distance * distance - lowerLength * lowerLength) /
        (2 * upperLength * distance),
      -1,
      1,
    ),
  )
  const elbowInner = Math.acos(
    MathUtils.clamp(
      (upperLength * upperLength + lowerLength * lowerLength - distance * distance) /
        (2 * upperLength * lowerLength),
      -1,
      1,
    ),
  )
  const upperX = direction - shoulderAngle
  const bend = Math.PI - elbowInner

  upper.rotation.x = MathUtils.lerp(upper.rotation.x, upperX, weight)
  upper.rotation.y = MathUtils.lerp(upper.rotation.y, 0, weight)
  upper.rotation.z = MathUtils.lerp(upper.rotation.z, RIGHT_ARM_DOWN_Z, weight)
  lower.rotation.x = MathUtils.lerp(lower.rotation.x, 0, weight)
  lower.rotation.y = MathUtils.lerp(lower.rotation.y, bend, weight)
  lower.rotation.z = MathUtils.lerp(lower.rotation.z, 0, weight)
  hand.rotation.set(
    MathUtils.lerp(hand.rotation.x, 0, weight),
    MathUtils.lerp(hand.rotation.y, 0, weight),
    MathUtils.lerp(hand.rotation.z, 0, weight),
  )
}
