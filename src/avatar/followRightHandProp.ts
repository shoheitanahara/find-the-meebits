import { VRM, VRMHumanBoneName } from '@pixiv/three-vrm'
import { Group, Vector3 } from 'three'
import { applyHandPropFit } from './vrmHandPropFit'

const handWorld = new Vector3()

type HandPropOffsets = {
  handOffsetX?: number
  handOffsetY: number
  handOffsetZ: number
  fallbackPosition: readonly [number, number, number]
}

/** 右手ボーンへ小道具を追従（ピストル／マグ共通）。細い mesh は肩方向へ引き戻す。 */
export function followRightHandProp(
  vrm: VRM | null,
  prop: Group | null,
  root: Group | null,
  offsets: HandPropOffsets,
) {
  if (!vrm || !prop || !root) return
  const hand =
    vrm.humanoid.getNormalizedBoneNode(VRMHumanBoneName.RightHand) ??
    vrm.humanoid.getNormalizedBoneNode(VRMHumanBoneName.RightLowerArm)
  const { handOffsetX = 0, handOffsetY, handOffsetZ, fallbackPosition } = offsets
  if (!hand) {
    prop.position.set(fallbackPosition[0], fallbackPosition[1], fallbackPosition[2])
    prop.rotation.set(0, 0, 0)
    return
  }
  hand.getWorldPosition(handWorld)
  root.worldToLocal(handWorld)
  applyHandPropFit(vrm, root, {
    handLocal: handWorld,
    target: prop.position,
    handOffsetX,
    handOffsetY,
    handOffsetZ,
  })
  prop.rotation.set(0, 0, 0)
}
