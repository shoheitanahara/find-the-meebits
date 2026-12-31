/**
 * パーク来場者の会話（どうぶつの森のような「性格のある短い会話」）。
 *
 * - 来場者は番号ごとに性格が決まっていて、一人称・語尾・話題の選び方が変わる。
 * - 会話は「あいさつ（ふだん／なかよし）」＋「話題ひとつ（2〜4行で完結）」。
 * - 話題には、まわりの施設の体験談・今日の主役・今日のトレイトなどがある。
 * - 日本語と英語は同じ場面を、それぞれの言葉で自然に書く（直訳しない）。
 *
 * 文中の差し込み:
 *   {you}   話しかけているプレイヤー（性格ごとの二人称：キミ／あなた／相棒 など。EN は you）
 *           番号では呼ばない。呼びかけだけの {you} は書かず、文の中で相手を指すときだけ使う
 *   {star}  今日の主役。番号ではなく見た目の特徴（2 つまで）で紹介する
 *           （例 Black Simple Hair に Gold Necklace、Black Athletic Shorts の子 / the one with …）
 * Meebit どうしも番号では呼び合わない。ほかの来場者は describeMeebit.ts で特徴を挙げて紹介する
 * （OpenSea の彫刻の説明は別。番号のまま）
 *   {trait} 今日のトレイト（例 Hoodie）
 */
import type { ParkTimeOfDay } from '../parkTimeOfDay'
import type { ParkZoneId } from '../parkZones'
import type { AttractionId } from '../topStore'

export type PersonalityId =
  | 'street'
  | 'sporty'
  | 'cool'
  | 'photographer'
  | 'stylish'
  | 'bubbly'
  | 'sisterly'
  | 'explorer'
  | 'sage'
  | 'robot'

export type TalkKind =
  /** ふだんのあいさつ（Meebits はもともと仲間なので、初対面のあいさつはない） */
  | 'greetAgain'
  /** 5回目以降のあいさつ（なかよし） */
  | 'greetFriend'
  /** ふつうの話題 */
  | 'topic'
  /** なかよしになってから聞ける身の上話 */
  | 'friend'
  /** 今日の主役（噴水の銅像）の話 */
  | 'star'
  /** 今日のトレイトの話 */
  | 'trait'
  /** 話している本人が今日の主役のとき */
  | 'starSelf'
  /** 話している本人が今日のトレイトを着ているとき */
  | 'traitSelf'
  /** 冬と雪の話（雪が積もっている時期・エリアだけ。11〜2月、Sea 以外） */
  | 'winter'
  /** イルミネーションの話（クリスマスの飾りがある時期・エリアだけ。11〜12月、Sea 以外） */
  | 'christmas'

export type TalkScript = {
  id: string
  p: PersonalityId
  kind: TalkKind
  /** 話せるエリア（省略時はどこでも） */
  zones?: ParkZoneId[]
  /** 話せる時間帯（省略時はいつでも） */
  times?: ParkTimeOfDay[]
  /**
   * アトラクションの体験談。どのエリアでも話せるが、
   * そのアトラクションがあるエリアでは選ばれやすい（selectParkTalk）。
   */
  attraction?: AttractionId
  ja: string[]
  en: string[]
}
