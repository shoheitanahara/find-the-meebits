/** 水しぶきと波紋の依頼口。描画は SeaSplashes がまとめて行う */
export type SeaFxRequest = { kind: 'splash' | 'ripple'; x: number; z: number; power: number }

const queue: SeaFxRequest[] = []

/** power 1 = 中くらいの魚。サメで 2 前後 */
export function splashAt(x: number, z: number, power: number) {
  queue.push({ kind: 'splash', x, z, power })
}

export function rippleAt(x: number, z: number, power: number) {
  queue.push({ kind: 'ripple', x, z, power })
}

export function drainSeaFx(): SeaFxRequest[] {
  return queue.splice(0, queue.length)
}
