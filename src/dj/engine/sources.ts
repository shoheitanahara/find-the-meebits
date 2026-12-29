import type { TrackSource } from '../types'
import { isYoutubeUnplayableError } from '../../youtube/skipUnplayable'
import { loadYoutubeApi, type YtPlayer } from '../../youtube/ytApi'

/** デッキ 1 枚ぶんの再生ソース。ローカル音源と YouTube を同じ操作で扱う */
export interface DeckSource {
  readonly kind: TrackSource
  play(): void
  pause(): void
  isPlaying(): boolean
  getPosition(): number
  getDuration(): number
  /** final=false はドラッグ中の途中経過（YouTube は軽いシークにする） */
  seek(seconds: number, final?: boolean): void
  setRate(rate: number): void
  /** YouTube 用の最終出力音量 0..1（ローカルは Web Audio 側で処理するので無視） */
  setOutputGain(gain: number): void
  destroy(): void
}

/* ------------------------------------------------------------------ */
/* Local: AudioBufferSourceNode                                         */
/* ------------------------------------------------------------------ */

export class LocalSource implements DeckSource {
  readonly kind = 'local' as const
  private node: AudioBufferSourceNode | null = null
  private anchorCtxTime = 0
  private anchorOffset = 0
  private rate = 1
  private playing = false
  private readonly ctx: AudioContext
  private readonly buffer: AudioBuffer
  private readonly output: AudioNode
  private readonly onEnded: () => void

  constructor(ctx: AudioContext, buffer: AudioBuffer, output: AudioNode, onEnded: () => void) {
    this.ctx = ctx
    this.buffer = buffer
    this.output = output
    this.onEnded = onEnded
  }

  getDuration() {
    return this.buffer.duration
  }

  isPlaying() {
    return this.playing
  }

  getPosition() {
    if (!this.playing) return this.anchorOffset
    const pos = this.anchorOffset + (this.ctx.currentTime - this.anchorCtxTime) * this.rate
    return Math.min(pos, this.buffer.duration)
  }

  private reanchor() {
    this.anchorOffset = this.getPosition()
    this.anchorCtxTime = this.ctx.currentTime
  }

  private stopNode() {
    if (!this.node) return
    this.node.onended = null
    try {
      this.node.stop()
    } catch {
      // already stopped
    }
    this.node.disconnect()
    this.node = null
  }

  play() {
    if (this.playing) return
    if (this.anchorOffset >= this.buffer.duration - 0.01) this.anchorOffset = 0
    const node = this.ctx.createBufferSource()
    node.buffer = this.buffer
    node.playbackRate.value = this.rate
    node.connect(this.output)
    node.onended = () => {
      if (this.node !== node) return
      this.node = null
      this.playing = false
      this.anchorOffset = this.buffer.duration
      this.onEnded()
    }
    node.start(0, this.anchorOffset)
    this.node = node
    this.anchorCtxTime = this.ctx.currentTime
    this.playing = true
  }

  pause() {
    if (!this.playing) return
    this.reanchor()
    this.playing = false
    this.stopNode()
  }

  seek(seconds: number) {
    const target = Math.max(0, Math.min(this.buffer.duration - 0.001, seconds))
    if (this.playing) {
      this.stopNode()
      this.playing = false
      this.anchorOffset = target
      this.play()
    } else {
      this.anchorOffset = target
    }
  }

  setRate(rate: number) {
    if (this.playing) this.reanchor()
    this.rate = rate
    if (this.node) this.node.playbackRate.setValueAtTime(rate, this.ctx.currentTime)
  }

  setOutputGain() {
    // Web Audio のチャンネルゲインで処理する
  }

  destroy() {
    this.playing = false
    this.stopNode()
  }
}

/* ------------------------------------------------------------------ */
/* YouTube: IFrame Player                                               */
/* ------------------------------------------------------------------ */

type YtDjPlayer = YtPlayer & {
  loadVideoById: (videoId: string, startSeconds?: number) => void
  cueVideoById: (videoId: string, startSeconds?: number) => void
  pauseVideo: () => void
  getVolume: () => number
  setPlaybackRate: (rate: number) => void
  getAvailablePlaybackRates: () => number[]
}

type YtHost = {
  player: YtDjPlayer | null
  ready: Promise<YtDjPlayer>
  stateListener: ((state: number) => void) | null
  errorListener: ((code: number) => void) | null
}

const ytHosts = new Map<string, YtHost>()

