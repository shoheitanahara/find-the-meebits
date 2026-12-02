/**
 * ローカル音源の解析: 周波数で色分けした波形 + BPM / 最初の拍の位置。
 * OfflineAudioContext で 11kHz にリサンプルしながら low / full / high の 3 帯域を一度に描画する。
 */

/** 波形ビンの密度（1 秒あたり） */
export const BIN_RATE = 100
const ANALYSIS_SAMPLE_RATE = 11025
/** テンポ微調整用の包絡の密度 */
const FINE_RATE = 400

export type TrackAnalysis = {
  duration: number
  /** 0..1 正規化したピーク振幅（BIN_RATE 刻み） */
  amp: Float32Array
  /** 各ビンの色 (r,g,b) */
  rgb: Uint8Array
  bpm: number | null
  beatOffset: number | null
}

const analysisCache = new Map<string, TrackAnalysis>()

export function getCachedAnalysis(trackId: string) {
  return analysisCache.get(trackId) ?? null
}

export function setCachedAnalysis(trackId: string, analysis: TrackAnalysis) {
  analysisCache.set(trackId, analysis)
}

export function dropCachedAnalysis(trackId: string) {
  analysisCache.delete(trackId)
}

const yieldToMain = () => new Promise<void>((resolve) => window.setTimeout(resolve, 0))

// 低域 = マゼンタ、中域 = アンバー、高域 = シアン
const LOW_COLOR = [255, 54, 120] as const
const MID_COLOR = [255, 190, 60] as const
const HIGH_COLOR = [96, 220, 255] as const

async function renderBands(buffer: AudioBuffer) {
  const length = Math.max(1, Math.ceil(buffer.duration * ANALYSIS_SAMPLE_RATE))
  const offline = new OfflineAudioContext(3, length, ANALYSIS_SAMPLE_RATE)
  const source = offline.createBufferSource()
  source.buffer = buffer
  const merger = offline.createChannelMerger(3)

  const lp1 = offline.createBiquadFilter()
  lp1.type = 'lowpass'
  lp1.frequency.value = 180
  const lp2 = offline.createBiquadFilter()
  lp2.type = 'lowpass'
  lp2.frequency.value = 180
  const hp1 = offline.createBiquadFilter()
  hp1.type = 'highpass'
  hp1.frequency.value = 2400
  const hp2 = offline.createBiquadFilter()
  hp2.type = 'highpass'
  hp2.frequency.value = 2400

  source.connect(merger, 0, 0)
  source.connect(lp1)
  lp1.connect(lp2)
  lp2.connect(merger, 0, 1)
  source.connect(hp1)
  hp1.connect(hp2)
  hp2.connect(merger, 0, 2)
  merger.connect(offline.destination)
  source.start()
  return offline.startRendering()
}

function interp(values: Float32Array, index: number) {
  const i = Math.floor(index)
  if (i < 0 || i + 1 >= values.length) return 0
  const f = index - i
  return values[i] * (1 - f) + values[i + 1] * f
}

function combScore(env: Float32Array, periodBins: number) {
  let score = 0
  const multiples = [1, 2, 4]
  const weights = [1, 0.6, 0.4]
  for (let m = 0; m < multiples.length; m += 1) {
    const lag = periodBins * multiples[m]
    let sum = 0
    const end = env.length - Math.ceil(lag) - 1
    for (let t = 0; t < end; t += 1) {
      const v = env[t]
      if (v !== 0) sum += v * interp(env, t + lag)
    }
    score += sum * weights[m]
  }
  return score
}

/**
 * 粗探索は 100Hz の包絡、微調整と位相は 400Hz の包絡で行う
 * （10ms ビンのままだと周期が整数ビンに引っ張られて ±0.3BPM ほどずれる）
 */
function detectTempo(onset: Float32Array, fineOnset: Float32Array, fineLowOnset: Float32Array) {
  if (onset.length < BIN_RATE * 8) return { bpm: null, beatOffset: null }

  let bestBpm = 0
  let bestScore = -Infinity
  for (let bpm = 85; bpm <= 175; bpm += 0.25) {
    const score = combScore(onset, (60 * BIN_RATE) / bpm)
    if (score > bestScore) {
      bestScore = score
      bestBpm = bpm
    }
  }
  if (bestScore <= 0) return { bpm: null, beatOffset: null }

  const toFinePeriod = (bpm: number) => (60 * FINE_RATE) / bpm
  let refined = bestBpm
  let refinedScore = -Infinity
  for (let bpm = bestBpm - 0.5; bpm <= bestBpm + 0.5; bpm += 0.02) {
    const score = combScore(fineOnset, toFinePeriod(bpm))
    if (score > refinedScore) {
      refinedScore = score
      refined = bpm
    }
  }
  const rounded = Math.round(refined)
  const bpm = Math.abs(refined - rounded) < 0.15 ? rounded : Math.round(refined * 10) / 10

  // 位相: キック（低域の立ち上がり）が最も揃う位置
  const period = toFinePeriod(bpm)
  let bestPhase = 0
  let bestPhaseScore = -Infinity
  for (let phase = 0; phase < period; phase += 0.5) {
    let sum = 0
    for (let t = phase; t < fineLowOnset.length - 1; t += period) sum += interp(fineLowOnset, t)
    if (sum > bestPhaseScore) {
      bestPhaseScore = sum
      bestPhase = phase
    }
  }

  return { bpm, beatOffset: bestPhase / FINE_RATE }
}

