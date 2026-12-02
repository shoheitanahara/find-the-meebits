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
  /** いまデッキに読み込まれているキューの項目（キュー以外から読み込んだら null） */
  queueCurrent: Record<DeckId, string | null>
}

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
    hotCues: [null, null, null, null],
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
  'id' | 'source' | 'title' | 'artist' | 'videoId' | 'fileName' | 'fileSize' | 'duration' | 'bpm' | 'beatOffset' | 'played'
>
type StoredLibrary = { tracks: StoredTrack[]; queues: Record<DeckId, QueueItem[]> }

function loadStoredLibrary(): { tracks: Track[]; queues: Record<DeckId, QueueItem[]> } {
  const empty = { tracks: [], queues: { A: [], B: [] } }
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
    const queue = (deck: DeckId) => (data.queues?.[deck] ?? []).filter((q) => ids.has(q.trackId))
    return { tracks, queues: { A: queue('A'), B: queue('B') } }
  } catch {
    return empty
  }
}

function saveLibrary(tracks: Track[], queues: Record<DeckId, QueueItem[]>) {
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
        played: t.played,
      })),
      queues,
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
type DeckSlot = { trackId: string; position: number; cue: number; queueKey?: string | null }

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
  queueCurrent: { A: pendingSlots.A?.queueKey ?? null, B: pendingSlots.B?.queueKey ?? null },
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
  if (fadeRaf) {
    cancelAnimationFrame(fadeRaf)
    fadeRaf = 0
  }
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
        queueKey: get().queueCurrent[deck],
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
    state.queueCurrent !== prev.queueCurrent ||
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
  await loadTrack(deck, slot.trackId, slot.queueKey ?? null)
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
  if (state.tracks === prev.tracks && state.queues === prev.queues) return
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    saveTimer = null
    const { tracks, queues } = get()
    saveLibrary(tracks, queues)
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
}

const runtime: Record<DeckId, DeckRuntime> = {
  A: { source: null, loadToken: 0, ytContainer: null, autoplay: false },
  B: { source: null, loadToken: 0, ytContainer: null, autoplay: false },
}

/** トラック ID ごとのホットキュー（デッキに読み直しても残す） */
const hotCueMemory = new Map<string, (number | null)[]>()

export function registerYoutubeContainer(deck: DeckId, element: HTMLElement | null) {
  runtime[deck].ytContainer = element
}

export function getDeckSource(deck: DeckId) {
  return runtime[deck].source
}