/**
 * デッキ内のコンテナに YouTube プレイヤーを 1 つだけ作って使い回す。
 * iframe は React 管理外の子要素に差し込む（React の DOM と衝突させない）。
 */
function ensureYtHost(key: string, container: HTMLElement): YtHost {
  const existing = ytHosts.get(key)
  if (existing) return existing
  const mount = document.createElement('div')
  const elementId = `dj-yt-player-${key}`
  mount.id = elementId
  container.appendChild(mount)

  const host: YtHost = {
    player: null,
    stateListener: null,
    errorListener: null,
    ready: null as unknown as Promise<YtDjPlayer>,
  }
  host.ready = loadYoutubeApi('dj').then(
    (YT) =>
      new Promise<YtDjPlayer>((resolve) => {
        const created = new YT.Player(elementId, {
          width: '100%',
          height: '100%',
          playerVars: {
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            controls: 0,
            disablekb: 1,
            iv_load_policy: 3,
            origin: window.location.origin,
          },
          events: {
            onReady: (event) => {
              host.player = event.target as YtDjPlayer
              resolve(host.player)
            },
            onStateChange: (event) => host.stateListener?.(event.data),
            onError: (event) => host.errorListener?.(event.data),
          },
        })
        void created
      }),
  )
  ytHosts.set(key, host)
  return host
}

export function destroyYtHost(key: string) {
  const host = ytHosts.get(key)
  if (!host) return
  ytHosts.delete(key)
  try {
    host.player?.destroy()
  } catch {
    // ignore
  }
}

const YT_ENDED = 0
const YT_PLAYING = 1
const YT_BUFFERING = 3

/** 年齢制限などで、この動画だけ再生できない */
export class YoutubeUnplayableError extends Error {}

export class YoutubeSource implements DeckSource {
  readonly kind = 'youtube' as const
  private player: YtDjPlayer
  private host: YtHost
  private wantPlaying = false
  private duration = 0
  private gain = 1
  sentVolume = -1
  private destroyed = false
  private onEnded: () => void
  private onTitle: (title: string, author: string) => void

  private constructor(
    host: YtHost,
    player: YtDjPlayer,
    onEnded: () => void,
    onTitle: (title: string, author: string) => void,
  ) {
    this.host = host
    this.player = player
    this.onEnded = onEnded
    this.onTitle = onTitle
  }

  static async create(
    key: string,
    container: HTMLElement,
    videoId: string,
    onEnded: () => void,
    onTitle: (title: string, author: string) => void,
    autoplay = false,
    onDuration?: (duration: number) => void,
    onUnplayable?: () => void,
  ) {
    const host = ensureYtHost(key, container)
    const player = await host.ready
    const source = new YoutubeSource(host, player, onEnded, onTitle)
    source.onDuration = onDuration ?? null
    source.listener = (state) => source.handleState(state)
    host.stateListener = source.listener
    source.errorListener = (code) => {
      if (source.destroyed || source.unplayable || !isYoutubeUnplayableError(code)) return
      source.unplayable = true
      // 読み込み中なら create が例外で知らせる
      if (!source.priming) onUnplayable?.()
    }
    host.errorListener = source.errorListener
    if (autoplay) {
      // すぐ再生：読み込みと同時に再生を始め、長さは取れ次第知らせる
      source.wantPlaying = true
      // 前の曲の音量のまま鳴り出さないよう、ミキサーの音量を反映するまで消しておく
      source.safe(() => player.mute(), undefined)
      source.sentVolume = -1
      player.loadVideoById(videoId, 0)
      void source.waitForDuration()
    } else {
      // 待機（次の曲のセット）でも長さを先に知りたい。cue だけだと YouTube は長さを返さないことが多いので、
      // 音を消して一瞬だけ読み込み再生 → 長さが取れたら止めて頭に戻す
      source.priming = true
      source.safe(() => player.mute(), undefined)
      player.loadVideoById(videoId, 0)
      await source.waitForDuration()
      if (source.unplayable) {
        source.destroy()
        throw new YoutubeUnplayableError(videoId)
      }
      source.safe(() => player.pauseVideo(), undefined)
      source.safe(() => player.seekTo(0, true), undefined)
      source.priming = false
      source.sentVolume = -1
      // ミュートは解除しないまま返す。音量はミキサーの反映（setOutputGain）か再生（play）のときに初めて戻す
    }
    return source
  }

