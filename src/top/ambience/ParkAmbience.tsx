import { useEffect } from 'react'
import { getSharedAudioContext } from '../../ui/sfx'
import type { ParkTimeOfDay } from '../parkTimeOfDay'
import type { ParkZoneId } from '../parkZones'
import { useTopStore } from '../topStore'

/**
 * エリアごとの環境音（すべて WebAudio で合成。音声ファイルなし）。
 * - 下地: ノイズをフィルタしたループ（波・風・ざわめき・葉ずれ・宇宙のうなり）を、ゆっくり揺らす
 * - ときどき鳴る音: 昼は鳥、夕方〜夜は虫（Jungle の夜はカエル）
 * BGM（音量 0.05）の下にうっすら敷く。
 */
const MASTER_GAIN = 0.9

type Bed = {
  filter: BiquadFilterType
  frequency: number
  q: number
  gain: number
  /** 音量のうねり（周期秒・深さ 0..1） */
  swellSec: number
  swellDepth: number
  /** フィルタ周波数のうねり（Hz） */
  sweepHz?: number
}

const BEDS: Record<ParkZoneId, Bed[]> = {
  sea: [
    { filter: 'lowpass', frequency: 520, q: 0.6, gain: 0.05, swellSec: 7.5, swellDepth: 0.85, sweepHz: 260 },
    { filter: 'highpass', frequency: 2600, q: 0.4, gain: 0.008, swellSec: 7.5, swellDepth: 0.9 },
  ],
  mountain: [{ filter: 'bandpass', frequency: 420, q: 0.9, gain: 0.03, swellSec: 11, swellDepth: 0.7, sweepHz: 220 }],
  plaza: [{ filter: 'bandpass', frequency: 620, q: 0.7, gain: 0.014, swellSec: 9, swellDepth: 0.35 }],
  culture: [{ filter: 'bandpass', frequency: 680, q: 0.7, gain: 0.014, swellSec: 8, swellDepth: 0.35 }],
  musicArt: [{ filter: 'bandpass', frequency: 760, q: 0.6, gain: 0.012, swellSec: 6, swellDepth: 0.4 }],
  astro: [{ filter: 'lowpass', frequency: 180, q: 1.2, gain: 0.035, swellSec: 13, swellDepth: 0.5, sweepHz: 60 }],
  jungle: [{ filter: 'bandpass', frequency: 2200, q: 0.5, gain: 0.012, swellSec: 5, swellDepth: 0.6, sweepHz: 600 }],
}

type Voice = 'bird' | 'cricket' | 'frog' | 'gull' | 'chime'

/** 1 秒あたりに鳴る回数の目安 */
function voicesFor(zone: ParkZoneId, time: ParkTimeOfDay): Array<[Voice, number]> {
  const day = time === 'morning' || time === 'noon'
  const night = time === 'night'
  const list: Array<[Voice, number]> = []
  if (zone === 'sea') {
    if (day) list.push(['gull', 0.05])
  } else if (zone === 'astro') {
    list.push(['chime', 0.04])
  } else if (zone === 'jungle') {
    list.push(day ? ['bird', 0.35] : ['frog', 0.5])
    if (!day) list.push(['cricket', 0.6])
  } else {
    if (day) list.push(['bird', time === 'morning' ? 0.22 : 0.12])
    if (night || time === 'evening') list.push(['cricket', night ? 0.8 : 0.3])
  }
  return list
}

let noiseBuffer: AudioBuffer | null = null
function getNoise(ctx: AudioContext) {
  if (noiseBuffer) return noiseBuffer
  const length = ctx.sampleRate * 3
  noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = noiseBuffer.getChannelData(0)
  // 少しだけ低域寄りのノイズ（ピンク風）
  let last = 0
  for (let i = 0; i < length; i += 1) {
    last = last * 0.6 + (Math.random() * 2 - 1) * 0.4
    data[i] = last * 1.8
  }
  return noiseBuffer
}

function startBed(ctx: AudioContext, out: AudioNode, bed: Bed): () => void {
  const src = ctx.createBufferSource()
  src.buffer = getNoise(ctx)
  src.loop = true
  src.playbackRate.value = 0.9 + Math.random() * 0.2
  const filter = ctx.createBiquadFilter()
  filter.type = bed.filter
  filter.frequency.value = bed.frequency
  filter.Q.value = bed.q
  const gain = ctx.createGain()
  gain.gain.value = bed.gain * (1 - bed.swellDepth / 2)
  // 音量のうねり
  const lfo = ctx.createOscillator()
  lfo.frequency.value = 1 / bed.swellSec
  const lfoGain = ctx.createGain()
  lfoGain.gain.value = (bed.gain * bed.swellDepth) / 2
  lfo.connect(lfoGain)
  lfoGain.connect(gain.gain)
  const nodes: AudioScheduledSourceNode[] = [src, lfo]
  if (bed.sweepHz) {
    const sweep = ctx.createOscillator()
    sweep.frequency.value = 1 / bed.swellSec
    const sweepGain = ctx.createGain()
    sweepGain.gain.value = bed.sweepHz
    sweep.connect(sweepGain)
    sweepGain.connect(filter.frequency)
    sweep.start()
    nodes.push(sweep)
  }
  src.connect(filter)
  filter.connect(gain)
  gain.connect(out)
  src.start(0, Math.random() * 2)
  lfo.start()
  return () => {
    for (const node of nodes) {
      try {
        node.stop()
      } catch {
        // 停止済み
      }
    }
    gain.disconnect()
  }
}

