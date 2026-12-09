import { getCachedMeebitTraitsDataset, type MeebitTraitMap } from '../../data/meebitTraits'
import { getLocale } from '../../i18n/locale'
import type { DialogueLine } from '../../npc/npcTypes'
import type { ParkTimeOfDay } from '../../top/parkTimeOfDay'
import { SERGITO_MEEBIT_ID } from '../config'
import {
  SERGITO_CATEGORY_COMMENTS,
  SERGITO_CLOSINGS,
  SERGITO_FALLBACK_DIALOGUES,
  SERGITO_GREETINGS,
  SERGITO_SPECIAL_DIALOGUES,
  SERGITO_TRAIT_SPECIFIC,
  type LocalizedText,
  type SergitoDialogueCategory,
} from './sergitoDialogueData'
import {
  SERGITO_GREET_AGAIN,
  SERGITO_GREET_REGULAR,
  SERGITO_NEW_GUEST,
  SERGITO_WORKSHOP_STORIES,
} from './sergitoTalkExtras'
import {
  getBalanceLines,
  getColorLines,
  getCommonLines,
  getRareLines,
  SERGITO_CRAFT_LINES,
  SERGITO_TRAIT_SPECIFIC_EXTRA,
  type LookLabel,
} from './sergitoLookLines'

export type SergitoDialogueContext = {
  meebitId: number
  traits: MeebitTraitMap | null
  /** これまで Sergito と話した回数（来店をまたいで保存。今回を含まない） */
  talkCount: number
  /** 前回いっしょに来た Meebit */
  lastGuest?: number | null
  timeOfDay?: ParkTimeOfDay
  /** 最近話したセリフ（続けて同じセリフを出さない） */
  recentLines?: string[]
}

/** 特別な会話・データなしの会話で使う行数 */
const SERGITO_LINES_PER_TALK = 2
/** 見た目の話は最大3行（観察＋もう一言＋ときどき締め） */
const SERGITO_MAX_LOOK_LINES = 3
/** これより少ない trait は「めずらしい」、多いものは「よく見る」 */
const RARE_TRAIT_SHARE = 0.02
const COMMON_TRAIT_SHARE = 0.08
/** 常連あつかいになる回数 */
const SERGITO_REGULAR_TALKS = 4

type TraitFeature = {
  id: string
  /** trait の種類（Hat・Shirt など）と値 */
  traitKey: string
  value: string
  /** 色の trait（あれば） */
  color: string | null
  category: SergitoDialogueCategory
  ja: string
  en: string
  impact: number
}

/** 上半身・下半身（上下のバランスの話で使う） */
const TOP_FEATURE_IDS = new Set(['type', 'hat', 'hair', 'glasses', 'overshirt', 'shirt'])
const BOTTOM_FEATURE_IDS = new Set(['pants', 'shoes'])

/** セリフ選びに使うもの（会話の回数と、最近話したセリフ） */
type PickContext = {
  talkCount: number
  recent: Set<string>
}

type TalkBeat = {
  text: LocalizedText
  category: SergitoDialogueCategory
}

const COLOR_JA: Record<string, string> = {
  Black: '黒',
  Blue: '青',
  Brown: 'ブラウン',
  Camo: 'カモ',
  Cyan: 'シアン',
  Gold: 'ゴールド',
  Gray: 'グレー',
  Green: 'グリーン',
  'Light Blue': 'ライトブルー',
  Orange: 'オレンジ',
  Pink: 'ピンク',
  Purple: 'パープル',
  Red: '赤',
  Silver: 'シルバー',
  Tan: 'タン',
  Teal: 'ティール',
  White: '白',
  Yellow: 'イエロー',
  Dark: 'ダーク',
  'Dark Gray': 'ダークグレー',
  'Dark Red': 'ダークレッド',
  Charcoal: 'チャコール',
  Denim: 'デニム',
  Magenta: 'マゼンタ',
  Blond: 'ブロンド',
  Blonde: 'ブロンド',
  Auburn: 'オーバーン',
  Bleached: 'ブリーチ',
  'Dyed Red': '染めた赤',
  'Purple Dye': 'パープル染め',
  'Blue Camo': 'ブルーカモ',
  'Green Plaid': 'グリーンチェック',
  'Red Plaid': 'レッドチェック',
  'Leopard Print': 'ヒョウ柄',
  Argyle: 'アーガイル',
  Rainbow: 'レインボー',
  Luxe: 'リュクス',
  Posh: 'ポッシュ',
}

function pickLocalized(text: LocalizedText) {
  return getLocale() === 'ja' ? text.ja : text.en
}

function pickFromPool(pool: LocalizedText[], seed: number, talkCount: number) {
  return pool[seededIndex(seed, talkCount, pool.length)]
}

function resolveTraitSpecificPool(traitKey: string, value: string): LocalizedText[] | null {
  const byValue = SERGITO_TRAIT_SPECIFIC[traitKey]
  const extra = SERGITO_TRAIT_SPECIFIC_EXTRA[traitKey]?.[value] ?? []
  if (!byValue) return extra.length ? extra : null

  const exact = [...(byValue[value] ?? []), ...extra]
  if (exact.length) return exact

  let bestKey = ''
  for (const key of Object.keys(byValue)) {
    if (!byValue[key]?.length) continue
    if (value.startsWith('No ') && !key.startsWith('No ')) continue
    const hit = value.includes(key) || key.includes(value)
    if (hit && key.length > bestKey.length) bestKey = key
  }
  return bestKey ? byValue[bestKey] : null
}

