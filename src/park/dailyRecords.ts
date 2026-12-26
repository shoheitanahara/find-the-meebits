import { getLocale } from '../i18n/locale'
import { ui } from '../i18n/ui'
import { getRatingId as getShootingRatingId } from '../shootingGallery/config'
import { shootingGalleryUi } from '../shootingGallery/i18n'
import { getRatingId as getShoreFishingRatingId } from '../shoreFishing/config'
import { ratingLabel as shoreFishingRatingLabel } from '../shoreFishing/i18n'
import { getRatingId as getStarlightRatingId } from '../starlightRush/config'
import { starlightRushUi } from '../starlightRush/i18n'
import { getUtcDateKey } from '../top/dailyFeatured'

/** 来場証1行（常時枠。未記録は detail が空表示用） */
export type VisitPassLine = {
  id: string
  label: string
  detail: string
  /** 今日の実記録があるか */
  filled: boolean
}

const KEYS = {
  street: 'meebits-8th-street-daily-v1',
  find: 'meebits-find-daily-v1',
  afterHours: 'meebits-after-hours-daily-v1',
  traits: 'meebits-traits-daily-v1',
  runway: 'meebits-runway-daily-v1',
  closet: 'meebits-closet-daily-v1',
  sergito: 'meebits-sergito-daily-v1',
  opensea: 'meebits-opensea-daily-v1',
  starlight: 'meebits-starlight-best-daily',
  shooting: 'meebits-shooting-best-daily',
  fishing: 'meebits-shore-fishing-best',
  mountain: 'meebits-mountain-progress-v3',
  neon: 'meebits-jerry-mountain-progress-v1',
  cinema: 'meebits-cinema-daily-v1',
  podcast: 'meebits-podcast-daily-v1',
  hiphop: 'meebits-hiphop-daily-v1',
  learnArt: 'meebits-learn-art-daily-v1',
  jazzBar: 'meebits-jazz-bar-daily-v1',
} as const

type DailyEnvelope = { dateKey: string }

type ScorePayload = DailyEnvelope & { score: number }
type HeightPayload = DailyEnvelope & { heightBestM?: number; unlockedStage?: number }
type StreetPayload = DailyEnvelope & { cleared: true; clearTimeSeconds: number }
type HuntPayload = DailyEnvelope & { stageNumber: number; clearTimeSeconds: number | null }
type HuntEdition = 'find' | 'afterHours' | 'traits'
type RunwayPayload = DailyEnvelope & { visited: true; themeLabel?: string }
type ClosetPayload = DailyEnvelope & { meebitNumber: number }
type SergitoPayload = DailyEnvelope & { talked: true }
type OpenSeaPayload = DailyEnvelope & { visited: true }
type CinemaPayload = DailyEnvelope & { visited: true }
type PodcastPayload = DailyEnvelope & { visited: true }
type HiphopPayload = DailyEnvelope & { visited: true }
type LearnArtPayload = DailyEnvelope & { visited: true }
type JazzBarPayload = DailyEnvelope & { visited: true }

export function readDailyJson<T extends DailyEnvelope>(key: string): T | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as T
    if (!parsed || parsed.dateKey !== getUtcDateKey()) return null
    return parsed
  } catch {
    return null
  }
}

export function writeDailyJson<T extends DailyEnvelope>(key: string, payload: T) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, JSON.stringify({ ...payload, dateKey: getUtcDateKey() }))
  } catch {
    /* ignore */
  }
}

export function formatClearTimeDetail(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds)) return '--:--'
  const total = Math.max(0, Math.floor(seconds))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

/** 8th Street: クリア時。ベストタイム（短い方）を残す。 */
export function recordStreetClear(clearTimeSeconds: number | null) {
  const time =
    clearTimeSeconds != null && Number.isFinite(clearTimeSeconds)
      ? Math.max(0, clearTimeSeconds)
      : 0
  const prev = readDailyJson<StreetPayload>(KEYS.street)
  if (prev && prev.clearTimeSeconds > 0 && (time <= 0 || prev.clearTimeSeconds <= time)) {
    return
  }
  writeDailyJson(KEYS.street, { dateKey: getUtcDateKey(), cleared: true, clearTimeSeconds: time })
}

