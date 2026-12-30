import type { VRM } from '@pixiv/three-vrm'
import { VRMHumanBoneName } from '@pixiv/three-vrm'
import { MathUtils, Quaternion, Raycaster, Vector3, type Group, type Object3D } from 'three'
import { followRightHandProp } from '../../avatar/followRightHandProp'
import { getHandPropArmFitScale, HAND_PROP_ARM_FIT } from '../../avatar/vrmHandPropFit'
import { PHOTO_STUDIO } from '../../photoStudio/config'

/**
 * GM の一口。マグのふちが口に触れるところまで、腕を曲げて運ぶ。
 * 角度を決め打ちすると、体型や頭の傾きで口からずれるため、口の位置から逆算する。
 */
const SIP = {
  /** 首の骨から口までの高さ（m）。Meebit の顔はどの体型でも同じ */
  mouthHeight: 0.085,
  /** ふちと顔のすき間（m） */
  gap: 0.006,
  /** 飲むときのマグの傾き（rad） */
  tilt: 0.5,
  /** 脇の開き（ひじを、下に対してどれだけ外へ張るか）。飲む前から同じだけ開いておく */
  elbowOut: 0.7,
  /**
   * 構える位置を手前へ出す量と、口へ運ぶ途中でさらに前へふくらむ量（m）。
   * 大きなあごひげは胸の上まで前に出ているので、まっすぐ運ぶとマグが埋まる。どの Meebit も同じ動きにする
   */
  restForward: 0.08,
  arcForward: 0.05,
  /** 飲むときの顎上げ（rad）。motions.ts の gm の headX の最大と同じ */
  chinUp: 0.14,
}
/** マグの底からふちまでの高さと、ふちの半径（StudioGmMug の形） */
const RIM = { height: 0.116 * PHOTO_STUDIO.gmMug.scale, radius: 0.057 * PHOTO_STUDIO.gmMug.scale }
/**
 * StudioGmMug の GM の文字は少し横を向いているので、体の正面を向くまでマグを回す（rad）。
 * 最初の構図は正面なので、文字も正面に見える。カメラや回転には連動させない
 */
const LABEL_TURN = 0.28

/**
 * 腕の短い体型（#375 など女の子の体）用。骨の長さは同じでも、見える腕は手首の手前で終わっている。
 * 骨で合わせると手が取っ手に届かないので、見える手のひらを取っ手に合わせる（m）。
 */
const SHORT_ARM = {
  /** 見える腕がこれより短ければ、この持ち方にする */
  minShortfall: 0.05,
  /** ふつうの体型の、手首の骨から指のつけ根まで */
  palm: 0.1,
  /** 胸の前で持つときのマグの位置（右肩の骨から）。ふつうの体型と同じ場所 */
  rest: new Vector3(0.1, -0.13, 0.28),
  /** 取っ手の、持つところ（マグの座標）。指が手前にかかるよう少し前 */
  handle: new Vector3(-0.082, 0.088, 0.034).multiplyScalar(PHOTO_STUDIO.gmMug.scale),
}

const X = new Vector3(1, 0, 0)
const Y = new Vector3(0, 1, 0)
const grip = new Vector3()
const restPosition = new Vector3()
const rim = new Vector3()
const mouthTarget = new Vector3()
const handTarget = new Vector3()
const shoulder = new Vector3()
const elbow = new Vector3()
const hand = new Vector3()
const reach = new Vector3()
const pole = new Vector3()
const elbowTarget = new Vector3()
const from = new Vector3()
const to = new Vector3()
const turn = new Quaternion()
const tilt = new Quaternion()
const swing = new Quaternion()
const boneWorld = new Quaternion()
const parentWorld = new Quaternion()

/**
 * 口の位置（頭の骨の座標）。直立させた状態で呼び、顎を上げて 1 回だけ測る。
 * あごひげが口より前に出ていれば、傾けたマグの胴がひげに触れるところまで手前にする
 */
export function measureMouth(vrm: VRM, root: Object3D) {
  const head = vrm.humanoid.getNormalizedBoneNode(VRMHumanBoneName.Head)
  if (!head) return null
  // 顎を上げると、あごひげの下の端が前へ出る
  head.rotation.x = SIP.chinUp
  vrm.update(0)
  root.updateWorldMatrix(true, false)
  root.updateMatrixWorld(true)
  const forward = new Vector3(0, 0, 1).transformDirection(root.matrixWorld)
  const mouth = head.getWorldPosition(new Vector3()).add(new Vector3(0, SIP.mouthHeight, 0).applyQuaternion(head.getWorldQuaternion(boneWorld)))
  const right = new Vector3().crossVectors(Y, forward)
  const back = forward.clone().negate()
  const raycaster = new Raycaster()
  /** 首の骨の真上から見た、顔の表面の出っ張り */
  const surface = (x: number, y: number) => {
    raycaster.set(mouth.clone().addScaledVector(right, x).addScaledVector(Y, y).addScaledVector(forward, 1), back)
    const hit = raycaster.intersectObject(vrm.scene, true)[0]
    return hit ? 1 - hit.distance : null
  }

  let depth = surface(0, 0) ?? 0.2
  tilt.setFromAxisAngle(X, -SIP.tilt)
  rim.set(0, RIM.height, -RIM.radius).applyQuaternion(tilt)
  for (const down of [0, 0.25, 0.5, 0.75, 1]) {
    for (const side of [-0.8, 0, 0.8]) {
      // ふちの奥側を基準にした、胴の奥側の点
      const point = new Vector3(side, 0, -Math.sqrt(1 - side * side)).multiplyScalar(RIM.radius)
      point.y = RIM.height * (1 - down)
      point.applyQuaternion(tilt).sub(rim)
      const face = surface(point.x, point.y)
      if (face !== null) depth = Math.max(depth, face - point.z)
    }
  }
  mouth.addScaledVector(forward, depth + SIP.gap)
  const local = head.worldToLocal(mouth)
  head.rotation.x = 0
  vrm.update(0)
  root.updateMatrixWorld(true)
  return local
}

