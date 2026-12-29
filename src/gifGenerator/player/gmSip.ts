import type { VRM } from '@pixiv/three-vrm'
import { VRMHumanBoneName } from '@pixiv/three-vrm'
import { MathUtils, Quaternion, Raycaster, Vector3, type Group, type Object3D } from 'three'
import { followRightHandProp } from '../../avatar/followRightHandProp'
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
}
/** マグの底からふちまでの高さと、ふちの半径（StudioGmMug の形） */
const RIM = { height: 0.116 * PHOTO_STUDIO.gmMug.scale, radius: 0.057 * PHOTO_STUDIO.gmMug.scale }
/**
 * マグの GM の文字が向いている角度（StudioGmMug）。最初の構図ではカメラの正面にあたる。
 * この向きへまっすぐ傾けると、飲むときも文字が斜めにならない。カメラや回転には連動させない
 */
const LABEL_YAW = -0.28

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

/** 口の位置（頭の骨の座標）。直立させた状態で 1 回だけ測る */
export function measureMouth(vrm: VRM, root: Object3D) {
  const head = vrm.humanoid.getNormalizedBoneNode(VRMHumanBoneName.Head)
  if (!head) return null
  root.updateWorldMatrix(true, true)
  const forward = new Vector3(0, 0, 1).transformDirection(root.matrixWorld)
  const mouth = head.getWorldPosition(new Vector3()).addScaledVector(Y, SIP.mouthHeight)
  const start = mouth.clone().addScaledVector(forward, 1)
  const hit = new Raycaster(start, forward.clone().negate()).intersectObject(vrm.scene, true)[0]
  mouth.addScaledVector(forward, (hit ? 1 - hit.distance : 0.2) + SIP.gap)
  return head.worldToLocal(mouth)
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

/** 右手が target（ワールド）に届くよう、肩とひじを曲げる */
function reachRightHand(vrm: VRM, root: Object3D, target: Vector3) {
  const upper = vrm.humanoid.getNormalizedBoneNode(VRMHumanBoneName.RightUpperArm)
  const lower = vrm.humanoid.getNormalizedBoneNode(VRMHumanBoneName.RightLowerArm)
  const wrist = vrm.humanoid.getNormalizedBoneNode(VRMHumanBoneName.RightHand)
  if (!upper || !lower || !wrist) return
  upper.getWorldPosition(shoulder)
  lower.getWorldPosition(elbow)
  wrist.getWorldPosition(hand)
  const a = shoulder.distanceTo(elbow)
  const b = elbow.distanceTo(hand)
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

  restPosition.copy(mug.position)
  wrist.getWorldPosition(hand)
  grip.copy(restPosition).sub(root.worldToLocal(hand))

  // 文字の向きへまっすぐ傾ける。取っ手の向きは変えない
  tilt.setFromAxisAngle(X, -SIP.tilt * sip)
  turn.setFromAxisAngle(Y, LABEL_YAW)
  mug.quaternion.copy(turn).multiply(tilt).multiply(turn.invert())

  // 顔に触れるのは、ふちの奥側
  rim.set(-Math.sin(LABEL_YAW) * RIM.radius, RIM.height, -Math.cos(LABEL_YAW) * RIM.radius).applyQuaternion(mug.quaternion)
  root.worldToLocal(head.localToWorld(mouthTarget.copy(mouth))).sub(rim)
  mug.position.lerpVectors(restPosition, mouthTarget, sip)

  grip.applyQuaternion(mug.quaternion)
  reachRightHand(vrm, root, root.localToWorld(handTarget.copy(mug.position).sub(grip)))
}