/** Find / After Hours / Trait Hunt: 最高ステージ優先、同ステージなら短いクリアタイム。 */
export function recordHuntStageClear(options: {
  edition: HuntEdition
  stageNumber: number
  clearTimeSeconds: number | null
}) {
  const key = KEYS[options.edition]
  const prev = readDailyJson<HuntPayload>(key)
  const stageNumber = Math.max(1, Math.floor(options.stageNumber))
  const clearTimeSeconds =
    options.clearTimeSeconds != null && Number.isFinite(options.clearTimeSeconds)
      ? Math.max(0, options.clearTimeSeconds)
      : null

  if (prev) {
    if (prev.stageNumber > stageNumber) return
    if (
      prev.stageNumber === stageNumber &&
      prev.clearTimeSeconds != null &&
      clearTimeSeconds != null &&
      prev.clearTimeSeconds <= clearTimeSeconds
    ) {
      return
    }
    if (prev.stageNumber === stageNumber && prev.clearTimeSeconds != null && clearTimeSeconds == null) {
      return
    }
  }

  writeDailyJson(key, { dateKey: getUtcDateKey(), stageNumber, clearTimeSeconds })
}

/** Runway: 入場（テーマ名があれば更新）。 */
export function recordRunwayVisit(themeLabel?: string) {
  const prev = readDailyJson<RunwayPayload>(KEYS.runway)
  writeDailyJson(KEYS.runway, {
    dateKey: getUtcDateKey(),
    visited: true,
    themeLabel: themeLabel?.trim() || prev?.themeLabel,
  })
}

/** Look Locker: Wear した Meebit。 */
export function recordClosetWear(meebitNumber: number) {
  writeDailyJson(KEYS.closet, {
    dateKey: getUtcDateKey(),
    meebitNumber: Math.max(1, Math.floor(meebitNumber)),
  })
}

/** Meet Sergito: 会話開始。 */
export function recordSergitoTalk() {
  writeDailyJson(KEYS.sergito, { dateKey: getUtcDateKey(), talked: true })
}

/** OpenSea Market: 入場。 */
export function recordOpenSeaVisit() {
  writeDailyJson(KEYS.opensea, { dateKey: getUtcDateKey(), visited: true })
}

/** Meebit Cinema: 入場。 */
export function recordCinemaVisit() {
  writeDailyJson(KEYS.cinema, { dateKey: getUtcDateKey(), visited: true })
}

/** Meebits Podcast: 入場。 */
export function recordPodcastVisit() {
  writeDailyJson(KEYS.podcast, { dateKey: getUtcDateKey(), visited: true })
}

/** Hip Hop Club: 入場。 */
export function recordHiphopVisit() {
  writeDailyJson(KEYS.hiphop, { dateKey: getUtcDateKey(), visited: true })
}

/** Learn Art: 入場。 */
export function recordLearnArtVisit() {
  writeDailyJson(KEYS.learnArt, { dateKey: getUtcDateKey(), visited: true })
}

/** Jazz Bar: 入場。 */
export function recordJazzBarVisit() {
  writeDailyJson(KEYS.jazzBar, { dateKey: getUtcDateKey(), visited: true })
}

function scoreDetail(score: number, locale: 'en' | 'ja') {
  return score.toLocaleString(locale === 'ja' ? 'ja-JP' : 'en-US')
}

/** スコア系: `12,450 · Sharpshooter` */
function scoreWithRatingDetail(score: number, ratingLabel: string, locale: 'en' | 'ja') {
  if (score <= 0) return null
  return `${scoreDetail(score, locale)} · ${ratingLabel}`
}

/** Mt. Meeb / Jerry Stack のステージ数（来場証表示用。store と揃える） */
const CLIMB_STAGE_COUNT = 20
/** Stage20 頂上付近の表示高度（labelBase 950 + 約50）。旧セーブの全クリア判定用 */
const CLIMB_FINAL_HEIGHT_M = 1000

