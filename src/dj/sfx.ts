/**
 * 効果音パッド。曲（デッキ）とは別に、MASTER の手前に重ねて鳴らす。
 *
 *   [pad buffer] → sfxGain → master → limiter → out
 *
 * - デフォルトの音は DEFAULT_SFX_PADS（public/audio/dj-sfx/ に置いた mp3）
 * - 画面から音源ファイルをドロップ / 選択して差し替えられる。差し替えた音と名前は IndexedDB に保存
 */
import { create } from 'zustand'
import { getAudioGraph, resumeAudio } from './engine/audioGraph'

export const SFX_PAD_COUNT = 8

/** デフォルトの 8 パッド（public/audio/dj-sfx/）。src が無いパッドは空き（画面から音を入れる） */
/** normalize: false のパッドは音量の補正をかけず、元の大きさのまま鳴らす */
export const DEFAULT_SFX_PADS: { name: string; src?: string; normalize?: boolean }[] = [
  { name: 'Jump', src: '/audio/dj-sfx/jump.mp3' },
  { name: 'Wa', src: '/audio/dj-sfx/wa.mp3', normalize: false },
  { name: 'Coin', src: '/audio/dj-sfx/coin.mp3' },
  { name: 'Yahoo', src: '/audio/dj-sfx/yahoo.mp3' },
  { name: 'Here We Go', src: '/audio/dj-sfx/here-we-go.mp3' },
  { name: 'Yoshi', src: '/audio/dj-sfx/yoshi.mp3' },
  { name: 'Level Up', src: '/audio/dj-sfx/level-up.mp3' },
  { name: 'Star', src: '/audio/dj-sfx/star.mp3' },
]

export type SfxPadState = {
  name: string
  /** 鳴らせる音がある */
  ready: boolean
  /** 画面から差し替えた音（デフォルトに戻せる） */
  custom: boolean
  /** 鳴っている数（同じパッドを重ねて鳴らせる） */
  voices: number
}

type SfxState = { pads: SfxPadState[]; volume: number }

const VOLUME_KEY = 'meebits-dj:sfx-volume:v1'

function loadVolume() {
  try {
    const v = Number(localStorage.getItem(VOLUME_KEY))
    return Number.isFinite(v) && localStorage.getItem(VOLUME_KEY) !== null ? Math.max(0, Math.min(1, v)) : 0.8
  } catch {
    return 0.8
  }
}

export const useSfxStore = create<SfxState>(() => ({
  pads: DEFAULT_SFX_PADS.map((p) => ({ name: p.name, ready: false, custom: false, voices: 0 })),
  volume: loadVolume(),
}))

const buffers: (AudioBuffer | null)[] = Array(SFX_PAD_COUNT).fill(null)
/** パッドごとの音量補正（読み込み時に音の大きさを測って均す） */
const levels: number[] = Array(SFX_PAD_COUNT).fill(1)

/** 均したあとの目標の大きさ（鳴っている部分の RMS、dBFS） */
const TARGET_RMS_DB = -16
/** 補正しすぎない範囲（ノイズだけの音を極端に持ち上げない） */
const MIN_LEVEL = 0.25
const MAX_LEVEL = 6
/** 補正後のピークの上限（MASTER のリミッターに頼りすぎない） */
const PEAK_CEILING = 1

/**
 * 音の大きさを測る。50ms ごとの RMS のうち、ほぼ無音の区間（-50 dBFS 未満）は除いて平均する
 * （無音の長い音や、頭・お尻の余白で小さく測られないように）
 */
export function measureLoudness(buffer: AudioBuffer) {
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c))
  const win = Math.max(1, Math.round(buffer.sampleRate * 0.05))
  const gate = Math.pow(10, -50 / 10) // パワー（二乗平均）でのしきい値
  let peak = 0
  let sum = 0
  let count = 0
  for (let start = 0; start < buffer.length; start += win) {
    const end = Math.min(buffer.length, start + win)
    let power = 0
    for (const data of channels) {
      for (let i = start; i < end; i += 1) {
        const v = data[i]
        power += v * v
        const a = Math.abs(v)
        if (a > peak) peak = a
      }
    }
    power /= (end - start) * channels.length
    if (power > gate) {
      sum += power
      count += 1
    }
  }
  const rmsDb = count ? 10 * Math.log10(sum / count) : -Infinity
  return { rmsDb, peak }
}

