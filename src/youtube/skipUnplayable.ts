import type { YtPlayer } from './ytApi'

/**
 * 「この動画だけ」再生できないときの onError コード。
 * - 5: HTML5 プレイヤーで再生できない
 * - 100: 削除・非公開
 * - 101 / 150: 埋め込み再生が不可（年齢制限・地域制限・所有者の設定）
 * 2（パラメータ不正）と 153（Referer なし）は、どの動画でも同じように失敗するので飛ばさない。
 */
const UNPLAYABLE_ERRORS: ReadonlySet<number> = new Set([5, 100, 101, 150])

export function isYoutubeUnplayableError(code: number) {
  return UNPLAYABLE_ERRORS.has(code)
}

/** プレイリストの読み込み待ち（onError が先に来ることがある） */
const PLAYLIST_RETRY_MS = 300
const PLAYLIST_MAX_RETRIES = 20

/**
 * プレイリスト再生で、再生できない動画を飛ばす onError ハンドラを作る（プレイヤーごとに 1 つ）。
 * だめだった動画は覚えておき、残りからランダムに選ぶ。全部だめなら何もしない（無限に飛ばし続けない）。
 */
export function createUnplayableSkipper(isActive: () => boolean) {
  const badIds = new Set<string>()
  let timer = 0

  const skip = (target: YtPlayer, wasMuted: boolean, retriesLeft: number) => {
    if (!isActive()) return
    try {
      const ids = target.getPlaylist?.() ?? []
      if (ids.length === 0) {
        if (retriesLeft <= 0) return
        timer = window.setTimeout(() => skip(target, wasMuted, retriesLeft - 1), PLAYLIST_RETRY_MS)
        return
      }
      const candidates = ids.flatMap((id, index) => (badIds.has(id) ? [] : [index]))
      const next = candidates[Math.floor(Math.random() * candidates.length)]
      if (next === undefined) return
      target.playVideoAt(next)
      // 飛ばしたことで音声オンが戻らないように
      if (!wasMuted) target.unMute()
    } catch {
      // ignore
    }
  }

  return (event: { data: number; target: YtPlayer }) => {
    if (!isActive() || !isYoutubeUnplayableError(event.data)) return
    let wasMuted = true
    try {
      const id = event.target.getVideoData()?.video_id
      if (id) badIds.add(id)
      wasMuted = event.target.isMuted()
    } catch {
      // ignore
    }
    window.clearTimeout(timer)
    skip(event.target, wasMuted, PLAYLIST_MAX_RETRIES)
  }
}
