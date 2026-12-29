import { create } from 'zustand'
import { DECK_IDS, type DeckId, type DeckState, type EqBand, type Track } from './types'
import {
  applyFilter,
  crossfaderGain,
  eqValueToDb,
  getAudioGraph,
  resumeAudio,
} from './engine/audioGraph'
import {
  analyzeBuffer,
  getCachedAnalysis,
  setCachedAnalysis,
  dropCachedAnalysis,
  type TrackAnalysis,
} from './engine/analysis'
import {
  LocalSource,
  YoutubeSource,
  YoutubeUnplayableError,
  fetchYoutubeMeta,
  fetchYoutubePlaylistIds,
  parseYoutubeInput,
  type DeckSource,
} from './engine/sources'

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */

export type YoutubeImportState = { status: 'idle' | 'loading' | 'error'; message: string | null }

/**
 * デッキごとのネクストキュー。同じ曲を複数回積めるよう key を別に持つ。
 * 再生した曲もリストから消さない。次に流れるのは「今の曲」の 1 つ下
 */
export type QueueItem = { key: string; trackId: string }

type DjState = {
  tracks: Track[]
  decks: Record<DeckId, DeckState>
  queues: Record<DeckId, QueueItem[]>
  crossfader: number
  master: number
  automix: boolean
  mixSeconds: number
  youtubeImport: YoutubeImportState
  /** リロード前にデッキにセットされていたが、ファイル未接続でまだ読み込めない曲 */
  deckPending: Record<DeckId, string | null>
  /** キューに曲が入るたびに増える（デッキ側の「入った」演出用） */
  deckPulse: Record<DeckId, number>
  /** 各リストの「今の曲」（最後にリストから取り出した項目）。次に流れるのはこの 1 つ下 */
  queueCurrent: Record<DeckId, string | null>
  /** 各デッキに読み込まれている曲が、どのリストのどの項目か（リスト以外から読み込んだら null） */
  deckFrom: Record<DeckId, QueueRef | null>
}

export type QueueRef = { list: DeckId; key: string }

function createDeckState(): DeckState {
  return {
    trackId: null,
    loading: false,
    error: null,
    playing: false,
    duration: 0,
    rate: 1,
    pitchRange: 0.08,
    bpm: null,
    beatOffset: 0,
    cue: 0,
    eq: { high: 0.5, mid: 0.5, low: 0.5 },
    kills: { high: false, mid: false, low: false },
    filter: 0,
    volume: 0.85,
    trim: 1,
    repeat: false,
  }
}

/* ------------------------------------------------------------------ */
/* Persistence: プレイリストとキューの「リスト」だけを保存（音源は保存しない） */
/* ------------------------------------------------------------------ */

const STORAGE_KEY = 'meebits-dj:library:v1'

type StoredTrack = Pick<
  Track,
  'id' | 'source' | 'title' | 'artist' | 'videoId' | 'fileName' | 'fileSize' | 'duration' | 'bpm' | 'beatOffset' | 'inLibrary'
>
type StoredLibrary = {
  tracks: StoredTrack[]
  queues: Record<DeckId, QueueItem[]>
  pointers?: Record<DeckId, string | null>
}

function loadStoredLibrary(): {
  tracks: Track[]
  queues: Record<DeckId, QueueItem[]>
  pointers: Record<DeckId, string | null>
} {
  const empty = { tracks: [], queues: { A: [], B: [] }, pointers: { A: null, B: null } }
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(STORAGE_KEY)
    if (!raw) return empty
    const data = JSON.parse(raw) as StoredLibrary
    const tracks: Track[] = (data.tracks ?? []).map((t) => ({
      ...t,
      // ローカル音源はファイル本体を保存していないので、追加し直すまで未接続
      status: t.source === 'local' ? 'missing' : 'ready',
    }))
    const ids = new Set(tracks.map((t) => t.id))
    const queue = (deck: DeckId) =>
      (data.queues?.[deck] ?? []).filter((q) => ids.has(q.trackId)).map((q) => ({ key: q.key, trackId: q.trackId }))
    const queues = { A: queue('A'), B: queue('B') }
    const pointer = (deck: DeckId) => {
      const key = data.pointers?.[deck] ?? null
      return key && queues[deck].some((q) => q.key === key) ? key : null
    }
    return { tracks, queues, pointers: { A: pointer('A'), B: pointer('B') } }
  } catch {
    return empty
  }
}

function saveLibrary(
  tracks: Track[],
  queues: Record<DeckId, QueueItem[]>,
  pointers: Record<DeckId, string | null>,
) {
  try {
    const data: StoredLibrary = {
      tracks: tracks.map((t) => ({
        id: t.id,
        source: t.source,
        title: t.title,
        artist: t.artist,
        videoId: t.videoId,
        fileName: t.fileName,
        fileSize: t.fileSize,
        duration: t.duration,
        bpm: t.bpm,
        beatOffset: t.beatOffset,
        inLibrary: t.inLibrary,
      })),
      queues,
      pointers,
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch (error) {
    console.warn('[dj] could not save library', error)
  }
}

const storedLibrary = loadStoredLibrary()

/* ミキサーなどのコントロール設定 */
const SETTINGS_KEY = 'meebits-dj:settings:v1'
const DECK_SETTING_KEYS = ['eq', 'kills', 'filter', 'volume', 'trim', 'pitchRange', 'repeat'] as const
type DeckSettings = Pick<DeckState, (typeof DECK_SETTING_KEYS)[number]>
type StoredSettings = {
  decks: Record<DeckId, Partial<DeckSettings>>
  crossfader: number
  master: number
  mixSeconds: number
}
const DEFAULT_MIX = { crossfader: 0.5, master: 0.9, mixSeconds: 12 }

function pickDeckSettings(d: DeckState): DeckSettings {
  return {
    eq: d.eq,
    kills: d.kills,
    filter: d.filter,
    volume: d.volume,
    trim: d.trim,
    pitchRange: d.pitchRange,
    repeat: d.repeat,
  }
}

function loadStoredSettings(): Partial<StoredSettings> {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(SETTINGS_KEY)
    return raw ? (JSON.parse(raw) as Partial<StoredSettings>) : {}
  } catch {
    return {}
  }
}

function deckFromSettings(saved: Partial<DeckSettings> | undefined): DeckState {
  const base = createDeckState()
  if (!saved) return base
  return {
    ...base,
    ...saved,
    eq: { ...base.eq, ...saved.eq },
    kills: { ...base.kills, ...saved.kills },
  }
}

const storedSettings = loadStoredSettings()

/* デッキにセットされている曲と位置 */
const DECKS_KEY = 'meebits-dj:decks:v1'
type DeckSlot = { trackId: string; position: number; cue: number; from?: QueueRef | null }

function loadStoredDecks(): Record<DeckId, DeckSlot | null> {
  const slots: Record<DeckId, DeckSlot | null> = { A: null, B: null }
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(DECKS_KEY)
    if (!raw) return slots
    const data = JSON.parse(raw) as Partial<Record<DeckId, DeckSlot | null>>
    const ids = new Set(storedLibrary.tracks.map((t) => t.id))
    for (const deck of DECK_IDS) {
      const slot = data[deck]
      if (slot && ids.has(slot.trackId)) slots[deck] = slot
    }
  } catch {
    // ignore
  }
  return slots
}

