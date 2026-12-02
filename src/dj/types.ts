export type DeckId = 'A' | 'B'

export const DECK_IDS: readonly DeckId[] = ['A', 'B']

export type TrackSource = 'local' | 'youtube'

export type Track = {
  id: string
  source: TrackSource
  title: string
  artist: string
  /** local only。リロード後は未接続（status: 'missing'）になり、同じファイルを追加し直すと再接続される */
  file?: File
  fileName?: string
  fileSize?: number
  /** youtube only */
  videoId?: string
  duration: number | null
  bpm: number | null
  /** 最初の拍の位置（秒）。ビートグリッド表示に使う */
  beatOffset: number | null
  status: 'pending' | 'analyzing' | 'ready' | 'error' | 'missing'
  /** false ならプレイリストからは削除済み（A・B のリストやデッキで使われている間だけ残している） */
  inLibrary?: boolean
}

export type EqBand = 'high' | 'mid' | 'low'

export type DeckState = {
  trackId: string | null
  loading: boolean
  error: string | null
  playing: boolean
  duration: number
  /** 再生速度（1 = 原速） */
  rate: number
  /** ピッチフェーダーのレンジ（0.08 = ±8%） */
  pitchRange: number
  bpm: number | null
  beatOffset: number
  cue: number
  hotCues: (number | null)[]
  eq: Record<EqBand, number>
  kills: Record<EqBand, boolean>
  /** -1 (LPF) .. 0 (off) .. 1 (HPF) */
  filter: number
  /** チャンネルフェーダー 0..1 */
  volume: number
  /** トリム（ゲイン）0..2 */
  trim: number
  /** 曲の終わりで頭に戻って繰り返す */
  repeat: boolean
}
