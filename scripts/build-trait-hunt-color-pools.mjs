/**
 * Trait Hunt の「色つきお題」用の候補リストを作る。
 *   node scripts/build-trait-hunt-color-pools.mjs
 * 入力: public/data/meebit-traits.json, public/data/meebit-trait-colors.json
 * 出力: src/data/trait-hunt-color-pools.json
 *
 * - パーツ（Shirt など）と、その色（Shirt Color など）の組み合わせごとに Meebit 番号を集める
 * - 色が見分けやすいものだけ（似た色どうし・柄の出方が不安なものは除く）
 * - 色違いがあるパーツは coloredBase に入れる（色なしのお題は出さない）
 */
import { readFileSync, writeFileSync } from 'node:fs'

const traits = JSON.parse(readFileSync('public/data/meebit-traits.json', 'utf8')).byId

const PAIRS = {
  Shirt: 'Shirt Color',
  Hat: 'Hat Color',
  Overshirt: 'Overshirt Color',
  'Hair Style': 'Hair Color',
}
const CLOTH_COLORS = [
  'Black', 'Gray', 'White', 'Red', 'Yellow', 'Green', 'Purple', 'Magenta',
  'Camo', 'Blue Camo', 'Green Plaid', 'Red Plaid', 'Argyle',
]
/** 髪は似た色が多い（Blond/Blonde/Bleached/Silver、Auburn/Dyed Red）ので、はっきり違う色だけ */
const HAIR_COLORS = ['Dark', 'Brown', 'Light Blue', 'Blue']
const ALLOWED = {
  'Shirt Color': CLOTH_COLORS,
  'Hat Color': CLOTH_COLORS,
  'Overshirt Color': CLOTH_COLORS,
  'Hair Color': HAIR_COLORS,
}
const MIN_POOL = 3

const pools = {}
const baseTotal = new Map()
const baseColored = new Map()

for (const [idText, m] of Object.entries(traits)) {
  const id = Number(idText)
  for (const [type, colorType] of Object.entries(PAIRS)) {
    const value = m[type]
    if (!value) continue
    const base = `${type}::${value}`
    baseTotal.set(base, (baseTotal.get(base) ?? 0) + 1)
    const color = m[colorType]
    if (!color) continue
    baseColored.set(base, (baseColored.get(base) ?? 0) + 1)
    if (!ALLOWED[colorType].includes(color)) continue
    const key = `${base}::${colorType}::${color}`
    ;(pools[key] ??= []).push(id)
  }
}

for (const key of Object.keys(pools)) {
  if (pools[key].length < MIN_POOL) delete pools[key]
  else pools[key].sort((a, b) => a - b)
}

// 半分以上が色つきのパーツは「色違いがある」とみなす
const coloredBase = [...baseTotal.keys()]
  .filter((base) => (baseColored.get(base) ?? 0) >= baseTotal.get(base) * 0.5)
  .sort()

const out = { version: 1, coloredBase, pools }
writeFileSync('src/data/trait-hunt-color-pools.json', JSON.stringify(out))
console.log('pools', Object.keys(pools).length, 'coloredBase', coloredBase.length)
