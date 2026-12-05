/**
 * ポップコーンの会話（性格ごとの言い方）。
 * - you: プレイヤーがポップコーンを持っているとき、その味に一言（よそのエリアの味なら、ここの味もすすめる）
 * - self: 話している来場者が自分も持っているとき
 * - general: ふだんの話題（このエリアの味・店員・味集め・Photo Booth のポーズなど）
 * 味の名前は popcornFlavors.ts から差し込む。
 */
import {
  POPCORN_FLAVOR_IDS,
  getPopcornFlavor,
  type PopcornFlavorId,
} from '../../world/popcorn/popcornFlavors'
import type { PersonalityId, TalkScript } from './types'

export type PopcornTalkData = {
  /** このエリアのワゴンの味 */
  zoneFlavor: PopcornFlavorId
  /** プレイヤーが持っている味（手ぶらなら null） */
  playerFlavor: PopcornFlavorId | null
  /** 話している来場者もポップコーンを持っている */
  npcHolding: boolean
}

type Lines = { ja: string[]; en: string[] }
type Phrase = { ja: string; en: string }
/** f = 話題の味、here = このエリアの味 */
type T = (f: Phrase, here: Phrase) => Lines

const L = (ja: string[], en: string[]): Lines => ({ ja, en })

const TEMPLATES: Record<
  PersonalityId,
  { you: T[]; youAway: T[]; self: T[]; general: T[] }
