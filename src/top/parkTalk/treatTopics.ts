/**
 * 自販機のドリンクと風船の会話（性格ごとの言い方）。
 * - drinkYou: プレイヤーが缶を持っている
 * - drinkSelf: 話している来場者も缶を持っている
 * - balloonYou / balloonSelf: 風船（色の名前を差し込む）
 * - general: ふだんの話題（自販機・風船スタンド）
 * - brand: ほかのエリアの自販機のブランドの飲み物の紹介
 */
import { BALLOON_COLORS, DRINKS, type BalloonColorId, type DrinkId } from '../treats/treatConfig'
import type { PersonalityId, TalkScript } from './types'

export type TreatTalkData = {
  zoneDrink: DrinkId
  playerDrink: DrinkId | null
  playerBalloon: BalloonColorId | null
  npcDrink: boolean
  npcBalloon: BalloonColorId | null
}

type Lines = { ja: string[]; en: string[] }
type Phrase = { ja: string; en: string }
type T = (x: Phrase) => Lines

const L = (ja: string[], en: string[]): Lines => ({ ja, en })

type Set = {
  drinkYou: T
  drinkSelf: T
  balloonYou: T
  balloonSelf: T
  general: T[]
}

const TEMPLATES: Record<PersonalityId, Set> = {
  street: {
    drinkYou: (d) => L([`${d.ja}じゃん。`, `あの自販機、地味にエリアごとに味ちがうんだよな。`], [`${d.en}, nice.`, `That vending machine has a different drink in every area, low-key.`]),
    drinkSelf: (d) => L([`俺も${d.ja}。`, `エリアごとに味がちがうの、地味にうれしいよな。`], [`I got ${d.en} too.`, `Every area having its own flavor? Low-key great.`]),
    balloonYou: (c) => L([`${c.ja}の風船、いいじゃん。`, `手、離すなよ。俺、前に一個飛ばしたから。`], [`Nice ${c.en} balloon.`, `Don’t let go. I lost one that way before.`]),
    balloonSelf: (c) => L([`この${c.ja}の風船？ スタンドでもらった。`, `正直、ちょっと気に入ってる。`], [`This ${c.en} balloon? Got it at the stand.`, `Honestly, I kinda like it.`]),
    general: [
      (d) => L([`このエリアの自販機、${d.ja}が出てくるんだ。`, `缶のロゴ、けっこうイケてるんだよ。`], [`The vending machine here gives you ${d.en}.`, `The logo on the can is actually pretty slick.`]),
      () => L([`風船スタンド、毎日色が変わるんだよ。`, `Snoutz とか、ブランドの風船もあるの地味にうれしい。`], [`The balloon stand changes colors every day.`, `They’ve even got brand ones like Snoutz. Low-key love that.`]),
    ],
  },
  sporty: {
    drinkYou: (d) => L([`${d.ja}で水分補給か！ えらいぞ！`, `オレも一本、もらってこようかな！`], [`Hydrating with ${d.en}! Good call!`, `Maybe I’ll grab one too!`]),
    drinkSelf: (d) => L([`オレのは${d.ja}！ 走ったあとの一本は最高だ！`, `もう 3 本目だぜ！`], [`Mine’s ${d.en}! Best after a run!`, `That’s my third one!`]),
    balloonYou: (c) => L([`${c.ja}の風船、目立つな！`, `それ持って走ったら、旗みたいでカッコいいぜ！`], [`That ${c.en} balloon really pops!`, `Run with it and it’s like a flag!`]),
    balloonSelf: (c) => L([`${c.ja}の風船、持ってるだけで足が軽い気がする！`, `気のせいかな！`], [`Holding this ${c.en} balloon makes me feel lighter!`, `Probably just me!`]),
    general: [
      (d) => L([`自販機の${d.ja}、運動のあとに効くんだ！`, `全エリアの味、制覇しようぜ！`], [`The ${d.en} from the vending machine hits right after exercise!`, `Let’s try every area’s flavor!`]),
      () => L([`風船スタンド、知ってるか？`, `何回でも色を取りかえられるんだぜ！`], [`Know the balloon stand?`, `You can swap colors as many times as you like!`]),
    ],
  },
  cool: {
    drinkYou: (d) => L([`…${d.ja}か。`, `この季節には、悪くない。`], [`…${d.en}.`, `Not bad for this time of year.`]),
    drinkSelf: (d) => L([`…${d.ja}。`, `自販機の前で、少しだけ迷った。`], [`…${d.en}.`, `I hesitated a little in front of the machine.`]),
    balloonYou: (c) => L([`${c.ja}の風船か。`, `…似合わない、とは言っていない。`], [`A ${c.en} balloon.`, `…I didn’t say it doesn’t suit you.`]),
    balloonSelf: (c) => L([`…この${c.ja}の風船のことは、聞かないでくれ。`, `気づいたら、持っていた。`], [`…Don’t ask about this ${c.en} balloon.`, `I just ended up holding it.`]),
    general: [
      (d) => L([`このエリアの自販機は${d.ja}だ。`, `缶が落ちてくる音が、少し好きだ。`], [`The machine here sells ${d.en}.`, `I kind of like the sound of the can dropping.`]),
      () => L([`空に、風船がひとつ昇っていった。`, `…誰かが手を離したんだろう。`], [`A balloon drifted up into the sky.`, `…Someone let go, I guess.`]),
    ],
  },
  photographer: {
    drinkYou: (d) => L([`${d.ja}の缶、ロゴがいい感じに写りそう。`, `ちょっと持ち上げて…うん、いい！`], [`That ${d.en} can — the logo would photograph well.`, `Lift it a little… yes, perfect!`]),
    drinkSelf: (d) => L([`${d.ja}、つい缶の写真から撮っちゃった。`, `飲むのはそのあと。`], [`I photographed my ${d.en} can before drinking it.`, `Drinking comes second.`]),
    balloonYou: (c) => L([`${c.ja}の風船、空に映えるね！`, `見上げる角度で一枚ほしいな。`], [`That ${c.en} balloon looks great against the sky!`, `I want a shot from below.`]),
    balloonSelf: (c) => L([`${c.ja}の風船、写真の差し色にちょうどいいの。`, `構図に入れると、一気にパークっぽくなるよ。`], [`A ${c.en} balloon is the perfect accent color.`, `Put it in frame and it instantly feels like a park.`]),
    general: [
      () => L([`夜の自販機の光、写真だとすごくきれいなの。`, `暗くなったら、撮りに行ってみて。`], [`The vending machine glow looks amazing in night photos.`, `Go shoot it after dark.`]),
      () => L([`風船スタンド、今日の色の組み合わせがいいんだ。`, `並んでるところを撮っておくのがおすすめ。`], [`Today’s colors at the balloon stand go well together.`, `Get a shot of them lined up.`]),
    ],
  },
  stylish: {
    drinkYou: (d) => L([`${d.ja}の缶、色が今日の服と合ってるわ。`, `ドリンクも小物のうちよ。`], [`That ${d.en} can matches your outfit.`, `A drink counts as an accessory too.`]),
    drinkSelf: (d) => L([`${d.ja}、パッケージで選んじゃった。`, `中身もおいしいから、結果オーライね。`], [`I picked ${d.en} for the packaging.`, `It tastes good too, so it worked out.`]),
    balloonYou: (c) => L([`${c.ja}の風船、いい差し色ね。`, `コーディネートの仕上げにぴったり。`], [`A ${c.en} balloon — great accent color.`, `The perfect finishing touch.`]),
    balloonSelf: (c) => L([`${c.ja}の風船、今日のコーデに合わせたの。`, `色選びに 3 回取りかえたわ。`], [`I matched this ${c.en} balloon to my outfit.`, `I swapped it three times to get the color right.`]),
    general: [
      (d) => L([`自販機の${d.ja}、缶のデザインが素敵なの。`, `ロゴが主張しすぎないのがいいわ。`], [`The ${d.en} can from the machine is so well designed.`, `The logo doesn’t try too hard. I like that.`]),
      () => L([`風船のロゴ、白い風船だと黒が映えてシックなのよ。`, `大人こそ持つべきね。`], [`On a white balloon, the black logo looks so chic.`, `Grown-ups should carry one.`]),
    ],
  },
  bubbly: {
    drinkYou: (d) => L([`あっ、${d.ja}だ！ いいなあ！`, `シュワシュワ？ それとも甘い？ えへへ！`], [`Ooh, ${d.en}! Lucky!`, `Is it fizzy? Or sweet? Heehee!`]),
    drinkSelf: (d) => L([`見て見て、${d.ja}！`, `ガコンって音、なんか好きなんだ！`], [`Look, ${d.en}!`, `I love that clunk sound it makes!`]),
    balloonYou: (c) => L([`${c.ja}の風船だ！ かわいい〜！`, `わたしも、あとでもらいに行こうっと！`], [`A ${c.en} balloon! So cute!`, `I’m getting one later too!`]),
    balloonSelf: (c) => L([`${c.ja}の風船、ふわふわしてるでしょ！`, `ぜったい離さないもんね！`], [`My ${c.en} balloon is so floaty, right?`, `I’m never letting go!`]),
    general: [
      (d) => L([`ねえねえ、自販機の${d.ja}飲んだ？`, `エリアごとに味がちがうんだよ！ 全部飲みたい！`], [`Hey, have you tried the ${d.en} from the vending machine?`, `Every area has a different flavor! I want them all!`]),
      () => L([`風船の色、毎日ちがうんだよ！`, `今日は何色かなって、毎朝見に行っちゃう！`], [`The balloon colors change every day!`, `I check every morning to see what’s new!`]),
    ],
  },
  sisterly: {
    drinkYou: (d) => L([`${d.ja}にしたのね。`, `飲み終わったら、缶はリサイクルボックスへね。`], [`You went with ${d.en}.`, `When you’re done, the can goes in the recycle box.`]),
    drinkSelf: (d) => L([`私も${d.ja}を一本。`, `歩き回ると、のどがかわくものね。`], [`I got a ${d.en} too.`, `Walking around makes you thirsty.`]),
    balloonYou: (c) => L([`${c.ja}の風船、かわいいわね。`, `手首にしっかり結んでおくのよ。`], [`What a cute ${c.en} balloon.`, `Keep it tied tight around your wrist.`]),
    balloonSelf: (c) => L([`この${c.ja}の風船？ 迷子の子にあげようと思って。`, `…でも、ちょっと自分でも持っていたいのよね。`], [`This ${c.en} balloon? I meant to give it to a lost kid.`, `…But I kind of want to keep it myself.`]),
    general: [
      (d) => L([`このエリアの自販機、${d.ja}が飲めるわよ。`, `ひと休みしたいときに、ちょうどいいの。`], [`The vending machine here has ${d.en}.`, `Perfect when you need a break.`]),
      () => L([`風船を手放すとね、空の上まで昇っていくの。`, `見えなくなるまで見送るの、ちょっといいのよ。`], [`If you let a balloon go, it floats all the way up.`, `Watching it until it disappears is kind of nice.`]),
    ],
  },
  explorer: {
    drinkYou: (d) => L([`${d.ja}！ このエリアの名物だね。`, `エリアごとに味を集めるの、冒険っぽいよね！`], [`${d.en}! This area’s specialty.`, `Collecting a drink from every area feels like an adventure!`]),
    drinkSelf: (d) => L([`ぼくの${d.ja}、旅のおともなんだ。`, `次のエリアでは、ちがう味を探すよ！`], [`My ${d.en} is my travel buddy.`, `Next area, I’ll find a different flavor!`]),
    balloonYou: (c) => L([`${c.ja}の風船、目印にいいね！`, `迷子になっても、すぐ見つけられそう！`], [`That ${c.en} balloon makes a great marker!`, `Easy to spot you even if you get lost!`]),
    balloonSelf: (c) => L([`${c.ja}の風船、風向きを調べるのに使ってるんだ。`, `今日は、山のほうへ吹いてるよ！`], [`I’m using this ${c.en} balloon to check the wind.`, `Today it’s blowing toward the mountains!`]),
    general: [
      () => L([`自販機の味、エリアごとに全部ちがうんだよ！`, `ぼく、全7種類のうち、まだ半分しか飲めてない！`], [`Every area’s vending machine has a different drink!`, `I’ve only tried half of the seven so far!`]),
      () => L([`風船を手放すと、どこまで飛んでいくんだろう。`, `いつか、空の上まで追いかけてみたいな！`], [`I wonder how far a balloon goes when you let it go.`, `Someday I want to chase one all the way up!`]),
    ],
  },
  sage: {
    drinkYou: (d) => L([`${d.ja}ですか。いい選択ですね。`, `ひと口ずつ、ゆっくり味わってください。`], [`${d.en}, is it? A fine choice.`, `Take it one sip at a time.`]),
    drinkSelf: (d) => L([`私も${d.ja}をいただいています。`, `ベンチで飲むと、景色がやわらかく見えますよ。`], [`I’m having a ${d.en} as well.`, `On a bench, the scenery looks softer.`]),
    balloonYou: (c) => L([`${c.ja}の風船ですね。`, `軽いものを持つと、心も少し軽くなります。`], [`A ${c.en} balloon.`, `Hold something light, and the heart lightens too.`]),
    balloonSelf: (c) => L([`この${c.ja}の風船は、手放すときを待っています。`, `…まだ、そのときではないようです。`], [`This ${c.en} balloon is waiting for its moment to fly.`, `…Not just yet, it seems.`]),
    general: [
      () => L([`のどがかわいたら、ひと休みの合図です。`, `自販機の前で立ち止まるのも、旅のうちですよ。`], [`Thirst is a sign to take a break.`, `Pausing at a vending machine is part of the journey.`]),
      () => L([`空へ昇る風船を見送ると、`, `不思議と、願いごとをしたくなりますね。`], [`When you watch a balloon float away,`, `you somehow feel like making a wish.`]),
    ],
  },
  robot: {
    drinkYou: (d) => L([`ピピッ。${d.ja}を検知。`, `本機は飲めませんが、缶の冷たさは測定できます。`], [`BEEP. ${d.en} detected.`, `This unit cannot drink, but can measure how cold the can is.`]),
    drinkSelf: (d) => L([`本機は${d.ja}を所持しています。`, `目的：持つと人間らしく見える、との仮説の検証。`], [`This unit holds ${d.en}.`, `Purpose: testing whether holding it looks more human.`]),
    balloonYou: (c) => L([`${c.ja}の風船：浮力、良好。`, `手を離すと、回収不能になります。注意。`], [`${c.en} balloon: buoyancy nominal.`, `If released, it cannot be recovered. Caution.`]),
    balloonSelf: (c) => L([`本機は${c.ja}の風船を装備しています。`, `重量バランスを再計算しました。`], [`This unit is equipped with a ${c.en} balloon.`, `Weight balance recalculated.`]),
    general: [
      (d) => L([`当エリアの自販機：${d.ja}。`, `エリアごとに、味が異なります。`], [`This area’s vending machine: ${d.en}.`, `Each area offers a different flavor.`]),
      () => L([`風船スタンド：本日は Meebits の 3 色＋ブランドの風船。`, `すべてにロゴが入っています。`], [`Balloon stand: 3 Meebits colors plus brand balloons today.`, `Every one carries a logo.`]),
    ],
  },
}

