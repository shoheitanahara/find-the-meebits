/**
 * Meebits の生い立ちの小話（Larva Labs の Meebits のページより）。
 *
 * 来場者は Meebits 自身なので、Culture の About Meebits 看板を読んだのをきっかけに、
 * 「ぼくらの昔話」として、ときどき軽く話す。
 * 説明しすぎず、1 回の会話で小話ひとつ（2 行）＋性格ごとのひとこと。
 * 出やすさは低め（LORE_WEIGHT）。ほかの話題にまぎれて、たまに聞ける程度。
 *
 * 事実だけを書く（ページにないことは足さない）:
 * - 2021 年 5 月に 20,000 体。人間・ブタ・ゾウ・ロボット・ガイコツ・ビジター・ディセクテッド
 * - CryptoPunks（2D）のあと、3D の世界を動ける仲間として。ピクセルではなくボクセル
 * - 2018 年ごろから試作。カクカクでも誰だかわかる、ちょうどいい細かさを探した
 * - コードネームは Snoutz。最初は全員ブタだった
 * - 服の中のミニブランド（Snoutz ロゴの T シャツ、LL のスニーカー）
 * - タトゥーは Autoglyphs のしくみがもと。ひとつずつちがう
 * - 全員 T ポーズの OBJ ファイルつき（ゲーム・3D スタジオ・仮想世界へ）
 * - 半日もかからず（その日の午後のうちに）売り切れ。そのあとグリッチピッグが見つかった
 * - 画像はすべてボクセル彫刻のレンダー
 * - 美術館の収蔵（ドイツの ZKM、オーストリア・リンツの Francisco Carolinum）
 * - 2022 年 Yuga Labs、2025 年 MeebCo。3D プリントの彫刻、大きなパブリックアート
 */
import type { ParkZoneId } from '../parkZones'
import type { PersonalityId, TalkScript } from './types'

/** ほかの話題とくらべて控えめ（自販機の general が 3） */
const LORE_WEIGHT = 2

type Lore = {
  id: string
  /** ふだんの話し方（〜なんだって／〜らしいよ）。{we} は性格ごとの「ぼくら」 */
  ja: [string, string]
  /** ていねいな話し方（物知り・ロボット） */
  jaPolite: [string, string]
  en: [string, string]
}