function greatestCommonDivisor(a: number, b: number): number {
  return b === 0 ? a : greatestCommonDivisor(b, a % b)
}

/**
 * 会話の回数ごとに候補を順番に回す。
 * 進む幅は候補の数と割り切れない数にする（割り切れると、毎回同じ候補が出てしまう）。
 */
function seededIndex(seed: number, talkCount: number, length: number) {
  if (length <= 0) return 0
  let step = 31
  while (greatestCommonDivisor(step, length) !== 1) step += 1
  return Math.abs((seed * 17 + talkCount * step + 7) % length)
}

/**
 * 候補から 1 つ選ぶ。最近話したセリフはとばす。
 * 全部が最近話したものなら null（呼び出し側で別の候補にする）。
 */
function pickFresh(pool: LocalizedText[], seed: number, ctx: PickContext): LocalizedText | null {
  if (!pool.length) return null
  const start = seededIndex(seed, ctx.talkCount, pool.length)
  for (let offset = 0; offset < pool.length; offset += 1) {
    const candidate = pool[(start + offset) % pool.length]
    if (!ctx.recent.has(pickLocalized(candidate))) return candidate
  }
  return null
}

/** 最近話したものしかなくても、必ず 1 つ返す */
function pickAlways(pool: LocalizedText[], seed: number, ctx: PickContext): LocalizedText {
  return pickFresh(pool, seed, ctx) ?? pool[seededIndex(seed, ctx.talkCount, pool.length)]
}

/** 20,000 体の中で、その trait を持っている割合（データ未読込なら null） */
const traitShareCache = new Map<string, number>()
let traitShareCounted = false

function getTraitShare(traitKey: string, value: string): number | null {
  if (!traitShareCounted) {
    const dataset = getCachedMeebitTraitsDataset()
    if (!dataset) return null
    const counts = new Map<string, number>()
    const entries = Object.values(dataset.byId)
    for (const traits of entries) {
      for (const [key, traitValue] of Object.entries(traits)) {
        const id = `${key}\u0000${traitValue}`
        counts.set(id, (counts.get(id) ?? 0) + 1)
      }
    }
    for (const [id, count] of counts) traitShareCache.set(id, count / entries.length)
    traitShareCounted = true
  }
  return traitShareCache.get(`${traitKey}\u0000${value}`) ?? null
}

function toLine(id: string, text: string, category: SergitoDialogueCategory): DialogueLine {
  return { id, text, category: category === 'special' || category === 'fallback' ? 'greeting' : category === 'closing' ? 'greeting' : category === 'body' ? 'meebits' : 'daily' }
}

function getTrait(traits: MeebitTraitMap, key: string) {
  const value = traits[key]
  return value && value !== 'No' ? value : null
}

/** Look Locker と同様。Human 以外は Hair Style が Bald 固定で Beard も変化しない */
const HUMAN_ONLY_TRAIT_KEYS = new Set(['Hair Style', 'Hair Color', 'Beard', 'Beard Color'])

function isHumanMeebit(traits: MeebitTraitMap): boolean {
  const type = getTrait(traits, 'Type')
  return !type || type === 'Human'
}

function shouldMentionTraitKey(traits: MeebitTraitMap, traitKey: string): boolean {
  if (!HUMAN_ONLY_TRAIT_KEYS.has(traitKey)) return true
  return isHumanMeebit(traits)
}

function colorJa(value: string) {
  return COLOR_JA[value] ?? value
}

function featureNoun(id: string, value: string): { ja: string; en: string } | null {
  if (id === 'hair') return { ja: '髪', en: 'Hair' }
  if (id === 'beard') {
    if (/mask|mustache|muttonchops/i.test(value)) return null
    return { ja: '髭', en: 'Beard' }
  }
  if (id === 'glasses' && !/glasses|specs|sunglasses/i.test(value)) {
    return { ja: 'メガネ', en: 'Glasses' }
  }
  return null
}

function makeStyledFeature({
  id,
  traitKey,
  value,
  color,
  category,
  impact,
}: {
  id: string
  traitKey: string
  value: string | null
  color?: string | null
  category: SergitoDialogueCategory
  impact: number
}): TraitFeature | null {
  if (!value) return null
  const noun = featureNoun(id, value)
  const labeledJa = noun ? `「${value}」の${noun.ja}` : `「${value}」`
  const labeledEn = noun ? `${value} ${noun.en}` : value
  return {
    id,
    traitKey,
    value,
    color: color ?? null,
    category,
    ja: color ? `${colorJa(color)}の${labeledJa}` : labeledJa,
    en: color ? `${color} ${labeledEn}` : labeledEn,
    impact,
  }
}

/**
 * 色を単独traitとして扱わず、対応する服や髪へ結合する。
 * これにより「赤がいい」ではなく「赤のジャケットが主役」と具体的に褒められる。
 */