/** 復元待ちのデッキ（読み込みが終わるか、別の曲を読み込んだら消える） */
const pendingSlots = loadStoredDecks()
const finiteOr = (value: unknown, fallback: number) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback)

export const useDjStore = create<DjState>(() => ({
  tracks: storedLibrary.tracks,
  decks: { A: deckFromSettings(storedSettings.decks?.A), B: deckFromSettings(storedSettings.decks?.B) },
  queues: storedLibrary.queues,
  crossfader: finiteOr(storedSettings.crossfader, DEFAULT_MIX.crossfader),
  master: finiteOr(storedSettings.master, DEFAULT_MIX.master),
  automix: false,
  mixSeconds: finiteOr(storedSettings.mixSeconds, DEFAULT_MIX.mixSeconds),
  youtubeImport: { status: 'idle', message: null },
  deckPending: { A: pendingSlots.A?.trackId ?? null, B: pendingSlots.B?.trackId ?? null },
  deckPulse: { A: 0, B: 0 },
  queueCurrent: storedLibrary.pointers,
  deckFrom: { A: null, B: null },
}))

const get = () => useDjStore.getState()
const set = useDjStore.setState

let settingsTimer: ReturnType<typeof setTimeout> | null = null
useDjStore.subscribe((state, prev) => {
  const deckChanged = DECK_IDS.some((deck) =>
    DECK_SETTING_KEYS.some((key) => state.decks[deck][key] !== prev.decks[deck][key]),
  )
  if (
    !deckChanged &&
    state.crossfader === prev.crossfader &&
    state.master === prev.master &&
    state.mixSeconds === prev.mixSeconds
  ) {
    return
  }
  if (settingsTimer) clearTimeout(settingsTimer)
  settingsTimer = setTimeout(() => {
    settingsTimer = null
    const { decks, crossfader, master, mixSeconds } = get()
    const data: StoredSettings = {
      decks: { A: pickDeckSettings(decks.A), B: pickDeckSettings(decks.B) },
      crossfader,
      master,
      mixSeconds,
    }
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(data))
    } catch (error) {
      console.warn('[dj] could not save settings', error)
    }
  }, 400)
})

/** ボリューム・EQ・フィルター・クロスフェーダーなどを初期値に戻し、保存した設定も削除する */
export function resetControls() {
  stopCrossfade()
  const defaults = pickDeckSettings(createDeckState())
  set((state) => ({
    decks: {
      A: { ...state.decks.A, ...defaults },
      B: { ...state.decks.B, ...defaults },
    },
    ...DEFAULT_MIX,
  }))
  if (settingsTimer) {
    clearTimeout(settingsTimer)
    settingsTimer = null
  }
  try {
    localStorage.removeItem(SETTINGS_KEY)
  } catch {
    // ignore
  }
}

function saveDeckSlots() {
  const { decks } = get()
  const data: Record<DeckId, DeckSlot | null> = { A: null, B: null }
  for (const deck of DECK_IDS) {
    const d = decks[deck]
    if (d.trackId) {
      data[deck] = {
        trackId: d.trackId,
        position: getDeckPosition(deck),
        cue: d.cue,
        from: get().deckFrom[deck],
      }
    } else if (pendingSlots[deck]) {
      // まだ復元できていない（ファイル未接続など）曲はそのまま残す
      data[deck] = pendingSlots[deck]
    }
  }
  try {
    localStorage.setItem(DECKS_KEY, JSON.stringify(data))
  } catch {
    // ignore
  }
}

useDjStore.subscribe((state, prev) => {
  if (
    state.deckFrom !== prev.deckFrom ||
    DECK_IDS.some(
      (deck) => state.decks[deck].trackId !== prev.decks[deck].trackId || state.decks[deck].cue !== prev.decks[deck].cue,
    )
  ) {
    saveDeckSlots()
  }
})
if (typeof window !== 'undefined') {
  // 再生位置はページを離れるときに保存
  window.addEventListener('pagehide', saveDeckSlots)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveDeckSlots()
  })
}

function clearPending(deck: DeckId) {
  if (!pendingSlots[deck] && !get().deckPending[deck]) return
  pendingSlots[deck] = null
  set((state) => ({ deckPending: { ...state.deckPending, [deck]: null } }))
}

async function restoreSlot(deck: DeckId) {
  const slot = pendingSlots[deck]
  if (!slot) return
  const track = getTrack(slot.trackId)
  if (!track) {
    clearPending(deck)
    return
  }
  if (track.status === 'missing') return
  const from = slot.from && get().queues[slot.from.list].some((q) => q.key === slot.from!.key) ? slot.from : null
  await loadTrack(deck, slot.trackId, from, { keepPointer: true })
  const source = runtime[deck].source
  if (source && get().decks[deck].trackId === slot.trackId) {
    patchDeck(deck, { cue: slot.cue })
    if (slot.position > 0) source.seek(slot.position)
  }
}

/** リロード前にデッキにセットされていた曲を読み込み直す（停止状態・同じ位置で） */
export function restoreDecks() {
  for (const deck of DECK_IDS) void restoreSlot(deck)
}

let saveTimer: ReturnType<typeof setTimeout> | null = null
useDjStore.subscribe((state, prev) => {
  if (state.tracks === prev.tracks && state.queues === prev.queues && state.queueCurrent === prev.queueCurrent) return
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    saveTimer = null
    const { tracks, queues, queueCurrent } = get()
    saveLibrary(tracks, queues, queueCurrent)
  }, 300)
})

function patchDeck(deck: DeckId, patch: Partial<DeckState>) {
  set((state) => ({ decks: { ...state.decks, [deck]: { ...state.decks[deck], ...patch } } }))
}

function patchTrack(id: string, patch: Partial<Track>) {
  set((state) => ({ tracks: state.tracks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }))
}

export function otherDeck(deck: DeckId): DeckId {
  return deck === 'A' ? 'B' : 'A'
}

