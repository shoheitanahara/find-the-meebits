import type { MeebitTraitMap } from '../../data/meebitTraits'
import type { DialogueLine } from '../../npc/npcTypes'
import type { ParkNpcRecord } from '../parkNpcRegistry'
import type { ParkTimeOfDay } from '../parkTimeOfDay'
import type { ParkZoneId } from '../parkZones'
import type { DailyNews } from './dailyNews'
import { buildDailyScripts, buildHolidayGreeting } from './dailyTopics'
import { buildDynamicScripts, type DynamicTalkData } from './dynamicTopics'
import { buildPopcornScripts, type PopcornTalkData } from './popcornTopics'
import { buildTreatScripts, type TreatTalkData } from './treatTopics'
import { buildLoreScripts } from './meebitsLoreTopics'
import { capitalizeSentences, describeMeebit, MAX_INTRO_FEATURES } from './describeMeebit'
import { formatPlayerName, getPersonality } from './personality'
import { PARK_TALK_SCRIPTS } from './scripts'
import { getAttractionsForZone } from '../topConfig'
import type { TalkKind, TalkScript } from './types'

export type ParkTalkContext = {
  npc: ParkNpcRecord
  /** この来場者と、これまで話した回数（今回を含まない） */
  talkCount: number
  zoneId: ParkZoneId
  timeOfDay: ParkTimeOfDay
  lang: 'ja' | 'en'
  featuredId: number
  /** 今日のトレイトの表示名（例 Hoodie） */
  traitName: string
  /** このエリアに雪が積もっているか */
  winter: boolean
  /** このエリアにクリスマスの飾りが出ているか */
  christmas: boolean
  /** 話している来場者のトレイト（省略時は読み込み済みのデータから引く） */
  traits?: MeebitTraitMap | null
  /** その場のデータ（プレイヤーの見た目・ほかの来場者・今日の主役）。あれば話題に混ぜる */
  dynamic?: DynamicTalkData
  /** 今日パークで起きていること（ランウェイの色・めずらしい来場者・OpenSea）と、今日の日付 */
  daily?: { news: DailyNews; now: Date }
  /** ポップコーン（このエリアの味・プレイヤーと本人が持っているか） */
  popcorn?: PopcornTalkData
  treats?: TreatTalkData
}

/**
 * アトラクションの体験談の重み。
 * そのアトラクションがあるエリアでは強く、ほかのエリアでも思い出話として少し出る。
 * ほかのエリアの話は、来場者ごとに「行ったことがある」アトラクション（約 1/3）だけ話す。
 */
const ATTRACTION_WEIGHT_IN_ZONE = 3
const ATTRACTION_WEIGHT_ELSEWHERE = 1
const ATTRACTION_VISITED_SHARE = 3

function hasVisited(meebitNumber: number, attraction: string) {
  let h = meebitNumber
  for (let i = 0; i < attraction.length; i += 1) h = hash(h, attraction.charCodeAt(i))
  return h % ATTRACTION_VISITED_SHARE === 0
}

const zoneAttractionCache = new Map<ParkZoneId, Set<string>>()
function zoneAttractions(zoneId: ParkZoneId) {
  let set = zoneAttractionCache.get(zoneId)
  if (!set) {
    set = new Set(getAttractionsForZone(zoneId).map((a) => a.id))
    zoneAttractionCache.set(zoneId, set)
  }
  return set
}

/** 話すと「なかよし」になる回数 */
const FRIEND_TALKS = 4

/** 同じ来場者で直近に話した話題（同じ話を続けて聞かないように） */
const recentByNpc = new Map<number, string[]>()
const RECENT_LIMIT = 5

function hash(a: number, b: number) {
  return Math.imul(a ^ Math.imul(b, 2654435761), 1597334677) >>> 0
}

function fits(script: TalkScript, ctx: ParkTalkContext) {
  if (script.zones && !script.zones.includes(ctx.zoneId)) return false
  if (script.times && !script.times.includes(ctx.timeOfDay)) return false
  return true
}

function personalityOf(ctx: ParkTalkContext) {
  return ctx.traits === undefined
    ? getPersonality(ctx.npc.meebitNumber)
    : getPersonality(ctx.npc.meebitNumber, ctx.traits)
}

function pool(kind: TalkKind, ctx: ParkTalkContext, p = personalityOf(ctx)) {
  return PARK_TALK_SCRIPTS.filter((s) => s.kind === kind && s.p === p && fits(s, ctx))
}

/** 重み付きの候補から、直近に話していないものを選ぶ */
function pickScript(candidates: Array<[TalkScript, number]>, ctx: ParkTalkContext, salt: number) {
  const list: TalkScript[] = []
  for (const [script, weight] of candidates) for (let i = 0; i < weight; i += 1) list.push(script)
  if (list.length === 0) return null
  const recent = recentByNpc.get(ctx.npc.meebitNumber) ?? []
  const start = hash(ctx.npc.meebitNumber + salt, ctx.talkCount) % list.length
  for (let i = 0; i < list.length; i += 1) {
    const script = list[(start + i) % list.length]
    if (!recent.includes(script.id)) return script
  }
  return list[start]
}

function remember(ctx: ParkTalkContext, id: string) {
  const recent = recentByNpc.get(ctx.npc.meebitNumber) ?? []
  recentByNpc.set(ctx.npc.meebitNumber, [id, ...recent.filter((r) => r !== id)].slice(0, RECENT_LIMIT))
}

