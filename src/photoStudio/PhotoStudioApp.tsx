import { Suspense, useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { ACESFilmicToneMapping } from 'three'
import { usePlayerStore } from '../stores/playerStore'
import { ParkReturnButton } from '../ui/ParkReturnButton'
import {
  LANGUAGE_SWITCHER_ATTRACTION_CLASS,
  LanguageSwitcher,
} from '../ui/LanguageSwitcher'
import { TargetPreviewCapture } from '../ui/TargetPreviewCapture'
import { unlockAudioIfNeeded } from '../ui/sfx'
import { PHOTO_STUDIO, clampMeebitId } from './config'
import { StudioGlBridge } from './capture/studioGlBridge'
import { CustomPoseMarkers } from './customPose/CustomPoseMarkers'
import { StudioPlayer } from './player/StudioPlayer'
import { usePhotoStudioStore } from './store'
import {
  PhotoStudioControls,
  PhotoStudioDragLayer,
  PhotoStudioPreviewChrome,
  PhotoStudioStartScreen,
} from './ui/PhotoStudioOverlays'
import { StudioCamera, StudioEnvironment } from './world/StudioEnvironment'

function useTabFrameloop() {
  const [frameloop, setFrameloop] = useState<'always' | 'never'>(() =>
    typeof document !== 'undefined' && document.visibilityState === 'hidden' ? 'never' : 'always',
  )

  useEffect(() => {
    const onVisibilityChange = () => {
      setFrameloop(document.visibilityState === 'hidden' ? 'never' : 'always')
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => document.removeEventListener('visibilitychange', onVisibilityChange)
  }, [])

  return frameloop
}

function PhotoStudioScene() {
  const phase = usePhotoStudioStore((state) => state.phase)

  return (
    <>
      <StudioGlBridge />
      <StudioCamera />
      <StudioEnvironment />
      {phase === 'studio' ? <StudioPlayer /> : null}
      {phase === 'studio' ? <CustomPoseMarkers /> : null}
    </>
  )
}

export function PhotoStudioApp() {
  const frameloop = useTabFrameloop()
  const phase = usePhotoStudioStore((state) => state.phase)

  useEffect(() => {
    void unlockAudioIfNeeded()
    const saved = clampMeebitId(usePlayerStore.getState().meebitNumber)
    usePhotoStudioStore.setState({
      meebitNumber: saved,
      draftMeebitInput: String(saved),
      phase: 'idle',
      brightness: PHOTO_STUDIO.lighting.exposureDefault,
    })
    return () => {
      usePhotoStudioStore.getState().exitToIdle()
    }
  }, [])

  return (
    <main className="relative flex h-dvh w-dvw flex-col overflow-hidden bg-[#101820] text-[#f4ead2]">
      <ParkReturnButton />
      <LanguageSwitcher className={LANGUAGE_SWITCHER_ATTRACTION_CLASS} />

      {/* ヘッダー下: モバイルは縦、lg / スマホ横は左調整 / 右プレビュー */}
      <div className="flex min-h-0 flex-1 flex-col pt-[max(2.75rem,calc(env(safe-area-inset-top)+2.35rem))] lg:flex-row phone-land:flex-row phone-land:pt-[max(2.35rem,calc(env(safe-area-inset-top)+1.9rem))]">
        {phase === 'studio' ? (
          // スマホ縦は、ID → プレビュー → 設定 → 撮影の順に並べる（contents で中身を並べ替える）
          <div className="contents min-h-0 shrink-0 lg:order-1 lg:block lg:h-full phone-land:order-1 phone-land:block phone-land:h-full phone-land:w-[min(20rem,42%)]">
            <PhotoStudioControls />
          </div>
        ) : null}

        <section className="relative order-1 flex h-[36%] min-h-0 shrink-0 items-center justify-center bg-[#0a0e14] p-2 [container-type:size] sm:p-5 lg:order-2 lg:h-auto lg:flex-1 phone-land:order-2 phone-land:h-auto phone-land:flex-1 phone-land:p-2">
          <div className="relative aspect-square w-[min(100cqw,100cqh)] overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl">
            <Canvas
              id={PHOTO_STUDIO.canvasElementId}
              frameloop={frameloop}
              // 撮影アトラクション: SP でも PC と同じ画質（perfConfig のモバイル制限を使わない）
              dpr={[1, PHOTO_STUDIO.canvasMaxDpr]}
              gl={{
                antialias: true,
                powerPreference: 'high-performance',
                preserveDrawingBuffer: true,
              }}
              shadows
              onCreated={({ gl }) => {
                gl.toneMapping = ACESFilmicToneMapping
                gl.toneMappingExposure = PHOTO_STUDIO.lighting.exposureDefault
              }}
              className="absolute inset-0 !h-full !w-full"
            >
              {/* シーン内の読み込み待ち（フォント・画像）で、画面全体が「読み込み中…」に戻らないようにする */}
              <Suspense fallback={null}>
                <PhotoStudioScene />
              </Suspense>
            </Canvas>

            {phase === 'studio' ? (
              <>
                <PhotoStudioDragLayer />
                <PhotoStudioPreviewChrome />
              </>
            ) : null}
          </div>
        </section>
      </div>

      <TargetPreviewCapture />
      <PhotoStudioStartScreen />
    </main>
  )
}
