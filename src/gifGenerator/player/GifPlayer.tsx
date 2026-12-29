import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Mesh, MeshStandardMaterial, PerspectiveCamera, type Group, type Object3D, type Vector3 } from 'three'
import { MeebitSilhouette } from '../../avatar/MeebitSilhouette'
import { useVRMModel } from '../../avatar/useVRMModel'
import { measureHandPropFit } from '../../avatar/vrmHandPropFit'
import { VRM_WORLD_SCALE } from '../../game/gameConfig'
import { getBackground, PHOTO_STUDIO } from '../../photoStudio/config'
import { resetCustomPoseBones } from '../../photoStudio/customPose/customPoseModel'
import { useContactShade } from '../../photoStudio/contactShade'
import { applyStudioVrmShading } from '../../photoStudio/studioVrmShading'
import { usePhotoStudioStore } from '../../photoStudio/store'
import { StudioGmMug } from '../../photoStudio/world/StudioGmMug'
import type { LoadingStatus } from '../../types/game'
import { isFlatCaption } from '../caption/drawCaption'
import { measureHeadTop, placeBackdropCaption, placeHeadCaption } from '../caption/placeCaption'
import { loadCaptionFont } from '../caption/dotText'
import { createVoxelText, type VoxelText } from '../caption/voxelText'
import { GIF_GENERATOR, getFrameCount } from '../config'
import { setGifStage } from '../export/exportGif'
import { createMotionBody } from '../motion/motionPose'
import { applyMotion, getCaptionScale, getMotion, gmSip } from '../motion/motions'
import { useGifStore } from '../store'
import { measureMouth, placeGmMug } from './gmSip'

/**
 * 静止画と違い、回る・振り向く途中で面がライトを正反射すると、一瞬だけ白く光って見える。
 * 動画では完全なつや消しにする。
 */
function removeGloss(root: Object3D) {
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    for (const material of materials) {
      if (material instanceof MeshStandardMaterial) {
        material.roughness = 1
        material.metalness = 0
      }
    }
  })
}

/** 立体文字の形。文字を変えるか、フォントが届いたら作り直す */
function useVoxelText() {
  const caption = useGifStore((state) => state.caption)
  const enabled = useGifStore((state) => !isFlatCaption(state.captionStyle))
  const [text, setText] = useState<VoxelText | null>(null)

  useEffect(() => {
    let active = true
    if (enabled) void loadCaptionFont(caption).then(() => active && setText(createVoxelText(caption)))
    else setText(null)
    return () => {
      active = false
    }
  }, [caption, enabled])

  useEffect(() => () => text?.geometry.dispose(), [text])
  return text
}

