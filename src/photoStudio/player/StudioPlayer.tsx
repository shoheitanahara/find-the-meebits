import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group, Mesh, Object3D, Vector3 } from 'three'
import { VRM, VRMHumanBoneName } from '@pixiv/three-vrm'
import { MeebitSilhouette } from '../../avatar/MeebitSilhouette'
import { useVRMModel } from '../../avatar/useVRMModel'
import { applyHandPropFit, clearHandPropArmFitCache } from '../../avatar/vrmHandPropFit'
import { VRM_WORLD_SCALE } from '../../game/gameConfig'
import { ShootingPistol } from '../../shootingGallery/world/ShootingPistol'
import { getBackground, PHOTO_STUDIO } from '../config'
import { computeGroundLift } from '../customPose/customPoseGrounding'
import {
  applyCustomPose,
  captureCustomPose,
  resetCustomPoseBones,
  type CustomPose,
} from '../customPose/customPoseModel'
import { setCustomPoseVrm } from '../customPose/customPoseRuntime'
import { applyStudioPose } from '../poses'
import { applyStudioVrmShading } from '../studioVrmShading'
import { usePhotoStudioStore } from '../store'
import { StudioFigurePedestal } from '../world/StudioFigurePedestal'
import { StudioGmMug } from '../world/StudioGmMug'
import { PopcornBucket } from '../../world/popcorn/PopcornBucket'
import {
  getLeftSideOfBody,
  getLeftWristWorld,
  placeDrinkAtHand,
  placePopcornAtHand,
} from '../../world/popcorn/usePopcornCarry'
import { DrinkCan, HAND_CAN_SCALE } from '../../top/treats/TreatProps'
import { TetheredBalloon } from '../../top/treats/TetheredBalloon'
import { StudioSitChair } from '../world/StudioSitChair'
import { StudioSleepSofa } from '../world/StudioSleepSofa'

const handWorld = new Vector3()

/**
 * パーク共通ポーズ（歩行・射撃など）は毎フレーム 35〜62% ずつ目標へ補間する。
 * カスタムのベースとして読み取るときは、収束するまで繰り返し当てる。
 */
const BASE_POSE_SETTLE_ITERATIONS = 40

/** 射撃ポーズ時はフラッシュ／リコイルを出さない。 */
const IDLE_PISTOL_TIMING = { fireFlashUntil: 0, recoilUntil: 0 }

function enableStudioShadows(root: Object3D) {
  root.traverse((obj) => {
    if (!(obj instanceof Mesh)) return
    obj.castShadow = true
    obj.receiveShadow = false
  })
}

type HandPropOffsets = {
  handOffsetX?: number
  handOffsetY: number
  handOffsetZ: number
  fallbackPosition: readonly [number, number, number]
}

