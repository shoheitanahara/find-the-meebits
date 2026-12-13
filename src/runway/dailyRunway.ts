/**
 * ランウェイ専用の「本日のルック」。
 * 衣装カラー（Shirt/Pants/Shoes 等）を横断して同じ色ならマッチ。
 * パークの themeTrait とは別シード。
 */

import {
  getCachedMeebitTraits,
  loadMeebitTraitsDataset,
  type MeebitTraitMap,
  type MeebitTraitsDataset,
} from '../data/meebitTraits'
import { CREATOR_MEEBIT_ID } from '../game/gameConfig'
import {
  createSeededRng,
  getUtcDateKey,
  hashStringToSeed,
  MEEBIT_ID_MAX,
  type DailyThemeTrait,
} from '../top/dailyFeatured'

import {
  getOccupiedSeatIndices,
  pickDailyEmptySeatIndices,
} from './runwaySeats'

const MIN_MATCHING = 24
/** 全席数に合わせ、空席分だけ観客を減らす */
const ROAMER_COUNT = 0

/** ファッションカラーとして横断マッチするトレイト種別（靴・メガネは対象外） */
export const RUNWAY_COLOR_TRAIT_TYPES = [
  'Shirt Color',
  'Pants Color',
  'Overshirt Color',
  'Hat Color',
] as const

const EXCLUDED_VALUES = new Set(['Leopard Print'])

/** UI 用の仮想トレイト種別（実際の Meebit 属性名ではない） */
export const RUNWAY_COLOR_THEME_TYPE = 'Color'

export type DailyRunwayShow = {
  dateKey: string
  themeTrait: DailyThemeTrait
  matchingIds: number[]
  audienceIds: number[]
  /** プレイヤーが座れる日替わり空席（座席 index） */
  emptySeatIndices: number[]
  roamerIds: number[]
}

let memoryCache: DailyRunwayShow | null = null
let loadPromise: Promise<DailyRunwayShow> | null = null

export async function getDailyRunwayShow(): Promise<DailyRunwayShow> {
  const dateKey = getUtcDateKey()
  if (memoryCache?.dateKey === dateKey) return memoryCache
  if (loadPromise) return loadPromise

  loadPromise = (async () => {
    const dataset = await loadMeebitTraitsDataset()
    if (!dataset) {
      throw new Error('[dailyRunway] failed to load meebit traits')
    }
    const show = buildRunwayShow(dataset, dateKey)
    memoryCache = show
    return show
  })().finally(() => {
    loadPromise = null
  })

  return loadPromise
}

function buildRunwayShow(dataset: MeebitTraitsDataset, dateKey: string): DailyRunwayShow {
  const rng = createSeededRng(hashStringToSeed(`meebits-runway-color:${dateKey}`))
  const seatRng = createSeededRng(hashStringToSeed(`meebits-runway-seats:${dateKey}`))
  const themeTrait = pickRunwayColorTheme(dataset, dateKey)
  const matchingIds = collectMatchingIds(dataset, themeTrait.traitValue)
  const emptySeatIndices = pickDailyEmptySeatIndices(seatRng)
  const occupiedCount = getOccupiedSeatIndices(emptySeatIndices).length
  const audienceIds = pickGuestIds(dataset, matchingIds, rng, occupiedCount)
  const used = new Set([...matchingIds, ...audienceIds])
  const roamerIds = pickGuestIds(dataset, [...used], rng, ROAMER_COUNT)

  return { dateKey, themeTrait, matchingIds, audienceIds, emptySeatIndices, roamerIds }
}

/** いずれかの衣装カラーが themeColor と一致するか */
export function meebitHasRunwayColor(traits: MeebitTraitMap, themeColor: string): boolean {
  return RUNWAY_COLOR_TRAIT_TYPES.some((type) => traits[type] === themeColor)
}

/** 衣装カラーごとの着ている Meebit の数（1体で同じ色が重なっても 1） */
function countRunwayColors(dataset: MeebitTraitsDataset) {
  const counts = new Map<string, number>()
  for (const traits of Object.values(dataset.byId)) {
    const colorsOnMeebit = new Set<string>()
    for (const type of RUNWAY_COLOR_TRAIT_TYPES) {
      const value = traits[type]
      if (!value || EXCLUDED_VALUES.has(value)) continue
      colorsOnMeebit.add(value)
    }
    for (const color of colorsOnMeebit) {
      counts.set(color, (counts.get(color) ?? 0) + 1)
    }
  }
  return counts
}