function buildFeatures(traits: MeebitTraitMap): TraitFeature[] {
  const features: Array<TraitFeature | null> = []
  const type = getTrait(traits, 'Type')

  if (type && type !== 'Human') {
    // Type名はカタカナ化せず、Trait表記どおり Pig / Robot 等を使う。
    features.push({
      id: 'type',
      traitKey: 'Type',
      value: type,
      color: null,
      category: 'body',
      ja: `「${type}」`,
      en: `${type} body`,
      impact: 100,
    })
  }

  features.push(
    makeStyledFeature({
      id: 'overshirt',
      traitKey: 'Overshirt',
      value: getTrait(traits, 'Overshirt'),
      color: getTrait(traits, 'Overshirt Color'),
      category: 'clothing',
      impact: 92,
    }),
    makeStyledFeature({
      id: 'hat',
      traitKey: 'Hat',
      value: getTrait(traits, 'Hat'),
      color: getTrait(traits, 'Hat Color'),
      category: 'head',
      impact: 90,
    }),
    makeStyledFeature({
      id: 'glasses',
      traitKey: 'Glasses',
      value: getTrait(traits, 'Glasses'),
      category: 'face',
      impact: 88,
    }),
    makeStyledFeature({
      id: 'shirt',
      traitKey: 'Shirt',
      value: getTrait(traits, 'Shirt'),
      color: getTrait(traits, 'Shirt Color'),
      category: 'clothing',
      impact: 84,
    }),
    makeStyledFeature({
      id: 'pants',
      traitKey: 'Pants',
      value: getTrait(traits, 'Pants'),
      color: getTrait(traits, 'Pants Color'),
      category: 'clothing',
      impact: 76,
    }),
    makeStyledFeature({
      id: 'shoes',
      traitKey: 'Shoes',
      value: getTrait(traits, 'Shoes'),
      color: getTrait(traits, 'Shoes Color'),
      category: 'overall',
      impact: 68,
    }),
    makeStyledFeature({
      id: 'earring',
      traitKey: 'Earring',
      value: getTrait(traits, 'Earring'),
      category: 'face',
      impact: 66,
    }),
  )

  // Human 以外は髪・髭を言及しない（Look Locker と同じ前提）。
  if (isHumanMeebit(traits)) {
    features.push(
      makeStyledFeature({
        id: 'hair',
        traitKey: 'Hair Style',
        value: getTrait(traits, 'Hair Style'),
        color: getTrait(traits, 'Hair Color'),
        category: 'head',
        impact: 82,
      }),
      makeStyledFeature({
        id: 'beard',
        traitKey: 'Beard',
        value: getTrait(traits, 'Beard'),
        color: getTrait(traits, 'Beard Color'),
        category: 'face',
        impact: 74,
      }),
    )
  }

  if (getTrait(traits, 'Tattoo')) {
    features.push({
      id: 'tattoo',
      traitKey: 'Tattoo',
      value: 'Yes',
      color: null,
      category: 'overall',
      ja: 'タトゥー',
      en: 'tattoo',
      impact: 64,
    })
  }

  return features.filter((feature): feature is TraitFeature => feature !== null)
}

function takeTalkWindow(pool: LocalizedText[], seed: number, talkCount: number): LocalizedText[] {
  if (pool.length <= SERGITO_LINES_PER_TALK) return pool
  const start = seededIndex(seed, talkCount, pool.length - SERGITO_LINES_PER_TALK + 1)
  return pool.slice(start, start + SERGITO_LINES_PER_TALK)
}

function buildSpecialDialogue(talkCount: number): DialogueLine[] {
  const pool = SERGITO_SPECIAL_DIALOGUES[seededIndex(SERGITO_MEEBIT_ID, talkCount, SERGITO_SPECIAL_DIALOGUES.length)]
  return takeTalkWindow(pool, SERGITO_MEEBIT_ID + 3, talkCount).map((line, index) =>
    toLine(`sergito-special-${index}`, pickLocalized(line), 'special'),
  )
}

function buildFallbackDialogue(talkCount: number): DialogueLine[] {
  const pool = SERGITO_FALLBACK_DIALOGUES[seededIndex(0, talkCount, SERGITO_FALLBACK_DIALOGUES.length)]
  return takeTalkWindow(pool, 5, talkCount).map((line, index) =>
    toLine(`sergito-fallback-${index}`, pickLocalized(line), 'fallback'),
  )
}

function rotateFeatures(features: TraitFeature[], seed: number, talkCount: number) {
  const sorted = [...features].sort((a, b) => b.impact - a.impact)
  if (sorted.length < 2) return sorted

  // 再訪時は主役traitをずらし、同じMeebitでも別の魅力を話す。
  const focusWindow = Math.min(sorted.length, 6)
  const focusIndex = seededIndex(seed, talkCount, focusWindow)
  const [focus] = sorted.splice(focusIndex, 1)
  return [focus, ...sorted]
}

function joinJa(features: TraitFeature[]) {
  return features.map((feature) => feature.ja).join('、')
}

