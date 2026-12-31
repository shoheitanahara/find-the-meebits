/** GIF ジェネレーター（/gif-generator）の定数。照明・背景・カメラは Photo Booth（PHOTO_STUDIO）と共通。 */
export const GIF_GENERATOR = {
  canvasElementId: 'gif-generator-canvas',
  /** 書き出しサイズ（正方形, px） */
  sizes: [400, 600, 800],
  defaultSize: 400,
  /**
   * GIF の 1 コマは 1/100 秒単位なので、割り切れる値だけにする。
   * 50fps より速いコマは、ブラウザが勝手に遅くしてしまう。
   */
  frameRates: [25, 50],
  defaultFps: 25,
  /** 書き出しサイズの何倍で描いてから縮小するか（輪郭をなめらかにする） */
  supersample: 2,
  speed: { min: 0.5, max: 1.5, step: 0.05 },
  captionMaxLength: 24,
  captionPresets: ['GM', 'GN', 'Hello', 'Thanks', 'LFG', 'Welcome', 'Nice!'],
  /** 文字の色 */
  captionColors: [
    { id: 'white', color: '#ffffff', label: { en: 'White', ja: '白' } },
    { id: 'black', color: '#15161c', label: { en: 'Black', ja: '黒' } },
    { id: 'yellow', color: '#ffd83d', label: { en: 'Yellow', ja: '黄' } },
    { id: 'pink', color: '#ff5fa8', label: { en: 'Pink', ja: 'ピンク' } },
    { id: 'blue', color: '#2f7bff', label: { en: 'Blue', ja: '青' } },
  ],
  /**
   * 開いたときの構図（歩く・走る以外の動きで共通）: 正面・胸から上・頭の上に文字の余白。
   * yaw は、-0.3 で真正面に見える（カメラが斜めにあるため）。大きいほど画面の右を向く
   */
  defaultStage: { zoom: 1.95, height: 0.6, yaw: -0.3 },
  /** Happy New Year: 上に文字と数字、その下に胸から上の Meebit */
  newYearStage: { zoom: 1.9, height: 0.84, yaw: -0.3 },
  /** 「Happy New Year」の数字の色。先頭が最初の値 */
  yearColors: [
    { id: 'gold', color: '#ffcf5c', label: { en: 'Gold', ja: '金' } },
    { id: 'white', color: '#ffffff', label: { en: 'White', ja: '白' } },
    { id: 'red', color: '#e8443c', label: { en: 'Red', ja: '赤' } },
    { id: 'black', color: '#15161c', label: { en: 'Black', ja: '黒' } },
  ],
  /** 歩く・走る: 足の動きが見えるよう、全身・ななめ向き。文字は足元に置く */
  walkStage: { zoom: 1, height: 0, yaw: 0.32 },
  /** バク宙の回転の中心（足元からの高さ, m） */
  flipPivotY: 0.85,
  /** 共通パレットを作るときに見るコマの数。少ないと、一瞬だけ出る色が別の色に化ける */
  paletteSampleFrames: 32,
  /** これ未満の不透明度は透明にする（GIF は半透明を持てない） */
  alphaThreshold: 128,
} as const

export type GifSize = (typeof GIF_GENERATOR.sizes)[number]
export type GifFps = (typeof GIF_GENERATOR.frameRates)[number]

/** 1 ループのコマ数。必ず整数にして、最後のコマの次が最初のコマになるようにする */
export function getFrameCount(loopSeconds: number, speed: number, fps: number) {
  return Math.max(4, Math.round((loopSeconds / speed) * fps))
}