/**
 * 出やすさ（ほかの話題はだいたい 1 本 1〜3、性格ごとに 100 本ほど）。
 * - you: プレイヤーが缶・風船を持っているとき、その話（だいたい 1 割）
 * - self: 話している人が自分の缶・風船の話
 * - general: 自販機・風船スタンドのうわさ（ときどき）
 */
const TREAT_WEIGHT = { you: 10, self: 8, general: 3, brand: 3 } as const

/**
 * ブランドの飲み物の紹介（どのエリアの自販機で買えるか・缶の見た目）。
 * 中身は共通で、最後のひと言だけ性格ごとに変える。
 */
const BRAND_INTROS: { drink: DrinkId; ja: string[]; en: string[] }[] = [
  {
    drink: 'cola',
    ja: ['Plaza の自販機は、定番のミービッツコーラ。', '白い缶に、四角いロゴがひとつ。いちばんシンプルなやつ。'],
    en: ['The Plaza machine has the classic Meebits Cola.', 'A white can with one square logo. The simplest of them all.'],
  },
  {
    drink: 'snoutzOrange',
    ja: ['Culture の自販機は Snoutz なんだって。', '白い缶にオレンジの帯、横長の鼻のロゴ。オレンジソーダが入ってる。'],
    en: ['The Culture machine is all Snoutz.', 'White can, orange bands, a wide snout logo. Orange soda inside.'],
  },
  {
    drink: 'snoutzMonogram',
    ja: ['Sea の自販機は、Snoutz のモノグラム缶。', '紺の鼻のロゴがびっしり並んでて、ちょっと高級そうに見える。'],
    en: ['The Sea machine sells the Snoutz Monogram can.', 'Navy snout logos all over it. Looks a little fancy.'],
  },
  {
    drink: 'stylizedSunset',
    ja: ['Music & Art の自販機は Stylized。', 'ラベンダーの缶に 4 色のストライプ。サンセットソーダって名前もいいよね。'],
    en: ['The Music & Art machine is Stylized.', 'A lavender can with a four-color stripe. “Sunset Soda” is a great name too.'],
  },
  {
    drink: 'punkLime',
    ja: ['Jungle の自販機には、ゾンビパンクのライムソーダがあるよ。', '緑の缶にゾンビの顔。ジャングルにぴったり。'],
    en: ['The Jungle machine has Zombie Punk Lime Soda.', 'A green can with a zombie face. Perfect for the jungle.'],
  },
  {
    drink: 'glyphBlue',
    ja: ['Astro の自販機は Glyph のブルーソーダ。', '白い缶に、ピクセルの紋様。宇宙っぽくて落ち着く。'],
    en: ['The Astro machine has Glyph Blue Soda.', 'A white can with a pixel glyph. Calm and very space-like.'],
  },
]

