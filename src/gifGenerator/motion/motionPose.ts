import { VRM, VRMHumanBoneName } from '@pixiv/three-vrm'
import { Euler, Matrix4 } from 'three'
import { VRM_WORLD_SCALE } from '../../game/gameConfig'

/**
 * GIF 用の全身ポーズ。骨の向きは clubDance と同じ:
 * 上体の X は負で前かがみ、頭の X は正で顎上げ、ももの X は正で前。
 * 腕は memory-bank/meebitVrmArms.md の規約（ねじりは手を振る動きだけ）。
 */
export const createMotionPose = () => ({
  /** 両ひざの曲げ（足裏は床についたまま、腰が下がる） */
  crouch: 0,
  /** 片足を持ち上げる量 */
  liftL: 0,
  liftR: 0,
  /** 腰の左右移動（m, + が体の右）。足は床に残る */
  shift: 0,
  /** 足ごと横へ動く距離（m, + が画面の右） */
  slide: 0,
  /** 体ごと浮く高さ（m） */
  hop: 0,
  /** 体ごとの向き・後方への回転（rad） */
  yaw: 0,
  flip: 0,
  /** 腰。足は床に残るよう、ももで打ち消す */
  hipsX: 0,
  hipsZ: 0,
  spineX: 0,
  spineY: 0,
  spineZ: 0,
  chestX: 0,
  chestY: 0,
  chestZ: 0,
  headX: 0,
  headY: 0,
  headZ: 0,
  /** 腕（左右とも、前 = 正 / 上がる = 正 / ひじの曲げ = 正） */
  armFwdL: 0,
  armFwdR: 0,
  armUpL: 0,
  armUpR: 0,
  armTwistL: 0,
  armTwistR: 0,
  elbowL: 0,
  elbowR: 0,
  handL: 0,
  handR: 0,
})
export type MotionPose = ReturnType<typeof createMotionPose>

/** 位相 t（0..1）の姿勢を p に書く。書かなかった値は 0（直立） */
export type PoseFn = (p: MotionPose, t: number) => void

/** 骨では表せない、体ごとの動き。モデルを包む group に入れる */
export type MotionBody = {
  x: number
  y: number
  yaw: number
  flip: number
  slide: number
}

export const createMotionBody = (): MotionBody => ({ x: 0, y: 0, yaw: 0, flip: 0, slide: 0 })

/** 腕を自然に下ろした角度（パークの立ち姿と同じ） */
const ARM_REST_Z = 1.35

const reachMatrix = new Matrix4()
const reachStep = new Matrix4()
const reachEuler = new Euler()

/**
 * 右の上腕を前へ差し出す。ひじを曲げると前腕がまっすぐ上へ起きる向きにそろえる。
 * forward: 0 = 真横 / π/2 = 真正面、drop: 水平から下げる角度（rad）
 */
export function reachRightArm(p: MotionPose, forward: number, drop: number) {
  reachMatrix.makeRotationY(forward)
  reachMatrix.multiply(reachStep.makeRotationZ(-drop))
  reachMatrix.multiply(reachStep.makeRotationX(Math.PI / 2))
  reachEuler.setFromRotationMatrix(reachMatrix)
  p.armFwdR = reachEuler.x
  p.armTwistR = -reachEuler.y
  p.armUpR = reachEuler.z + ARM_REST_Z
}

function legLength(vrm: VRM) {
  const knee = vrm.humanoid.getNormalizedBoneNode(VRMHumanBoneName.LeftLowerLeg)
  const foot = vrm.humanoid.getNormalizedBoneNode(VRMHumanBoneName.LeftFoot)
  return (Math.abs(knee?.position.y ?? 0.35) + Math.abs(foot?.position.y ?? 0.35)) * VRM_WORLD_SCALE
}

export function applyMotionPose(vrm: VRM, p: MotionPose, body: MotionBody) {
  const leg = legLength(vrm)
  body.x = -p.shift
  body.y = p.hop - leg * (1 - Math.cos(p.crouch))
  body.yaw = p.yaw
  body.flip = p.flip
  body.slide = p.slide

  const set = (name: VRMHumanBoneName, x: number, y: number, z: number) =>
    vrm.humanoid.getNormalizedBoneNode(name)?.rotation.set(x, y, z)

  set(VRMHumanBoneName.Hips, p.hipsX, 0, p.hipsZ)
  set(VRMHumanBoneName.Spine, p.spineX, p.spineY, p.spineZ - p.hipsZ)
  set(VRMHumanBoneName.Chest, p.chestX, p.chestY, p.chestZ)
  set(VRMHumanBoneName.Head, p.headX, p.headY, p.headZ)

  const legZ = -p.shift / leg - p.hipsZ
  set(VRMHumanBoneName.LeftUpperLeg, p.crouch + p.liftL - p.hipsX, 0, legZ)
  set(VRMHumanBoneName.RightUpperLeg, p.crouch + p.liftR - p.hipsX, 0, legZ)
  set(VRMHumanBoneName.LeftLowerLeg, -p.crouch * 2 - p.liftL * 1.5, 0, 0)
  set(VRMHumanBoneName.RightLowerLeg, -p.crouch * 2 - p.liftR * 1.5, 0, 0)
  set(VRMHumanBoneName.LeftFoot, p.crouch + p.liftL * 0.4, 0, 0)
  set(VRMHumanBoneName.RightFoot, p.crouch + p.liftR * 0.4, 0, 0)

  set(VRMHumanBoneName.LeftUpperArm, p.armFwdL, p.armTwistL, ARM_REST_Z - p.armUpL)
  set(VRMHumanBoneName.RightUpperArm, p.armFwdR, -p.armTwistR, -ARM_REST_Z + p.armUpR)
  set(VRMHumanBoneName.LeftLowerArm, 0, -p.elbowL, 0)
  set(VRMHumanBoneName.RightLowerArm, 0, p.elbowR, 0)
  set(VRMHumanBoneName.LeftHand, 0, 0, p.handL)
  set(VRMHumanBoneName.RightHand, 0, 0, p.handR)
}