function joinEn(features: TraitFeature[]) {
  const labels = features.map((feature) => feature.en)
  if (labels.length <= 1) return labels[0] ?? ''
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`
  return `${labels.slice(0, -1).join(', ')}, and ${labels.at(-1)}`
}

function getCategoryOpenings(feature: TraitFeature): LocalizedText[] {
  const byCategory: Partial<Record<SergitoDialogueCategory, LocalizedText[]>> = {
    body: [
      {
        ja: `${feature.ja}のシルエット、ものすごくきれいだ。立ってるだけで絵になるね。`,
        en: `The silhouette of that ${feature.en} is beautiful. You look composed just standing there.`,
      },
      {
        ja: `${feature.ja}って、こんなに表情が出るんだ。近くで見るとますます好きになる。`,
        en: `I did not know a ${feature.en} could have this much expression. It gets better up close.`,
      },
      {
        ja: `その${feature.ja}、存在感がすごいな。服に着られず、全部自分のものにしてる。`,
        en: `That ${feature.en} has serious presence. The clothes do not wear you — you own all of it.`,
      },
      {
        ja: `${feature.ja}ならではの輪郭が、今日のスタイルにぴったりはまってる。`,
        en: `The distinct shape of the ${feature.en} fits today's whole look perfectly.`,
      },
      {
        ja: `まず${feature.ja}に拍手したい。どの角度から見てもキャラクターが立ってるよ。`,
        en: `First, applause for that ${feature.en}. It has character from every angle.`,
      },
    ],
    clothing: [
      {
        ja: `${feature.ja}を選ぶセンス、かなり信頼できる。主張があるのに着こなしは自然だ。`,
        en: `I trust anyone who chooses ${feature.en}. It makes a statement, but you wear it effortlessly.`,
      },
      {
        ja: `${feature.ja}が今日のルックの芯だね。ここが決まってるから、全体がぶれない。`,
        en: `The ${feature.en} is the backbone of this look. It keeps everything else perfectly grounded.`,
      },
      {
        ja: `その${feature.ja}、ただ似合うだけじゃない。ちゃんと君の服になってる。`,
        en: `That ${feature.en} does more than suit you. It already feels completely yours.`,
      },
      {
        ja: `${feature.ja}の見せ方がうまいなあ。目立つのに、全体を食ってない。`,
        en: `You know exactly how to show off the ${feature.en}. It stands out without swallowing the look.`,
      },
      {
        ja: `お、その${feature.ja}！ それを中心に組み立てたなら、狙いは大成功だよ。`,
        en: `Oh, that ${feature.en}! If you built the look around it, the plan worked beautifully.`,
      },
      {
        ja: `${feature.ja}、色も形も今の君にしっくりきてる。これは替えたくなくなるね。`,
        en: `The color and shape of that ${feature.en} feel made for you. Hard to imagine changing it.`,
      },
    ],
    head: [
      {
        ja: `${feature.ja}で輪郭が一気に決まってる。遠くからでも君だってわかるよ。`,
        en: `The ${feature.en} locks in your whole silhouette. I would know it was you from across the room.`,
      },
      {
        ja: `その${feature.ja}、顔まわりの完成度をぐっと上げてる。選び方がうまい。`,
        en: `That ${feature.en} lifts the whole face area. Excellent choice.`,
      },
      {
        ja: `${feature.ja}がいいアクセントだね。見た瞬間、ちょっと嬉しくなった。`,
        en: `The ${feature.en} is such a good accent. It made me smile the moment I saw it.`,
      },
      {
        ja: `正直、その${feature.ja}はずるい。ひと目で好きになるシルエットだ。`,
        en: `Honestly, that ${feature.en} is almost unfair. It is a silhouette you love on sight.`,
      },
      {
        ja: `${feature.ja}に目が行って、それから全身を見たくなる。視線の流れまでできてるよ。`,
        en: `The ${feature.en} catches your eye, then invites you to take in the whole look. Great visual flow.`,
      },
      {
        ja: `その${feature.ja}、ちゃんと遊び心があるのに子どもっぽくない。絶妙だね。`,
        en: `That ${feature.en} is playful without feeling childish. Beautifully judged.`,
      },
    ],
    face: [
      {
        ja: `${feature.ja}が表情を作ってるね。無言でもキャラクターが伝わってくる。`,
        en: `The ${feature.en} gives the face a whole expression. Your character comes through without a word.`,
      },
      {
        ja: `その${feature.ja}、顔にリズムが生まれていいな。ずっと見ていられる。`,
        en: `That ${feature.en} gives the face such a good rhythm. I could keep looking.`,
      },
      {
        ja: `${feature.ja}が効いてる！ 小さなディテールなのに、印象はすごく大きい。`,
        en: `The ${feature.en} really lands! A small detail with a huge effect.`,
      },
      {
        ja: `その${feature.ja}があるだけで、どんな性格なのか想像したくなるよ。`,
        en: `That ${feature.en} alone makes me want to imagine your whole personality.`,
      },
      {
        ja: `${feature.ja}を入れたことで、顔が一気に忘れられなくなってる。`,
        en: `Adding the ${feature.en} makes the face instantly unforgettable.`,
      },
      {
        ja: `近くで見て正解だった。その${feature.ja}、思ってた以上にいい仕事してる。`,
        en: `I am glad I looked closer. That ${feature.en} is doing even more than I first thought.`,
      },
    ],
    overall: [
      {
        ja: `${feature.ja}まで気を抜いてないのがいい。全身でひとつのルックになってる。`,
        en: `I love that you did not neglect the ${feature.en}. The look works from head to toe.`,
      },
      {
        ja: `最後に${feature.ja}で締めるの、わかってるね。全体がぐっと引き締まった。`,
        en: `Finishing with the ${feature.en} shows real instinct. It pulls the whole look together.`,
      },
      {
        ja: `${feature.ja}を見て、このMeebitは細部まで強いって確信したよ。`,
        en: `The ${feature.en} convinced me this Meebit is strong right down to the details.`,
      },
      {
        ja: `その${feature.ja}、脇役に見えて実はかなり大事だ。バランスを作ってる。`,
        en: `That ${feature.en} may look secondary, but it is doing important work for the balance.`,
      },
      {
        ja: `${feature.ja}まで含めて抜かりなし。どこで切り取っても君らしい。`,
        en: `Nothing is accidental, right down to the ${feature.en}. Every crop still feels like you.`,
      },
    ],
  }
  const commentCategory = feature.category as keyof typeof SERGITO_CATEGORY_COMMENTS
  const categoryComments =
    commentCategory in SERGITO_CATEGORY_COMMENTS ? SERGITO_CATEGORY_COMMENTS[commentCategory] : undefined
  return [...(byCategory[feature.category] ?? []), ...(categoryComments ?? [])]
}

