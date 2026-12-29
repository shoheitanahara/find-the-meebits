import { create } from 'zustand'
import { GIF_GENERATOR, type GifFps, type GifSize } from './config'
import { usePhotoStudioStore } from '../photoStudio/store'
import type { CaptionPosition, CaptionStyle } from './caption/drawCaption'
import { getMotion, getPresetCaptionStyle, GIF_MOTIONS, type GifMotionId } from './motion/motions'

export type GifResult = { url: string; blob: Blob; filename: string; size: number; frames: number }

type GifGeneratorState = {
  motionId: GifMotionId
  speed: number
  fps: GifFps
  size: GifSize
  transparent: boolean
  caption: string
  captionStyle: CaptionStyle
  captionColor: string
  captionPosition: CaptionPosition
  /** null = 書き出し中でない / 0..1 = 進み具合 */
  progress: number | null
  failed: boolean
  result: GifResult | null
  selectMotion: (id: GifMotionId) => void
  setResult: (result: GifResult | null) => void
}

/** 動きと書き出しの設定。Meebit・背景・カメラ・明るさは usePhotoStudioStore を共用する。 */
export const useGifStore = create<GifGeneratorState>((set, get) => ({
  motionId: GIF_MOTIONS[0].id,
  speed: 1,
  fps: GIF_GENERATOR.defaultFps,
  size: GIF_GENERATOR.defaultSize,
  transparent: false,
  caption: GIF_MOTIONS[0].presetCaption,
  captionStyle: getPresetCaptionStyle(GIF_MOTIONS[0].id),
  captionColor: GIF_GENERATOR.captionColors[0].color,
  captionPosition: 'top',
  progress: null,
  failed: false,
  result: null,
  /** 動きに合う文字もセットで入れる。自分で打った文字は残す */
  selectMotion: (motionId) => {
    const { motionId: previousId, caption, captionStyle } = get()
    const isPresetCaption = caption === '' || caption === getMotion(previousId).presetCaption
    // 自分で選んだ文字の出し方も、文字と同じく変えない
    const isPresetStyle = captionStyle === getPresetCaptionStyle(previousId)
    set({
      motionId,
      caption: isPresetCaption ? getMotion(motionId).presetCaption : caption,
      captionStyle: isPresetStyle ? getPresetCaptionStyle(motionId) : captionStyle,
    })
  },
  setResult: (result) => {
    const previous = get().result
    if (previous) URL.revokeObjectURL(previous.url)
    set({ result })
  },
}))

/** ズームと上下を、開いたときの構図に戻す */
export function resetGifFraming() {
  const { zoom, height } = GIF_GENERATOR.defaultStage
  usePhotoStudioStore.setState({ framingId: 'custom', customZoom: zoom, customHeight: height })
}

/** 左右の向きを、開いたときの向きに戻す */
export function resetGifRotation() {
  usePhotoStudioStore.setState({ rotYaw: GIF_GENERATOR.defaultStage.yaw })
}
