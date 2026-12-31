import { Color } from 'three'

/** 会場の空・霧・海の色（空の下端 = 霧の色にして、遠くの山が溶け込むように） */
export const JELLY_SKY = {
  zenith: '#0f0c34',
  middle: '#33246f',
  horizon: '#6f4390',
  glow: '#f08fae',
} as const

/** フルーツゼリーの味 */
const FLAVORS = [
  '#ff7ba6', // いちご
  '#e25fd0', // ラズベリー
  '#8f68f2', // ぶどう
  '#35a4ea', // ソーダ
  '#2fc49a', // メロン
  '#a5d23c', // マスカット
  '#ffc233', // レモン
  '#ff8c42', // オレンジ
].map((hex) => new Color(hex))

function hash2(x: number, z: number) {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453
  return n - Math.floor(n)
}

/** ブロックの色。1 個ずつランダムな味（位置から決めるので、同じ地形ならいつも同じ） */
export function jellyColorAt(x: number, z: number, out: Color) {
  const pick = hash2(x * 0.73 + 11.3, z * 1.37 - 4.7)
  out.copy(FLAVORS[Math.floor(pick * FLAVORS.length)])
  // 1 個ずつの、煮詰まり具合のわずかな違い
  return out.multiplyScalar(0.9 + hash2(x - 3, z + 7) * 0.2)
}