/** 日付キー（YYYY-MM-DD, UTC）から、1970-01-01 からの日数 */
function dayNumberOf(dateKey: string) {
  return Math.floor(Date.parse(`${dateKey}T00:00:00Z`) / 86_400_000)
}

/** 周回 cycle の色の並び（周回ごとにシャッフル。決定的） */
function shuffledColorsForCycle(colors: readonly string[], cycle: number) {
  const order = [...colors]
  const rng = createSeededRng(hashStringToSeed(`meebits-runway-color-cycle:${cycle}`))
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = order[i]
    order[i] = order[j]
    order[j] = tmp
  }
  return order
}

/**
 * 周回の並び。前の周回の最後と同じ色で始まると 2 日続くので、そのときは先頭の 2 色を入れ替える。
 * （入れ替えるのは先頭だけなので、前の周回の最後の色はシャッフルそのままの値で比べてよい）
 */
function colorOrderForCycle(colors: readonly string[], cycle: number): string[] {
  const order = shuffledColorsForCycle(colors, cycle)
  if (cycle <= 0 || order.length < 2) return order
  const previousLast = shuffledColorsForCycle(colors, cycle - 1).at(-1)
  if (order[0] === previousLast) {
    const tmp = order[0]
    order[0] = order[1]
    order[1] = tmp
  }
  return order
}

/**
 * 本日のテーマカラー。
 * 候補の全色（モデルが MIN_MATCHING 体以上いる色）を、周回ごとにシャッフルした順で 1 日 1 色ずつ回す。
 * どの色も「色の数」日に 1 回は必ず出て、同じ色が 2 日続くこともない。
 * （以前は希少な色ほど出やすい重み付きの抽選で、Black など多い色はほとんど出なかった）
 */
function pickRunwayColorTheme(dataset: MeebitTraitsDataset, dateKey: string): DailyThemeTrait {
  const candidates = [...countRunwayColors(dataset).entries()]
    .filter(([, count]) => count >= MIN_MATCHING)
    .map(([color]) => color)
    // データの並び順に左右されないよう名前順にそろえてからシャッフルする
    .sort()

  if (candidates.length === 0) {
    return { traitType: RUNWAY_COLOR_THEME_TYPE, traitValue: 'Red' }
  }

  const day = dayNumberOf(dateKey)
  const cycle = Math.floor(day / candidates.length)
  const order = colorOrderForCycle(candidates, cycle)
  return { traitType: RUNWAY_COLOR_THEME_TYPE, traitValue: order[day - cycle * candidates.length] }
}

function collectMatchingIds(dataset: MeebitTraitsDataset, themeColor: string): number[] {
  const ids: number[] = []
  for (const [idText, traits] of Object.entries(dataset.byId)) {
    const id = Number(idText)
    if (!Number.isFinite(id) || id < 1 || id > MEEBIT_ID_MAX || id === CREATOR_MEEBIT_ID) {
      continue
    }
    if (meebitHasRunwayColor(traits, themeColor)) {
      ids.push(id)
    }
  }
  return ids
}

function pickGuestIds(
  dataset: MeebitTraitsDataset,
  excludeIds: number[],
  rng: () => number,
  count: number,
): number[] {
  const excluded = new Set(excludeIds)
  const pool: number[] = []
  for (const idText of Object.keys(dataset.byId)) {
    const id = Number(idText)
    if (!Number.isFinite(id) || id === CREATOR_MEEBIT_ID || excluded.has(id)) continue
    if (dataset.byId[idText]) pool.push(id)
  }

  const source = pool.length >= count ? pool : [...pool, ...excludeIds.filter((id) => id !== CREATOR_MEEBIT_ID)]
  for (let i = source.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = source[i]
    source[i] = source[j]
    source[j] = tmp
  }
  return source.slice(0, count)
}

export function getRunwayModelTraits(meebitNumber: number): MeebitTraitMap | null {
  return getCachedMeebitTraits(meebitNumber)
}

/** 画面表示用（例: Color · Red / カラー · Red） */
export function formatRunwayThemeLabel(
  themeTrait: DailyThemeTrait,
  locale: 'en' | 'ja',
): string {
  const typeLabel =
    themeTrait.traitType === RUNWAY_COLOR_THEME_TYPE
      ? locale === 'ja'
        ? 'カラー'
        : 'Color'
      : themeTrait.traitType
  return `${typeLabel} · ${themeTrait.traitValue}`
}