  private onDuration: ((duration: number) => void) | null = null
  /** 長さを取るための無音の読み込み中（このあいだの状態変化は無視する） */
  private priming = false

  private setDuration(duration: number) {
    if (!(duration > 0) || duration === this.duration) return
    this.duration = duration
    if (!this.destroyed) this.onDuration?.(duration)
  }

  private listener: ((state: number) => void) | null = null
  private errorListener: ((code: number) => void) | null = null
  private unplayable = false

  private async waitForDuration() {
    // cue 直後は duration が 0。メタデータが取れるまで少し待つ
    for (let i = 0; i < 60 && !this.unplayable; i += 1) {
      const d = this.safe(() => this.player.getDuration(), 0)
      if (d > 0) {
        this.setDuration(d)
        break
      }
      await new Promise((r) => window.setTimeout(r, 100))
    }
    const data = this.safe(() => this.player.getVideoData(), {})
    if (data.title) this.onTitle(data.title, data.author ?? '')
  }

  private safe<T>(fn: () => T, fallback: T): T {
    try {
      return fn()
    } catch {
      return fallback
    }
  }

  private handleState(state: number) {
    if (this.destroyed) return
    if (this.priming) return
    // 曲の読み込み・再生開始のタイミングで YouTube が音量を戻すことがあるので、必ず送り直す
    if (state === YT_PLAYING || state === YT_BUFFERING) this.forceGain()
    if (state === YT_PLAYING && !this.duration) {
      this.setDuration(this.safe(() => this.player.getDuration(), 0))
    }
    if (state === YT_ENDED && this.wantPlaying) {
      this.wantPlaying = false
      this.onEnded()
    }
  }

  getDuration() {
    if (!this.duration) this.setDuration(this.safe(() => this.player.getDuration(), 0))
    return this.duration
  }

  isPlaying() {
    return this.wantPlaying
  }

  /** YouTube がバッファ中など、実際に音が出ていないとき true */
  isStalled() {
    const state = this.safe(() => this.player.getPlayerState(), -1)
    return this.wantPlaying && state === YT_BUFFERING
  }

  getPosition() {
    return this.safe(() => this.player.getCurrentTime(), 0) || 0
  }

  play() {
    this.wantPlaying = true
    this.applyGain()
    this.safe(() => this.player.playVideo(), undefined)
  }

  pause() {
    this.wantPlaying = false
    this.safe(() => this.player.pauseVideo(), undefined)
  }

  seek(seconds: number, final = true) {
    const max = this.duration ? this.duration - 0.25 : Infinity
    const target = Math.max(0, Math.min(max, seconds))
    // ドラッグ中は allowSeekAhead=false（読み込み済みの範囲で軽く動かす）、離したときに本番のシーク
    this.safe(() => this.player.seekTo(target, final), undefined)
    if (!this.wantPlaying) this.safe(() => this.player.pauseVideo(), undefined)
  }

  setRate(rate: number) {
    this.safe(() => this.player.setPlaybackRate(rate), undefined)
  }

  setOutputGain(gain: number) {
    this.gain = gain
    // 長さ取得中（ミュートで仮再生中）は鳴らさない。値だけ覚えて後で反映
    if (this.priming) return
    // 同じ音量なら送らない（iframe への連続した postMessage はノイズ・もたつきの元）
    if (Math.round(Math.max(0, Math.min(1, gain)) * 100) === this.sentVolume) return
    this.applyGain()
  }

  applyGain() {
    const volume = Math.round(Math.max(0, Math.min(1, this.gain)) * 100)
    this.sentVolume = volume
    this.safe(() => {
      if (volume <= 0) {
        this.player.mute()
      } else {
        // 先に音量を下げてからミュート解除（逆だと一瞬前の大きい音量で鳴る）
        this.player.setVolume(volume)
        this.player.unMute()
      }
    }, undefined)
  }

  private forceGain() {
    if (this.priming || this.destroyed) return
    this.sentVolume = -1
    this.applyGain()
  }

  /**
   * YouTube は音量を youtube.com 側に保存して共有するため、もう一方のデッキや曲の切り替えで
   * 勝手に音量が変わることがある。実際の音量・ミュートを定期的に見て、ずれていたら直す
   */
  private watchdog = window.setInterval(() => {
    if (this.priming || this.destroyed || this.sentVolume < 0) return
    const muted = this.safe(() => this.player.isMuted(), false)
    const volume = this.safe(() => this.player.getVolume(), this.sentVolume)
    const wantMuted = this.sentVolume <= 0
    if (muted !== wantMuted || (!wantMuted && Math.abs(volume - this.sentVolume) > 1)) this.forceGain()
  }, 500)

