import type { Locale } from '../i18n/locale'
import type { AppEdition } from './appEdition'

const metadata = {
  en: {
    top: {
      title: 'Meebits Park',
      description: 'Choose your Meebit and explore three interactive attractions in Meebits Park.',
    },
    v1: {
      title: 'Find the Meebit | Meebits Park',
      description: 'Search the museum crowd and find the target Meebit.',
    },
    v2: {
      title: 'Trait Hunt | Meebits Park',
      description: 'Follow the trait clues and find Meebits with matching features.',
    },
    '8th-street': {
      title: '8th Street | Meebits Park',
      description: 'Walk the repeating night alley, spot what changed, and find the way out.',
    },
    mountain: {
      title: 'Mt. Meeb | Meebits Park',
      description: 'Climb the voxel mountain with jumps and dashes. Clear 20 stages up to 1000m.',
    },
    neon: {
      title: 'Jerry Mountain | Meebits Park',
      description: 'Climb tetromino neon cliffs over a black abyss. Same climb, darker world — 20 stages.',
    },
    runway: {
      title: 'Meebits Runway | Meebits Park',
      description: 'A dark room and a glowing catwalk. Watch Meebits matching today’s color walk the runway.',
    },
    closet: {
      title: 'Look Locker | Meebits Park',
      description: 'Pick looks, find matching Meebits, and try them on as your avatar.',
    },
    sergito: {
      title: 'Meet Sergito | Meebits Park',
      description: 'Visit Sergito’s workshop. He’ll look at your Meebit and share a short, personal comment.',
    },
    opensea: {
      title: 'OpenSea Market | Meebits Park',
      description: 'Step inside a live listings gallery. Listed Meebits are displayed as sculptures — view details on OpenSea.',
    },
    shooting: {
      title: 'Shooting Gallery | Meebits Park',
      description: 'Aim at moving fairground targets from the mountain booth. Forty-five seconds to chase a high score.',
    },
    starlight: {
      title: 'Starlight Rush | Meebits Park',
      description: 'Ride a cosmic coaster and shoot colorful stars racing toward you. Ninety seconds of Starlight Rush.',
    },
    cinema: {
      title: 'Meebit Cinema | Meebits Park',
      description: 'Sit in a dark theater and watch Meebit Origins by Larva Labs on the big screen.',
    },
    podcast: {
      title: 'Meebits Podcast | Meebits Park',
      description: 'Settle into the studio and play a random episode from The Meebits Podcast.',
    },
    hiphop: {
      title: 'Hip Hop Club | Meebits Park',
      description: 'Hit the dance floor and play a random hip-hop playlist on the big screen.',
    },
    learnArt: {
      title: 'Learn Art | Meebits Park',
      description: 'Sit in a gallery theater and watch contemporary art documentaries on the big screen.',
    },
    jazzBar: {
      title: 'Jazz Bar | Meebits Park',
      description: 'Take a seat right by the stage and listen to a random jazz playlist on the stage screen.',
    },
    fishing: {
      title: 'Shore Fishing | Meebits Park',
      description: 'Spot fish shadows, cast from the shore, and reel in your catch in 90 seconds.',
    },
    dj: {
      title: 'Meebits DJ | Meebits Park',
      description: 'A two-deck web DJ booth. Load local tracks or a YouTube playlist, line them up, and mix.',
    },
    pfp: {
      title: 'Photo Booth | Meebits Park',
      description: 'Shoot a clean square Meebit PFP and issue today’s visit pass with your park records.',
    },
    gif: {
      title: 'GIF Generator | Meebits Park',
      description: 'Pick a Meebit and a move, then export a smooth, seamlessly looping GIF.',
    },
  },
  ja: {
    top: {
      title: 'ミービッツ・パーク | Meebits Park',
      description: 'お気に入りのMeebitを選び、3つのアトラクションを巡るインタラクティブパーク。',
    },
    v1: {
      title: 'Find the Meebit | Meebits Park',
      description: '美術館に集まったMeebitの中から、ターゲットを探し出そう。',
    },
    v2: {
      title: 'トレイトハント | Meebits Park',
      description: '特徴のヒントを頼りに、同じ特徴を持つMeebitを探そう。',
    },
    '8th-street': {
      title: '8番ストリート | Meebits Park',
      description: '繰り返す夜の路地を歩き、小さな変化を見破って出口を目指そう。',
    },
    mountain: {
      title: 'Mt. Meeb | Meebits Park',
      description: 'ジャンプとダッシュでボクセルの山を登ろう。全20ステージ・約1000m。',
    },
    neon: {
      title: 'ジェリーマウンテン | Meebits Park',
      description: 'テトリス風ネオンの崖を、暗黒の奈落の上で登ろう。ゲーム性はMt. Meebと同じ。',
    },
    runway: {
      title: 'Meebits Runway | Meebits Park',
      description: '暗い会場に輝くランウェイ。本日の色に合うMeebitが次々と歩くショー。',
    },
    closet: {
      title: 'ルックロッカー | Meebits Park',
      description: '見た目を選んで合うMeebitを見つけ、アバターにきせかえよう。',
    },
    sergito: {
      title: 'Meet Sergito | Meebits Park',
      description: 'Sergitoの工房を訪れ、あなたのMeebitを見てもらおう。traitに合わせた短いコメントが返ってくる。',
    },
    opensea: {
      title: 'OpenSea Market | Meebits Park',
      description: '出品中のMeebitが彫刻として並ぶギャラリーへ。近づいてOpenSeaの詳細を見よう。',
    },
    shooting: {
      title: 'シューティングギャラリー | Meebits Park',
      description: 'マウンテンエリアの射的場で、動く的を狙おう。制限時間45秒のスコアアタック。',
    },
    starlight: {
      title: 'スターライト・ラッシュ | Meebits Park',
      description: '宇宙ジェットコースターに乗り、奥から流れてくる星を撃て。90秒のスコアアタック。',
    },
    cinema: {
      title: 'ミービット・シネマ | Meebits Park',
      description: '暗い劇場のスクリーンで、Larva Labs の Meebit Origins を観よう。',
    },
    podcast: {
      title: 'ミービッツ・ポッドキャスト | Meebits Park',
      description: 'スタジオで The Meebits Podcast の回をランダム再生。席について聞こう。',
    },
    hiphop: {
      title: 'ヒップホップクラブ | Meebits Park',
      description: 'ダンスフロアで Hip Hop プレイリストをランダム再生。正面スクリーンで楽しもう。',
    },
    learnArt: {
      title: 'Learn Art | Meebits Park',
      description: 'ギャラリー劇場で現代アートのドキュメンタリーを観よう。席について大きなスクリーンで。',
    },
    jazzBar: {
      title: 'Jazz Bar | Meebits Park',
      description: 'ステージのすぐ横の席に座って、ジャズのプレイリストをランダム再生。',
    },
    fishing: {
      title: 'ショアフィッシング | Meebits Park',
      description: '水面の影を見つけてキャスト。大きく沈んだらすぐ引け。90秒勝負。',
    },
    dj: {
      title: 'Meebits DJ | Meebits Park',
      description: '2デッキのWeb DJブース。ローカル音源やYouTubeプレイリストを並べてミックスしよう。',
    },
    pfp: {
      title: 'フォトブース | Meebits Park',
      description: 'きれいな正方形のMeebit PFPを撮影し、今日のパーク記録つき来場証明書を発行しよう。',
    },
    gif: {
      title: 'GIFジェネレーター | Meebits Park',
      description: 'Meebitと動きを選んで、なめらかにループするGIFを作ろう。',
    },
  },
} as const

