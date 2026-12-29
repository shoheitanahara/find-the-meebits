/** gifenc は型を同梱していないので、使うぶんだけ宣言する */
declare module 'gifenc' {
  export type GifPalette = number[][]

  export function GIFEncoder(): {
    writeFrame: (
      index: Uint8Array,
      width: number,
      height: number,
      options: {
        /** 最初のフレームに渡すと全体共通パレットになる */
        palette?: GifPalette
        /** ミリ秒（内部で 1/100 秒に丸められる） */
        delay?: number
        /** 0 = 無限ループ */
        repeat?: number
        transparent?: boolean
        transparentIndex?: number
        /** 1 = 前の絵を残す / 2 = 消してから次を描く */
        dispose?: number
      },
    ) => void
    finish: () => void
    bytes: () => Uint8Array
  }

  export function quantize(rgba: Uint8Array | Uint8ClampedArray, maxColors: number): GifPalette
}