/** 主役の特徴を褒める汎用のセリフ（部位ごと＋共通） */
function getOpeningPool(feature: TraitFeature): LocalizedText[] {
  const genericOpenings: LocalizedText[] = [
    {
      ja: `待って、${feature.ja}が最高だ。そこを主役にしたの、大正解。`,
      en: `Wait — the ${feature.en} is fantastic. Making that the star was exactly right.`,
    },
    {
      ja: `おお、まず${feature.ja}に目を奪われた。これは強い。`,
      en: `Oh, the ${feature.en} grabbed me immediately. That is a strong choice.`,
    },
    {
      ja: `${feature.ja}、めちゃくちゃ似合ってる。入ってきた瞬間に空気が変わったよ。`,
      en: `That ${feature.en} looks incredible on you. The room changed when you walked in.`,
    },
    {
      ja: `いいね！ ${feature.ja}だけで、もう物語が始まってる。`,
      en: `Yes! The ${feature.en} already tells a whole story.`,
    },
    {
      ja: `なるほど、${feature.ja}を持ってきたか。見れば見るほど、この選択が効いてくる。`,
      en: `I see — you went with ${feature.en}. The longer I look, the smarter that choice feels.`,
    },
    {
      ja: `ちょっと一周見せて。うん、やっぱり${feature.ja}が抜群にいい。`,
      en: `Give me one full turn. Yes — the ${feature.en} is exceptionally good.`,
    },
    {
      ja: `入ってきた時から気になってたんだ。その${feature.ja}、ものすごく君らしい。`,
      en: `I noticed it the moment you walked in. That ${feature.en} feels completely you.`,
    },
    {
      ja: `これは好きだな。${feature.ja}に、ちゃんと選んだ理由が見える。`,
      en: `I love this. The ${feature.en} feels chosen with real intention.`,
    },
    {
      ja: `その${feature.ja}、写真より実物のほうがずっといい。空気まで含めて似合ってる。`,
      en: `That ${feature.en} is even better in person. It suits your whole presence.`,
    },
    {
      ja: `いいところを突いてくるね。${feature.ja}があるから、ありきたりで終わってない。`,
      en: `That is exactly the right move. The ${feature.en} keeps the look from ever feeling ordinary.`,
    },
    {
      ja: `うん、${feature.ja}は残したい。これが君のサインみたいになってる。`,
      en: `Yes, keep the ${feature.en}. It has become something like your signature.`,
    },
    {
      ja: `最初の一秒で${feature.ja}に目が行ったよ。強いけど、ちゃんと品がある。`,
      en: `My eye went straight to the ${feature.en}. Strong, but still beautifully composed.`,
    },
    {
      ja: `作業の手、止まったよ。その${feature.ja}、近くで見たかった。`,
      en: `You stopped my hands. I wanted a closer look at that ${feature.en}.`,
    },
    {
      ja: `棚にも似たのはある。でもその${feature.ja}は、歩いてるほうがいい。`,
      en: `I’ve got something like it on the shelf. That ${feature.en} looks better walking.`,
    },
    {
      ja: `今日の工房、その${feature.ja}が来て完成した感じだ。`,
      en: `The workshop feels finished now that that ${feature.en} walked in.`,
    },
  ]
  return [...getCategoryOpenings(feature), ...genericOpenings]
}