/** SNS / OG 用画像（public/）。summary カード向け正方形。 */
export const SHARE_IMAGE_PATH = '/og-image-square.png'
export const SHARE_IMAGE_WIDTH = 1200
export const SHARE_IMAGE_HEIGHT = 1200

function setMetaContent(selector: string, content: string) {
  document.querySelector<HTMLMetaElement>(selector)?.setAttribute('content', content)
}

function ensureMeta(attr: 'name' | 'property', key: string, content: string) {
  const selector = `meta[${attr}="${key}"]`
  let el = document.querySelector<HTMLMetaElement>(selector)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

export function applyPageMetadata(edition: AppEdition, locale: Locale) {
  const pageMetadata = metadata[locale][edition]
  const origin = window.location.origin
  const canonicalUrl = new URL(window.location.pathname, origin).toString()
  const imageUrl = new URL(SHARE_IMAGE_PATH, origin).toString()

  document.title = pageMetadata.title
  document.documentElement.lang = locale
  setMetaContent('meta[name="description"]', pageMetadata.description)
  setMetaContent('meta[property="og:title"]', pageMetadata.title)
  setMetaContent('meta[property="og:description"]', pageMetadata.description)
  setMetaContent('meta[property="og:url"]', canonicalUrl)
  ensureMeta('property', 'og:image', imageUrl)
  ensureMeta('property', 'og:image:secure_url', imageUrl)
  ensureMeta('property', 'og:image:type', 'image/png')
  ensureMeta('property', 'og:image:width', String(SHARE_IMAGE_WIDTH))
  ensureMeta('property', 'og:image:height', String(SHARE_IMAGE_HEIGHT))
  setMetaContent('meta[name="twitter:title"]', pageMetadata.title)
  setMetaContent('meta[name="twitter:description"]', pageMetadata.description)
  ensureMeta('name', 'twitter:card', 'summary')
  ensureMeta('name', 'twitter:image', imageUrl)
  document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.setAttribute('href', canonicalUrl)
}