/* ------------------------------------------------------------------ */
/* Runtime (store に入れない重いもの)                                   */
/* ------------------------------------------------------------------ */

type DeckRuntime = {
  source: DeckSource | null
  loadToken: number
  ytContainer: HTMLElement | null
  /** 読み込みが終わったらすぐ再生する（再生中に曲を切り替えたとき） */
  autoplay: boolean
  /** 読み込んで待機中（オートミックスで次にかける曲がスタンバイしている） */
  cued: boolean
}

const runtime: Record<DeckId, DeckRuntime> = {
  A: { source: null, loadToken: 0, ytContainer: null, autoplay: false, cued: false },
  B: { source: null, loadToken: 0, ytContainer: null, autoplay: false, cued: false },
}

export function registerYoutubeContainer(deck: DeckId, element: HTMLElement | null) {
  runtime[deck].ytContainer = element
}

export function getDeckSource(deck: DeckId) {
  return runtime[deck].source
}

export function getDeckPosition(deck: DeckId) {
  // ドラッグ中・シーク直後は、YouTube の現在位置が追いつくまで指で示した位置を出す
  const preview = scrub[deck]
  if (preview) return preview.position
  return runtime[deck].source?.getPosition() ?? 0
}

/* ------------------------------------------------------------------ */
/* Scrub（位置バー・波形のドラッグ）                                     */
/* ------------------------------------------------------------------ */

type ScrubState = { position: number; lastSeekAt: number; releasedAt: number | null }
const scrub: Record<DeckId, ScrubState | null> = { A: null, B: null }

/** 曲の長さが分かっていて、位置を動かせるか */
export function canSeek(deck: DeckId) {
  const source = runtime[deck].source
  const d = get().decks[deck]
  return Boolean(source && !d.loading && d.duration > 0)
}

/** ドラッグ中の位置更新。ローカルはその場でシーク、YouTube は間引いて軽くシークし、表示は指に追従させる */
export function scrubDeck(deck: DeckId, seconds: number) {
  const source = runtime[deck].source
  if (!source || !canSeek(deck)) return
  const duration = get().decks[deck].duration
  const position = Math.max(0, Math.min(duration - 0.05, seconds))
  if (source.kind === 'local') {
    source.seek(position)
    return
  }
  const now = performance.now()
  const state: ScrubState = { position, lastSeekAt: scrub[deck]?.lastSeekAt ?? 0, releasedAt: null }
  if (now - state.lastSeekAt > 150) {
    source.seek(position, false)
    state.lastSeekAt = now
  }
  scrub[deck] = state
}

/** ドラッグを離したとき。YouTube は最後の位置に本番のシークをかけ、追いつくまで表示を保つ */
export function endScrub(deck: DeckId) {
  const state = scrub[deck]
  const source = runtime[deck].source
  if (!state || !source) {
    scrub[deck] = null
    return
  }
  source.seek(state.position, true)
  state.releasedAt = performance.now()
  const settle = () => {
    if (scrub[deck] !== state) return
    const actual = source.getPosition()
    if (Math.abs(actual - state.position) < 0.75 || performance.now() - (state.releasedAt ?? 0) > 1500) {
      scrub[deck] = null
      return
    }
    window.setTimeout(settle, 80)
  }
  window.setTimeout(settle, 80)
}

/* ------------------------------------------------------------------ */
/* Jog wheel（レコードを手で回す操作）                                  */
/* ------------------------------------------------------------------ */

/**
 * 盤面 1 回転あたりの秒数。再生中の回転と、手で回したときの進み・戻りの両方に使う
 * （同じ値なので、盤面の角度と曲の位置がぴったり連動する。目印を元の角度に戻せば曲も元の位置）
 */
export const JOG_SECONDS_PER_TURN = 3

const jog: Record<DeckId, { resume: boolean; position: number; token: number } | null> = { A: null, B: null }

/** 盤面に触れた。再生中なら手で押さえたように止める。触れられないときは false */
export function jogStart(deck: DeckId) {
  const rt = runtime[deck]
  const source = rt.source
  if (!source || !canSeek(deck) || jog[deck]) return false
  const resume = source.isPlaying()
  if (resume) source.pause()
  jog[deck] = { resume, position: getDeckPosition(deck), token: rt.loadToken }
  return true
}

/** 回した分だけ進める・戻す（秒） */
export function jogMove(deck: DeckId, deltaSeconds: number) {
  const state = jog[deck]
  if (!state || state.token !== runtime[deck].loadToken) return
  const duration = get().decks[deck].duration
  state.position = Math.max(0, Math.min(duration - 0.05, state.position + deltaSeconds))
  scrubDeck(deck, state.position)
}

/** 盤面から手を離した。止める前に再生していたら、その位置から再開 */
export function jogEnd(deck: DeckId) {
  const state = jog[deck]
  jog[deck] = null
  if (!state || state.token !== runtime[deck].loadToken) return
  if (scrub[deck]) endScrub(deck)
  const source = runtime[deck].source
  if (state.resume && source && get().decks[deck].playing) {
    resumeAudio()
    source.play()
  }
}

export function isJogging(deck: DeckId) {
  return jog[deck] !== null
}

export function getTrack(id: string | null) {
  if (!id) return null
  return get().tracks.find((t) => t.id === id) ?? null
}

/* ------------------------------------------------------------------ */
/* Mixer → audio                                                       */
/* ------------------------------------------------------------------ */

function applyMixer(state: DjState) {
  const graph = getAudioGraph()
  const now = graph.ctx.currentTime
  graph.master.gain.setTargetAtTime(state.master, now, 0.02)
  for (const deck of DECK_IDS) {
    const d = state.decks[deck]
    const nodes = graph.channels[deck]
    const xf = crossfaderGain(deck, state.crossfader)
    nodes.input.gain.setTargetAtTime(d.trim, now, 0.02)
    nodes.channel.gain.setTargetAtTime(d.volume * d.volume * xf, now, 0.012)
    for (const band of ['low', 'mid', 'high'] as EqBand[]) {
      nodes.eq[band].gain.setTargetAtTime(eqValueToDb(d.eq[band], d.kills[band]), now, 0.012)
    }
    applyFilter(nodes, d.filter, graph.ctx)
    const source = runtime[deck].source
    if (source?.kind === 'youtube') {
      source.setOutputGain(Math.min(1, d.trim) * d.volume * d.volume * xf * state.master)
    }
  }
}

let mixerSubscribed = false
export function ensureMixerSubscription() {
  if (mixerSubscribed) return
  mixerSubscribed = true
  applyMixer(get())
  useDjStore.subscribe((state, prev) => {
    if (
      state.decks !== prev.decks ||
      state.crossfader !== prev.crossfader ||
      state.master !== prev.master
    ) {
      applyMixer(state)
    }
  })
}