function getSynergyTemplates(
  focus: TraitFeature,
  picked: TraitFeature[],
  jaTraits: string,
  enTraits: string,
): LocalizedText[] {
  const categories = new Set([focus, ...picked].map((feature) => feature.category))
  const templates: LocalizedText[] = []

  if (categories.has('head') && categories.has('face')) {
    templates.push(
      {
        ja: `${focus.ja}と${jaTraits}で、顔まわりにちゃんと物語がある。表情まで違って見えるよ。`,
        en: `The ${focus.en} with ${enTraits} tells a story around the face. It changes the whole expression.`,
      },
      {
        ja: `${jaTraits}が${focus.ja}をうまく受け止めてる。上半身だけでも忘れられない組み合わせだ。`,
        en: `${enTraits} balance the ${focus.en} beautifully. The upper silhouette alone is unforgettable.`,
      },
      {
        ja: `顔は${jaTraits}、頭は${focus.ja}。見る順番が自然にできる。`,
        en: `Face is ${enTraits}, head is the ${focus.en}. The eye knows where to go.`,
      },
    )
  }

  if (categories.has('head') && categories.has('clothing')) {
    templates.push(
      {
        ja: `${focus.ja}のあと、服の${jaTraits}に目が落ちる。上から下がつながってる。`,
        en: `After the ${focus.en}, the eye drops to ${enTraits}. Top to bottom, it connects.`,
      },
      {
        ja: `頭の${focus.ja}に、${jaTraits}が負けてない。`,
        en: `${enTraits} hold their own against the ${focus.en} up top.`,
      },
    )
  }

  if (categories.has('face') && categories.has('clothing')) {
    templates.push(
      {
        ja: `${jaTraits}があるから、顔だけ見て終わらない。`,
        en: `${enTraits} keep you from stopping at the face.`,
      },
      {
        ja: `顔の${focus.ja}と、${jaTraits}。距離が違うのに、同じMeebitに見える。`,
        en: `The ${focus.en} on the face, then ${enTraits}. Different distance, same Meebit.`,
      },
    )
  }

  if (picked.filter((feature) => feature.category === 'clothing').length >= 2) {
    templates.push(
      {
        ja: `${jaTraits}の重ね方、かなり上手だ。単品で強い服同士なのに、けんかしてない。`,
        en: `The layering between ${enTraits} is excellent. Strong pieces, yet none of them fight.`,
      },
      {
        ja: `${focus.ja}から${jaTraits}まで、ちゃんとひとつのコーデとして読める。完成度が高いよ。`,
        en: `From the ${focus.en} through ${enTraits}, it reads as one complete outfit. Beautifully resolved.`,
      },
      {
        ja: `${jaTraits}で色と形のテンポができてる。服を並べただけじゃなく、ちゃんと編集してるね。`,
        en: `${enTraits} create a real tempo of color and shape. This is styled, not merely assembled.`,
      },
      {
        ja: `${jaTraits}、一枚ずつなら普通なのに、重ねると君になる。`,
        en: `${enTraits} look ordinary one by one. Together, they become you.`,
      },
    )
  }

  if (categories.has('body')) {
    const bodyFeature = [focus, ...picked].find((feature) => feature.category === 'body')
    templates.push(
      {
        ja: `${bodyFeature?.ja ?? 'ボディ'}の個性に${jaTraits}が負けてない。それどころか、輪郭の魅力をもっと引き出してる。`,
        en: `${enTraits} hold their own against the ${bodyFeature?.en ?? 'body'} — they bring even more out of its silhouette.`,
      },
      {
        ja: `${jaTraits}を合わせたことで、シルエットが上から下まできれいにつながってる。`,
        en: `Adding ${enTraits} makes the silhouette flow cleanly from top to bottom.`,
      },
      {
        ja: `${bodyFeature?.ja ?? 'その形'}に${jaTraits}を乗せるの、工房向きだ。`,
        en: `${enTraits} on that ${bodyFeature?.en ?? 'shape'} belong in a workshop.`,
      },
    )
  }

  if (categories.has('overall')) {
    templates.push(
      {
        ja: `${jaTraits}まで見ると、偶然じゃなくて全部狙ってるのがわかる。細部まで気持ちいいよ。`,
        en: `Once I notice ${enTraits}, I can tell none of this is accidental. The details are deeply satisfying.`,
      },
      {
        ja: `最後に${jaTraits}。そこで全体が締まる。`,
        en: `Then ${enTraits} at the end. That’s what tightens the whole look.`,
      },
    )
  }

  return templates
}

/** 組み合わせの話の候補 */
function getCombinationPool(
  focus: TraitFeature,
  supporting: TraitFeature[],
  seed: number,
  talkCount: number,
): LocalizedText[] {
  // 列挙は少なめ。1つだけの回を多めにして、同じリズムにしない。
  const pickedCount = supporting.length >= 2 && (seed + talkCount) % 5 === 0 ? 2 : 1
  const picked = supporting.slice(0, pickedCount)
  const jaTraits = joinJa(picked)
  const enTraits = joinEn(picked)
  const generalTemplates: LocalizedText[] = [
    {
      ja: `${jaTraits}まで全部つながってる。派手な要素を重ねてるのに、ちゃんと君のスタイルになってる。`,
      en: `Then ${enTraits} all connect. Lots of bold pieces, but together they become unmistakably yours.`,
    },
    {
      ja: `${focus.ja}に${jaTraits}を合わせる発想、かなり好き。どこを見ても発見がある。`,
      en: `Pairing the ${focus.en} with ${enTraits} is inspired. There is something to discover everywhere you look.`,
    },
    {
      ja: `${jaTraits}が脇役じゃなく、全部ちゃんと効いてる。20,000体の中でも一発で覚えるよ。`,
      en: `${enTraits} are not background details — every one lands. I would remember you instantly out of 20,000.`,
    },
    {
      ja: `${jaTraits}のリズムが気持ちいい。作り込んだのに無理して見えない、そのバランスがすごい。`,
      en: `The rhythm between ${enTraits} is so satisfying. Detailed without looking forced — that balance is rare.`,
    },
    {
      ja: `それに${jaTraits}でしょう？ 見る順番によって印象が変わる。すごく楽しいMeebitだ。`,
      en: `And then there is ${enTraits}. The impression changes as your eye moves — such a joyful Meebit to look at.`,
    },
    {
      ja: `${focus.ja}だけで終わらず、${jaTraits}でもう一段ひねってる。そこが好きだな。`,
      en: `You did not stop at the ${focus.en}; ${enTraits} add another turn. That is the part I love.`,
    },
    {
      ja: `${jaTraits}を見つけた瞬間、全体の意味がつながったよ。これは考えられた組み合わせだね。`,
      en: `The moment I noticed ${enTraits}, the whole look clicked. This combination has real thought behind it.`,
    },
    {
      ja: `近くで見ると${jaTraits}まで効いてくる。第一印象が強くて、二度目にもっと好きになる。`,
      en: `Up close, ${enTraits} start to land too. Strong first impression, even better on the second look.`,
    },
    {
      ja: `${focus.ja}と${jaTraits}、普通ならまとまりにくいのに完全に成立してる。君が着ると正解になるんだね。`,
      en: `The ${focus.en} with ${enTraits} should be hard to balance, yet it completely works. You make it feel inevitable.`,
    },
    {
      ja: `${jaTraits}がいい余韻を残してる。前から見ても、振り返っても、ちゃんと面白い。`,
      en: `${enTraits} leave a great final impression. Interesting from the front and still interesting as you turn away.`,
    },
    {
      ja: `色、形、ディテール。その全部を${jaTraits}がつないでる。かなり完成されたスタイルだよ。`,
      en: `Color, shape, detail — ${enTraits} tie all three together. This is a remarkably complete style.`,
    },
    {
      ja: `${jaTraits}まで自信を持って見せてるのがいい。似合うかどうかじゃなく、もう君のものだ。`,
      en: `I love the confidence in ${enTraits}. This is beyond whether they suit you — they belong to you now.`,
    },
    {
      ja: `この組み合わせ、きれいにまとめすぎてないのがいい。${jaTraits}がちゃんと意外性を残してる。`,
      en: `I love that this is not polished into predictability. ${enTraits} preserve exactly the right surprise.`,
    },
    {
      ja: `${jaTraits}、あとからじわじわ効いてくるね。話してる間にも好きなところが増えてるよ。`,
      en: `${enTraits} keep growing on me. I am finding more to love even while we talk.`,
    },
    {
      ja: `20,000体の中からでも、${focus.ja}と${jaTraits}を手がかりにすぐ君を見つけられる。`,
      en: `Even among 20,000, I could find you immediately by the ${focus.en} and ${enTraits}.`,
    },
    {
      ja: `${focus.ja}で惹きつけて、${jaTraits}で記憶に残す。見せ方まで完璧だね。`,
      en: `The ${focus.en} pulls me in; ${enTraits} make the memory stick. Even the presentation is perfect.`,
    },
    {
      ja: `あと${jaTraits}。そこ、最初は見てなかった。`,
      en: `And ${enTraits}. Missed that at first.`,
    },
    {
      ja: `${focus.ja}の次に目が行ったのが${jaTraits}だ。`,
      en: `After the ${focus.en}, my eye went to ${enTraits}.`,
    },
    {
      ja: `${jaTraits}もいいね。${focus.ja}の隣に置いても喧嘩しない。`,
      en: `${enTraits} work too. They don’t fight sitting next to the ${focus.en}.`,
    },
    {
      ja: `横からだと${jaTraits}のほうが先に来る。`,
      en: `From the side, ${enTraits} show up first.`,
    },
    {
      ja: `${jaTraits}、工房の光だとまた違う。`,
      en: `${enTraits} look different in this light.`,
    },
    {
      ja: `${focus.ja}を見て、${jaTraits}で納得した。`,
      en: `Saw the ${focus.en}. ${enTraits} made it click.`,
    },
    {
      ja: `${jaTraits}はおまけじゃない。ちゃんと残る。`,
      en: `${enTraits} aren’t extra. They stick.`,
    },
    {
      ja: `棚に並べたら、${jaTraits}のほうから探しそうだ。`,
      en: `On a shelf, I’d look for you by the ${enTraits}.`,
    },
    {
      ja: `${jaTraits}があるから、上だけ見て終わらない。`,
      en: `${enTraits} keep you from stopping at the top.`,
    },
    {
      ja: `振り返るとき、${jaTraits}が残るタイプだ。`,
      en: `The kind where ${enTraits} linger when you turn away.`,
    },
  ]
  return [...getSynergyTemplates(focus, picked, jaTraits, enTraits), ...generalTemplates]
}