export function getDeckPosition(deck: DeckId) {
  return runtime[deck].source?.getPosition() ?? 0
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
      played: false,
    })
  }
  if (!added.length && !relinked.size) return []
  added.sort((a, b) => (a.file?.name ?? '').localeCompare(b.file?.name ?? '', undefined, { numeric: true }))
  set((state) => ({
    tracks: [
      ...state.tracks.map((t) => {
        const file = relinked.get(t.id)
        return file ? { ...t, file, fileSize: file.size, status: 'pending' as const } : t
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
    played: false,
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

export function removeTrack(id: string) {
  for (const deck of DECK_IDS) {
    if (get().decks[deck].trackId === id || pendingSlots[deck]?.trackId === id) ejectDeck(deck)
  }
  dropCachedAnalysis(id)
  hotCueMemory.delete(id)
  set((state) => ({
    tracks: state.tracks.filter((t) => t.id !== id),
    queues: {
      A: state.queues.A.filter((q) => q.trackId !== id),
      B: state.queues.B.filter((q) => q.trackId !== id),
    },
  }))
}

/** 複数の曲をまとめて toIndex（移動前のリスト基準）の位置へ移す。順番は今のプレイリスト順を保つ */
export function moveTracks(ids: string[], toIndex: number) {
  const moving = new Set(ids)
  set((state) => {
    const picked = state.tracks.filter((t) => moving.has(t.id))
    if (!picked.length) return state
    const before = state.tracks.slice(0, toIndex).filter((t) => !moving.has(t.id))
    const after = state.tracks.slice(toIndex).filter((t) => !moving.has(t.id))
    return { tracks: [...before, ...picked, ...after] }
  })
}

/** 複数の曲を順にデッキのキューへ（デッキが空なら先頭の曲はそのまま読み込む） */
export function enqueueMany(deck: DeckId, trackIds: string[]) {
  for (const id of trackIds) enqueue(deck, id)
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

export function shuffleUnplayed() {
  set((state) => {
    const loaded = new Set(DECK_IDS.map((d) => state.decks[d].trackId))
    const fixed = state.tracks.filter((t) => t.played || loaded.has(t.id))
    const rest = state.tracks.filter((t) => !t.played && !loaded.has(t.id))
    for (let i = rest.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[rest[i], rest[j]] = [rest[j], rest[i]]
    }
    return { tracks: [...fixed, ...rest] }
  })
}

export function clearLibrary() {
  for (const deck of DECK_IDS) ejectDeck(deck)
  for (const t of get().tracks) dropCachedAnalysis(t.id)
  hotCueMemory.clear()
  set({ tracks: [], queues: { A: [], B: [] }, queueCurrent: { A: null, B: null } })
}

export function resetPlayed() {
  set((state) => ({ tracks: state.tracks.map((t) => ({ ...t, played: false })) }))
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
  // オートミックス中は automixTick が次の曲を段取りする。それ以外はこのデッキのキューを続けて再生
  if (!get().automix && firstPlayableQueueItem(deck)) void playNextFromQueue(deck)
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
    return { queues: { ...state.queues, [deck]: queue.filter((q) => q.key !== key) }, queueCurrent }
  })
}

export function clearQueue(deck: DeckId) {
  set((state) => ({
    queues: { ...state.queues, [deck]: [] },
    queueCurrent: { ...state.queueCurrent, [deck]: null },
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

function findQueueItem(deck: DeckId, key: string): QueueItem | null {
  return get().queues[deck].find((q) => q.key === key) ?? null
}

/** キューの曲（指定がなければ先頭）をデッキに読み込む */
export async function loadFromQueue(deck: DeckId, key?: string, options: { autoplay?: boolean } = {}) {
  const targetKey = key ?? firstPlayableQueueItem(deck)?.key
  if (!targetKey || !isPlayable(getTrack(get().queues[deck].find((q) => q.key === targetKey)?.trackId ?? null))) {
    return false
  }
  const item = findQueueItem(deck, targetKey)
  if (item) await loadTrack(deck, item.trackId, item.key, options)
  return Boolean(item)
}

async function playNextFromQueue(deck: DeckId) {
  await loadFromQueue(deck, undefined, { autoplay: true })
}

export function ejectDeck(deck: DeckId) {
  clearPending(deck)
  if (get().queueCurrent[deck]) set((state) => ({ queueCurrent: { ...state.queueCurrent, [deck]: null } }))
  const rt = runtime[deck]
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
  queueKey: string | null = null,
  options: { autoplay?: boolean } = {},
) {
  const track = getTrack(trackId)
  if (!track || track.status === 'missing') return
  runtime[deck].autoplay = Boolean(options.autoplay)
  set((state) => ({ queueCurrent: { ...state.queueCurrent, [deck]: queueKey } }))
  // 復元待ちはここで終わり（位置の復元が必要なら restoreSlot 側で行う）
  clearPending(deck)
  ensureMixerSubscription()
  const rt = runtime[deck]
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
    hotCues: hotCueMemory.get(trackId) ?? [null, null, null, null],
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
    if (rt.autoplay) {
      // YouTube は読み込みと同時に再生を始めているので、play() は念押し。状態は必ず「再生中」に
      rt.autoplay = false
      resumeAudio()
      source.play()
      patchDeck(deck, { playing: true })
      patchTrack(trackId, { played: true })
    }
  } catch (error) {
    console.warn('[dj] load failed', error)
    if (rt.loadToken !== token) return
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
    patchDeck(deck, { playing: false })
  } else {
    source.play()
    patchDeck(deck, { playing: true })
    const id = get().decks[deck].trackId
    if (id) patchTrack(id, { played: true })
  }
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
  source.seek(seconds)
}

export function hotCue(deck: DeckId, index: number, mode: 'trigger' | 'clear') {
  const source = runtime[deck].source
  const d = get().decks[deck]
  if (!source || !d.trackId) return
  const hotCues = [...d.hotCues]
  if (mode === 'clear') {
    hotCues[index] = null
  } else if (hotCues[index] === null) {
    hotCues[index] = quantize(deck, source.getPosition(), 0.08)
  } else {
    resumeAudio()
    seekDeck(deck, hotCues[index]!)
    if (!source.isPlaying()) {
      source.play()
      patchDeck(deck, { playing: true })
      patchTrack(d.trackId, { played: true })
    }
    return
  }
  hotCueMemory.set(d.trackId, hotCues)
  patchDeck(deck, { hotCues })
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

let fadeRaf = 0

export function setCrossfader(value: number, fromUser = true) {
  ensureMixerSubscription()
  if (fromUser && fadeRaf) {
    cancelAnimationFrame(fadeRaf)
    fadeRaf = 0
  }
  set({ crossfader: Math.max(0, Math.min(1, value)) })
}

export function animateCrossfader(target: number, seconds: number) {
  if (fadeRaf) cancelAnimationFrame(fadeRaf)
  const from = get().crossfader
  const start = performance.now()
  const duration = Math.max(0.2, seconds) * 1000
  const step = () => {
    const t = Math.min(1, (performance.now() - start) / duration)
    const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2
    set({ crossfader: from + (target - from) * eased })
    fadeRaf = t < 1 ? requestAnimationFrame(step) : 0
  }
  fadeRaf = requestAnimationFrame(step)
}

export function isCrossfading() {
  return fadeRaf !== 0
}

export function setAutomix(on: boolean) {
  resumeAudio()
  ensureMixerSubscription()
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
  return tracks.slice(startIndex + 1).find((t) => !t.played && !loaded.has(t.id) && isPlayable(t)) ?? null
}

function deckHasFreshTrack(deck: DeckId) {
  const d = get().decks[deck]
  if (!d.trackId || d.loading || d.error || !runtime[deck].source) return false
  const track = getTrack(d.trackId)
  return Boolean(track && !track.played)
}

/** 250ms ごとに呼ぶ。片方のデッキの残りが mixSeconds を切ったら、もう片方で次の曲をかけてクロスフェード */
export function automixTick() {
  const state = get()
  if (!state.automix) return

  const playing = DECK_IDS.filter((deck) => runtime[deck].source?.isPlaying())

  if (playing.length === 0) {
    if (isCrossfading()) return
    const ready = DECK_IDS.find((deck) => deckHasFreshTrack(deck))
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
    const next = findNextTrack(null)
    if (next) void loadTrack('A', next.id)
    else set({ automix: false })
    return
  }

  if (playing.length !== 1) return
  const live = playing[0]
  const incoming = otherDeck(live)
  const liveState = state.decks[live]
  const incomingState = state.decks[incoming]

  // 次の曲を先読みしておく（そのデッキのキュー優先、空ならプレイリストの続き）
  if (!incomingState.loading && !deckHasFreshTrack(incoming) && !incomingState.error) {
    if (firstPlayableQueueItem(incoming)) {
      void loadFromQueue(incoming)
      return
    }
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
  if (remaining > state.mixSeconds || !deckHasFreshTrack(incoming)) return

  setVolume(incoming, Math.max(incomingState.volume, 0.85))
  runtime[incoming].source!.seek(incomingState.cue)
  playDeck(incoming)
  animateCrossfader(incoming === 'A' ? 0 : 1, Math.max(1, Math.min(state.mixSeconds, remaining)))
}
