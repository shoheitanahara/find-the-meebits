/**
 * DJ の Web Audio グラフ。
 *
 *   [deck source] → trim → low → mid → high → lpf → hpf → channel(fader×xfader) → master → limiter → out
 *                                                       └→ meter (pre-fader)
 *
 * YouTube デッキは iframe の音声を Web Audio に引き込めないため、このグラフを通らない。
 * そちらは setVolume で channel 相当のゲインだけ再現する（EQ / フィルターは不可）。
 */

import type { DeckId, EqBand } from '../types'

export type ChannelNodes = {
  input: GainNode
  eq: Record<EqBand, BiquadFilterNode>
  lpf: BiquadFilterNode
  hpf: BiquadFilterNode
  channel: GainNode
  meter: AnalyserNode
}

type Graph = {
  ctx: AudioContext
  master: GainNode
  masterMeter: AnalyserNode
  channels: Record<DeckId, ChannelNodes>
}

let graph: Graph | null = null

function createChannel(ctx: AudioContext, master: GainNode): ChannelNodes {
  const input = ctx.createGain()
  const low = ctx.createBiquadFilter()
  low.type = 'lowshelf'
  low.frequency.value = 220
  const mid = ctx.createBiquadFilter()
  mid.type = 'peaking'
  mid.frequency.value = 1000
  mid.Q.value = 0.7
  const high = ctx.createBiquadFilter()
  high.type = 'highshelf'
  high.frequency.value = 3800
  const lpf = ctx.createBiquadFilter()
  lpf.type = 'lowpass'
  lpf.frequency.value = 22050
  lpf.Q.value = 0.9
  const hpf = ctx.createBiquadFilter()
  hpf.type = 'highpass'
  hpf.frequency.value = 10
  hpf.Q.value = 0.9
  const channel = ctx.createGain()
  const meter = ctx.createAnalyser()
  meter.fftSize = 512

  input.connect(low)
  low.connect(mid)
  mid.connect(high)
  high.connect(lpf)
  lpf.connect(hpf)
  hpf.connect(channel)
  hpf.connect(meter)
  channel.connect(master)

  return { input, eq: { low, mid, high }, lpf, hpf, channel, meter }
}

export function getAudioGraph(): Graph {
  if (graph) return graph
  const ctx = new AudioContext({ latencyHint: 'interactive' })
  const master = ctx.createGain()
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -1.5
  limiter.knee.value = 0
  limiter.ratio.value = 20
  limiter.attack.value = 0.002
  limiter.release.value = 0.12
  const masterMeter = ctx.createAnalyser()
  masterMeter.fftSize = 512
  master.connect(limiter)
  limiter.connect(masterMeter)
  limiter.connect(ctx.destination)

  graph = {
    ctx,
    master,
    masterMeter,
    channels: { A: createChannel(ctx, master), B: createChannel(ctx, master) },
  }
  return graph
}

/** ユーザー操作の中で呼ぶ（autoplay policy） */
export function resumeAudio() {
  const { ctx } = getAudioGraph()
  if (ctx.state === 'suspended') void ctx.resume()
}

/** EQ ノブ値 (0..1, 0.5 = フラット) → dB。下側は深く、上側は +6dB まで */
export function eqValueToDb(value: number, killed: boolean) {
  if (killed) return -40
  if (value >= 0.5) return (value - 0.5) * 2 * 6
  const t = (0.5 - value) * 2
  return -t * t * 30 - t * 6
}

/** フィルターノブ (-1..1) → LPF / HPF のカットオフ */
export function applyFilter(nodes: ChannelNodes, value: number, ctx: AudioContext) {
  const now = ctx.currentTime
  const dead = 0.04
  const lpfHz = value < -dead ? 20000 * Math.pow(120 / 20000, (-value - dead) / (1 - dead)) : 22050
  const hpfHz = value > dead ? 10 * Math.pow(8000 / 10, (value - dead) / (1 - dead)) : 10
  nodes.lpf.frequency.setTargetAtTime(Math.min(lpfHz, ctx.sampleRate / 2), now, 0.015)
  nodes.hpf.frequency.setTargetAtTime(hpfHz, now, 0.015)
}

/** 等パワーのクロスフェーダーカーブ。x: 0 (A) .. 1 (B) */
export function crossfaderGain(deck: DeckId, x: number) {
  const t = deck === 'A' ? x : 1 - x
  // 自分の側〜中央は全開（中央で A・B とも 100%）。反対側の半分で落とす。
  // 端の近くでは小さく保ち、中央に近づくにつれて大きくなる S 字（sin²）なので、
  // 相手側に寄っているうちは音が控えめに入ってくる
  if (t <= 0.5) return 1
  const u = (1 - Math.min(1, t)) / 0.5 // 0 = 反対側の端, 1 = 中央
  return Math.sin(u * (Math.PI / 2)) ** 2
}

/** RMS（0..1 目安）を返す */
export function readMeter(analyser: AnalyserNode, scratch: Float32Array<ArrayBuffer>) {
  analyser.getFloatTimeDomainData(scratch)
  let sum = 0
  for (let i = 0; i < scratch.length; i += 1) sum += scratch[i] * scratch[i]
  return Math.sqrt(sum / scratch.length)
}