const BRAND_TAIL: Record<PersonalityId, Phrase> = {
  street: { ja: '全部集めたくなるんだよな。', en: 'Makes you want to collect them all.' },
  sporty: { ja: '全エリア走って、全部飲み比べようぜ！', en: 'Let’s run every area and try them all!' },
  cool: { ja: '…どれも、悪くない。', en: '…None of them are bad.' },
  photographer: { ja: '缶を並べて撮ると、いい写真になるよ。', en: 'Line up the cans and you get a great shot.' },
  stylish: { ja: '缶のデザインで選ぶのも、アリだと思う。', en: 'Picking by can design is totally valid.' },
  bubbly: { ja: 'ぜんぶかわいいの！ 迷っちゃう！', en: 'They’re all so cute! I can’t choose!' },
  sisterly: { ja: '飲みすぎには気をつけてね。', en: 'Just don’t drink too many, okay?' },
  explorer: { ja: '自販機めぐりも、立派な探検だよ。', en: 'Touring vending machines counts as exploring.' },
  sage: { ja: '缶ひとつにも、作り手の思いが宿るものじゃ。', en: 'Even a single can carries its maker’s heart.' },
  robot: { ja: 'ブランド数：5。全種の試飲を推奨します。', en: 'Brands: 5. Recommend trying every one.' },
}

