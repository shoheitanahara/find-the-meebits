/**
 * ポップコーンの味。エリアごとに 1 つ（Plaza = 塩）。
 * カップの縞・ロゴの地色・粒の色・ワゴンの色をまとめて持つ。
 */
export type PopcornFlavorId =
  | 'salt'
  | 'caramel'
  | 'pepper'
  | 'soda'
  | 'cottonCandy'
  | 'strawberry'
  | 'curry'

export type PopcornFlavor = {
  id: PopcornFlavorId
  label: { en: string; ja: string }
  /** カップの縞（主色）。ロゴの地色にも使う */
  cup: string
  /** カップの縞（間の色）。ロゴの目にも使う */
  cupStripe: string
  /** 口の縁 */
  rim: string
  /** 底 */
  base: string
  popcorn: string
  popcornGlow: string
  /** ワゴンの胴 */
  cart: string
  /** ワゴンの屋根の縞（主色／間の色） */
  roof: string
  roofStripe: string
}

export const POPCORN_FLAVORS: Record<PopcornFlavorId, PopcornFlavor> = {
  // 広場：Meebits ロゴの青紫 × 白。ワゴンはクラシックな赤
  salt: {
    id: 'salt',
    label: { en: 'Salt', ja: '塩' },
    cup: '#6a66f0',
    cupStripe: '#ffffff',
    rim: '#ffffff',
    base: '#4f4bc4',
    popcorn: '#f6e3a6',
    popcornGlow: '#ffcf6a',
    cart: '#a3262c',
    roof: '#a3262c',
    roofStripe: '#f1e6cf',
  },
  // 山：キャラメル色 × クリーム
  caramel: {
    id: 'caramel',
    label: { en: 'Caramel', ja: 'キャラメル' },
    cup: '#b0662a',
    cupStripe: '#f6e6c8',
    rim: '#f6e6c8',
    base: '#7a4319',
    popcorn: '#d99a3e',
    popcornGlow: '#f0a840',
    cart: '#6e3d1e',
    roof: '#9a5523',
    roofStripe: '#f6e6c8',
  },
  // カルチャー：ギャラリーのモノクロ
  pepper: {
    id: 'pepper',
    label: { en: 'Black Pepper', ja: 'ブラックペッパー' },
    cup: '#23262f',
    cupStripe: '#f2f2f4',
    rim: '#f2f2f4',
    base: '#15171d',
    popcorn: '#efe6cf',
    popcornGlow: '#fff2cc',
    cart: '#1c2230',
    roof: '#23262f',
    roofStripe: '#f2f2f4',
  },
  // 海：ソーダの水色 × 白
  soda: {
    id: 'soda',
    label: { en: 'Soda', ja: 'ソーダ' },
    cup: '#2fb3d6',
    cupStripe: '#ffffff',
    rim: '#ffffff',
    base: '#1f7f9c',
    popcorn: '#a9e2f5',
    popcornGlow: '#8fd8ff',
    cart: '#1f6f8f',
    roof: '#2fb3d6',
    roofStripe: '#ffffff',
  },
  // アストロ：夜空の紺 × 水色、わたあめピンク
  cottonCandy: {
    id: 'cottonCandy',
    label: { en: 'Cotton Candy', ja: 'わたあめ' },
    cup: '#2f3a6e',
    cupStripe: '#9ef0ff',
    rim: '#9ef0ff',
    base: '#1e2650',
    popcorn: '#f7b6dc',
    popcornGlow: '#ff9ad5',
    cart: '#2a3040',
    roof: '#2f3a6e',
    roofStripe: '#9ef0ff',
  },
  // ミュージック＆アート：マゼンタ寄りのいちご
  strawberry: {
    id: 'strawberry',
    label: { en: 'Strawberry', ja: 'いちご' },
    cup: '#e2457f',
    cupStripe: '#ffffff',
    rim: '#ffffff',
    base: '#a82a5a',
    popcorn: '#f7a8c4',
    popcornGlow: '#ff8fb8',
    cart: '#8a1f4c',
    roof: '#e2457f',
    roofStripe: '#ffffff',
  },
  // ジャングル：緑 × カレーの黄
  curry: {
    id: 'curry',
    label: { en: 'Curry', ja: 'カレー' },
    cup: '#2f7a3c',
    cupStripe: '#f2c94c',
    rim: '#f2c94c',
    base: '#1f5228',
    popcorn: '#e8b030',
    popcornGlow: '#ffbf3a',
    cart: '#3e5a2a',
    roof: '#2f7a3c',
    roofStripe: '#f2c94c',
  },
}

export const POPCORN_FLAVOR_IDS = Object.keys(POPCORN_FLAVORS) as PopcornFlavorId[]

export function getPopcornFlavor(id: PopcornFlavorId | null | undefined): PopcornFlavor {
  return POPCORN_FLAVORS[id ?? 'salt'] ?? POPCORN_FLAVORS.salt
}

/** 番号から決まる味（劇場の観客・テーブルなど、エリアに縛られない場所用） */
export function pickPopcornFlavor(seed: number): PopcornFlavorId {
  const v = Math.sin(seed * 91.7 + 3.1) * 43758.5453
  const t = v - Math.floor(v)
  return POPCORN_FLAVOR_IDS[Math.floor(t * POPCORN_FLAVOR_IDS.length) % POPCORN_FLAVOR_IDS.length]
}