function assembleTalk(beats: TalkBeat[]): DialogueLine[] {
  return beats.slice(0, SERGITO_MAX_LOOK_LINES).map((beat, index) =>
    toLine(`sergito-${index}`, pickLocalized(beat.text), beat.category),
  )
}

/**
 * 会話の入り。来店回数・前回の Meebit・時間帯で変える。
 */
function buildOpeningLines(context: SergitoDialogueContext): DialogueLine[] {
  const { talkCount, meebitId } = context
  const toLines = (texts: LocalizedText[], key: string) =>
    texts.map((text, i) => toLine(`sergito-open-${key}-${i}`, pickLocalized(text), 'greeting'))

  // Meebits はもともと仲間どうし。初対面のあいさつはしない
  if (context.lastGuest != null && context.lastGuest !== meebitId) {
    return toLines(SERGITO_NEW_GUEST[seededIndex(meebitId + 5, talkCount, SERGITO_NEW_GUEST.length)], 'new')
  }
  if (talkCount >= SERGITO_REGULAR_TALKS) {
    return toLines([pickFromPool([...SERGITO_GREET_REGULAR, ...SERGITO_GREETINGS], meebitId + 7, talkCount)], 'regular')
  }
  // 時間帯のあいさつは、合うものを2倍出やすく
  const pool = [
    ...SERGITO_GREET_AGAIN.flatMap((g) =>
      !g.times ? [g.text] : context.timeOfDay && g.times.includes(context.timeOfDay) ? [g.text, g.text, g.text] : [],
    ),
    ...SERGITO_GREETINGS,
  ]
  return toLines([pickFromPool(pool, meebitId + 3, talkCount)], 'again')
}

/** 工房の話（見た目のコメントのかわり） */
function buildWorkshopStory(context: SergitoDialogueContext): DialogueLine[] {
  const story =
    SERGITO_WORKSHOP_STORIES[seededIndex(context.meebitId + 31, context.talkCount, SERGITO_WORKSHOP_STORIES.length)]
  return story.map((text, i) => toLine(`sergito-story-${i}`, pickLocalized(text), 'overall'))
}

export function createSergitoDialogue(context: SergitoDialogueContext): DialogueLine[] {
  if (context.meebitId === SERGITO_MEEBIT_ID) {
    return buildSpecialDialogue(context.talkCount)
  }

  // 見た目へのコメントは毎回必ず話す（このアトラクションの本題）。
  // 工房の話は、ふつうのあいさつのかわりに、3 回に 1 回くらい前置きとして出す。
  const isPlainReturn = context.lastGuest == null || context.lastGuest === context.meebitId
  const opening =
    isPlainReturn && seededIndex(context.meebitId + 41, context.talkCount, 3) === 0
      ? buildWorkshopStory(context)
      : buildOpeningLines(context)
  return [...opening, ...createLookTalk(context)]
}