/**
 * 登山系: 高度 + クリア済み最高ステージ。
 * unlockedStage は「次に遊べる」。全クリア後は COUNT+1 が入り、クリア数 = unlocked - 1。
 * 旧セーブは unlocked が COUNT で頭打ちのため、高度 1000m 以上なら全クリアとみなす。
 */
function climbDetail(payload: HeightPayload | null, locale: 'en' | 'ja') {
  if (!payload) return null
  const height = Math.floor(payload.heightBestM ?? 0)
  const unlocked = payload.unlockedStage ?? 1
  let clearedStages = Math.max(0, unlocked - 1)
  if (unlocked === CLIMB_STAGE_COUNT && height >= CLIMB_FINAL_HEIGHT_M) {
    clearedStages = CLIMB_STAGE_COUNT
  }
  clearedStages = Math.min(CLIMB_STAGE_COUNT, clearedStages)
  if (height <= 0 && clearedStages <= 0) return null

  const parts: string[] = []
  if (height > 0) parts.push(`${height}m`)
  if (clearedStages > 0) {
    parts.push(locale === 'ja' ? `ステージ${clearedStages}クリア` : `Stage ${clearedStages} clear`)
  }
  return parts.join(' · ')
}

/** 終盤のステージはゲーム内と同じ呼び名にする */
function huntStageLabel(edition: HuntEdition, stageNumber: number) {
  const t = ui()
  if (edition === 'find') {
    if (stageNumber === 6) return t.semifinal
    if (stageNumber === 7) return t.final
    if (stageNumber === 8) return t.grandFinal
  }
  if (edition === 'afterHours' && stageNumber === 5) return t.lastCall
  return t.stageN(stageNumber)
}

function huntDetail(edition: HuntEdition) {
  const payload = readDailyJson<HuntPayload>(KEYS[edition])
  if (!payload) return null
  const stage = huntStageLabel(edition, payload.stageNumber)
  if (payload.clearTimeSeconds == null) return stage
  return `${stage} · ${formatClearTimeDetail(payload.clearTimeSeconds)}`
}

const EMPTY = '—'

/** 釣りの称号はゲーム内で全部大文字なので、ほかの称号に合わせる（ANGLER → Angler） */
function toTitleCase(text: string) {
  return text.toLowerCase().replace(/\b[a-z]/g, (char) => char.toUpperCase())
}

/**
 * 来場証用: 全アトラクションを固定順で返す（未プレイは —。隠しの After Hours だけは行ごと出さない）。
 * Photo Booth 自身は含めない。
 * 左の列から順に、記録が残るゲーム → 訪問した場所の順で並べる（6 行 × 3 列）。
 * スコア系は称号、登山はクリアステージも併記する。
 */