/* ------------------------------------------------------------------ */
/* Library                                                             */
/* ------------------------------------------------------------------ */

let idCounter = 0
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(idCounter += 1)}`

const AUDIO_EXT = /\.(mp3|wav|wave|m4a|aac|flac|ogg|oga|opus|aif|aiff|webm)$/i

function titleFromFile(name: string) {
  const base = name.replace(/\.[^.]+$/, '').replace(/_/g, ' ')
  const split = base.split(' - ')
  if (split.length >= 2) return { artist: split[0].trim(), title: split.slice(1).join(' - ').trim() }
  return { artist: '', title: base.trim() }
}

/** 音源ファイルをプレイリストに追加し、追加（または再接続）された曲の ID を返す */
export function addLocalFiles(files: Iterable<File>): string[] {
  const added: Track[] = []
  const relinked = new Map<string, File>()
  for (const file of files) {
    if (!file.type.startsWith('audio/') && !AUDIO_EXT.test(file.name)) continue
    // 保存済みリストにある未接続の曲（同じファイル名・サイズ）なら、その行に再接続する
    const missing = get().tracks.find(
      (t) =>
        t.status === 'missing' &&
        !relinked.has(t.id) &&
        t.fileName === file.name &&
        (t.fileSize === undefined || t.fileSize === file.size),
    )
    if (missing) {
      relinked.set(missing.id, file)
      continue
    }
    const { title, artist } = titleFromFile(file.name)
    added.push({
      id: newId('local'),
      source: 'local',
      title,
      artist,
      file,
      fileName: file.name,
      fileSize: file.size,
      duration: null,
      bpm: null,
      beatOffset: null,
      status: 'pending',
    })
  }
  if (!added.length && !relinked.size) return []
  added.sort((a, b) => (a.file?.name ?? '').localeCompare(b.file?.name ?? '', undefined, { numeric: true }))
  set((state) => ({
    tracks: [
      ...state.tracks.map((t) => {
        const file = relinked.get(t.id)
        // 追加し直した曲はプレイリストにも戻す
        return file ? { ...t, file, fileSize: file.size, status: 'pending' as const, inLibrary: true } : t
      }),
      ...added,
    ],
  }))
  void runAnalysisQueue()
  for (const deck of DECK_IDS) {
    const slot = pendingSlots[deck]
    if (slot && relinked.has(slot.trackId) && !get().decks[deck].trackId) void restoreSlot(deck)
  }
  return [...relinked.keys(), ...added.map((t) => t.id)]
}

let analysisRunning = false
async function runAnalysisQueue() {
  if (analysisRunning) return
  analysisRunning = true
  try {
    for (;;) {
      const next = get().tracks.find((t) => t.source === 'local' && t.status === 'pending')
      if (!next) break
      await analyzeTrack(next)
    }
  } finally {
    analysisRunning = false
  }
}

async function decodeFile(file: File) {
  const { ctx } = getAudioGraph()
  const data = await file.arrayBuffer()
  return ctx.decodeAudioData(data)
}

/** 同じ曲の解析を二重に走らせない */
const analysisInFlight = new Map<string, Promise<TrackAnalysis | null>>()

function analyzeTrack(track: Track, decoded?: AudioBuffer): Promise<TrackAnalysis | null> {
  const cached = getCachedAnalysis(track.id)
  if (cached) return Promise.resolve(cached)
  const running = analysisInFlight.get(track.id)
  if (running) return running
  const job = runAnalysis(track, decoded).finally(() => analysisInFlight.delete(track.id))
  analysisInFlight.set(track.id, job)
  return job
}

async function runAnalysis(track: Track, decoded?: AudioBuffer) {
  if (!track.file) return null
  patchTrack(track.id, { status: 'analyzing' })
  try {
    const buffer = decoded ?? (await decodeFile(track.file))
    const analysis = await analyzeBuffer(buffer)
    setCachedAnalysis(track.id, analysis)
    patchTrack(track.id, {
      status: 'ready',
      duration: analysis.duration,
      bpm: analysis.bpm,
      beatOffset: analysis.beatOffset,
    })
    // デッキに読み込み済みなら BPM を反映
    for (const deck of DECK_IDS) {
      const d = get().decks[deck]
      if (d.trackId === track.id && d.bpm === null && analysis.bpm) {
        patchDeck(deck, { bpm: analysis.bpm, beatOffset: analysis.beatOffset ?? 0 })
      }
    }
    return analysis
  } catch (error) {
    console.warn('[dj] analyze failed', error)
    patchTrack(track.id, { status: 'error' })
    return null
  }
}

async function mapLimit<T>(items: T[], limit: number, fn: (item: T) => Promise<void>) {
  let index = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const item = items[index]
      index += 1
      await fn(item)
    }
  })
  await Promise.all(workers)
}

function youtubeTrack(videoId: string): Track {
  return {
    id: newId('yt'),
    source: 'youtube',
    title: `YouTube · ${videoId}`,
    artist: '',
    videoId,
    duration: null,
    bpm: null,
    beatOffset: null,
    status: 'ready',
  }
}

export async function addYoutube(input: string) {
  const ref = parseYoutubeInput(input)
  if (!ref) {
    set({ youtubeImport: { status: 'error', message: 'invalid' } })
    return
  }
  set({ youtubeImport: { status: 'loading', message: null } })
  try {
    let ids: string[]
    if (ref.kind === 'video') {
      ids = [ref.videoId]
    } else {
      try {
        ids = await fetchYoutubePlaylistIds(ref.listId)
      } catch {
        if (!ref.videoId) throw new Error('playlist')
        ids = [ref.videoId]
      }
    }
    const added = ids.map(youtubeTrack)
    set((state) => ({ tracks: [...state.tracks, ...added], youtubeImport: { status: 'idle', message: null } }))
    await mapLimit(added, 4, async (track) => {
      const meta = await fetchYoutubeMeta(track.videoId!)
      if (meta?.title) patchTrack(track.id, { title: meta.title, artist: meta.author })
    })
  } catch {
    set({ youtubeImport: { status: 'error', message: 'playlist' } })
  }
}

/** A・B のリストかデッキ（復元待ちを含む）で使われている曲 */
function referencedTrackIds() {
  const { queues, decks } = get()
  const ids = new Set<string>()
  for (const deck of DECK_IDS) {
    for (const q of queues[deck]) ids.add(q.trackId)
    if (decks[deck].trackId) ids.add(decks[deck].trackId!)
    if (pendingSlots[deck]) ids.add(pendingSlots[deck]!.trackId)
  }
  return ids
}

function forgetTracks(ids: Set<string>) {
  if (!ids.size) return
  for (const id of ids) {
    dropCachedAnalysis(id)
  }
  set((state) => ({ tracks: state.tracks.filter((t) => !ids.has(t.id)) }))
}

/**
 * プレイリストから削除する。A・B のリストやデッキで使っている曲はそちらに残す
 * （プレイリストからは見えなくなり、どこからも使われなくなった時点で消える）
 */
export function removeTracks(ids: string[]) {
  const target = new Set(ids)
  const referenced = referencedTrackIds()
  set((state) => ({
    tracks: state.tracks.map((t) => (target.has(t.id) && referenced.has(t.id) ? { ...t, inLibrary: false } : t)),
  }))
  forgetTracks(new Set([...target].filter((id) => !referenced.has(id))))
}

export function removeTrack(id: string) {
  removeTracks([id])
}

/** プレイリストから消され、どこからも使われなくなった曲を片付ける */
function pruneHiddenTracks() {
  const referenced = referencedTrackIds()
  forgetTracks(new Set(get().tracks.filter((t) => t.inLibrary === false && !referenced.has(t.id)).map((t) => t.id)))
}

useDjStore.subscribe((state, prev) => {
  if (
    state.queues !== prev.queues ||
    DECK_IDS.some((deck) => state.decks[deck].trackId !== prev.decks[deck].trackId) ||
    state.deckPending !== prev.deckPending
  ) {
    // 状態更新の途中で走らないよう、次のタスクで片付ける
    window.setTimeout(pruneHiddenTracks, 0)
  }
})

/** 複数の曲をまとめて beforeId の曲の前（null なら末尾）へ移す。順番は今のプレイリスト順を保つ */
export function moveTracks(ids: string[], beforeId: string | null) {
  const moving = new Set(ids)
  set((state) => {
    const picked = state.tracks.filter((t) => moving.has(t.id))
    if (!picked.length) return state
    const rest = state.tracks.filter((t) => !moving.has(t.id))
    const at = beforeId ? rest.findIndex((t) => t.id === beforeId) : -1
    const index = at < 0 ? rest.length : at
    return { tracks: [...rest.slice(0, index), ...picked, ...rest.slice(index)] }
  })
}

/** 複数の曲を順にデッキのキューへ（デッキが空なら先頭の曲はそのまま読み込む） */
export function enqueueMany(deck: DeckId, trackIds: string[]) {
  for (const id of trackIds) enqueue(deck, id)
}

/**
 * デッキのリストの index の位置へ曲を差し込む（プレイリストからリストの途中へドロップしたとき）。
 * 「今の曲」の印は項目に付いているので、上に差し込んでも次に流れる曲はずれない。
 * デッキが空なら、差し込んだ最初の曲をそのまま読み込む
 */
export function insertIntoQueue(deck: DeckId, trackIds: string[], index: number) {
  const items = trackIds.filter((id) => getTrack(id)).map((trackId) => ({ key: newId('q'), trackId }))
  if (!items.length) return
  set((state) => {
    const queue = [...state.queues[deck]]
    queue.splice(Math.max(0, Math.min(queue.length, index)), 0, ...items)
    return {
      queues: { ...state.queues, [deck]: queue },
      deckPulse: { ...state.deckPulse, [deck]: state.deckPulse[deck] + 1 },
    }
  })
  if (deckIsIdle(deck)) {
    const first = items.find((item) => isPlayable(getTrack(item.trackId)))
    if (first) void loadFromQueue(deck, first.key)
  }
}

export function moveTrack(fromId: string, toIndex: number) {
  set((state) => {
    const tracks = [...state.tracks]
    const from = tracks.findIndex((t) => t.id === fromId)
    if (from < 0) return state
    const [item] = tracks.splice(from, 1)
    const target = Math.max(0, Math.min(tracks.length, from < toIndex ? toIndex - 1 : toIndex))
    tracks.splice(target, 0, item)
    return { tracks }
  })
}

/** プレイリストの並びをシャッフルする */
export function shufflePlaylist() {
  set((state) => {
    const tracks = [...state.tracks]
    for (let i = tracks.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[tracks[i], tracks[j]] = [tracks[j], tracks[i]]
    }
    return { tracks }
  })
}

/** プレイリストを空にする。A・B のリストとデッキにセットした曲はそのまま残す */
export function clearLibrary() {
  removeTracks(get().tracks.map((t) => t.id))
}

/* ------------------------------------------------------------------ */
/* Deck                                                                */
/* ------------------------------------------------------------------ */

function onSourceEnded(deck: DeckId, token: number) {
  if (runtime[deck].loadToken !== token) return
  patchDeck(deck, { playing: false })
  const source = runtime[deck].source
  if (get().decks[deck].repeat && source) {
    source.seek(0)
    playDeck(deck)
    return
  }
  // このデッキのリストの次へ。オートミックスでもう片方のデッキに引き継いだ（そちらが鳴っている）ときは進めない
  const handedOver = get().automix && Boolean(runtime[otherDeck(deck)].source?.isPlaying())
  if (!handedOver && firstPlayableQueueItem(deck)) void playNextFromQueue(deck)
}

/** 年齢制限などで再生できない曲。印を付けて次の曲へ進む（次がなければエラー表示で止まる） */
function skipUnplayableTrack(deck: DeckId, token: number, trackId: string) {
  const rt = runtime[deck]
  if (rt.loadToken !== token) return
  const autoplay = isDeckLive(deck)
  patchTrack(trackId, { status: 'error' })

  if (firstPlayableQueueItem(deck)) {
    void loadFromQueue(deck, undefined, { autoplay })
    return
  }
  const next = get().automix && queuesUnused() ? findNextTrack(trackId) : null
  if (next) {
    void loadTrack(deck, next.id, null, { autoplay })
    return
  }
  rt.loadToken += 1
  rt.source?.destroy()
  rt.source = null
  rt.autoplay = false
  patchDeck(deck, { loading: false, playing: false, error: 'load' })
}

/** A・B どちらのリストも使っていない（オートミックスはプレイリストを順に流す） */
function queuesUnused() {
  const { queues } = get()
  return DECK_IDS.every((deck) => queues[deck].length === 0)
}

/* ------------------------------------------------------------------ */
/* Deck queues                                                         */
/* ------------------------------------------------------------------ */

function deckIsIdle(deck: DeckId) {
  const d = get().decks[deck]
  return !d.trackId && !d.loading
}

/** デッキのキューの一番下に追加。デッキが空ならそのまま読み込む */
function isPlayable(track: Track | null) {
  return Boolean(track && track.status !== 'missing' && track.status !== 'error')
}

/** 今の曲の下にある項目（今の曲がなければリスト全体） */
function upcomingItems(queue: QueueItem[], currentKey: string | null) {
  const index = currentKey ? queue.findIndex((q) => q.key === currentKey) : -1
  return queue.slice(index + 1)
}

/** 次に流れる項目（未接続の曲は飛ばす） */
function firstPlayableQueueItem(deck: DeckId) {
  const { queues, queueCurrent } = get()
  return upcomingItems(queues[deck], queueCurrent[deck]).find((q) => isPlayable(getTrack(q.trackId))) ?? null
}

/** 今の曲の下に、まだ項目が残っているか */
export function hasUpcoming(queue: QueueItem[], currentKey: string | null) {
  return upcomingItems(queue, currentKey).length > 0
}

export function enqueue(deck: DeckId, trackId: string) {
  const track = getTrack(trackId)
  if (!track) return
  const key = newId('q')
  set((state) => ({
    deckPulse: { ...state.deckPulse, [deck]: state.deckPulse[deck] + 1 },
    queues: { ...state.queues, [deck]: [...state.queues[deck], { key, trackId }] },
  }))
  // デッキが空ならリストに残したまま、その曲をすぐ読み込む
  if (track.status !== 'missing' && deckIsIdle(deck)) void loadFromQueue(deck, key)
}

export function removeFromQueue(deck: DeckId, key: string) {
  set((state) => {
    const queue = state.queues[deck]
    const index = queue.findIndex((q) => q.key === key)
    // 今の曲を消したら 1 つ上を「今」とみなし、次はその下（＝消した曲の次）から流す
    const queueCurrent =
      state.queueCurrent[deck] === key
        ? { ...state.queueCurrent, [deck]: index > 0 ? queue[index - 1].key : null }
        : state.queueCurrent
    const deckFrom = { ...state.deckFrom }
    for (const d of DECK_IDS) if (deckFrom[d]?.list === deck && deckFrom[d]?.key === key) deckFrom[d] = null
    return { queues: { ...state.queues, [deck]: queue.filter((q) => q.key !== key) }, queueCurrent, deckFrom }
  })
}

export function clearQueue(deck: DeckId) {
  set((state) => ({
    queues: { ...state.queues, [deck]: [] },
    queueCurrent: { ...state.queueCurrent, [deck]: null },
    deckFrom: {
      A: state.deckFrom.A?.list === deck ? null : state.deckFrom.A,
      B: state.deckFrom.B?.list === deck ? null : state.deckFrom.B,
    },
  }))
}


export function moveQueueItem(deck: DeckId, key: string, toIndex: number) {
  set((state) => {
    const items = [...state.queues[deck]]
    const from = items.findIndex((q) => q.key === key)
    if (from < 0) return state
    const [item] = items.splice(from, 1)
    items.splice(Math.max(0, Math.min(items.length, from < toIndex ? toIndex - 1 : toIndex)), 0, item)
    return { queues: { ...state.queues, [deck]: items } }
  })
}

/** もう一方のデッキのリストへ曲を移す（元のリストからは外し、移り先の index に差し込む） */
export function transferQueueItem(from: DeckId, key: string, to: DeckId, index: number) {
  if (from === to) return moveQueueItem(from, key, index)
  const item = findQueueItem(from, key)
  if (!item) return
  removeFromQueue(from, key)
  insertIntoQueue(to, [item.trackId], index)
}

function findQueueItem(deck: DeckId, key: string): QueueItem | null {
  return get().queues[deck].find((q) => q.key === key) ?? null
}

/**
 * リスト（list）の曲をデッキ（target、省略時はリストと同じデッキ）に読み込む。
 * key を省略したら「今の曲」の次。オートミックスでは A のリストの曲を B で流すこともある
 */
export async function loadFromQueue(
  list: DeckId,
  key?: string,
  options: { autoplay?: boolean } = {},
  target: DeckId = list,
) {
  const targetKey = key ?? firstPlayableQueueItem(list)?.key
  if (!targetKey) return false
  const item = findQueueItem(list, targetKey)
  if (!item || !isPlayable(getTrack(item.trackId))) return false
  await loadTrack(target, item.trackId, { list, key: item.key }, options)
  return true
}

async function playNextFromQueue(deck: DeckId) {
  await loadFromQueue(deck, undefined, { autoplay: true })
}

export function ejectDeck(deck: DeckId) {
  clearPending(deck)
  if (get().deckFrom[deck]) set((state) => ({ deckFrom: { ...state.deckFrom, [deck]: null } }))
  const rt = runtime[deck]
  rt.cued = false
  rt.loadToken += 1
  rt.source?.destroy()
  rt.source = null
  const prev = get().decks[deck]
  patchDeck(deck, {
    ...createDeckState(),
    eq: prev.eq,
    kills: prev.kills,
    filter: prev.filter,
    volume: prev.volume,
    trim: prev.trim,
    pitchRange: prev.pitchRange,
    repeat: prev.repeat,
  })
}

export async function loadTrack(
  deck: DeckId,
  trackId: string,
  from: QueueRef | null = null,
  options: { autoplay?: boolean; keepPointer?: boolean } = {},
) {
  const track = getTrack(trackId)
  if (!track || track.status === 'missing') return
  runtime[deck].autoplay = Boolean(options.autoplay)
  runtime[deck].cued = false
  set((state) => ({
    deckFrom: { ...state.deckFrom, [deck]: from },
    // リストから読み込んだら、そのリストの「今の曲」を進める（リロード後の復元では動かさない）
    queueCurrent:
      from && !options.keepPointer ? { ...state.queueCurrent, [from.list]: from.key } : state.queueCurrent,
  }))
  // 復元待ちはここで終わり（位置の復元が必要なら restoreSlot 側で行う）
  clearPending(deck)
  ensureMixerSubscription()
  const rt = runtime[deck]
  scrub[deck] = null
  const token = (rt.loadToken += 1)
  rt.source?.destroy()
  rt.source = null
  const prev = get().decks[deck]
  patchDeck(deck, {
    trackId,
    loading: true,
    error: null,
    playing: false,
    duration: track.duration ?? 0,
    rate: 1,
    bpm: track.bpm,
    beatOffset: track.beatOffset ?? 0,
    cue: 0,
    filter: prev.filter,
  })

  try {
    let source: DeckSource
    if (track.source === 'local' && track.file) {
      const graph = getAudioGraph()
      const buffer = await decodeFile(track.file)
      if (rt.loadToken !== token) return
      source = new LocalSource(graph.ctx, buffer, graph.channels[deck].input, () => onSourceEnded(deck, token))
      const analysis = getCachedAnalysis(track.id)
      patchDeck(deck, {
        duration: buffer.duration,
        bpm: analysis?.bpm ?? track.bpm ?? null,
        beatOffset: analysis?.beatOffset ?? track.beatOffset ?? 0,
      })
      // 解析（BPM・波形）は待たずに再生できるようにし、終わったら反映する
      if (!analysis) void analyzeTrack(track, buffer)
    } else if (track.source === 'youtube' && track.videoId) {
      const container = rt.ytContainer
      if (!container) throw new Error('no-container')
      const yt = await YoutubeSource.create(
        deck,
        container,
        track.videoId,
        () => onSourceEnded(deck, token),
        (title, author) => {
          const current = getTrack(trackId)
          if (current && current.title.startsWith('YouTube · ')) patchTrack(trackId, { title, artist: author })
        },
        // すぐ再生するときは読み込みと同時に再生を始める（長さの取得を待たない）
        rt.autoplay,
        (duration) => {
          if (rt.loadToken !== token) return
          patchDeck(deck, { duration })
          patchTrack(trackId, { duration })
        },
        () => skipUnplayableTrack(deck, token, trackId),
      )
      if (rt.loadToken !== token) {
        yt.destroy()
        return
      }
      source = yt
      const duration = yt.getDuration()
      patchDeck(deck, { duration })
      if (duration) patchTrack(trackId, { duration })
    } else {
      throw new Error('unsupported')
    }
    rt.source = source
    source.setRate(1)
    patchDeck(deck, { loading: false })
    applyMixer(get())
    rt.cued = !rt.autoplay
    if (rt.autoplay) {
      // YouTube は読み込みと同時に再生を始めているので、play() は念押し。状態は必ず「再生中」に
      rt.autoplay = false
      automixHold = false
      resumeAudio()
      source.play()
      patchDeck(deck, { playing: true })
    }
  } catch (error) {
    console.warn('[dj] load failed', error)
    if (rt.loadToken !== token) return
    if (error instanceof YoutubeUnplayableError) {
      skipUnplayableTrack(deck, token, trackId)
      return
    }
    rt.autoplay = false
    patchDeck(deck, { loading: false, error: 'load' })
  }
}

/** デッキが再生中か、再生するつもりで次の曲を読み込み中か */
export function isDeckLive(deck: DeckId) {
  const rt = runtime[deck]
  return Boolean(rt.source?.isPlaying()) || (rt.autoplay && get().decks[deck].loading)
}

/** キューの曲に切り替える。再生中ならそのまま再生を続け、停止中なら止まったまま */
export function switchToQueueItem(deck: DeckId, key: string) {
  return loadFromQueue(deck, key, { autoplay: isDeckLive(deck) })
}

export function togglePlay(deck: DeckId) {
  resumeAudio()
  ensureMixerSubscription()
  const source = runtime[deck].source
  if (!source) return
  if (source.isPlaying()) {
    source.pause()
    automixHold = true
    patchDeck(deck, { playing: false })
  } else {
    source.play()
    automixHold = false
    runtime[deck].cued = false
    patchDeck(deck, { playing: true })
  }
}

/** Shift で一時停止したデッキ（もう一度押すと、同じ曲が載っていれば再開する） */
let pausedByShortcut: { deck: DeckId; trackId: string }[] = []

/**
 * 全部まとめて一時停止 / 再開。再生中のデッキがあれば全部止め、なければ前に止めたデッキを同時に再開する。
 * 戻り値: 'paused' | 'resumed' | 'none'
 */
export function togglePauseAll(): 'paused' | 'resumed' | 'none' {
  const playing = DECK_IDS.filter((deck) => runtime[deck].source?.isPlaying())
  if (playing.length) {
    pausedByShortcut = playing.map((deck) => ({ deck, trackId: get().decks[deck].trackId ?? '' }))
    for (const deck of playing) togglePlay(deck)
    return 'paused'
  }
  const resume = pausedByShortcut.filter(
    ({ deck, trackId }) => get().decks[deck].trackId === trackId && runtime[deck].source && !get().decks[deck].loading,
  )
  pausedByShortcut = []
  for (const { deck } of resume) togglePlay(deck)
  return resume.length ? 'resumed' : 'none'
}

export function playDeck(deck: DeckId) {
  if (!runtime[deck].source?.isPlaying()) togglePlay(deck)
}

/** CDJ 風 CUE: 再生中ならキュー点に戻って停止、停止中ならその位置をキュー点に */
export function pressCue(deck: DeckId) {
  const source = runtime[deck].source
  if (!source) return
  const d = get().decks[deck]
  if (source.isPlaying()) {
    source.pause()
    automixHold = true
    source.seek(d.cue)
    patchDeck(deck, { playing: false })
  } else {
    const pos = quantize(deck, source.getPosition(), 0.08)
    source.seek(pos)
    patchDeck(deck, { cue: pos })
  }
}

/** 曲の頭へ戻る（再生中ならそのまま頭から再生を続ける） */
export function jumpToStart(deck: DeckId) {
  runtime[deck].source?.seek(0)
}

export function toggleRepeat(deck: DeckId) {
  patchDeck(deck, { repeat: !get().decks[deck].repeat })
}

export function seekDeck(deck: DeckId, seconds: number) {
  const source = runtime[deck].source
  if (!source) return
  scrub[deck] = null
  source.seek(seconds)
}

function applyRate(deck: DeckId) {
  const d = get().decks[deck]
  runtime[deck].source?.setRate(d.rate)
}

export function setPitch(deck: DeckId, rate: number) {
  patchDeck(deck, { rate })
  applyRate(deck)
}

export function setPitchRange(deck: DeckId, range: number) {
  const d = get().decks[deck]
  const rate = Math.max(1 - range, Math.min(1 + range, d.rate))
  patchDeck(deck, { pitchRange: range, rate })
  applyRate(deck)
}

/** 最寄りの拍にスナップ（tolerance 秒以内のときだけ） */
function quantize(deck: DeckId, seconds: number, tolerance: number) {
  const d = get().decks[deck]
  if (!d.bpm) return seconds
  const period = 60 / d.bpm
  const beat = Math.round((seconds - d.beatOffset) / period)
  const snapped = d.beatOffset + beat * period
  return Math.abs(snapped - seconds) <= tolerance && snapped >= 0 ? snapped : seconds
}

export function setEq(deck: DeckId, band: EqBand, value: number) {
  const d = get().decks[deck]
  patchDeck(deck, { eq: { ...d.eq, [band]: value } })
}

export function toggleKill(deck: DeckId, band: EqBand) {
  const d = get().decks[deck]
  patchDeck(deck, { kills: { ...d.kills, [band]: !d.kills[band] } })
}

export function setFilter(deck: DeckId, value: number) {
  patchDeck(deck, { filter: value })
}

export function setVolume(deck: DeckId, value: number) {
  patchDeck(deck, { volume: value })
}

export function setTrim(deck: DeckId, value: number) {
  patchDeck(deck, { trim: value })
}

export function setMaster(value: number) {
  ensureMixerSubscription()
  set({ master: value })
}

/* ------------------------------------------------------------------ */
/* Crossfader + Automix                                                */
/* ------------------------------------------------------------------ */

/**
 * クロスフェード。表示中は requestAnimationFrame で滑らかに動かす。
 * 別タブ（非表示）のときはタイマーが間引かれて音量がガタガタ跳ね、ノイズの元になるため、
 * 細かく動かさずに一気に最後の位置へ切り替える（安定性優先）。
 */
let fadeRaf = 0
let fadeActive = false
let fadeTarget = 0

function stopCrossfade() {
  if (fadeRaf) cancelAnimationFrame(fadeRaf)
  fadeRaf = 0
  fadeActive = false
}

export function setCrossfader(value: number, fromUser = true) {
  ensureMixerSubscription()
  if (fromUser) stopCrossfade()
  set({ crossfader: Math.max(0, Math.min(1, value)) })
}

export function animateCrossfader(target: number, seconds: number) {
  stopCrossfade()
  if (document.hidden) {
    set({ crossfader: target })
    return
  }
  const from = get().crossfader
  const start = performance.now()
  const duration = Math.max(0.2, seconds) * 1000
  fadeActive = true
  fadeTarget = target
  const step = () => {
    if (!fadeActive) return
    const t = Math.min(1, (performance.now() - start) / duration)
    const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2
    set({ crossfader: from + (target - from) * eased })
    if (t >= 1) stopCrossfade()
    else fadeRaf = requestAnimationFrame(step)
  }
  step()
}

// rAF は非表示で止まるので、別タブへ移った瞬間に最後の位置へ切り替える
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden || !fadeActive) return
    const target = fadeTarget
    stopCrossfade()
    set({ crossfader: target })
  })
}

export function isCrossfading() {
  return fadeActive
}

export function setAutomix(on: boolean) {
  resumeAudio()
  ensureMixerSubscription()
  // AUTOMIX を入れたら（止まっていても）流し始める
  if (on) automixHold = false
  set({ automix: on })
}

export function setMixSeconds(seconds: number) {
  set({ mixSeconds: seconds })
}

/** プレイリスト内で、デッキに今あるトラックの次に流す曲 */
export function findNextTrack(afterTrackId: string | null): Track | null {
  const { tracks, decks } = get()
  const loaded = new Set(DECK_IDS.map((d) => decks[d].trackId))
  const startIndex = afterTrackId ? tracks.findIndex((t) => t.id === afterTrackId) : -1
  return (
    tracks
      .slice(startIndex + 1)
      .find((t) => t.inLibrary !== false && !loaded.has(t.id) && isPlayable(t)) ?? null
  )
}

/** デッキに曲が読み込まれて待機中か（読み込み後、まだ再生ボタンが押されていない） */
function deckIsCued(deck: DeckId) {
  const d = get().decks[deck]
  if (!d.trackId || d.loading || d.error || !runtime[deck].source) return false
  return runtime[deck].cued
}

/**
 * 一時停止や CUE で止めたら true。オートミックスはこの間、次の曲へ進めたり勝手に再生したりしない。
 * 再生ボタンを押すか AUTOMIX を入れ直すと解除。曲が最後まで流れ切って止まった場合は立てない
 */
let automixHold = false

/** 250ms ごとに呼ぶ。片方のデッキの残りが mixSeconds を切ったら、もう片方で次の曲をかけてクロスフェード */
export function automixTick() {
  const state = get()
  if (!state.automix) return
  // ジョグで盤面を押さえている間は、止まって見えても何もしない
  if (DECK_IDS.some((deck) => jog[deck])) return

  const playing = DECK_IDS.filter((deck) => runtime[deck].source?.isPlaying())

  if (playing.length === 0) {
    // 自分で止めたときは何もしない（次の曲へ行かない・勝手に再生しない）
    if (automixHold) return
    if (isCrossfading()) return
    const ready = DECK_IDS.find((deck) => deckIsCued(deck))
    if (ready) {
      playDeck(ready)
      animateCrossfader(ready === 'A' ? 0 : 1, 0.6)
      return
    }
    if (DECK_IDS.some((deck) => state.decks[deck].loading)) return
    const queued = DECK_IDS.find((deck) => firstPlayableQueueItem(deck))
    if (queued) {
      void loadFromQueue(queued)
      return
    }
    // リストを使っているときは、リストに無い曲をデッキに勝手にセットしない
    const next = queuesUnused() ? findNextTrack(null) : null
    if (next) void loadTrack('A', next.id)
    else set({ automix: false })
    return
  }

  if (playing.length !== 1) return
  const live = playing[0]
  const incoming = otherDeck(live)
  const liveState = state.decks[live]
  const incomingState = state.decks[incoming]

  // 次の曲を先読みしておく。各デッキは自分のリストの曲だけを流す（A の曲が B に、B の曲が A に入ることはない）。
  // 入ってくるデッキのリストが尽きていたらクロスフェードせず、今のデッキが自分のリストの次へ進む（onSourceEnded）。
  // A・B どちらのリストも使っていないときだけ、プレイリストの続きを交互にかける
  if (!incomingState.loading && !deckIsCued(incoming) && !incomingState.error) {
    if (firstPlayableQueueItem(incoming)) {
      void loadFromQueue(incoming)
      return
    }
    if (!queuesUnused()) return
    const next = findNextTrack(liveState.trackId)
    if (next) void loadTrack(incoming, next.id)
    return
  }

  // リピート中のデッキからは次の曲へ移らない
  if (liveState.repeat) return

  const source = runtime[live].source!
  const duration = source.getDuration()
  if (!duration) return
  const remaining = (duration - source.getPosition()) / (liveState.rate || 1)
  if (remaining > state.mixSeconds || !deckIsCued(incoming)) return

  // 音量フェーダーなどには触らない。オートミックスが動かすのはクロスフェーダー（左右の振り）だけ
  runtime[incoming].source!.seek(incomingState.cue)
  playDeck(incoming)
  animateCrossfader(incoming === 'A' ? 0 : 1, Math.max(1, Math.min(state.mixSeconds, remaining)))
}
