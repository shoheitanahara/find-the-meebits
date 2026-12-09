/**
 * パークにいる作成者 Shawn T. Art の「想い・考え」の追加分。
 *
 * 元の 11 本（ミュージアムと共通。ユーザー指定のため変えない）に、パークでだけ足す。
 * 新しい考えは作らず、元の 11 本にある考えの言いかえ・広げ方だけにする:
 *   1. Meebits が好きだから、この世界をつくった
 *   2. Meebit はただの画像やコレクションではない（小さな人格・暮らす世界を待っている・美しさ）
 *   3. 「あ、この子知ってる！」という気持ちが出発点
 *   4. だれでも手軽に使えるように
 *   5. もっと多くの世界・ゲーム・人の記憶に Meebit が現れてほしい
 * パークの事実として話すのは、実際にあるもの（好きな番号で入れる・毎日ちがう来場者・ベンチ・各施設）だけ。
 */
import type { DialogueLine } from '../../npc/npcTypes'

type CreatorThought = {
  id: string
  category: DialogueLine['category']
  ja: string
  en: string
}

export const CREATOR_PARK_THOUGHTS: CreatorThought[] = [
  // 1. Meebits が好き
  {
    id: 'shawn-park-love-1',
    category: 'world',
    ja: 'パークのどこを歩いても Meebit がいるのは、ぼくが Meebit を好きだからです。',
    en: 'There are Meebits everywhere you walk in this park, because I love them.',
  },
  {
    id: 'shawn-park-love-2',
    category: 'world',
    ja: 'Meebit が好き、という気持ちだけで、ここまでつくってきました。',
    en: 'I built all of this on one feeling: I love Meebits.',
  },
  {
    id: 'shawn-park-love-3',
    category: 'meebits',
    ja: 'Meebits が好きな人に、ここで同じ気持ちになってもらえたらうれしいです。',
    en: 'If people who love Meebits feel the same way here, that makes me happy.',
  },

  // 2. ただの画像やコレクションではない
  {
    id: 'shawn-park-alive-1',
    category: 'meebits',
    ja: 'Meebit を画像のまま眠らせておくのは、もったいないと思ったんです。',
    en: 'It felt like a waste to leave Meebits asleep as pictures.',
  },
  {
    id: 'shawn-park-alive-2',
    category: 'meebits',
    ja: 'ここの Meebit は歩いて、ベンチに座って、だれかと話します。それだけで、ちゃんとそこにいる感じがするんです。',
    en: 'Here, Meebits walk, sit on benches, and talk to someone. That alone makes them feel truly there.',
  },
  {
    id: 'shawn-park-alive-3',
    category: 'meebits',
    ja: '一人ひとりに、小さな人格がある。だから、ここでは一人ずつ話し方がちがうんです。',
    en: 'Each one is a tiny identity. That’s why everyone here talks a little differently.',
  },
  {
    id: 'shawn-park-alive-4',
    category: 'world',
    ja: 'Meebit は、暮らす世界を待っている。このパークが、そのひとつになればいいなと思っています。',
    en: 'Meebits are waiting for worlds to live in. I hope this park can be one of them.',
  },
  {
    id: 'shawn-park-beauty-1',
    category: 'meebits',
    ja: '近くで見ると、どの Meebit にも、その子だけの美しさがあります。パークでは、ぜひ近くまで行ってみてください。',
    en: 'Up close, every Meebit has a beauty all its own. In the park, go up close and see.',
  },
  {
    id: 'shawn-park-beauty-2',
    category: 'meebits',
    ja: 'ここには毎日ちがう Meebit たちが来ます。毎日、新しい美しさに出会える場所にしたかったんです。',
    en: 'Different Meebits visit here every day. I wanted a place where you meet a new kind of beauty each day.',
  },

  // 3. 「あ、この子知ってる！」
  {
    id: 'shawn-park-know-1',
    category: 'world',
    ja: 'パークを歩いていて「あ、この子知ってる！」と思えたら、それがいちばんうれしい瞬間です。',
    en: 'If you’re walking through the park and think “Hey, I know that one!” — that’s the moment I made this for.',
  },
  {
    id: 'shawn-park-know-2',
    category: 'meebits',
    ja: '見覚えのある Meebit に出会うと、なんだかうれしくなる。その気持ちを、ここで何度も味わってほしいんです。',
    en: 'Running into a Meebit you recognize just feels good. I want you to feel that here again and again.',
  },
  {
    id: 'shawn-park-know-3',
    category: 'meebits',
    ja: '今日すれちがった Meebit に、別の日にまた会えるかもしれません。そのときはきっと、知り合いに会ったような気分になります。',
    en: 'You might meet a Meebit you passed today again someday. It’ll feel like running into someone you know.',
  },

  // 4. だれでも手軽に
  {
    id: 'shawn-park-easy-1',
    category: 'world',
    ja: 'パークに入るのに、むずかしい準備はいりません。好きな Meebit を選んで、歩きはじめるだけです。',
    en: 'No complicated setup to enter the park. Just pick a Meebit you like and start walking.',
  },
  {
    id: 'shawn-park-easy-2',
    category: 'world',
    ja: 'Meebit を持っていなくても大丈夫です。好きな番号を選べば、その子といっしょに歩けます。',
    en: 'You don’t need to own a Meebit. Pick any number you like, and you can walk with that one.',
  },
  {
    id: 'shawn-park-easy-3',
    category: 'world',
    ja: '使いかたを覚えなくても遊べる場所にしたかったんです。歩いて、話しかけて、入ってみる。それだけです。',
    en: 'I wanted a place you can play without learning how. Walk, talk, step inside. That’s all.',
  },
  {
    id: 'shawn-park-easy-4',
    category: 'meebits',
    ja: 'だれでも、すぐに Meebit で遊べる。Meebit が、そんなふうに使われるといいなと思っています。',
    en: 'Anyone can play with a Meebit right away. That’s how I hope Meebits get used.',
  },

  // 5. もっと多くの世界・ゲーム・記憶へ
  {
    id: 'shawn-park-more-1',
    category: 'world',
    ja: 'このパークは、まだ小さな一歩です。Meebit が出てくる世界は、これからもっと増えていってほしい。',
    en: 'This park is still a small step. I hope the worlds Meebits appear in keep growing.',
  },
  {
    id: 'shawn-park-more-2',
    category: 'meebits',
    ja: 'ゲームでも、ほかの世界でも、だれかの思い出の中でも。Meebit がいろんな場所に現れてほしいんです。',
    en: 'In games, in other worlds, in someone’s memories. I want Meebits to show up in all kinds of places.',
  },
  {
    id: 'shawn-park-more-3',
    category: 'meebits',
    ja: 'ここで出会った Meebit のことを、帰ってからも少し覚えていてくれたら、それでうれしいです。',
    en: 'If you remember a Meebit you met here, even a little after you leave, that makes me happy.',
  },
  {
    id: 'shawn-park-more-4',
    category: 'world',
    ja: '美術館、ランウェイ、工房、釣り場。Meebit が行ける場所を、ひとつずつ増やしてきました。',
    en: 'A museum, a runway, a workshop, a fishing spot. I’ve been adding places Meebits can go, one at a time.',
  },
]

export function getCreatorParkThoughts(locale: 'ja' | 'en'): DialogueLine[] {
  return CREATOR_PARK_THOUGHTS.map((thought) => ({
    id: thought.id,
    text: locale === 'ja' ? thought.ja : thought.en,
    category: thought.category,
  }))
}