export function GifPlayer({ onStatus }: { onStatus: (status: LoadingStatus) => void }) {
  const rootRef = useRef<Group>(null)
  const bodyRef = useRef<Group>(null)
  const flipRef = useRef<Group>(null)
  const mugRef = useRef<Group>(null)
  const mouthRef = useRef<Vector3>(null)
  const captionRef = useRef<Mesh>(null)
  const headTopRef = useRef(0.45)
  const motionBodyRef = useRef(createMotionBody())
  const phaseRef = useRef(0)
  const gl = useThree((state) => state.gl)
  const scene = useThree((state) => state.scene)
  const camera = useThree((state) => state.camera)
  const meebitNumber = usePhotoStudioStore((state) => state.meebitNumber)
  const backgroundId = usePhotoStudioStore((state) => state.backgroundId)
  const gmMugColorId = usePhotoStudioStore((state) => state.gmMugColorId)
  const motionId = useGifStore((state) => state.motionId)
  const captionColor = useGifStore((state) => state.captionColor)
  const isBackdrop = useGifStore((state) => state.captionStyle === 'backdrop')
  const text = useVoxelText()
  const attachContactShade = useContactShade()
  const { vrmRef, vrmScene, status } = useVRMModel(meebitNumber, true, 0, true, true)

  /** 位相 t の見た目を作る。プレビューも書き出しもこれだけを使う */
  const applyPhase = useCallback(
    (t: number) => {
      const vrm = vrmRef.current
      const root = rootRef.current
      if (!vrm || !root) return
      const id = useGifStore.getState().motionId
      const body = motionBodyRef.current
      applyMotion(vrm, id, t, body)
      root.position.x = body.slide
      root.rotation.y = usePhotoStudioStore.getState().rotYaw + body.yaw
      bodyRef.current?.position.set(body.x, body.y, 0)
      if (flipRef.current) flipRef.current.rotation.x = body.flip
      if (mugRef.current) {
        placeGmMug(vrm, root, mugRef.current, mouthRef.current, gmSip(t))
      }
      vrm.update(0)

      if (!(camera instanceof PerspectiveCamera)) return
      const caption = captionRef.current
      if (!caption || !text) return
      const scale = getCaptionScale(id, t)
      if (isBackdrop) placeBackdropCaption(caption, text, camera, Math.hypot(camera.position.x, camera.position.z), scale)
      else placeHeadCaption(caption, text, vrm, camera, headTopRef.current, scale)
    },
    [vrmRef, camera, text, isBackdrop],
  )

  // 測り終わる前のコマを出さないよう、描画より先に済ませる
  useLayoutEffect(() => {
    onStatus(status)
    const vrm = vrmRef.current
    if (status !== 'ready' || !vrm) return
    applyStudioVrmShading(vrm)
    removeGloss(vrm.scene)
    attachContactShade(vrm.scene)
    resetCustomPoseBones(vrm)
    vrm.update(0)
    const root = rootRef.current
    if (!root) return
    // 前の Meebit の動きの途中で入れ替わっても、体型はいつも同じ姿勢・同じ向きで測る
    root.position.x = 0
    bodyRef.current?.position.set(0, 0, 0)
    if (flipRef.current) flipRef.current.rotation.x = 0
    // 腕の長さ。ここで全部の行列も更新される（SkinnedMesh の変形は updateMatrixWorld を通さないと古いまま）
    measureHandPropFit(vrm, root, GIF_GENERATOR.defaultStage.yaw)
    headTopRef.current = measureHeadTop(vrm)
    mouthRef.current = measureMouth(vrm, root)
  }, [status, vrmRef, vrmScene, onStatus, attachContactShade])

  useEffect(() => {
    if (status !== 'ready' || !(camera instanceof PerspectiveCamera)) return
    setGifStage({ gl, scene, camera, applyPhase })
    return () => setGifStage(null)
  }, [status, gl, scene, camera, applyPhase])

  // 動きを選び直したら、頭から見せる
  useEffect(() => {
    phaseRef.current = 0
  }, [motionId])

  useFrame((_, delta) => {
    const { speed, fps, progress } = useGifStore.getState()
    if (progress !== null) return
    const { seconds } = getMotion(motionId)
    phaseRef.current = (phaseRef.current + (Math.min(delta, 0.1) * speed) / seconds) % 1
    // 書き出す GIF と同じコマ割りで見せる
    const frames = getFrameCount(seconds, speed, fps)
    applyPhase(Math.floor(phaseRef.current * frames) / frames)
  })

  return (
    <>
      <group ref={rootRef} position={[0, PHOTO_STUDIO.modelGroundY, 0]}>
        <group ref={bodyRef}>
          <group ref={flipRef} position={[0, GIF_GENERATOR.flipPivotY, 0]}>
            <group position={[0, -GIF_GENERATOR.flipPivotY, 0]}>
              {vrmScene ? (
                <primitive object={vrmScene} scale={VRM_WORLD_SCALE * PHOTO_STUDIO.modelScale} />
              ) : (
                <MeebitSilhouette />
              )}
            </group>
          </group>
        </group>
        {motionId === 'gm' && vrmScene ? (
          <group ref={mugRef}>
            <StudioGmMug letterColor={getBackground(backgroundId).color} colorId={gmMugColorId} />
          </group>
        ) : null}
      </group>
      {text ? (
        <mesh ref={captionRef} geometry={text.geometry} visible={false}>
          {/* 選んだ色をそのまま見せつつ、側面だけ少し暗くして厚みを出す */}
          <meshLambertMaterial color={captionColor} emissive={captionColor} emissiveIntensity={0.45} toneMapped={false} />
        </mesh>
      ) : null}
    </>
  )
}