const LORE: Lore[] = [
  {
    id: 'snoutz',
    ja: ['{we}の計画って、最初は「Snoutz」って呼ばれてたんだって。', 'しかも最初は、みんなブタになる予定だったらしいよ。'],
    jaPolite: ['この計画は、はじめ「Snoutz」というコードネームだったそうです。', '当初は、全員がブタになる予定だったとか。'],
    en: ['Our project was code-named Snoutz at first.', 'And originally, every single one of us was going to be a pig.'],
  },
  {
    id: 'voxels',
    ja: ['CryptoPunks のあと、3D の世界を歩ける仲間を作ろうとしたのが始まりなんだって。', 'だから{we}は、ピクセルじゃなくてボクセルでできてるんだ。'],
    jaPolite: ['CryptoPunks のあと、3D の世界を動ける仲間として生まれたそうです。', 'それで、ピクセルではなくボクセルで作られたのです。'],
    en: ['After CryptoPunks, they wanted avatars that could walk around 3D worlds.', 'That’s why we’re made of voxels, not pixels.'],
  },
  {
    id: 'minibrands',
    ja: ['服の中には、ミニブランドが隠れてるんだよ。', 'Snoutz のロゴの T シャツとか、LL のスニーカーとかね。'],
    jaPolite: ['服の中には、小さなブランドが隠れているそうです。', 'Snoutz のロゴの T シャツや、LL のスニーカーなどです。'],
    en: ['There are little brands hidden in our clothes.', 'Like T-shirts with the Snoutz logo, or LL sneakers.'],
  },
  {
    id: 'tattoos',
    ja: ['タトゥーって、Autoglyphs のしくみをもとに描かれてるんだって。', 'だから同じ模様は、ひとつもないらしいよ。'],
    jaPolite: ['タトゥーは、Autoglyphs のしくみをもとに描かれているそうです。', 'ですから、同じ模様はひとつもないのです。'],
    en: ['Our tattoos are loosely based on the Autoglyphs algorithm.', 'So no two of them are alike.'],
  },
  {
    id: 'launch',
    ja: ['{we}が生まれたのは 2021 年の 5 月。ぜんぶで 20,000 体なんだ。', '人間、ブタ、ゾウ、ロボット、ガイコツ、ビジター、ディセクテッド。いろんな仲間がいるよ。'],
    jaPolite: ['わたしたちが生まれたのは 2021 年の 5 月。全部で 20,000 体です。', '人間、ブタ、ゾウ、ロボット、ガイコツ、ビジター、ディセクテッドがいます。'],
    en: ['We were born in May 2021. Twenty thousand of us.', 'Humans, pigs, elephants, robots, skeletons, visitors, dissecteds—quite the crowd.'],
  },
  {
    id: 'tpose',
    ja: ['{we}、生まれたときから T ポーズの 3D モデルを持ってたんだって。', 'ゲームや仮想の世界に、そのまま連れて行けるようにね。こうして歩けてるのも、そのおかげかも。'],
    jaPolite: ['わたしたちは、生まれたときから T ポーズの 3D モデルを持っていたそうです。', 'ゲームや仮想の世界へ、そのまま行けるように。ここを歩けるのも、そのおかげでしょう。'],
    en: ['Every one of us came with a T-pose 3D model from day one.', 'Ready for games and virtual worlds. Maybe that’s why we can walk around here.'],
  },
  {
    id: 'soldout',
    ja: ['{we}が出た日、半日もかからずに売り切れたんだって。', 'そのあと、なぞの「グリッチピッグ」も見つかったらしいよ。'],
    jaPolite: ['わたしたちが出た日は、半日もかからずに売り切れたそうです。', 'そのあと、なぞの「グリッチピッグ」も見つかったとか。'],
    en: ['The day we came out, we sold out in a single afternoon.', 'And later, someone found the mysterious Glitch Pig.'],
  },
  {
    id: 'render',
    ja: ['{we}の絵って、ぜんぶボクセルの彫刻をレンダリングしたものなんだって。', 'つまり、ほんとの姿は 3D のほうってこと。'],
    jaPolite: ['わたしたちの画像は、すべてボクセルの彫刻をレンダリングしたものだそうです。', 'つまり、本当の姿は 3D のほうなのです。'],
    en: ['Every picture of us is a render of a voxel sculpture.', 'So the real us is the 3D version.'],
  },
  {
    id: 'museum',
    ja: ['仲間の何体かは、美術館に収蔵されてるんだよ。', 'ドイツの ZKM とか、オーストリアのリンツの美術館とかね。'],
    jaPolite: ['仲間の何体かは、美術館に収蔵されているそうです。', 'ドイツの ZKM や、オーストリア・リンツの美術館です。'],
    en: ['A few of us are in museum collections, you know.', 'Like ZKM in Germany, and a museum in Linz, Austria.'],
  },
  {
    id: 'nowadays',
    ja: ['2022 年に Yuga Labs、2025 年には MeebCo に引き継がれたんだって。', '最近は、3D プリントの彫刻や大きなパブリックアートにもなってるらしいよ。'],
    jaPolite: ['2022 年に Yuga Labs へ、2025 年には MeebCo へ引き継がれたそうです。', '最近は、3D プリントの彫刻や大きなパブリックアートにもなっているとか。'],
    en: ['We went to Yuga Labs in 2022, then to MeebCo in 2025.', 'These days we’re turning into 3D-printed sculptures and big public art.'],
  },
]

type Phrase = { ja: string; en: string }

/** ふだんの話し方の「ぼくら」（性格ごとの一人称に合わせる。ていねいな話し方は「わたしたち」のまま） */
const JA_WE: Record<PersonalityId, string> = {
  street: '俺ら',
  sporty: 'オレたち',
  cool: '僕ら',
  photographer: 'ボクら',
  stylish: 'わたしたち',
  bubbly: 'あたしたち',
  sisterly: 'わたしたち',
  explorer: 'わたしたち',
  sage: 'わたしたち',
  robot: 'ワタシたち',
}

