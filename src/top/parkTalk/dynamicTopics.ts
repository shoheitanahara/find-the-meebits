/**
 * その場のデータから作る会話（組み合わせで、ほぼ無数になる）。
 * - プレイヤーの見た目への一言（帽子・眼鏡・上着など、プレイヤーのトレイト）
 * - ほかの来場者のうわさ（同じエリアにいる実際の来場者の特徴と、いまいる場所）
 * - 今日の主役のトレイト
 * - 話している本人の見た目（自分のトレイトの話）
 * 性格ごとに言い方を変える。トレイトの値（例 Backwards Cap）はそのまま使う。
 */
import type { MeebitTraitMap } from '../../data/meebitTraits'
import { traitDisplayName } from '../../data/traitDisplayName'
import {
  capitalizeSentences,
  describeFeatures,
  MAX_INTRO_FEATURES,
  meebitFeatures,
  nonHumanType,
} from './describeMeebit'
import type { PersonalityId, TalkScript } from './types'

export type Phrase = { ja: string; en: string }

export type DynamicTalkData = {
  /** 話している本人のトレイト */
  selfTraits: MeebitTraitMap | null
  playerTraits: MeebitTraitMap | null
  featuredTraits: MeebitTraitMap | null
  /** 同じエリアにいるほかの来場者と、いまいる場所 */
  others: Array<{ meebitNumber: number; traits: MeebitTraitMap | null; place: Phrase }>
}

/** 話題にしやすいトレイトと、その呼び方 */
const TRAIT_WORDS: Array<{ key: string; ja: string; en: string }> = [
  { key: 'Hat', ja: '帽子', en: 'hat' },
  { key: 'Glasses', ja: '眼鏡', en: 'glasses' },
  { key: 'Overshirt', ja: '上着', en: 'jacket' },
  { key: 'Necklace', ja: 'ネックレス', en: 'necklace' },
  { key: 'Earring', ja: 'イヤリング', en: 'earrings' },
  { key: 'Hair Style', ja: '髪型', en: 'hairstyle' },
  { key: 'Shirt', ja: 'シャツ', en: 'shirt' },
  { key: 'Shoes', ja: '靴', en: 'shoes' },
]

type Trait = { value: string; cat: Phrase }

/** 話題にできるトレイト（色＋値＋ジャンルの名前つき。Human 以外の髪型は除く） */
function traitsOf(traits: MeebitTraitMap | null): Trait[] {
  if (!traits) return []
  return TRAIT_WORDS.flatMap((w) => {
    const name = traitDisplayName(traits, w.key)
    return name ? [{ value: name, cat: { ja: w.ja, en: w.en } }] : []
  })
}

type Lines = { ja: string[]; en: string[] }
type LookT = (v: string, cat: Phrase) => Lines
type GossipT = (v: string, npc: Phrase, place: Phrase) => Lines
type StarT = (v: string, cat: Phrase) => Lines
type SelfT = (v: string, cat: Phrase) => Lines

const L = (ja: string[], en: string[]): Lines => ({ ja, en })