/** 目標の大きさにそろえる倍率。ピークが上限を超えない範囲で */
function levelFor(buffer: AudioBuffer) {
  const { rmsDb, peak } = measureLoudness(buffer)
  if (!Number.isFinite(rmsDb) || peak <= 0) return 1
  let level = Math.pow(10, (TARGET_RMS_DB - rmsDb) / 20)
  level = Math.min(level, PEAK_CEILING / peak)
  return Math.max(MIN_LEVEL, Math.min(MAX_LEVEL, level))
}

/** custom = 画面から差し替えた音（いつも補正する）。デフォルトの音は normalize: false なら元の大きさ */
function setBuffer(index: number, buffer: AudioBuffer | null, custom: boolean) {
  buffers[index] = buffer
  const normalize = custom || DEFAULT_SFX_PADS[index]?.normalize !== false
  levels[index] = buffer && normalize ? levelFor(buffer) : 1
}

/** 確認用：パッドごとの補正倍率 */
export function getSfxLevels() {
  return [...levels]
}
const voices: Set<AudioBufferSourceNode>[] = Array.from({ length: SFX_PAD_COUNT }, () => new Set())
let sfxGain: GainNode | null = null

function output() {
  if (sfxGain) return sfxGain
  const graph = getAudioGraph()
  sfxGain = graph.ctx.createGain()
  sfxGain.gain.value = useSfxStore.getState().volume
  sfxGain.connect(graph.master)
  return sfxGain
}

function patchPad(index: number, patch: Partial<SfxPadState>) {
  useSfxStore.setState((s) => ({ pads: s.pads.map((p, i) => (i === index ? { ...p, ...patch } : p)) }))
}

/* ------------------------------------------------------------------ */
/* IndexedDB（差し替えた音と名前）                                       */
/* ------------------------------------------------------------------ */

type SavedPad = { index: number; name?: string; blob?: Blob }

const DB_NAME = 'meebits-dj-sfx'
const STORE = 'pads'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    // v2: デフォルトの 8 音を入れたので、それ以前に画面から差し替えた音・名前は消してデフォルトに戻す
    const req = indexedDB.open(DB_NAME, 2)
    req.onupgradeneeded = () => {
      const db = req.result
      if (db.objectStoreNames.contains(STORE)) db.deleteObjectStore(STORE)
      db.createObjectStore(STORE, { keyPath: 'index' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function dbRun<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const req = fn(tx.objectStore(STORE))
    tx.oncomplete = () => {
      db.close()
      resolve(req.result)
    }
    tx.onerror = () => {
      db.close()
      reject(tx.error)
    }
  })
}

const readSaved = () => dbRun<SavedPad[]>('readonly', (s) => s.getAll() as IDBRequest<SavedPad[]>)
const readSavedPad = (index: number) => dbRun<SavedPad | undefined>('readonly', (s) => s.get(index))
const writeSaved = (pad: SavedPad) => dbRun('readwrite', (s) => s.put(pad))
const deleteSaved = (index: number) => dbRun('readwrite', (s) => s.delete(index))

/* ------------------------------------------------------------------ */
/* 読み込み                                                             */
/* ------------------------------------------------------------------ */

async function decode(data: ArrayBuffer) {
  return getAudioGraph().ctx.decodeAudioData(data)
}

/** デフォルトの音を読む。ファイルがまだ置かれていない（404 や SPA の index.html が返る）ときは空き */
async function loadDefault(index: number) {
  const src = DEFAULT_SFX_PADS[index]?.src
  if (!src) return null
  try {
    const res = await fetch(src)
    if (!res.ok || (res.headers.get('content-type') ?? '').includes('text/html')) return null
    return await decode(await res.arrayBuffer())
  } catch {
    return null
  }
}

let initialized = false