/** 見た目の話の 2 行目の形 */
type SecondBeatShape = 'combination' | 'closing' | 'craft' | 'color' | 'rarity' | 'balance'

function labelOf(feature: TraitFeature): LookLabel {
  return { ja: feature.ja, en: feature.en }
}

/** その特徴が、めずらしい／よく見るなら、その話の候補 */
function getRarityPool(focus: TraitFeature): LocalizedText[] {
  const share = getTraitShare(focus.traitKey, focus.value)
  if (share == null) return []
  if (share < RARE_TRAIT_SHARE) return getRareLines(labelOf(focus))
  if (share > COMMON_TRAIT_SHARE) return getCommonLines(labelOf(focus))
  return []
}

/** 上半身と下半身の特徴が両方あれば、上下のバランスの話の候補 */
function getBalancePool(focus: TraitFeature, supporting: TraitFeature[]): LocalizedText[] {
  // 坊主頭（Bald）は「上は〜の髪」と言うと不自然なので使わない
  const isTop = (feature: TraitFeature) =>
    TOP_FEATURE_IDS.has(feature.id) && !(feature.id === 'hair' && feature.value === 'Bald')
  const all = [focus, ...supporting]
  const top = isTop(focus) ? focus : all.find(isTop)
  const bottom = BOTTOM_FEATURE_IDS.has(focus.id)
    ? focus
    : all.find((feature) => BOTTOM_FEATURE_IDS.has(feature.id))
  if (!top || !bottom) return []
  return getBalanceLines(labelOf(top), labelOf(bottom))
}

/**
 * 見た目へのコメント。
 * 1 行目: 主役の特徴の観察（専用セリフ と 汎用の褒め を半々）
 * 2 行目: 組み合わせ／作るなら／色／めずらしさ／上下のバランス／締め のどれか
 * ときどき 3 行目に締めの一言
 */
function createLookTalk(context: SergitoDialogueContext): DialogueLine[] {
  if (!context.traits) {
    return buildFallbackDialogue(context.talkCount)
  }

  const features = rotateFeatures(buildFeatures(context.traits), context.meebitId, context.talkCount)
  const focus = features[0]
  if (!focus) {
    return buildFallbackDialogue(context.talkCount)
  }

  const { meebitId, talkCount } = context
  const ctx: PickContext = { talkCount, recent: new Set(context.recentLines ?? []) }
  const supporting = features.slice(1)

  // 1 行目: 主役の特徴の観察
  const specificPool = shouldMentionTraitKey(context.traits, focus.traitKey)
    ? (resolveTraitSpecificPool(focus.traitKey, focus.value) ?? [])
    : []
  const preferSpecific = specificPool.length > 0 && seededIndex(meebitId + 17, talkCount, 2) === 0
  const specificText = preferSpecific ? pickFresh(specificPool, meebitId + 19, ctx) : null
  const observationText =
    specificText ??
    pickFresh(getOpeningPool(focus), meebitId + focus.id.length, ctx) ??
    pickAlways([...specificPool, ...getOpeningPool(focus)], meebitId + 3, ctx)
  const observation: TalkBeat = { text: observationText, category: focus.category }
  ctx.recent.add(pickLocalized(observationText))

  // 2 行目: 話の形を選ぶ（組み合わせは 2 倍出やすく）
  const pools: Record<SecondBeatShape, LocalizedText[]> = {
    combination: supporting.length ? getCombinationPool(focus, supporting, meebitId, talkCount) : [],
    closing: SERGITO_CLOSINGS,
    craft: SERGITO_CRAFT_LINES[focus.id] ?? [],
    color: focus.color ? getColorLines(focus.color, { ja: colorJa(focus.color), en: focus.color }) : [],
    // 専用セリフで「めずらしい」と言っていることがあるので、そのときは重ねない
    rarity: specificText ? [] : getRarityPool(focus),
    balance: getBalancePool(focus, supporting),
  }
  const shapeOrder: SecondBeatShape[] = ['combination', 'combination', 'craft', 'color', 'rarity', 'balance', 'closing']
  const shapes = shapeOrder.filter((shape) => pools[shape].length > 0)
  const firstShape = shapes[seededIndex(meebitId + 23, talkCount, shapes.length)]

  let second: TalkBeat | null = null
  for (let offset = 0; offset < shapes.length && !second; offset += 1) {
    const shape = shapes[(shapes.indexOf(firstShape) + offset) % shapes.length]
    const text = pickFresh(pools[shape], meebitId + 29 + offset, ctx)
    if (text) second = { text, category: shape === 'closing' ? 'closing' : 'overall' }
  }
  second ??= { text: pickAlways(SERGITO_CLOSINGS, meebitId + 11, ctx), category: 'closing' }
  ctx.recent.add(pickLocalized(second.text))

  // 4 回に 1 回くらい、締めの一言を足して 3 行にする
  if (second.category !== 'closing' && seededIndex(meebitId + 37, talkCount, 4) === 0) {
    const closing = pickFresh(SERGITO_CLOSINGS, meebitId + 11, ctx)
    if (closing) return assembleTalk([observation, second, { text: closing, category: 'closing' }])
  }
  return assembleTalk([observation, second])
}