/** 性格ごとの言い方（{you} は会話の組み立て側で差し込む。ほかの来場者は番号でなく見た目の特徴で呼ぶ） */
const TEMPLATES: Record<PersonalityId, { look: LookT[]; gossip: GossipT[]; star: StarT[]; self: SelfT[] }> = {
  street: {
    look: [
      (v, c) => L([`その ${v}、いいじゃん。`, `${c.ja}で個性出すの、俺は好きだよ。`], [`That ${v} is fresh.`, `I like people who show their style through their ${c.en}.`]),
      (v, c) => L([`お、今日の ${v}、キマってんな。`, `俺も今度、${c.ja}変えてみようかな。`], [`Oh, that ${v} looks sharp today.`, `Maybe I should switch up my ${c.en} too.`]),
    ],
    gossip: [
      (v, n, p) => L([`さっき${p.ja}のあたりで、${n.ja}を見たよ。`, `${v} が似合っててさ、ちょっと見とれた。`], [`Saw ${n.en} near ${p.en} just now.`, `That ${v} suited them. Had to look twice.`]),
      (v, n, p) => L([`${n.ja}って知ってる？ ${v} のやつ。`, `${p.ja}のほうにいたよ。センスいいんだよね。`], [`You know ${n.en}? The one with the ${v}.`, `They were over by ${p.en}. Good taste.`]),
    ],
    star: [
      (v, c) => L([`今日の主役、${v} なんだよね。`, `銅像になっても、あの${c.ja}は目立つよな。`], [`Today’s star has the ${v}.`, `Even as a statue, that ${c.en} stands out.`]),
      (v) => L([`主役の ${v}、近くで見た？`, `ああいうの、俺のコレクションに欲しいわ。`], [`Seen the star’s ${v} up close?`, `I’d want that in my collection.`]),
    ],
    self: [
      (v, c) => L([`この ${v}、けっこう気に入ってんだよね。`, `${c.ja}は、俺のこだわりポイント。`], [`I’m pretty into this ${v}.`, `${capital(c.en)} is where I go all out.`]),
      (v) => L([`俺の ${v}、気づいた？`, `…気づいてなくても、まあいいけど。`], [`Notice my ${v}?`, `…It’s fine if you didn’t.`]),
    ],
  },
  sporty: {
    look: [
      (v, c) => L([`おっ、その ${v}、かっこいいな！`, `オレも${c.ja}には、ちょっとこだわってるんだぜ！`], [`Whoa, that ${v} looks cool!`, `I’m kinda picky about my ${c.en} too!`]),
      (v) => L([`{you}、今日の ${v}、気合い入ってるな！`, `見てるだけで、走りたくなってきた！`], [`Hey, that ${v} looks fired up today!`, `Just looking at it makes me want to run!`]),
    ],
    gossip: [
      (v, n, p) => L([`さっき${p.ja}のあたりで ${n.ja}に会ったぜ！`, `${v} がよく目立ってたから、すぐ分かった！`], [`Ran into ${n.en} near ${p.en} just now!`, `That ${v} stands out, so I spotted them right away!`]),
      (v, n, p) => L([`${n.ja}と、${p.ja}の前でかけっこしたんだ！`, `あの ${v} のやつ、めちゃくちゃ速かったぜ！`], [`I raced ${n.en} in front of ${p.en}!`, `The one with the ${v} — super fast!`]),
    ],
    star: [
      (v, c) => L([`今日の主役は、${v} だってよ！`, `銅像でも、あの${c.ja}はキマってたぜ！`], [`Today’s star has the ${v}!`, `Even in bronze, that ${c.en} looks sharp!`]),
      (v) => L([`主役の銅像、${v} まで再現されてたぜ！`, `細かいとこまで、すげえよな！`], [`The star’s statue even has the ${v}!`, `They got every detail!`]),
    ],
    self: [
      (v, c) => L([`見てくれよ、オレの ${v}！`, `この${c.ja}だと、なんか速く走れる気がするんだ！`], [`Check out my ${v}!`, `I swear this ${c.en} makes me faster!`]),
      (v) => L([`オレの ${v}、今日の勝負服なんだぜ！`, `…なんの勝負かは、まだ決めてないけどな！`], [`My ${v} is my lucky gear today!`, `…Haven’t decided what for yet!`]),
    ],
  },
  cool: {
    look: [
      (v) => L([`…その ${v}。`, `悪くない。`], [`…That ${v}.`, `Not bad.`]),
      (v, c) => L([`${c.ja}は、その人をいちばんよく表す。`, `君の ${v} は…君らしい、と思う。`], [`A person’s ${c.en} says the most about them.`, `Your ${v}… suits you, I think.`]),
    ],
    gossip: [
      (v, n, p) => L([`${n.ja}が、${p.ja}のあたりにいた。`, `${v} の。…静かなやつだった。`], [`${n.en} was over near ${p.en}.`, `The one with the ${v}. …Quiet type.`]),
      (v, n, p) => L([`${p.ja}のそばで、${n.ja}とすれ違った。`, `${v} が、灯りによく映えてた。`], [`Passed ${n.en} by ${p.en}.`, `That ${v} caught the light nicely.`]),
    ],
    star: [
      (v) => L([`今日の主役は、${v} の子。`, `…銅像でも、ちゃんと分かる。`], [`Today’s star: the one with the ${v}.`, `…You can tell, even in bronze.`]),
      (v, c) => L([`主役の ${v}。`, `ああいう${c.ja}は、遠くからでも目に入る。`], [`The star’s ${v}.`, `${capital(c.en)} like that catch your eye from far away.`]),
    ],
    self: [
      (v) => L([`この ${v} は、昔から変えてない。`, `…変える理由がないだけだ。`], [`I’ve never changed this ${v}.`, `…No reason to.`]),
      (v, c) => L([`${c.ja}を見られるのは、少し落ち着かない。`, `…この ${v}、変じゃないか？`], [`Having my ${c.en} looked at is a little unsettling.`, `…Is this ${v} weird?`]),
    ],
  },
  photographer: {
    look: [
      (v, c) => L([`{you}、その ${v}、いいね。`, `${c.ja}って、その人の雰囲気をいちばんよく表すんだよね。`], [`Hey, I like that ${v}.`, `Your ${c.en} says so much about your vibe.`]),
      (v) => L([`あ、動かないで…`, `その ${v}、いま一枚撮りたくなった。`], [`Oh, hold still…`, `That ${v} — I need a quick shot.`]),
    ],
    gossip: [
      (v, n, p) => L([`さっき${p.ja}のあたりで、${n.ja}とすれ違ったんだ。`, `${v} が、すごく似合ってた。`], [`I passed ${n.en} near ${p.en} earlier.`, `That ${v} really suited them.`]),
      (v, n, p) => L([`${n.ja}の ${v}、見た？`, `${p.ja}のほうにいたよ。色の組み合わせがきれいなんだ。`], [`Did you see the ${v} on ${n.en}?`, `They were near ${p.en}. Beautiful color combo.`]),
    ],
    star: [
      (v, c) => L([`今日の主役、${v} なんだ。`, `銅像だと、${c.ja}の形がよく分かるんだよね。`], [`Today’s star has the ${v}.`, `As a statue, you can really see the shape of the ${c.en}.`]),
      (v) => L([`主役の銅像、${v} がきれいに写る角度を探してるんだ。`, `まだ見つかってないけどね。`], [`I’m hunting for the angle where the ${v} on the star’s statue looks best.`, `Haven’t found it yet.`]),
    ],
    self: [
      (v, c) => L([`ボクの ${v}、けっこう気に入ってるんだ。`, `自分の${c.ja}って、意外と自分では見えないんだよね。`], [`I’m pretty fond of my ${v}.`, `Funny how you can’t really see your own ${c.en}.`]),
      (v) => L([`この ${v}、色が気に入ってるんだ。`, `光の加減で、見るたびにちがって見えるんだよね。`], [`I love the color of this ${v}.`, `It looks different every time, depending on the light.`]),
    ],
  },
  stylish: {
    look: [
      (v, c) => L([`あら、その ${v}、すてきじゃない。`, `${c.ja}選び、センスあるわね。`], [`Oh, that ${v} is lovely.`, `You’ve got taste in ${c.en}.`]),
      (v, c) => L([`今日の {you}、${v} がポイントね。`, `わたしなら、その${c.ja}に合わせて小物を足すかしら。`], [`Hey, the ${v} is the star of your look today.`, `I’d add an accessory to match that ${c.en}.`]),
    ],
    gossip: [
      (v, n, p) => L([`さっき${p.ja}のあたりで ${n.ja}を見かけたの。`, `${v} の合わせ方、なかなかだったわよ。`], [`I spotted ${n.en} near ${p.en} earlier.`, `The way they styled that ${v} — not bad at all.`]),
      (v, n, p) => L([`${n.ja}、知ってる？`, `${v} がよく似合う子よ。${p.ja}のほうにいたわ。`], [`Do you know ${n.en}?`, `The ${v} really suits them. They were by ${p.en}.`]),
    ],
    star: [
      (v, c) => L([`今日の主役、${v} なのよ。`, `銅像でも、${c.ja}の主張がちゃんとあるわ。`], [`Today’s star has the ${v}.`, `Even in bronze, that ${c.en} makes a statement.`]),
      (v) => L([`主役の ${v}、見た？`, `わたしも今度、まねしてみようかしら。`], [`Did you see the star’s ${v}?`, `Maybe I’ll try that look myself.`]),
    ],
    self: [
      (v, c) => L([`わたしの ${v}、どう？`, `今日の${c.ja}は、ちょっと自信作なの。`], [`How do you like my ${v}?`, `I’m rather proud of today’s ${c.en}.`]),
      (v) => L([`この ${v}、合わせるのに一時間かかったのよ。`, `…ほんとは三十分くらいだけど。`], [`This ${v} took me an hour to style.`, `…Okay, thirty minutes.`]),
    ],
  },
  bubbly: {
    look: [
      (v, c) => L([`わあ、{you} の ${v}、かわいい！`, `あたしも${c.ja}、そういうのにしたいな！`], [`Ooh, your ${v} is so cute!`, `I want ${c.en} like that too!`]),
      (v) => L([`ねえねえ、その ${v}、どこで見つけたの？`, `すっごく似合ってるよ！`], [`Hey hey, where’d you find that ${v}?`, `It looks amazing on you!`]),
    ],
    gossip: [
      (v, n, p) => L([`さっきね、${p.ja}のところで ${n.ja}に会ったの！`, `${v} がかわいくて、つい声かけちゃった！`], [`I met ${n.en} by ${p.en} just now!`, `Their ${v} was so cute, I had to say hi!`]),
      (v, n, p) => L([`${n.ja}、知ってる？ ${v} の子！`, `${p.ja}のあたりにいたよ！ なかよくなれそう！`], [`Do you know ${n.en}? The one with the ${v}!`, `They were near ${p.en}! I think we’d be friends!`]),
    ],
    star: [
      (v) => L([`今日の主役、${v} なんだって！`, `銅像になっても、かわいいよね！`], [`Today’s star has the ${v}!`, `Still cute even as a statue!`]),
      (v) => L([`主役の銅像の ${v}、見た？`, `あたし、近くで十回くらい見ちゃった！`], [`Did you see the ${v} on the star’s statue?`, `I’ve looked at it up close like ten times!`]),
    ],
    self: [
      (v) => L([`見て見て、あたしの ${v}！`, `お気に入りなんだ！ かわいいでしょ！`], [`Look, look, my ${v}!`, `It’s my favorite! Isn’t it cute?`]),
      (v, c) => L([`あたしね、${c.ja}は毎朝ちがうのにしたいの！`, `でも、結局いつもこの ${v} になっちゃう！`], [`I want to wear different ${c.en} every morning!`, `But I always end up in this ${v}!`]),
    ],
  },
  sisterly: {
    look: [
      (v) => L([`{you}、その ${v}、似合ってるじゃない。`, `自信持っていいよ。`], [`Hey, that ${v} looks good on you.`, `Be proud of it.`]),
      (v, c) => L([`今日の ${v}、いい感じだね。`, `${c.ja}がきまってると、歩き方まで変わるんだよ。`], [`That ${v} looks great today.`, `When your ${c.en} is on point, even your walk changes.`]),
    ],
    gossip: [
      (v, n, p) => L([`さっき${p.ja}のあたりで、${n.ja}が迷ってたんだ。`, `${v} の子。道を教えてあげたよ。`], [`${n.en} was lost near ${p.en} earlier.`, `The one with the ${v}. I pointed the way.`]),
      (v, n, p) => L([`${n.ja}、知ってる？ ${v} の子。`, `${p.ja}のそばにいたよ。今度話しかけてみな。`], [`Know ${n.en}? The one with the ${v}.`, `They were by ${p.en}. Go say hi sometime.`]),
    ],
    star: [
      (v) => L([`今日の主役、${v} の子だよ。`, `緊張してないといいけどね。`], [`Today’s star is the one with the ${v}.`, `Hope they’re not too nervous.`]),
      (v) => L([`主役の銅像、${v} まできれいに作ってあるの。`, `作った人、えらいよね。`], [`The star’s statue even gets the ${v} right.`, `Whoever made it did great work.`]),
    ],
    self: [
      (v) => L([`うちの ${v}？ もう長いこと使ってるんだ。`, `なじんでて、手放せないんだよね。`], [`My ${v}? I’ve had it for ages.`, `It’s so worn in, I can’t let it go.`]),
      (v, c) => L([`${c.ja}って、気分を変えてくれるでしょ。`, `うちは、この ${v} で気合いを入れてるの。`], [`Your ${c.en} can change your whole mood, right?`, `This ${v} is how I get myself fired up.`]),
    ],
  },
  explorer: {
    look: [
      (v, c) => L([`{you}、その ${v}、似合ってるね。`, `${c.ja}って、遠くからでもその人だって分かる目印になるんだよね。`], [`Hey, that ${v} suits you.`, `A good ${c.en} helps friends spot you from far away.`]),
      (v) => L([`お、今日は ${v} なんだ。`, `それなら、遠くからでもきみだってすぐ分かるね。`], [`Oh, the ${v} today.`, `I’d spot you from far away with that.`]),
    ],
    gossip: [
      (v, n, p) => L([`さっき${p.ja}のあたりで、${n.ja}とすれ違ったよ。`, `${v} が目印になって、遠くからでも分かった。`], [`I passed ${n.en} near ${p.en} earlier.`, `That ${v} made them easy to spot from afar.`]),
      (v, n, p) => L([`${n.ja}を探してるなら、${p.ja}のほうに行ってみて。`, `${v} の子だから、すぐ見つかるよ。`], [`If you’re looking for ${n.en}, try near ${p.en}.`, `They’re the one with the ${v} — easy to find.`]),
    ],
    star: [
      (v) => L([`今日の主役は、${v} なんだって。`, `遠くからでもすぐ分かるくらい、目立つね。`], [`Today’s star has the ${v}.`, `It stands out even from far away.`]),
      (v) => L([`主役の銅像、${v} がよく見える角度があるんだ。`, `噴水のまわりを、ぐるっと歩いてみて。`], [`There’s an angle where the ${v} on the star’s statue really shows.`, `Take a walk around the fountain.`]),
    ],
    self: [
      (v, c) => L([`わたしの ${v}、もうずいぶん長く使ってるんだ。`, `${c.ja}を見ると、いろんなことを思い出すよ。`], [`I’ve had this ${v} for a long time.`, `Looking at my ${c.en} brings back all sorts of memories.`]),
      (v) => L([`この ${v}、どこへ行っても目印にされるんだ。`, `「あの ${v} の人」って、けっこう覚えてもらえるよ。`], [`Everywhere I go, people use this ${v} as a landmark.`, `“The one with the ${v}” — that’s how they remember me.`]),
    ],
  },
  sage: {
    look: [
      (v, c) => L([`{you}、その ${v}、すてきですね。`, `${c.ja}の組み合わせは、Meebits の個性そのものなんですよ。`], [`Hey, that ${v} is lovely.`, `Combinations like your ${c.en} are what make each Meebit unique.`]),
      (v) => L([`今日の ${v}、よくお似合いです。`, `同じ ${v} でも、合わせ方で印象が変わるのが面白いですね。`], [`The ${v} suits you very well today.`, `Fascinating how the same ${v} changes with what it’s paired with.`]),
    ],
    gossip: [
      (v, n, p) => L([`さきほど、${p.ja}のあたりで ${n.ja}をお見かけしました。`, `${v} が印象的な方でしたよ。`], [`I saw ${n.en} near ${p.en} a moment ago.`, `The ${v} was quite striking.`]),
      (v, n, p) => L([`${n.ja}をご存じですか？`, `${v} の方で、${p.ja}のほうにいらっしゃいました。`], [`Do you know ${n.en}?`, `The one with the ${v}. They were near ${p.en}.`]),
    ],
    star: [
      (v, c) => L([`今日の主役は、${v} なんですよ。`, `銅像でも、${c.ja}の特徴がよく分かりますね。`], [`Today’s star has the ${v}.`, `Even as a statue, you can see the ${c.en} clearly.`]),
      (v) => L([`主役の ${v}、なかなかめずらしい組み合わせです。`, `近くでご覧になってみてください。`], [`The star’s ${v} is quite a rare combination.`, `Do take a closer look.`]),
    ],
    self: [
      (v, c) => L([`わたしの ${v} ですか？`, `${c.ja}には、その人の考え方が出ると言われているんですよ。`], [`My ${v}?`, `They say your ${c.en} reflects how you think.`]),
      (v) => L([`この ${v}、気に入っているんです。`, `同じ ${v} の方を見かけると、つい親近感がわきますね。`], [`I’m rather fond of this ${v}.`, `Whenever I see someone else in a ${v}, I feel a little kinship.`]),
    ],
  },
  robot: {
    look: [
      (v) => L([`ピピッ。{you} の ${v} を検知。`, `評価：とても、よく似合っています。`], [`BEEP. Your ${v} detected.`, `Assessment: suits you very well.`]),
      (v, c) => L([`{you} の${c.ja}を、記録しました。`, `${v}。…本機も、欲しいです。`], [`Your ${c.en}: recorded.`, `${v}. …This unit wants one too.`]),
    ],
    gossip: [
      (v, n, p) => L([`${n.ja}を、${p.ja}付近で検知しました。`, `特徴：${v}。以上、報告でした。`], [`${n.en} detected near ${p.en}.`, `Feature: ${v}. End of report.`]),
      (v, n, p) => L([`${n.ja}は、${p.ja}の近くにいます。`, `${v} を目印に、探してください。`], [`${n.en} is located near ${p.en}.`, `Use the ${v} as a marker.`]),
    ],
    star: [
      (v) => L([`本日の主役の特徴：${v}。`, `銅像の再現度は、高いと判定します。`], [`Today’s star. Feature: ${v}.`, `Statue accuracy: high.`]),
      (v) => L([`主役の ${v}。`, `本機の頭部にも、装備できるか検討中。`], [`The star’s ${v}.`, `Evaluating whether this unit can equip one.`]),
    ],
    self: [
      (v, c) => L([`本機の装備：${v}。`, `${c.ja}の状態は、良好です。`], [`This unit’s equipment: ${v}.`, `${capital(c.en)} status: good.`]),
      (v) => L([`この ${v} は、本機のお気に入りです。`, `…お気に入り、という感覚を、最近覚えました。`], [`This ${v} is this unit’s favorite.`, `…I recently learned the feeling called “favorite.”`]),
    ],
  },
}