/** 性格ごとの切り出し（看板を読んだ、をきっかけに話す）と、最後のひとこと */
const VOICE: Record<PersonalityId, { polite: boolean; open: (board: Phrase) => Phrase; tail: Phrase }> = {
  street: { polite: false, open: (b) => ({ ja: `${b.ja}、読んだ？ 書いてあったんだけどさ。`, en: `Did you read ${b.en}? Here’s what it said.` }), tail: { ja: 'ちょっとおもしろくね？', en: 'Kinda cool, right?' } },
  sporty: { polite: false, open: (b) => ({ ja: `${b.ja}を読んだんだけどよ！`, en: `I read ${b.en}!` }), tail: { ja: 'なんか誇らしいよな！', en: 'Kinda proud, honestly!' } },
  cool: { polite: false, open: (b) => ({ ja: `…${b.ja}に、書いてあった。`, en: `…It was on ${b.en}.` }), tail: { ja: '…まあ、それだけの話だ。', en: '…That’s all there is to it.' } },
  photographer: {
    polite: false,
    open: (b) => ({ ja: `${b.ja}を撮ってたら、つい読んじゃって。`, en: `I was shooting ${b.en} and ended up reading it.` }),
    tail: { ja: '知ってから見ると、ちょっと見え方が変わるんだ。', en: 'Once you know, you see us a little differently.' },
  },
  stylish: { polite: false, open: (b) => ({ ja: `${b.ja}、読んでみたの。`, en: `I read ${b.en}, by the way.` }), tail: { ja: 'そういう話、けっこう好き。', en: 'I kinda love stories like that.' } },
  bubbly: { polite: false, open: (b) => ({ ja: `ねえねえ、${b.ja}見た？`, en: `Hey hey, did you see ${b.en}?` }), tail: { ja: 'おもしろいよね！', en: 'Isn’t that fun?' } },
  sisterly: {
    polite: false,
    open: (b) => ({ ja: `${b.ja}に書いてあったんだけどね。`, en: `It said this on ${b.en}.` }),
    tail: { ja: 'ちょっと不思議な話でしょ。', en: 'Funny little story, right?' },
  },
  explorer: {
    polite: false,
    open: (b) => ({ ja: `${b.ja}で、おもしろいこと見つけたの！`, en: `I found something fun on ${b.en}!` }),
    tail: { ja: 'まだまだ知らないことだらけ！', en: 'So much left to discover!' },
  },
  sage: { polite: true, open: (b) => ({ ja: `${b.ja}を読んでのう。`, en: `I was reading ${b.en}.` }), tail: { ja: '昔を知ると、今が少し味わい深くなるものじゃ。', en: 'Knowing the past makes the present a little richer.' } },
  robot: { polite: true, open: (b) => ({ ja: `${b.ja}の内容を参照します。`, en: `Referencing ${b.en}.` }), tail: { ja: '以上、記録でした。', en: 'End of record.' } },
}

function hash(a: number, b: number) {
  return Math.imul(a ^ Math.imul(b, 2654435761), 1597334677) >>> 0
}

/** Meebits の小話を 1 つ（来場者と会話回数ごとに変わる）。ほかの話題と同じ候補に混ぜる */
export function buildLoreScripts(
  p: PersonalityId,
  seed: number,
  talkCount: number,
  zoneId: ParkZoneId,
): Array<{ script: TalkScript; weight: number }> {
  const lore = LORE[hash(seed + 29, talkCount) % LORE.length]!
  const voice = VOICE[p]
  const core = voice.polite ? lore.jaPolite : lore.ja.map((line) => line.replaceAll('{we}', JA_WE[p]))
  // 看板のある Culture では「そこの看板」、ほかのエリアでは「Culture の看板」
  const board: Phrase =
    zoneId === 'culture'
      ? { ja: 'そこの About Meebits の看板', en: 'the About Meebits board over there' }
      : { ja: 'Culture の About Meebits の看板', en: 'the About Meebits board in Culture' }
  const open = voice.open(board)
  return [
    {
      script: {
        id: `${p}-lore-${lore.id}`,
        p,
        kind: 'topic',
        ja: [open.ja, ...core, voice.tail.ja],
        en: [open.en.charAt(0).toUpperCase() + open.en.slice(1), ...lore.en, voice.tail.en],
      },
      // 看板のすぐそば（Culture）では、少しだけ出やすい
      weight: zoneId === 'culture' ? LORE_WEIGHT + 1 : LORE_WEIGHT,
    },
  ]
}
