import { Suspense, useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { ACESFilmicToneMapping } from 'three'
import { clampMeebitId, PHOTO_STUDIO } from '../photoStudio/config'
import { usePhotoStudioStore } from '../photoStudio/store'
import { PhotoStudioDragLayer } from '../photoStudio/ui/PhotoStudioOverlays'
import { StudioCamera, StudioEnvironment } from '../photoStudio/world/StudioEnvironment'
import { usePlayerStore } from '../stores/playerStore'
import type { LoadingStatus } from '../types/game'
import { LANGUAGE_SWITCHER_ATTRACTION_CLASS, LanguageSwitcher } from '../ui/LanguageSwitcher'
import { ParkReturnButton } from '../ui/ParkReturnButton'
import { GIF_GENERATOR } from './config'
import { loadCaptionFont } from './caption/dotText'
import { drawCaption } from './caption/drawCaption'
import { gifUi } from './i18n'
import { getMotionPreset } from './motion/motions'
import { GifPlayer } from './player/GifPlayer'
import { resetGifFraming, resetGifRotation, useGifStore } from './store'
import { GifControls } from './ui/GifControls'
import { GifResultOverlay } from './ui/GifResultOverlay'

const CHECKER = 'repeating-conic-gradient(#ffffff 0 25%, #d5dae0 0 50%) 50% / 24px 24px'

/** 文字のプレビュー。書き出しと同じ関数で描く */
function CaptionPreview() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const text = useGifStore((state) => state.caption)
  const style = useGifStore((state) => state.captionStyle)
  const position = useGifStore((state) => state.captionPosition)
  const color = useGifStore((state) => state.captionColor)
  const size = GIF_GENERATOR.sizes[GIF_GENERATOR.sizes.length - 1] * 2

  useEffect(() => {
    let active = true
    // フォントが届いてから描く
    void Promise.all([loadCaptionFont(text), document.fonts.ready]).then(() => {
      const ctx = canvasRef.current?.getContext('2d')
      if (!active || !ctx) return
      ctx.clearRect(0, 0, size, size)
      drawCaption(ctx, size, { text, style, position, color })
    })
    return () => {
      active = false
    }
  }, [size, text, style, position, color])

  return <canvas ref={canvasRef} width={size} height={size} className="pointer-events-none absolute inset-0 z-10 h-full w-full" />
}

export function GifGeneratorApp() {
  const t = gifUi()
  const [status, setStatus] = useState<LoadingStatus>('idle')
  const transparent = useGifStore((state) => state.transparent)
  const exporting = useGifStore((state) => state.progress !== null)

  useEffect(() => {
    // Photo Booth の撮影画面と同じ状態にして、照明・カメラ・回転ドラッグを共用する
    const { framingId, customZoom, customHeight, backgroundId, enterStudio, exitToIdle } = usePhotoStudioStore.getState()
    enterStudio(clampMeebitId(usePlayerStore.getState().meebitNumber))
    resetGifFraming()
    resetGifRotation()
    return () => {
      exitToIdle()
      // Photo Booth で選んでいた構図を変えたままにしない
      usePhotoStudioStore.setState({ framingId, customZoom, customHeight })
      // 動きに合わせて自動で入った背景も戻す（自分で選んだ背景は残す）
      const preset = getMotionPreset(useGifStore.getState().motionId).background
      if (usePhotoStudioStore.getState().backgroundId === preset) usePhotoStudioStore.setState({ backgroundId })
    }
  }, [])

  return (
    <main className="relative flex h-dvh w-dvw flex-col overflow-hidden bg-[#101820] text-[#f4ead2]">
      <ParkReturnButton />
      <LanguageSwitcher className={LANGUAGE_SWITCHER_ATTRACTION_CLASS} />
      <h1 className="sr-only">{t.title}</h1>

      <div className="flex min-h-0 flex-1 flex-col pt-[max(2.75rem,calc(env(safe-area-inset-top)+2.35rem))] lg:flex-row phone-land:flex-row phone-land:pt-[max(2.35rem,calc(env(safe-area-inset-top)+1.9rem))]">
        {/* スマホ縦は、ID → プレビュー → 設定 → 書き出しの順に並べる（contents で中身を並べ替える） */}
        <div className="contents min-h-0 shrink-0 lg:order-1 lg:block lg:h-full phone-land:order-1 phone-land:block phone-land:h-full phone-land:w-[min(20rem,42%)]">
          <GifControls ready={status === 'ready'} />
        </div>

        <section className="relative order-1 flex h-[36%] min-h-0 shrink-0 items-center justify-center bg-[#0a0e14] p-2 [container-type:size] sm:p-5 lg:order-2 lg:h-auto lg:flex-1 lg:pt-14 phone-land:order-2 phone-land:h-auto phone-land:flex-1 phone-land:p-2">
          <div
            className="relative aspect-square w-[min(100cqw,100cqh)] overflow-hidden rounded-2xl border border-white/10 shadow-2xl"
            style={{ background: transparent ? CHECKER : '#000' }}
          >
            <Canvas
              id={GIF_GENERATOR.canvasElementId}
              // 書き出し中は exportGif が 1 コマずつ描く
              frameloop={exporting ? 'never' : 'always'}
              dpr={[1, PHOTO_STUDIO.canvasMaxDpr]}
              gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
              shadows
              onCreated={({ gl }) => {
                gl.toneMapping = ACESFilmicToneMapping
              }}
              className="absolute inset-0 !h-full !w-full"
            >
              <Suspense fallback={null}>
                <StudioCamera />
                <StudioEnvironment transparent={transparent} />
                <GifPlayer onStatus={setStatus} />
              </Suspense>
            </Canvas>
            <CaptionPreview />
            {exporting ? null : <PhotoStudioDragLayer />}
            {status === 'ready' ? null : (
              <p
                role="status"
                className="absolute inset-x-4 bottom-4 z-20 mx-auto w-fit rounded-full bg-black/65 px-4 py-1.5 text-center text-xs text-white/85"
              >
                {status === 'error' ? t.loadError : t.loading}
              </p>
            )}
          </div>
        </section>
      </div>

      <GifResultOverlay />
    </main>
  )
}
