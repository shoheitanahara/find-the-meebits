/** パークの来場者がポップコーンを持つ割合（見た目と会話で共通） */
export const PARK_NPC_POPCORN_RATE = 0.2

/** NPC がポップコーンを持つか（番号ごとに固定。だいたい rate の割合） */
export function npcHoldsPopcorn(meebitNumber: number, rate = 0.18, salt = 0): boolean {
  const v = Math.sin((meebitNumber + salt * 7919) * 78.233) * 43758.5453
  return v - Math.floor(v) < rate
}