/** 起動時に 1 回。保存済みの差し替え → なければデフォルトの音を読み込む */
export async function initSfx() {
  if (initialized) return
  initialized = true
  let saved: SavedPad[] = []
  try {
    saved = await readSaved()
  } catch {
    // IndexedDB が使えない環境でもデフォルトは鳴らす
  }
  await Promise.all(
    DEFAULT_SFX_PADS.map(async (_, index) => {
      const s = saved.find((p) => p.index === index)
      if (s?.name !== undefined) patchPad(index, { name: s.name })
      let buffer: AudioBuffer | null = null
      if (s?.blob) {
        try {
          buffer = await decode(await s.blob.arrayBuffer())
        } catch {
          buffer = null
        }
      }
      const custom = Boolean(buffer)
      if (!buffer) buffer = await loadDefault(index)
      setBuffer(index, buffer, custom)
      patchPad(index, { ready: Boolean(buffer), custom })
    }),
  )
}

/* ------------------------------------------------------------------ */
/* 操作                                                                 */
/* ------------------------------------------------------------------ */

/** 鳴らす。押すたびに重ねて鳴る */
export function playSfx(index: number) {
  const buffer = buffers[index]
  if (!buffer) return false
  resumeAudio()
  const ctx = getAudioGraph().ctx
  const node = ctx.createBufferSource()
  node.buffer = buffer
  // パッドごとの音量補正をかけてから効果音の音量（つまみ）へ
  const trim = ctx.createGain()
  trim.gain.value = levels[index]
  node.connect(trim)
  trim.connect(output())
  const set = voices[index]
  set.add(node)
  node.onended = () => {
    set.delete(node)
    node.disconnect()
    trim.disconnect()
    patchPad(index, { voices: set.size })
  }
  node.start()
  patchPad(index, { voices: set.size })
  return true
}

/** 鳴っている効果音をすべて止める */
export function stopAllSfx() {
  voices.forEach((set, index) => {
    for (const node of set) {
      node.onended = null
      try {
        node.stop()
      } catch {
        // already stopped
      }
      node.disconnect()
    }
    set.clear()
    patchPad(index, { voices: 0 })
  })
}

export function setSfxVolume(volume: number) {
  const v = Math.max(0, Math.min(1, volume))
  useSfxStore.setState({ volume: v })
  if (sfxGain) sfxGain.gain.setTargetAtTime(v, sfxGain.context.currentTime, 0.02)
  try {
    localStorage.setItem(VOLUME_KEY, String(v))
  } catch {
    // ignore
  }
}

const baseName = (file: File) => file.name.replace(/\.[^.]+$/, '')

/** パッドの音を差し替える（名前が空かデフォルトのままならファイル名にする）。成功したら true */
export async function assignSfxFile(index: number, file: File) {
  let buffer: AudioBuffer
  try {
    buffer = await decode(await file.arrayBuffer())
  } catch {
    return false
  }
  setBuffer(index, buffer, true)
  const pad = useSfxStore.getState().pads[index]
  const name = !pad.name || pad.name === DEFAULT_SFX_PADS[index]?.name ? baseName(file) : pad.name
  patchPad(index, { ready: true, custom: true, name })
  try {
    await writeSaved({ index, name, blob: file })
  } catch {
    // 保存できなくても、このページを開いている間は鳴らせる
  }
  return true
}

export async function renameSfx(index: number, name: string) {
  const trimmed = name.trim().slice(0, 24)
  patchPad(index, { name: trimmed })
  try {
    const prev = await readSavedPad(index)
    await writeSaved({ ...prev, index, name: trimmed })
  } catch {
    // ignore
  }
}

/** 差し替え・名前の変更を消して、デフォルトに戻す（デフォルトが無いパッドは空きに） */
export async function resetSfxPad(index: number) {
  try {
    await deleteSaved(index)
  } catch {
    // ignore
  }
  const buffer = await loadDefault(index)
  setBuffer(index, buffer, false)
  patchPad(index, { name: DEFAULT_SFX_PADS[index]?.name ?? '', ready: Boolean(buffer), custom: false })
}