function capital(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function hash(a: number, b: number) {
  return Math.imul(a ^ Math.imul(b, 2654435761), 1597334677) >>> 0
}

/**
 * いまの状況から、話題の候補を作る（どれを話すかは会話の組み立て側が選ぶ）。
 * 同じ話題でも、使うトレイトや来場者を会話の回数で入れかえる。
 */
export function buildDynamicScripts(
  p: PersonalityId,
  data: DynamicTalkData,
  seed: number,
  talkCount: number,
): Array<{ script: TalkScript; weight: number }> {
  const t = TEMPLATES[p]
  const out: Array<{ script: TalkScript; weight: number }> = []
  const make = (id: string, lines: Lines, weight: number) =>
    out.push({
      script: { id: `${p}-dyn-${id}`, p, kind: 'topic', ja: lines.ja, en: lines.en.map(capitalizeSentences) },
      weight,
    })

  const mine = traitsOf(data.playerTraits)
  if (mine.length > 0) {
    t.look.forEach((tpl, i) => {
      const trait = mine[hash(seed + i * 7, talkCount) % mine.length]
      make(`look-${i}-${trait.value}`, tpl(trait.value, trait.cat), 2)
    })
  }

  // ほかの来場者のうわさ：番号ではなく見た目で。特徴 1 つで紹介し、もう 1 つを話題にする
  // （トレイトは合わせて 2 つまで。Human 以外は種類＋2 つ）
  const others = data.others.filter((o) => meebitFeatures(o.traits).length > 0)
  if (others.length > 0) {
    const jaNoun = p === 'sage' ? '方' : '子'
    // 出すぎないよう、型は 1 つだけ・会話 2 回に 1 回だけ候補にする（めずらしい来場者の目撃は dailyTopics で別）
    const gi = hash(seed + 5, talkCount) % t.gossip.length
    const gossipTurn = hash(seed + 41, talkCount) % 2 === 0
    t.gossip.forEach((tpl, i) => {
      if (i !== gi || !gossipTurn) return
      const other = others[hash(seed + i * 11, talkCount) % others.length]
      const features = meebitFeatures(other.traits).slice(0, MAX_INTRO_FEATURES)
      const topic = features[features.length - 1]
      const intro = features.length > 1 ? features.slice(0, -1) : []
      const type = nonHumanType(other.traits)
      const who = {
        ja: describeFeatures(intro, type, 'ja', { jaNoun }),
        en: describeFeatures(intro, type, 'en'),
      }
      make(`gossip-${i}-${other.meebitNumber}`, tpl(topic, who, other.place), 1)
    })
  }

  const own = traitsOf(data.selfTraits)
  if (own.length > 0) {
    t.self.forEach((tpl, i) => {
      const trait = own[hash(seed + i * 17, talkCount) % own.length]
      make(`self-${i}-${trait.value}`, tpl(trait.value, trait.cat), 2)
    })
  }

  const star = traitsOf(data.featuredTraits)
  if (star.length > 0) {
    // 今日の主役の紹介も、型は 1 つだけ・会話 2 回に 1 回だけ（決まった主役の話は別に 'star' の台本がある）
    const si = hash(seed + 9, talkCount) % t.star.length
    const starTurn = hash(seed + 47, talkCount) % 2 === 0
    t.star.forEach((tpl, i) => {
      if (i !== si || !starTurn) return
      const trait = star[hash(seed + i * 13, talkCount) % star.length]
      make(`star-${i}-${trait.value}`, tpl(trait.value, trait.cat), 1)
    })
  }
  return out
}