/** 右手ボーンへ小道具を追従（ピストル／マグ共通）。細い mesh は肩方向へ引き戻す。 */
function followRightHandProp(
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

/** スタジオ中央のプレイヤー Meebit（位置固定・ドラッグで回転）。 */
export function StudioPlayer() {
  const rootRef = useRef<Group>(null)
  /** カスタムポーズの接地補正（y のみ） */
  const liftRef = useRef<Group>(null)
  const groundStateRef = useRef<{
    pose: CustomPose | null
    vrm: VRM | null
    grounded: boolean
    measuredAt: number
  }>({ pose: null, vrm: null, grounded: true, measuredAt: 0 })
  /** ポーズ切替の検出（切替時に全ボーンを rest へ戻す） */
  const appliedPoseRef = useRef<{ poseId: string | null; vrm: VRM | null }>({
    poseId: null,
    vrm: null,
  })
  const pistolAnchorRef = useRef<Group>(null)
  const mugAnchorRef = useRef<Group>(null)
  const popcornAnchorRef = useRef<Group>(null)
  const drinkAnchorRef = useRef<Group>(null)
  const meebitNumber = usePhotoStudioStore((state) => state.meebitNumber)
  const poseId = usePhotoStudioStore((state) => state.poseId)
  const rotYaw = usePhotoStudioStore((state) => state.rotYaw)
  const backgroundId = usePhotoStudioStore((state) => state.backgroundId)
  const gmMugColorId = usePhotoStudioStore((state) => state.gmMugColorId)
  const popcornFlavorId = usePhotoStudioStore((state) => state.popcornFlavorId)
  const drinkId = usePhotoStudioStore((state) => state.drinkId)
  const balloonColorId = usePhotoStudioStore((state) => state.balloonColorId)
  const { vrmRef, vrmScene, status, update } = useVRMModel(meebitNumber, true, 0, true, true)
  const isShoot = poseId === 'shoot'
  const isGm = poseId === 'gm'
  const isPopcorn = poseId === 'popcorn'
  const isDrink = poseId === 'drink'
  const isBalloon = poseId === 'balloon'
  const isJump = poseId === 'jump'
  const isFigure = poseId === 'figure'
  const isSleep = poseId === 'sleep'
  const isCustom = poseId === 'custom'
  const sleepBody = PHOTO_STUDIO.sleepSofa.body
  const letterColor = getBackground(backgroundId).color
  const groundY =
    PHOTO_STUDIO.modelGroundY + (isJump ? PHOTO_STUDIO.jumpLiftY : 0)

  useEffect(() => {
    if (status !== 'ready' || !vrmRef.current) return
    clearHandPropArmFitCache(vrmRef.current)
    applyStudioVrmShading(vrmRef.current)
    enableStudioShadows(vrmRef.current.scene)
    setCustomPoseVrm(vrmRef.current)
    return () => setCustomPoseVrm(null)
  }, [status, meebitNumber, vrmRef, vrmScene])

  useFrame((_, delta) => {
    const vrm = vrmRef.current
    const applied = appliedPoseRef.current
    if (vrm && (applied.poseId !== poseId || applied.vrm !== vrm)) {
      resetCustomPoseBones(vrm)
      appliedPoseRef.current = { poseId, vrm }
    }
    if (isCustom && vrm) {
      applyCustomPoseFrame(vrm, delta)
      return
    }
    if (liftRef.current) liftRef.current.position.y = 0
    applyStudioPose(vrm, poseId)
    if (isShoot) {
      followRightHandProp(
        vrmRef.current,
        pistolAnchorRef.current,
        rootRef.current,
        PHOTO_STUDIO.shootPistol,
      )
    } else if (isGm) {
      followRightHandProp(
        vrmRef.current,
        mugAnchorRef.current,
        rootRef.current,
        PHOTO_STUDIO.gmMug,
      )
    } else if (isPopcorn) {
      // カップはパークと同じく左手
      if (popcornAnchorRef.current) {
        placePopcornAtHand(vrmRef.current, rootRef.current, popcornAnchorRef.current)
      }
    } else if (isDrink) {
      if (drinkAnchorRef.current) {
        placeDrinkAtHand(vrmRef.current, rootRef.current, drinkAnchorRef.current)
      }
    }
    update(Math.min(delta, 0.05))
  })

  /** カスタム: ベース読み取り → 適用 → 接地補正 */
  function applyCustomPoseFrame(vrm: VRM, delta: number) {
    const store = usePhotoStudioStore.getState()
    if (store.customPoseBaseRequest || !store.customPose) {
      const baseId = store.customPoseBaseRequest ?? 'attention'
      resetCustomPoseBones(vrm)
      for (let i = 0; i < BASE_POSE_SETTLE_ITERATIONS; i++) applyStudioPose(vrm, baseId)
      store.resolveCustomPoseBase(captureCustomPose(vrm))
    }
    const { customPose, customPoseGrounded } = usePhotoStudioStore.getState()
    if (!customPose) return
    applyCustomPose(vrm, customPose)
    update(Math.min(delta, 0.05))

    const lift = liftRef.current
    if (!lift) return
    if (!customPoseGrounded) {
      lift.position.y = 0
      groundStateRef.current.grounded = false
      return
    }
    const ground = groundStateRef.current
    const now = performance.now()
    const changed =
      ground.pose !== customPose || ground.vrm !== vrm || !ground.grounded
    if (!changed) return
    if (now - ground.measuredAt < PHOTO_STUDIO.customPose.groundMeasureIntervalMs) return
    lift.position.y = computeGroundLift(
      vrm,
      lift,
      () => applyStudioPose(vrm, 'attention'),
      () => applyCustomPose(vrm, customPose),
    )
    groundStateRef.current = { pose: customPose, vrm, grounded: true, measuredAt: now }
  }

  return (
    <group
      ref={rootRef}
      position={[0, groundY, 0]}
      rotation={[0, rotYaw, 0]}
    >
      {poseId === 'sit' ? <StudioSitChair /> : null}
      {isSleep ? <StudioSleepSofa /> : null}
      {isFigure ? <StudioFigurePedestal /> : null}
      <group
        position={
          isSleep
            ? [sleepBody.position[0], sleepBody.position[1], sleepBody.position[2]]
            : [0, isFigure ? PHOTO_STUDIO.figurePedestal.modelLiftY : 0, 0]
        }
        rotation={
          isSleep
            ? [sleepBody.rotation[0], sleepBody.rotation[1], sleepBody.rotation[2]]
            : [0, 0, 0]
        }
      >
        <group position={[0, isSleep ? sleepBody.hipsOffsetY : 0, 0]}>
          <group ref={liftRef}>
            {vrmScene ? (
              <primitive object={vrmScene} scale={VRM_WORLD_SCALE * PHOTO_STUDIO.modelScale} />
            ) : (
              <MeebitSilhouette />
            )}
          </group>
        </group>
      </group>
      {isShoot ? (
        <group
          ref={pistolAnchorRef}
          position={[
            PHOTO_STUDIO.shootPistol.fallbackPosition[0],
            PHOTO_STUDIO.shootPistol.fallbackPosition[1],
            PHOTO_STUDIO.shootPistol.fallbackPosition[2],
          ]}
        >
          <ShootingPistol
            visible
            getFireTiming={() => IDLE_PISTOL_TIMING}
          />
        </group>
      ) : null}
      {isGm ? (
        <group
          ref={mugAnchorRef}
          position={[
            PHOTO_STUDIO.gmMug.fallbackPosition[0],
            PHOTO_STUDIO.gmMug.fallbackPosition[1],
            PHOTO_STUDIO.gmMug.fallbackPosition[2],
          ]}
        >
          <StudioGmMug letterColor={letterColor} colorId={gmMugColorId} />
        </group>
      ) : null}
      {isPopcorn ? (
        <group ref={popcornAnchorRef}>
          <PopcornBucket flavor={popcornFlavorId} />
        </group>
      ) : null}
      {isDrink ? (
        <group ref={drinkAnchorRef}>
          <DrinkCan drink={drinkId} scale={HAND_CAN_SCALE} />
        </group>
      ) : null}
      {isBalloon ? (
        <TetheredBalloon
          key={`${meebitNumber}-${balloonColorId}`}
          colorId={balloonColorId}
          getAnchor={(out) => getLeftWristWorld(vrmRef.current, out)}
          getBody={(center, outward) => getLeftSideOfBody(rootRef.current, center, outward)}
          length={0.95}
        />
      ) : null}
    </group>
  )
}
