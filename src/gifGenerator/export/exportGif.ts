import { Vector2, type PerspectiveCamera, type Scene, type WebGLRenderer } from 'three'
import { getBackground, getCameraSetup } from '../../photoStudio/config'
import { usePhotoStudioStore } from '../../photoStudio/store'
import { drawCaption } from '../caption/drawCaption'
import { loadCaptionFont } from '../caption/dotText'
import { GIF_GENERATOR, getFrameCount } from '../config'
import { getMotion } from '../motion/motions'
import { useGifStore } from '../store'
import { createGifWriter } from './gifWriter'

type GifStage = {
  gl: WebGLRenderer
  scene: Scene
  camera: PerspectiveCamera
  /** 位相 t の姿勢を当てる（小道具もその場で合わせる） */
  applyPhase: (t: number) => void
}

let stage: GifStage | null = null

/** GifPlayer が、Meebit の読み込みが済んだら登録する */
export function setGifStage(next: GifStage | null) {
  stage = next
}

/** 構図を変えた直後はカメラがまだ動いている途中なので、行き先へ合わせる */
function settleCamera(camera: PerspectiveCamera) {
  const { framingId, cameraAngleId, customZoom, customHeight } = usePhotoStudioStore.getState()
  const setup = getCameraSetup(framingId, cameraAngleId, { zoom: customZoom, height: customHeight })
  camera.position.set(...setup.cameraPosition)
  camera.fov = setup.fov
  camera.lookAt(...setup.cameraLookAt)
  camera.updateProjectionMatrix()
}

let cancelled = false
export function cancelGifExport() {
  cancelled = true
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
/** 描画と圧縮の合間に、画面の操作（進み具合・中止ボタン）を通す */
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

/** 今の設定で 1 ループぶんの GIF を作り、store の result に入れる */
export async function exportGif() {
  const target = stage
  const settings = useGifStore.getState()
  if (!target || settings.progress !== null) return
  const { gl, scene, camera, applyPhase } = target
  const { motionId, speed, fps, size, transparent } = settings
  const caption = {
    text: settings.caption,
    style: settings.captionStyle,
    position: settings.captionPosition,
    color: settings.captionColor,
  }
  const { meebitNumber, backgroundId } = usePhotoStudioStore.getState()
  const frames = getFrameCount(getMotion(motionId).seconds, speed, fps)

  cancelled = false
  settings.setResult(null)
  // progress が入ると GifGeneratorApp が画面側の描画を止める。止まるのを待ってから始める
  useGifStore.setState({ progress: 0, failed: false })
  // 立体文字のフォントが届くのも待つ（届くと GifPlayer が文字を作り直す）
  await loadCaptionFont(caption.text)
  if (motionId === 'newYear') await loadCaptionFont('0123456789')
  await nextFrame()
  await nextFrame()

  const previousRatio = gl.getPixelRatio()
  try {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('2D canvas is not available.')
    ctx.imageSmoothingQuality = 'high'

    settleCamera(camera)
    const cssSize = gl.getSize(new Vector2())
    gl.setPixelRatio((size * GIF_GENERATOR.supersample) / Math.min(cssSize.x, cssSize.y))

    const capture = (frame: number) => {
      if (stage !== target) throw new Error('The Meebit changed while exporting.')
      applyPhase(frame / frames)
      gl.render(scene, camera)
      const { width, height } = gl.domElement
      const side = Math.min(width, height)
      ctx.clearRect(0, 0, size, size)
      ctx.drawImage(gl.domElement, (width - side) / 2, (height - side) / 2, side, side, 0, 0, size, size)
      drawCaption(ctx, size, caption)
      return ctx.getImageData(0, 0, size, size).data
    }

    // 1. ループ全体から色を集めて、共通のパレットを作る
    const sampleFrames = Math.min(frames, GIF_GENERATOR.paletteSampleFrames)
    const stride = 7
    const samples = new Uint8Array(sampleFrames * Math.ceil((size * size) / stride) * 4)
    let length = 0
    for (let i = 0; i < sampleFrames; i += 1) {
      const rgba = capture(Math.floor((i * frames) / sampleFrames))
      for (let o = 0; o < rgba.length; o += 4 * stride) {
        if (rgba[o + 3] < GIF_GENERATOR.alphaThreshold) continue
        samples[length] = rgba[o]
        samples[length + 1] = rgba[o + 1]
        samples[length + 2] = rgba[o + 2]
        samples[length + 3] = 255
        length += 4
      }
      await breathe()
      if (cancelled) return
    }
    const writer = createGifWriter({
      size,
      delayMs: 1000 / fps,
      samples: samples.slice(0, length),
      background: transparent ? null : getBackground(backgroundId).color,
      alphaThreshold: GIF_GENERATOR.alphaThreshold,
    })

    // 2. 1 コマずつ描いて書き込む
    for (let i = 0; i < frames; i += 1) {
      writer.addFrame(capture(i))
      useGifStore.setState({ progress: (i + 1) / frames })
      await breathe()
      if (cancelled) return
    }

    const blob = writer.finish()
    useGifStore.getState().setResult({
      url: URL.createObjectURL(blob),
      blob,
      filename: `meebit-${meebitNumber}-${motionId}.gif`,
      size,
      frames,
    })
  } catch (error) {
    console.error('[GifGenerator] export failed', error)
    useGifStore.setState({ failed: true })
  } finally {
    gl.setPixelRatio(previousRatio)
    useGifStore.setState({ progress: null })
  }
}