> = {
  street: {
    you: [
      (f) => L([`お、${f.ja}味じゃん。`, `ひとつもらっていい？…冗談だって。`], [`Oh, ${f.en} popcorn.`, `Mind if I grab one? …Kidding.`]),
      () => L([`そのカップ、ロゴ入りなんだよな。`, `俺、食べたあとも取っときたいタイプ。`], [`That cup’s got the logo on it, right?`, `I’m the type who keeps the cup afterward.`]),
    ],
    youAway: [
      (f, h) => L([`${f.ja}味、よそのエリアで買ってきたんだ。`, `ここのは${h.ja}味。食べ比べ、アリだと思うよ。`], [`You brought ${f.en} from another area.`, `The one here is ${h.en}. Side-by-side tasting? I’m into it.`]),
    ],
    self: [
      (f) => L([`見て、${f.ja}味。`, `歩きながら食べるのが、いちばんうまいんだよね。`], [`Check it, ${f.en}.`, `Tastes best while you’re walking around.`]),
    ],
    general: [
      (_, h) => L([`このエリアのワゴン、${h.ja}味なんだよ。`, `エリアごとに味がちがうって、コレクション魂くすぐられる。`], [`The cart here does ${h.en}.`, `Every area has its own flavor. Hits my collector side.`]),
      () => L([`ワゴンの店員、毎日ちがう子なんだって。`, `今日は誰か、ちょっと見に行ってみな。`], [`I hear the cart has a different server every day.`, `Go see who’s on today.`]),
    ],
  },
  sporty: {
    you: [
      (f) => L([`おっ、${f.ja}味か！ いいなあ！`, `動いたあとのポップコーン、最高だよな！`], [`Whoa, ${f.en}! Nice!`, `Popcorn after a workout is the best!`]),
      () => L([`相棒、片手にポップコーンでも足どり軽いな！`, `オレならこぼしながら走っちゃうぜ！`], [`Still light on your feet with popcorn in hand!`, `I’d be spilling it everywhere mid-run!`]),
    ],
    youAway: [
      (f, h) => L([`${f.ja}味を持ってここまで来たのか！`, `ここは${h.ja}味！ 全エリア制覇、目指そうぜ！`], [`You carried ${f.en} all the way here!`, `This area’s got ${h.en}! Let’s go for every flavor!`]),
    ],
    self: [
      (f) => L([`オレのは${f.ja}味！ エネルギー補給中！`, `食べたら、もう一周いってくる！`], [`Mine’s ${f.en}! Refueling!`, `One more lap after this!`]),
    ],
    general: [
      (_, h) => L([`ここのワゴン、${h.ja}味なんだぜ！`, `走ったあとに食べると、うまさ倍増だ！`], [`The cart here does ${h.en}!`, `Twice as tasty after a run!`]),
      () => L([`ポップコーンの味、全部で7種類あるんだって！`, `オレ、全部食べるまで帰らないぜ！`], [`There are seven popcorn flavors in the park!`, `Not leaving till I’ve had them all!`]),
    ],
  },
  cool: {
    you: [
      (f) => L([`…${f.ja}味か。`, `悪くない選択だ。`], [`…${f.en}, huh.`, `Not a bad choice.`]),
      () => L([`カップの目、君のほうを見てるな。`, `…いや、なんでもない。`], [`The eyes on that cup are looking at you.`, `…Never mind.`]),
    ],
    youAway: [
      (f, h) => L([`${f.ja}味。…よそのエリアのだな。`, `ここの${h.ja}味も、静かにうまい。`], [`${f.en}. …From another area.`, `The ${h.en} here is quietly good too.`]),
    ],
    self: [
      (f) => L([`…${f.ja}味。`, `ひとりで食べるには、ちょうどいい量だ。`], [`…${f.en}.`, `Just the right size to eat alone.`]),
    ],
    general: [
      (_, h) => L([`ここのワゴンは${h.ja}味だ。`, `…並ぶほどじゃないのが、いい。`], [`The cart here does ${h.en}.`, `…No line. I like that.`]),
      () => L([`ジャズバーのテーブルに、ポップコーンが置いてあった。`, `誰かの食べかけかもしれないから、手は出さなかった。`], [`There was popcorn on the tables at the jazz bar.`, `Might’ve been someone’s, so I left it alone.`]),
    ],
  },
  photographer: {
    you: [
      (f) => L([`${f.ja}味のカップ、色がきれいだね。`, `ちょっとそのまま…うん、いい一枚になりそう。`], [`That ${f.en} cup has great colors.`, `Hold it there… yeah, that’d make a good shot.`]),
      () => L([`カップを持ってると、写真に動きが出るんだ。`, `手ぶらより、ずっと楽しそうに写るよ。`], [`Holding a cup adds movement to a photo.`, `You look way happier than empty-handed.`]),
    ],
    youAway: [
      (f, h) => L([`${f.ja}味のカップ、このエリアだと目立つね。`, `ここの${h.ja}味と並べて撮ったら、きっと映えるよ。`], [`That ${f.en} cup really pops in this area.`, `A shot next to the ${h.en} here would look great.`]),
    ],
    self: [
      (f) => L([`ボクの${f.ja}味、光に透かすと粒がきらきらするんだ。`, `食べる前に、つい撮っちゃう。`], [`My ${f.en} sparkles when you hold it to the light.`, `I always take a photo before eating.`]),
    ],
    general: [
      () => L([`フォトブースに、ポップコーンのポーズがあるんだよ。`, `カップの色も選べるから、背景と合わせてみて。`], [`The Photo Booth has a popcorn pose now.`, `You can pick the cup color, so match it with the background.`]),
      (_, h) => L([`ここのワゴンの屋根、${h.ja}味のカップと同じ色なんだ。`, `ああいう統一感、撮っていて気持ちいい。`], [`The roof of the cart here matches the ${h.en} cup.`, `That kind of consistency is a joy to shoot.`]),
    ],
  },
  stylish: {
    you: [
      (f) => L([`${f.ja}味のカップ、今日の服に合ってるわ。`, `ポップコーンも、立派なアクセサリーね。`], [`That ${f.en} cup goes with your outfit.`, `Popcorn makes a great accessory.`]),
      () => L([`左手にカップ、いい持ち方ね。`, `指先まで、ちゃんとさまになってる。`], [`Cup in the left hand. Good form.`, `Stylish right down to the fingertips.`]),
    ],
    youAway: [
      (f, h) => L([`あら、${f.ja}味。よそのエリアの色ね。`, `ここの${h.ja}味のカップも、あなたに似合うと思うわ。`], [`Oh, ${f.en}. That’s another area’s color.`, `The ${h.en} cup here would suit you too.`]),
    ],
    self: [
      (f) => L([`わたしの${f.ja}味、カップの色で選んだの。`, `味？ もちろんおいしいわよ。`], [`I picked ${f.en} for the cup color.`, `The taste? Delicious, of course.`]),
    ],
    general: [
      (_, h) => L([`このエリアのカップは${h.ja}味の色なの。`, `エリアごとに色がちがうから、全部集めたくなっちゃう。`], [`The cups here come in the ${h.en} colors.`, `Every area has its own, so I want them all.`]),
      () => L([`ポップコーンのカップ、Meebits のロゴが入ってるのよ。`, `シンプルだけど、それがいちばんおしゃれ。`], [`The popcorn cups have the Meebits logo.`, `Simple, and that’s the most stylish thing of all.`]),
    ],
  },
  bubbly: {
    you: [
      (f) => L([`わあ、${f.ja}味だ！ いいなあ！`, `ひと粒だけ…って、言わないよっ！ えへへ！`], [`Ooh, ${f.en}! Lucky!`, `Just one piece… no, I won’t ask! Heehee!`]),
      () => L([`カップの顔、かわいいよねっ！`, `目がふたつ、こっち見てる！`], [`The face on the cup is so cute!`, `Two little eyes looking at me!`]),
    ],
    youAway: [
      (f, h) => L([`${f.ja}味って、ほかのエリアのだよね！`, `ここは${h.ja}味なんだよっ！ 食べ比べしよ！`], [`${f.en} is from another area, right?!`, `This one’s ${h.en}! Let’s compare!`]),
    ],
    self: [
      (f) => L([`見て見て、あたしのは${f.ja}味！`, `食べても食べても、なくならない気がするの！`], [`Look, look, mine’s ${f.en}!`, `It feels like it never runs out!`]),
    ],
    general: [
      () => L([`ポップコーンの味、全部で7つあるんだよ！`, `あたし、まだ3つしか食べてないの！`], [`There are seven popcorn flavors!`, `I’ve only tried three so far!`]),
      (_, h) => L([`ここのワゴンは${h.ja}味！`, `ワゴンの店員さんに話しかけたら、もらえるよっ！`], [`The cart here does ${h.en}!`, `Just talk to the server at the cart!`]),
    ],
  },
  sisterly: {
    you: [
      (f) => L([`${f.ja}味にしたんだ。いいじゃない。`, `食べすぎて、お腹こわさないようにね。`], [`You went with ${f.en}. Nice.`, `Just don’t eat so much you get a tummy ache.`]),
      () => L([`食べ終わったら、カップはゴミ箱へね。`, `ワゴンの右にあるから。…って、言わなくてもわかるか。`], [`When you’re done, the cup goes in the trash.`, `It’s right of the cart. …You knew that.`]),
    ],
    youAway: [
      (f, h) => L([`${f.ja}味、ここまで大事に持ってきたのね。`, `ここの${h.ja}味は、そのあとのお楽しみにしな。`], [`You carried that ${f.en} all the way here.`, `Save the ${h.en} here for later.`]),
    ],
    self: [
      (f) => L([`うちのは${f.ja}味。`, `ほら、ひとつどうぞ。…あ、手、ふさがってるか。`], [`Mine’s ${f.en}.`, `Here, have one. …Oh, your hands are full.`]),
    ],
    general: [
      () => L([`ワゴンの店員さん、毎日ちがう子なのよ。`, `みんな笑顔がいいから、うちも見習わなきゃ。`], [`The cart has a different server every day.`, `They all have great smiles. I should learn from them.`]),
      (_, h) => L([`ここのワゴンは${h.ja}味。`, `座って食べたいなら、ベンチもあるからね。`], [`The cart here does ${h.en}.`, `There are benches if you want to sit and eat.`]),
    ],
  },
  explorer: {
    you: [
      (f) => L([`${f.ja}味を持って探検？ いいね！`, `旅にはおやつが欠かせないもん。`], [`Exploring with ${f.en}? Love it!`, `Every journey needs snacks.`]),
      () => L([`カップを持ったまま、アトラクションにも入れるんだよ。`, `わたしはシアターで、ゆっくり食べるのが好き。`], [`You can take the cup into the attractions too.`, `I like to eat slowly at the theater.`]),
    ],
    youAway: [
      (f, h) => L([`${f.ja}味は、別のエリアの味だね。`, `ここの${h.ja}味で、味の地図がまたひとつ埋まるよ！`], [`${f.en} is from another area.`, `The ${h.en} here fills in one more spot on the flavor map!`]),
    ],
    self: [
      (f) => L([`わたしのは${f.ja}味。`, `エリアをまわるたびに、ちがう味を試してるんだ。`], [`Mine’s ${f.en}.`, `I try a different flavor in every area I visit.`]),
    ],
    general: [
      () => L([`パークのワゴン、エリアごとに味がちがうの。`, `塩、キャラメル、ソーダ…ぜんぶ回ったら、ちょっとした冒険だよ。`], [`Every area’s cart has a different flavor.`, `Salt, caramel, soda… Trying them all is a little adventure.`]),
      (_, h) => L([`このエリアは${h.ja}味。`, `エリアの雰囲気に合わせて選んでるみたい。`], [`This area does ${h.en}.`, `They pick flavors to match each area’s mood.`]),
    ],
  },
  sage: {
    you: [
      (f) => L([`${f.ja}味ですか。いい香りがしますね。`, `味わいながら歩くと、景色もゆっくり見えますよ。`], [`${f.en}, is it? It smells lovely.`, `Savor it as you walk, and the scenery slows down too.`]),
      () => L([`カップの模様、Meebits のロゴなのですね。`, `シンプルな形ほど、長く愛されるものです。`], [`The pattern on the cup is the Meebits logo.`, `The simplest shapes are the ones loved longest.`]),
    ],
    youAway: [
      (f, h) => L([`${f.ja}味は、よそのエリアのものですね。`, `ここの${h.ja}味も、ぜひ一度。違いを知るのも楽しみです。`], [`${f.en} comes from another area.`, `Do try the ${h.en} here too. Knowing the difference is part of the fun.`]),
    ],
    self: [
      (f) => L([`わたしは${f.ja}味をいただいています。`, `ひと粒ずつ、ゆっくりと。`], [`I’m having the ${f.en}.`, `One piece at a time.`]),
    ],
    general: [
      (_, h) => L([`このエリアのワゴンは、${h.ja}味だそうです。`, `その土地の味を知ると、場所の記憶が深くなりますね。`], [`I’m told the cart here does ${h.en}.`, `Tasting a place deepens your memory of it.`]),
      () => L([`ジャズバーのテーブルに、ポップコーンが置かれていました。`, `音楽とおやつ。よい組み合わせです。`], [`There was popcorn on the jazz bar tables.`, `Music and a snack. A fine pairing.`]),
    ],
  },
  robot: {
    you: [
      (f) => L([`ピピッ。${f.ja}味を検知。`, `本機も、味というものを理解したいです。`], [`BEEP. ${f.en} detected.`, `This unit wishes to understand flavor.`]),
      () => L([`カップの模様を解析。…目、ふたつ。`, `本機の顔と、似ていると判定します。`], [`Analyzing cup pattern. …Two eyes.`, `Similar to this unit’s face.`]),
    ],
    youAway: [
      (f, h) => L([`${f.ja}味：別エリアの産地を確認。`, `当エリアの推奨は、${h.ja}味です。`], [`${f.en}: origin is another area.`, `This area recommends ${h.en}.`]),
    ],
    self: [
      (f) => L([`本機は${f.ja}味を所持しています。`, `食べられませんが、持つと楽しい、と出力します。`], [`This unit holds ${f.en}.`, `Cannot eat it. Output: holding it is fun.`]),
    ],
    general: [
      (_, h) => L([`当エリアのワゴン：${h.ja}味。`, `本日の店員は、毎日交代します。`], [`This area’s cart: ${h.en}.`, `The server changes every day.`]),
      () => L([`パーク内のポップコーン：全7種。`, `本機の目標：全種類の色を記録すること。`], [`Popcorn flavors in the park: 7.`, `This unit’s goal: record every color.`]),
    ],
  },
}