  destroy() {
    this.destroyed = true
    this.wantPlaying = false
    window.clearInterval(this.watchdog)
    // 後から読み込んだ別の曲のリスナーは消さない
    if (this.host.stateListener === this.listener) this.host.stateListener = null
    if (this.host.errorListener === this.errorListener) this.host.errorListener = null
    this.safe(() => this.player.pauseVideo(), undefined)
  }
}

/* ------------------------------------------------------------------ */
/* YouTube プレイリスト読み込み                                         */
/* ------------------------------------------------------------------ */

export type YoutubeRef = { kind: 'video'; videoId: string } | { kind: 'playlist'; listId: string; videoId?: string }

export function parseYoutubeInput(raw: string): YoutubeRef | null {
  const text = raw.trim()
  if (!text) return null
  if (/^[A-Za-z0-9_-]{11}$/.test(text)) return { kind: 'video', videoId: text }
  if (/^(PL|UU|LL|FL|RD|OL)[A-Za-z0-9_-]{10,}$/.test(text)) return { kind: 'playlist', listId: text }
  let url: URL
  try {
    url = new URL(text.startsWith('http') ? text : `https://${text}`)
  } catch {
    return null
  }
  const host = url.hostname.replace(/^www\.|^m\.|^music\./, '')
  let videoId: string | undefined
  if (host === 'youtu.be') videoId = url.pathname.slice(1, 12)
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    videoId = url.searchParams.get('v') ?? undefined
    const m = url.pathname.match(/^\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{11})/)
    if (!videoId && m) videoId = m[1]
  } else {
    return null
  }
  const listId = url.searchParams.get('list')
  if (listId) return { kind: 'playlist', listId, videoId }
  if (videoId && /^[A-Za-z0-9_-]{11}$/.test(videoId)) return { kind: 'video', videoId }
  return null
}

/**
 * API キーなしでプレイリストの動画 ID を得るため、画面外の一時プレイヤーに cuePlaylist して getPlaylist() を読む。
 */
export async function fetchYoutubePlaylistIds(listId: string): Promise<string[]> {
  const YT = await loadYoutubeApi('dj')
  const holder = document.createElement('div')
  holder.style.cssText = 'position:fixed;left:-9999px;top:0;width:200px;height:120px;opacity:0;pointer-events:none'
  const mount = document.createElement('div')
  mount.id = `dj-yt-playlist-probe-${Date.now()}`
  holder.appendChild(mount)
  document.body.appendChild(holder)

  try {
    return await new Promise<string[]>((resolve, reject) => {
      let settled = false
      const finish = (ids: string[] | null) => {
        if (settled) return
        settled = true
        window.clearTimeout(timeout)
        if (ids && ids.length) resolve(ids)
        else reject(new Error('playlist-empty'))
      }
      const timeout = window.setTimeout(() => finish(null), 12000)

      const player = new YT.Player(mount.id, {
        width: 200,
        height: 120,
        playerVars: { listType: 'playlist', list: listId, autoplay: 0, mute: 1 },
        events: {
          onReady: (event) => {
            const poll = (left: number) => {
              const ids = event.target.getPlaylist?.() ?? null
              if (ids && ids.length) {
                finish([...ids])
                return
              }
              if (left <= 0) {
                finish(null)
                return
              }
              window.setTimeout(() => poll(left - 1), 200)
            }
            poll(40)
          },
          onStateChange: (event) => {
            const ids = event.target.getPlaylist?.() ?? null
            if (ids && ids.length) finish([...ids])
          },
        },
      })
      void player
    })
  } finally {
    holder.remove()
  }
}

export type YoutubeMeta = { title: string; author: string }

/** oEmbed でタイトルとチャンネル名を取る（キー不要・CORS 可） */
export async function fetchYoutubeMeta(videoId: string): Promise<YoutubeMeta | null> {
  try {
    const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(
      `https://www.youtube.com/watch?v=${videoId}`,
    )}`
    const res = await fetch(url)
    if (!res.ok) return null
    const json = (await res.json()) as { title?: string; author_name?: string }
    return { title: json.title ?? '', author: json.author_name ?? '' }
  } catch {
    return null
  }
}

export function youtubeThumb(videoId: string) {
  return `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`
}
