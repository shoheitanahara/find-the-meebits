/**
 * ほかの Meebit を「番号」ではなく「見た目の特徴」で紹介する。
 * 例（3 つ）: JA「Black Simple Hair に Gold Necklace、Black Athletic Shorts の子」
 *             EN「the one with Black Simple Hair, Gold Necklace, and Black Athletic Shorts」
 * Human 以外は種類を添える（JA「Red Hoodie に Cargo Pants の Pig」/ EN「the Pig with …」）。
 * トレイト名は traitDisplayName の英語名（色＋値＋種類）をそのまま使う。
 */
import type { MeebitTraitMap } from '../../data/meebitTraits'
import { traitDisplayName } from '../../data/traitDisplayName'

/** 目に入りやすい順（頭まわり → 上着 → 小物 → 服 → 足元） */
const FEATURE_ORDER = [
  'Hat',
  'Glasses',
  'Hair Style',
  'Overshirt',
  'Necklace',
  'Earring',
  'Shirt',
  'Pants',
  'Shoes',
] as const

/** 紹介に使える特徴（表示名）を目に入りやすい順に */
export function meebitFeatures(traits: MeebitTraitMap | null | undefined): string[] {
  if (!traits) return []
  return FEATURE_ORDER.flatMap((key) => {
    const name = traitDisplayName(traits, key)
    return name ? [name] : []
  })
}

function nonHumanType(traits: MeebitTraitMap | null | undefined): string | null {
  const type = traits?.Type
  return type && type !== 'Human' ? type : null
}

export type DescribeOptions = {
  /** 日本語の呼び方（ふつうは「子」、ていねいな性格は「方」） */
  jaNoun?: '子' | '方'
  /** 英語の冠詞（話題に初めて出す人は a、目の前で見た人は the） */
  enArticle?: 'the' | 'a'
}

/** 特徴の並び → 紹介のことば */
export function describeFeatures(
  features: string[],
  type: string | null,
  lang: 'ja' | 'en',
  options: DescribeOptions = {},
): string {
  const list = features.slice(0, 3)
  if (lang === 'ja') {
    const noun = type ?? options.jaNoun ?? '子'
    if (list.length === 0) return type ? `${type} の${options.jaNoun ?? '子'}` : `あの${noun}`
    const [a, b, c] = list
    const body = c ? `${a} に ${b}、${c}` : b ? `${a} に ${b}` : a
    // 種類（英語名）のときは「の Pig」と空ける
    return type ? `${body} の ${noun}` : `${body} の${noun}`
  }
  const article = options.enArticle ?? 'the'
  const who = type ? `${article} ${type}` : article === 'a' ? 'someone' : 'the one'
  if (list.length === 0) return who
  const joined =
    list.length === 1
      ? list[0]
      : list.length === 2
        ? `${list[0]} and ${list[1]}`
        : `${list[0]}, ${list[1]}, and ${list[2]}`
  return `${who} with ${joined}`
}

/** Meebit を特徴 count 個で紹介する */
export function describeMeebit(
  traits: MeebitTraitMap | null | undefined,
  lang: 'ja' | 'en',
  count = 3,
  options: DescribeOptions = {},
): string {
  return describeFeatures(meebitFeatures(traits).slice(0, count), nonHumanType(traits), lang, options)
}

export { nonHumanType }

/** 英語の文頭（行頭と「. ! ? 」のあと）を大文字に。紹介（the one / a Pig …）が文頭に来るため */
export function capitalizeSentences(line: string): string {
  return line.replace(/(^|[.!?…]\s)([a-z])/g, (_, lead: string, c: string) => lead + c.toUpperCase())
}