export function collectVisitPassLines(): VisitPassLine[] {
  const locale = getLocale()

  const starlight = readDailyJson<ScorePayload>(KEYS.starlight)
  const shooting = readDailyJson<ScorePayload>(KEYS.shooting)
  const fishing = readDailyJson<ScorePayload>(KEYS.fishing)
  const mountain = readDailyJson<HeightPayload>(KEYS.mountain)
  const neon = readDailyJson<HeightPayload>(KEYS.neon)
  const street = readDailyJson<StreetPayload>(KEYS.street)
  const afterHours = huntDetail('afterHours')
  const runway = readDailyJson<RunwayPayload>(KEYS.runway)
  const closet = readDailyJson<ClosetPayload>(KEYS.closet)
  const sergito = readDailyJson<SergitoPayload>(KEYS.sergito)
  const opensea = readDailyJson<OpenSeaPayload>(KEYS.opensea)
  const cinema = readDailyJson<CinemaPayload>(KEYS.cinema)
  const podcast = readDailyJson<PodcastPayload>(KEYS.podcast)
  const hiphop = readDailyJson<HiphopPayload>(KEYS.hiphop)
  const learnArt = readDailyJson<LearnArtPayload>(KEYS.learnArt)
  const jazzBar = readDailyJson<JazzBarPayload>(KEYS.jazzBar)

  const line = (
    id: string,
    label: string,
    detail: string | null,
  ): VisitPassLine => ({
    id,
    label,
    detail: detail && detail.trim() ? detail : EMPTY,
    filled: Boolean(detail && detail.trim()),
  })

  const shootingRating =
    shooting && shooting.score > 0
      ? shootingGalleryUi().rating[getShootingRatingId(shooting.score)]
      : ''
  const starlightRating =
    starlight && starlight.score > 0
      ? starlightRushUi().rating[getStarlightRatingId(starlight.score)]
      : ''
  const fishingRating =
    fishing && fishing.score > 0
      ? toTitleCase(shoreFishingRatingLabel(getShoreFishingRatingId(fishing.score)))
      : ''

  return [
    line(
      'starlight',
      locale === 'ja' ? 'スターライト・ラッシュ' : 'Starlight Rush',
      starlight ? scoreWithRatingDetail(starlight.score, starlightRating, locale) : null,
    ),
    line(
      'shooting',
      locale === 'ja' ? 'シューティングギャラリー' : 'Shooting Gallery',
      shooting ? scoreWithRatingDetail(shooting.score, shootingRating, locale) : null,
    ),
    line(
      'fishing',
      locale === 'ja' ? 'ショアフィッシング' : 'Shore Fishing',
      fishing ? scoreWithRatingDetail(fishing.score, fishingRating, locale) : null,
    ),
    line('mountain', 'Mt. Meeb', climbDetail(mountain, locale)),
    line(
      'neon',
      locale === 'ja' ? 'ジェリーマウンテン' : 'Jerry Mountain',
      climbDetail(neon, locale),
    ),
    line(
      'street',
      locale === 'ja' ? '8番ストリート' : '8th Street',
      street?.cleared
        ? locale === 'ja'
          ? `クリア ${formatClearTimeDetail(street.clearTimeSeconds)}`
          : `Clear ${formatClearTimeDetail(street.clearTimeSeconds)}`
        : null,
    ),
    line('find', 'Find the Meebit', huntDetail('find')),
    // 隠しステージなので、今日の記録があるときだけ行を出す
    ...(afterHours ? [line('afterHours', 'After Hours', afterHours)] : []),
    line(
      'traits',
      locale === 'ja' ? 'トレイトハント' : 'Trait Hunt',
      huntDetail('traits'),
    ),
    line(
      'runway',
      'Meebits Runway',
      runway?.visited
        ? (() => {
            const theme = runway.themeLabel?.trim()
            return theme ? `Visited · ${theme}` : 'Visited'
          })()
        : null,
    ),
    line(
      'closet',
      locale === 'ja' ? 'ルックロッカー' : 'Look Locker',
      closet?.meebitNumber ? `#${closet.meebitNumber}` : null,
    ),
    line(
      'sergito',
      'Meet Sergito',
      sergito?.talked ? 'Visited' : null,
    ),
    line(
      'cinema',
      locale === 'ja' ? 'ミービット・シネマ' : 'Meebit Cinema',
      cinema?.visited ? 'Visited' : null,
    ),
    line(
      'podcast',
      locale === 'ja' ? 'ミービッツ・ポッドキャスト' : 'Meebits Podcast',
      podcast?.visited ? 'Visited' : null,
    ),
    line(
      'hiphop',
      locale === 'ja' ? 'ヒップホップクラブ' : 'Hip Hop Club',
      hiphop?.visited ? 'Visited' : null,
    ),
    line(
      'learnArt',
      'Learn Art',
      learnArt?.visited ? 'Visited' : null,
    ),
    line(
      'jazzBar',
      'Jazz Bar',
      jazzBar?.visited ? 'Visited' : null,
    ),
    line(
      'opensea',
      'OpenSea Market',
      opensea?.visited ? 'Visited' : null,
    ),
  ]
}