function phrase(id: PopcornFlavorId): Phrase {
  const label = getPopcornFlavor(id).label
  return { ja: label.ja, en: label.en.toLowerCase() }
}

function hash(a: number, b: number) {
  return Math.imul(a ^ Math.imul(b, 2654435761), 1597334677) >>> 0
}

/** いまの状況から、ポップコーンの話題の候補を作る */
export function buildPopcornScripts(
  p: PersonalityId,
  data: PopcornTalkData,
  seed: number,
  talkCount: number,
): Array<{ script: TalkScript; weight: number; aboutPlayer: boolean }> {
  const t = TEMPLATES[p]
  const here = phrase(data.zoneFlavor)
  const out: Array<{ script: TalkScript; weight: number; aboutPlayer: boolean }> = []
  const make = (id: string, lines: Lines, weight: number, aboutPlayer = false) =>
    out.push({
      script: {
        id: `${p}-popcorn-${id}`,
        p,
        kind: 'topic',
        ja: lines.ja,
        // 味の名前（小文字）で始まる行は頭を大文字に
        en: lines.en.map((line) => line.charAt(0).toUpperCase() + line.slice(1)),
      },
      weight,
      aboutPlayer,
    })

  // プレイヤーが持っているときの話（会話の組み立て側で 2 回に 1 回は優先する）
  if (data.playerFlavor) {
    const held = phrase(data.playerFlavor)
    t.you.forEach((tpl, i) => make(`you-${i}-${data.playerFlavor}`, tpl(held, here), 2, true))
    if (data.playerFlavor !== data.zoneFlavor) {
      t.youAway.forEach((tpl, i) => make(`away-${i}-${data.playerFlavor}`, tpl(held, here), 3, true))
    }
  }
  if (data.npcHolding) {
    t.self.forEach((tpl, i) => make(`self-${i}`, tpl(here, here), 3))
  }
  // ふだんの話題（たまに）。味を挙げる話は、会話の回数でエリアの味を入れかえない
  t.general.forEach((tpl, i) => {
    const other = POPCORN_FLAVOR_IDS[hash(seed + i, talkCount) % POPCORN_FLAVOR_IDS.length]
    make(`general-${i}`, tpl(phrase(other), here), 1)
  })
  return out
}