function fill(text: string, ctx: ParkTalkContext) {
  const p = personalityOf(ctx)
  const you = formatPlayerName(p, ctx.lang)
  // 番号で呼んでいたころの区切りの空白（「#1234 も」）は、日本語の二人称では詰める
  const withYou =
    ctx.lang === 'ja' ? text.replace(/ ?\{you\} ?/g, you) : text.replaceAll('{you}', you)
  // 今日の主役も番号ではなく、見た目の特徴（2 つまで）で紹介する
  const star = describeMeebit(ctx.dynamic?.featuredTraits, ctx.lang, MAX_INTRO_FEATURES, {
    jaNoun: p === 'sage' ? '方' : '子',
  })
  const filled = (
    ctx.lang === 'ja' ? withYou.replace(/\{star\} ?/g, star) : withYou.replaceAll('{star}', star)
  ).replaceAll('{trait}', ctx.traitName)
  // 英語は主役の紹介（the one with …）が文頭に来ることがあるので、文頭を大文字に
  return ctx.lang === 'en' && text.includes('{star}') ? capitalizeSentences(filled) : filled
}

function toLines(script: TalkScript, ctx: ParkTalkContext, prefix: string): DialogueLine[] {
  const texts = ctx.lang === 'ja' ? script.ja : script.en
  const lines: DialogueLine[] = texts.map((text, i) => ({
    id: `${prefix}-${script.id}-${i}`,
    text: fill(text, ctx),
    category: script.kind.startsWith('greet') ? 'greeting' : 'daily',
  }))
  return lines
}

/**
 * 来場者との会話を組み立てる。あいさつ ＋ 話題ひとつ。
 */
export function selectParkTalk(ctx: ParkTalkContext): DialogueLine[] {
  const { npc, talkCount } = ctx
  // Meebits はもともと仲間どうし。初対面のあいさつはせず、最初から顔なじみとして話す
  const stage: TalkKind = talkCount < FRIEND_TALKS ? 'greetAgain' : 'greetFriend'
  const isFriend = stage === 'greetFriend'

  // あいさつ（時間帯つきのものがあれば少し優先）
  const greetings = pool(stage, ctx)
  // 記念日の当日は、みんな記念日のあいさつをする
  const holidayGreeting = ctx.daily ? buildHolidayGreeting(personalityOf(ctx), ctx.daily.now) : null
  const greeting =
    holidayGreeting ??
    pickScript(
      greetings.map((s) => [s, s.times ? 2 : 1] as [TalkScript, number]),
      ctx,
      11,
    )

  // 話題の候補
  const candidates: Array<[TalkScript, number]> = []
  const here = zoneAttractions(ctx.zoneId)
  const add = (kind: TalkKind, zoneWeight: number, anyWeight: number) => {
    for (const s of pool(kind, ctx)) {
      if (s.attraction && !here.has(s.attraction) && !hasVisited(npc.meebitNumber, s.attraction)) continue
      const weight = s.attraction
        ? here.has(s.attraction)
          ? ATTRACTION_WEIGHT_IN_ZONE
          : ATTRACTION_WEIGHT_ELSEWHERE
        : s.zones
          ? zoneWeight
          : anyWeight
      candidates.push([s, weight])
    }
  }
  if (npc.isFeatured) add('starSelf', 6, 6)
  if (npc.matched) add('traitSelf', 2, 2)
  add('topic', 3, 1)
  add('star', 1, 1)
  add('trait', 1, 1)
  if (isFriend) add('friend', 2, 2)
  if (ctx.winter) add('winter', 2, 2)
  if (ctx.christmas) add('christmas', 2, 2)
  // 今日パークで起きていること・曜日・季節
  if (ctx.daily) {
    for (const { script, weight } of buildDailyScripts(personalityOf(ctx), ctx.daily.news, npc.meebitNumber, talkCount, ctx.daily.now)) {
      candidates.push([script, weight])
    }
  }
  // その場のデータから作る話題（見た目・うわさ・主役のトレイト）
  if (ctx.dynamic) {
    for (const { script, weight } of buildDynamicScripts(personalityOf(ctx), ctx.dynamic, npc.meebitNumber, talkCount)) {
      candidates.push([script, weight])
    }
  }

  // ポップコーン（ほかの話題と同じ候補に混ぜる。重みは popcornTopics.ts）
  if (ctx.popcorn) {
    for (const { script, weight } of buildPopcornScripts(personalityOf(ctx), ctx.popcorn, npc.meebitNumber, talkCount)) {
      candidates.push([script, weight])
    }
  }

  // 自販機のドリンク・風船（重みは treatTopics.ts）
  if (ctx.treats) {
    for (const { script, weight } of buildTreatScripts(personalityOf(ctx), ctx.treats, npc.meebitNumber, talkCount)) {
      candidates.push([script, weight])
    }
  }

  // Meebits の生い立ちの小話（ときどき。重みは meebitsLoreTopics.ts）
  for (const { script, weight } of buildLoreScripts(personalityOf(ctx), npc.meebitNumber, talkCount, ctx.zoneId)) {
    candidates.push([script, weight])
  }

  const topic = pickScript(candidates, ctx, 29)

  const prefix = `${npc.id}-${talkCount}`
  const lines: DialogueLine[] = []
  if (greeting) lines.push(...toLines(greeting, ctx, prefix))
  if (topic) {
    lines.push(...toLines(topic, ctx, prefix))
    remember(ctx, topic.id)
  }
  return lines
}