function tone(
  ctx: AudioContext,
  out: AudioNode,
  at: number,
  from: number,
  to: number,
  duration: number,
  gain: number,
  type: OscillatorType = 'sine',
) {
  const osc = ctx.createOscillator()
  osc.type = type
  osc.frequency.setValueAtTime(from, at)
  osc.frequency.exponentialRampToValueAtTime(to, at + duration)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(gain, at + Math.min(0.015, duration / 3))
  g.gain.exponentialRampToValueAtTime(0.0001, at + duration)
  osc.connect(g)
  g.connect(out)
  osc.start(at)
  osc.stop(at + duration + 0.02)
}

function playVoice(ctx: AudioContext, out: AudioNode, voice: Voice) {
  const now = ctx.currentTime + 0.02
  const r = Math.random
  if (voice === 'bird') {
    // ピピッ／チュリリ: 高い短いスイープを 2〜4 回
    const base = 2600 + r() * 1600
    const notes = 2 + Math.floor(r() * 3)
    for (let i = 0; i < notes; i += 1) {
      const at = now + i * (0.07 + r() * 0.05)
      tone(ctx, out, at, base * (1 + r() * 0.15), base * (0.75 + r() * 0.5), 0.06 + r() * 0.05, 0.012)
    }
  } else if (voice === 'cricket') {
    // リリリ: 4.5kHz 付近の細かいパルス
    const f = 4200 + r() * 700
    const pulses = 3 + Math.floor(r() * 4)
    for (let i = 0; i < pulses; i += 1) tone(ctx, out, now + i * 0.045, f, f * 0.98, 0.03, 0.005)
  } else if (voice === 'frog') {
    // ケロッ: 低い短いブザー
    const f = 220 + r() * 160
    tone(ctx, out, now, f, f * 0.8, 0.12, 0.014, 'square')
    if (r() < 0.5) tone(ctx, out, now + 0.18, f * 1.05, f * 0.82, 0.1, 0.012, 'square')
  } else if (voice === 'gull') {
    // カモメ: 下がる鳴き声を 2〜3 回
    for (let i = 0; i < 2 + Math.floor(r() * 2); i += 1) {
      tone(ctx, out, now + i * 0.32, 1500 + r() * 200, 900, 0.26, 0.01, 'triangle')
    }
  } else if (voice === 'chime') {
    // 宇宙エリアの遠いチャイム
    const f = [880, 1175, 1319, 1568][Math.floor(r() * 4)]
    tone(ctx, out, now, f, f, 2.2, 0.008)
    tone(ctx, out, now + 0.01, f * 2.01, f * 2.01, 1.4, 0.003)
  }
}

export function ParkAmbience() {
  const started = useTopStore((state) => state.started)
  const zoneId = useTopStore((state) => state.activeZoneId)
  const timeOfDay = useTopStore((state) => state.timeOfDay)
  const transitioning = useTopStore((state) => state.zoneTransitioning)

  useEffect(() => {
    if (!started || transitioning) return
    const ctx = getSharedAudioContext()
    if (!ctx) return
    const master = ctx.createGain()
    master.gain.value = 0
    master.connect(ctx.destination)
    let stops: Array<() => void> = []
    let running = false

    const begin = () => {
      if (running || ctx.state !== 'running' || document.visibilityState !== 'visible') return
      running = true
      stops = BEDS[zoneId].map((bed) => startBed(ctx, master, bed))
      master.gain.setTargetAtTime(MASTER_GAIN, ctx.currentTime, 0.8)
    }
    const end = () => {
      if (!running) return
      running = false
      const old = stops
      stops = []
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.25)
      window.setTimeout(() => old.forEach((stop) => stop()), 900)
    }

    const voices = voicesFor(zoneId, timeOfDay)
    const tick = window.setInterval(() => {
      // 音声がまだ許可されていなければ、許可されたら始める
      if (!running) begin()
      if (!running) return
      for (const [voice, perSecond] of voices) {
        if (Math.random() < perSecond * 0.25) playVoice(ctx, master, voice)
      }
    }, 250)

    const onVisibility = () => (document.visibilityState === 'visible' ? begin() : end())
    document.addEventListener('visibilitychange', onVisibility)
    begin()

    return () => {
      window.clearInterval(tick)
      document.removeEventListener('visibilitychange', onVisibility)
      end()
      window.setTimeout(() => master.disconnect(), 1000)
    }
  }, [started, zoneId, timeOfDay, transitioning])

  return null
}