/** 骨を、今の from 向きが to 向きになるだけ回す（余計なねじりは入れない） */
function aimBone(bone: Object3D, origin: Vector3, current: Vector3, target: Vector3) {
  from.subVectors(current, origin).normalize()
  to.subVectors(target, origin).normalize()
  swing.setFromUnitVectors(from, to)
  bone.getWorldQuaternion(boneWorld).premultiply(swing)
  if (bone.parent) boneWorld.premultiply(bone.parent.getWorldQuaternion(parentWorld).invert())
  bone.quaternion.copy(boneWorld)
  bone.updateWorldMatrix(false, true)
}

/** 右手が target（ワールド）に届くよう、肩とひじを曲げる。palmOffset は手首の骨から見える手のひらまで（先端向きが正） */
function reachRightHand(vrm: VRM, root: Object3D, target: Vector3, palmOffset = 0) {
  const upper = vrm.humanoid.getNormalizedBoneNode(VRMHumanBoneName.RightUpperArm)
  const lower = vrm.humanoid.getNormalizedBoneNode(VRMHumanBoneName.RightLowerArm)
  const wrist = vrm.humanoid.getNormalizedBoneNode(VRMHumanBoneName.RightHand)
  if (!upper || !lower || !wrist) return
  upper.getWorldPosition(shoulder)
  lower.getWorldPosition(elbow)
  wrist.getWorldPosition(hand)
  const a = shoulder.distanceTo(elbow)
  const b = elbow.distanceTo(hand) + palmOffset
  reach.subVectors(target, shoulder)
  const distance = MathUtils.clamp(reach.length(), Math.abs(a - b) + 0.01, a + b - 0.005)
  reach.normalize()

  // ひじは下・少し外へ
  pole.set(-SIP.elbowOut, -1, 0).transformDirection(root.matrixWorld)
  pole.addScaledVector(reach, -pole.dot(reach)).normalize()
  const along = (a * a - b * b + distance * distance) / (2 * distance)
  const side = Math.sqrt(Math.max(0, a * a - along * along))
  elbowTarget.copy(shoulder).addScaledVector(reach, along).addScaledVector(pole, side)

  aimBone(upper, shoulder, elbow, elbowTarget)
  lower.getWorldPosition(elbow)
  wrist.getWorldPosition(hand)
  aimBone(lower, elbow, hand, target)
}

/**
 * マグを置く。sip = 0 で胸の前、1 で口もと。
 * 位置も傾きも体に対して決まり、カメラの角度や回転では変わらない。
 */
export function placeGmMug(
  vrm: VRM,
  root: Group,
  mug: Group,
  mouth: Vector3 | null,
  sip: number,
) {
  followRightHandProp(vrm, mug, root, PHOTO_STUDIO.gmMug)
  const wrist = vrm.humanoid.getNormalizedBoneNode(VRMHumanBoneName.RightHand)
  const head = vrm.humanoid.getNormalizedBoneNode(VRMHumanBoneName.Head)
  if (!wrist || !head || !mouth) return

  const shortfall = ((1 - getHandPropArmFitScale(vrm)) * HAND_PROP_ARM_FIT.referenceMeshWidth) / 2
  const isShortArm = shortfall > SHORT_ARM.minShortfall
  if (isShortArm) {
    const upper = vrm.humanoid.getNormalizedBoneNode(VRMHumanBoneName.RightUpperArm)
    if (upper) mug.position.copy(root.worldToLocal(upper.getWorldPosition(shoulder))).add(SHORT_ARM.rest)
  }
  restPosition.copy(mug.position)
  wrist.getWorldPosition(hand)
  grip.copy(restPosition).sub(root.worldToLocal(hand))
  restPosition.z += SIP.restForward

  // 文字を正面に向けたまま、まっすぐ奥へ傾ける
  tilt.setFromAxisAngle(X, -SIP.tilt * sip)
  turn.setFromAxisAngle(Y, LABEL_TURN)
  mug.quaternion.copy(tilt).multiply(turn)

  // 顔に触れるのは、ふちの奥側
  rim.set(0, RIM.height, -RIM.radius).applyQuaternion(tilt)
  root.worldToLocal(head.localToWorld(mouthTarget.copy(mouth))).sub(rim)
  mug.position.lerpVectors(restPosition, mouthTarget, sip)
  mug.position.z += Math.sin(Math.PI * sip) * SIP.arcForward

  if (isShortArm) {
    handTarget.copy(SHORT_ARM.handle).applyQuaternion(mug.quaternion).add(mug.position)
    reachRightHand(vrm, root, root.localToWorld(handTarget), SHORT_ARM.palm - shortfall)
    return
  }
  grip.applyQuaternion(mug.quaternion)
  reachRightHand(vrm, root, root.localToWorld(handTarget.copy(mug.position).sub(grip)))
}