function bandRms(samples: Float32Array, rate: number) {
  const hop = ANALYSIS_SAMPLE_RATE / rate
  const bins = Math.max(1, Math.floor(samples.length / hop))
  const out = new Float32Array(bins)
  for (let b = 0; b < bins; b += 1) {
    const start = Math.floor(b * hop)
    const end = Math.min(samples.length, Math.floor((b + 1) * hop))
    let sum = 0
    for (let i = start; i < end; i += 1) sum += samples[i] * samples[i]
    out[b] = Math.sqrt(sum / Math.max(1, end - start))
  }
  return out
}

function positiveFlux(values: Float32Array, rate: number) {
  const out = new Float32Array(values.length)
  for (let i = 1; i < values.length; i += 1) out[i] = Math.max(0, values[i] - values[i - 1])
  // 局所平均を引いて、持続音ではなく立ち上がりだけを残す
  const radius = Math.round(rate * 0.25)
  const result = new Float32Array(values.length)
  let windowSum = 0
  for (let i = 0; i < Math.min(out.length, radius); i += 1) windowSum += out[i]
  for (let i = 0; i < out.length; i += 1) {
    const add = i + radius
    const remove = i - radius - 1
    if (add < out.length) windowSum += out[add]
    if (remove >= 0) windowSum -= out[remove]
    const count = Math.min(out.length, add + 1) - Math.max(0, remove + 1)
    result[i] = Math.max(0, out[i] - windowSum / Math.max(1, count))
  }
  return result
}

function combineOnsets(low: Float32Array, full: Float32Array) {
  const out = new Float32Array(Math.min(low.length, full.length))
  for (let i = 0; i < out.length; i += 1) out[i] = low[i] * 1.2 + full[i] * 0.6
  return out
}

export async function analyzeBuffer(buffer: AudioBuffer): Promise<TrackAnalysis> {
  const rendered = await renderBands(buffer)
  await yieldToMain()

  const full = rendered.getChannelData(0)
  const low = rendered.getChannelData(1)
  const high = rendered.getChannelData(2)
  const hop = ANALYSIS_SAMPLE_RATE / BIN_RATE
  const bins = Math.max(1, Math.floor(full.length / hop))

  const peak = new Float32Array(bins)
  const fullRms = new Float32Array(bins)
  const lowRms = new Float32Array(bins)
  const highRms = new Float32Array(bins)

  for (let b = 0; b < bins; b += 1) {
    const start = Math.floor(b * hop)
    const end = Math.min(full.length, Math.floor((b + 1) * hop))
    let p = 0
    let sf = 0
    let sl = 0
    let sh = 0
    for (let i = start; i < end; i += 1) {
      const v = full[i]
      const a = v < 0 ? -v : v
      if (a > p) p = a
      sf += v * v
      sl += low[i] * low[i]
      sh += high[i] * high[i]
    }
    const n = Math.max(1, end - start)
    peak[b] = p
    fullRms[b] = Math.sqrt(sf / n)
    lowRms[b] = Math.sqrt(sl / n)
    highRms[b] = Math.sqrt(sh / n)
  }
  await yieldToMain()

  // 外れ値に引っ張られないよう 99.5 パーセンタイルで正規化
  const sorted = Float32Array.from(peak).sort()
  const ref = Math.max(1e-4, sorted[Math.floor(sorted.length * 0.995)] ?? 1)
  const amp = new Float32Array(bins)
  const rgb = new Uint8Array(bins * 3)
  for (let b = 0; b < bins; b += 1) {
    amp[b] = Math.min(1, peak[b] / ref)
    const l = lowRms[b]
    const h = highRms[b] * 1.8
    const m = Math.sqrt(Math.max(0, fullRms[b] * fullRms[b] - lowRms[b] * lowRms[b] - highRms[b] * highRms[b]))
    const total = l + m + h || 1
    rgb[b * 3] = Math.round((l * LOW_COLOR[0] + m * MID_COLOR[0] + h * HIGH_COLOR[0]) / total)
    rgb[b * 3 + 1] = Math.round((l * LOW_COLOR[1] + m * MID_COLOR[1] + h * HIGH_COLOR[1]) / total)
    rgb[b * 3 + 2] = Math.round((l * LOW_COLOR[2] + m * MID_COLOR[2] + h * HIGH_COLOR[2]) / total)
  }

  const onset = combineOnsets(positiveFlux(lowRms, BIN_RATE), positiveFlux(fullRms, BIN_RATE))
  await yieldToMain()
  const fineLowOnset = positiveFlux(bandRms(low, FINE_RATE), FINE_RATE)
  const fineOnset = combineOnsets(fineLowOnset, positiveFlux(bandRms(full, FINE_RATE), FINE_RATE))
  await yieldToMain()

  const { bpm, beatOffset } = detectTempo(onset, fineOnset, fineLowOnset)

  return { duration: buffer.duration, amp, rgb, bpm, beatOffset }
}