function drinkPhrase(id: DrinkId): Phrase {
  return DRINKS[id].label
}

function colorPhrase(id: BalloonColorId): Phrase {
  return BALLOON_COLORS[id].label
}

function hash(a: number, b: number) {
  return Math.imul(a ^ Math.imul(b, 2654435761), 1597334677) >>> 0
}

/** いまの状況から、ドリンク・風船の話題の候補を作る（ほかの話題と同じ候補に混ぜる） */
export function buildTreatScripts(
  p: PersonalityId,
  data: TreatTalkData,
  seed: number,
  talkCount: number,
): Array<{ script: TalkScript; weight: number }> {
  const t = TEMPLATES[p]
  const out: Array<{ script: TalkScript; weight: number }> = []
  const make = (id: string, lines: Lines, weight: number) =>
    out.push({
      script: {
        id: `${p}-treat-${id}`,
        p,
        kind: 'topic',
        ja: lines.ja,
        en: lines.en.map((line) => line.charAt(0).toUpperCase() + line.slice(1)),
      },
      weight,
    })

  if (data.playerDrink) {
    make(`you-${data.playerDrink}`, t.drinkYou(drinkPhrase(data.playerDrink)), TREAT_WEIGHT.you)
  }
  if (data.playerBalloon) make(`balloon-you-${data.playerBalloon}`, t.balloonYou(colorPhrase(data.playerBalloon)), TREAT_WEIGHT.you)
  if (data.npcDrink) make('self-drink', t.drinkSelf(drinkPhrase(data.zoneDrink)), TREAT_WEIGHT.self)
  if (data.npcBalloon) make(`self-balloon-${data.npcBalloon}`, t.balloonSelf(colorPhrase(data.npcBalloon)), TREAT_WEIGHT.self)
  const gi = hash(seed + 3, talkCount) % t.general.length
  make(`general-${gi}`, t.general[gi](drinkPhrase(data.zoneDrink)), TREAT_WEIGHT.general)
  // ブランドの紹介（いまいるエリアの自販機以外の 1 つ。ほかのエリアへ行くきっかけに）
  const others = BRAND_INTROS.filter((b) => b.drink !== data.zoneDrink)
  const intro = others[hash(seed + 11, talkCount) % others.length]!
  const tail = BRAND_TAIL[p]
  make(`brand-${intro.drink}`, L([...intro.ja, tail.ja], [...intro.en, tail.en]), TREAT_WEIGHT.brand)
  return out
}
