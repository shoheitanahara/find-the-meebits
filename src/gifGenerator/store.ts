import { create } from 'zustand'
import { GIF_GENERATOR, type GifFps, type GifSize } from './config'
import { usePhotoStudioStore } from '../photoStudio/store'
import type { CaptionPosition, CaptionStyle } from './caption/drawCaption'
import { getMotionPreset, GIF_MOTIONS, type GifMotionId } from './motion/motions'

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
  /** 「Happy New Year」の数字の色 */
  yearColor: string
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
  caption: getMotionPreset(GIF_MOTIONS[0].id).caption,
  captionStyle: getMotionPreset(GIF_MOTIONS[0].id).captionStyle,
  captionColor: GIF_GENERATOR.captionColors[0].color,
  captionPosition: getMotionPreset(GIF_MOTIONS[0].id).captionPosition,
  yearColor: GIF_GENERATOR.yearColors[0].color,
  progress: null,
  failed: false,
  result: null,
  /** 動きに合う文字と構図もセットで入れる。自分で変えたものは、項目ごとに残す */
  selectMotion: (motionId) => {
    const { motionId: previousId, caption, captionStyle, captionPosition } = get()
    const previous = getMotionPreset(previousId)
    const next = getMotionPreset(motionId)
    const { customZoom, customHeight, rotYaw, backgroundId } = usePhotoStudioStore.getState()
    const isPresetFraming = customZoom === previous.stage.zoom && customHeight === previous.stage.height
    const isPresetYaw = isSameYaw(rotYaw, previous.stage.yaw)
    set({
      motionId,
      caption: caption === '' || caption === previous.caption ? next.caption : caption,
      captionStyle: captionStyle === previous.captionStyle ? next.captionStyle : captionStyle,
      captionPosition: captionPosition === previous.captionPosition ? next.captionPosition : captionPosition,
    })
    if (isPresetFraming) resetGifFraming()
    if (isPresetYaw) resetGifRotation()
    if (backgroundId === previous.background) usePhotoStudioStore.setState({ backgroundId: next.background })
  },
  setResult: (result) => {
    const previous = get().result
    if (previous) URL.revokeObjectURL(previous.url)
    set({ result })
  },
}))

/** ズームと上下を、今の動きの最初の構図に戻す */
export function resetGifFraming() {
  const { zoom, height } = getMotionPreset(useGifStore.getState().motionId).stage
  usePhotoStudioStore.setState({ framingId: 'custom', customZoom: zoom, customHeight: height })
}

/** 左右の向きを、今の動きの最初の向きに戻す */
export function resetGifRotation() {
  usePhotoStudioStore.setState({ rotYaw: getMotionPreset(useGifStore.getState().motionId).stage.yaw })
}

export function isSameYaw(a: number, b: number) {
  return Math.abs(a - b) <= 0.001
}
