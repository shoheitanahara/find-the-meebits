type SfxKind =
  | 'uiClick'
  | 'uiConfirm'
  | 'talk'
  | 'clear'
  | 'footstep'
  | 'climbJump'
  | 'climbFall'
  | 'timeUp'
  | 'targetFound'
  | 'unlock'
  | 'timerStart'
  | 'shootGalleryFire'
  | 'shootGalleryHit'
  | 'shootGalleryHitGold'
  | 'shootGalleryHitRed'
  | 'popcornGet'
  | 'popcornToss'
  | 'petPig'
  | 'petCow'
  | 'petSheep'
  | 'petMeepet'
  | 'starlightLaunch'
  | 'starlightDock'
  | 'vendingDrop'
  | 'canRecycle'
  | 'balloonGet'
  | 'balloonRelease'
  | 'castWhoosh'
  | 'waterPlop'
  | 'waterSplash'
  | 'waterSplashBig'

let audioContext: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (audioContext) return audioContext

  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) return null

  audioContext = new Ctx()
  return audioContext
}

export function getSharedAudioContext(): AudioContext | null {
  return getAudioContext()
}

export async function unlockAudioIfNeeded() {
  const ctx = getAudioContext()
  if (!ctx) return
  if (ctx.state === 'running') return

  try {
    await ctx.resume()
  } catch {
    // Ignore: browser may block until a later gesture.
  }
}

function scheduleBeep(
  ctx: AudioContext,
  options: { frequency: number; durationMs: number; type: OscillatorType; gain: number; startTime?: number },
) {
  const startTime = options.startTime ?? ctx.currentTime
  const duration = options.durationMs / 1000

  const osc = ctx.createOscillator()
  osc.type = options.type
  osc.frequency.setValueAtTime(options.frequency, startTime)

  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, startTime)
  gain.gain.linearRampToValueAtTime(options.gain, startTime + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration)

  osc.connect(gain)
  gain.connect(ctx.destination)

  osc.start(startTime)
  osc.stop(startTime + duration + 0.01)
}

type VocalSyllable = {
  offsetMs: number
  durationMs: number
  pitchHz: number
  formantHz: number
}

function scheduleVocalSyllable(
  ctx: AudioContext,
  startTime: number,
  syllable: VocalSyllable,
  masterGain: GainNode,
) {
  const duration = syllable.durationMs / 1000
  const endTime = startTime + duration

  const envelope = ctx.createGain()
  envelope.gain.setValueAtTime(0, startTime)
  envelope.gain.linearRampToValueAtTime(1, startTime + 0.014)
  envelope.gain.exponentialRampToValueAtTime(0.0001, endTime)
  envelope.connect(masterGain)

  const voice = ctx.createOscillator()
  voice.type = 'triangle'
  voice.frequency.setValueAtTime(syllable.pitchHz, startTime)
  voice.frequency.exponentialRampToValueAtTime(syllable.pitchHz * 1.06, startTime + duration * 0.55)

  const voiceGain = ctx.createGain()
  voiceGain.gain.value = 0.42

  const voiceFilter = ctx.createBiquadFilter()
  voiceFilter.type = 'lowpass'
  voiceFilter.frequency.setValueAtTime(780, startTime)
  voiceFilter.Q.value = 0.7

  voice.connect(voiceGain)
  voiceGain.connect(voiceFilter)
  voiceFilter.connect(envelope)

  const formant = ctx.createOscillator()
  formant.type = 'sine'
  formant.frequency.setValueAtTime(syllable.formantHz, startTime)
  formant.frequency.exponentialRampToValueAtTime(syllable.formantHz * 0.94, endTime)

  const formantGain = ctx.createGain()
  formantGain.gain.value = 0.16
  formant.connect(formantGain)
  formantGain.connect(envelope)

  const noiseLength = Math.max(1, Math.floor(ctx.sampleRate * Math.min(duration, 0.04)))
  const noiseBuffer = ctx.createBuffer(1, noiseLength, ctx.sampleRate)
  const noiseData = noiseBuffer.getChannelData(0)
  for (let i = 0; i < noiseLength; i += 1) {
    noiseData[i] = Math.random() * 2 - 1
  }

  const noise = ctx.createBufferSource()
  noise.buffer = noiseBuffer

  const noiseFilter = ctx.createBiquadFilter()
  noiseFilter.type = 'bandpass'
  noiseFilter.frequency.value = 2400
  noiseFilter.Q.value = 1.1

  const noiseGain = ctx.createGain()
  noiseGain.gain.setValueAtTime(0.12, startTime)
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.03)

  noise.connect(noiseFilter)
  noiseFilter.connect(noiseGain)
  noiseGain.connect(envelope)

  voice.start(startTime)
  formant.start(startTime)
  noise.start(startTime)
  voice.stop(endTime + 0.02)
  formant.stop(endTime + 0.02)
  noise.stop(endTime + 0.02)
}

/** 本物の会話ほどではないが、短い「むにゃっ」系の声に近い合成音 */
function playTalkMurmur(ctx: AudioContext) {
  const now = ctx.currentTime
  const pitchJitter = 0.92 + Math.random() * 0.14

  const master = ctx.createGain()
  master.gain.value = 0.11
  master.connect(ctx.destination)

  const syllables: VocalSyllable[] = [
    { offsetMs: 0, durationMs: 78, pitchHz: 165 * pitchJitter, formantHz: 920 },
    { offsetMs: 88, durationMs: 72, pitchHz: 188 * pitchJitter, formantHz: 1080 },
    { offsetMs: 168, durationMs: 84, pitchHz: 152 * pitchJitter, formantHz: 860 },
  ]

  for (const syllable of syllables) {
    scheduleVocalSyllable(ctx, now + syllable.offsetMs / 1000, syllable, master)
  }
}

function playFootstepTap(ctx: AudioContext, pitchScale = 1) {
  const now = ctx.currentTime
  const duration = 0.055
  const pitch = (0.88 + Math.random() * 0.22) * pitchScale
  const volume = 3

  const buffer = getFootstepNoiseBuffer(ctx)

  const noise = ctx.createBufferSource()
  noise.buffer = buffer

  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = (220 + Math.random() * 120) * pitch
  filter.Q.value = 0.8

  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, now)
  gain.gain.linearRampToValueAtTime(0.14 * volume, now + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

  const thump = ctx.createOscillator()
  thump.type = 'sine'
  thump.frequency.setValueAtTime(95 * pitch, now)
  thump.frequency.exponentialRampToValueAtTime(55 * pitch, now + duration)

  const thumpGain = ctx.createGain()
  thumpGain.gain.setValueAtTime(0, now)
  thumpGain.gain.linearRampToValueAtTime(0.1 * volume, now + 0.003)
  thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

  noise.connect(filter)
  filter.connect(gain)
  gain.connect(ctx.destination)
  thump.connect(thumpGain)
  thumpGain.connect(ctx.destination)

  noise.start(now)
  thump.start(now)
  noise.stop(now + duration + 0.01)
  thump.stop(now + duration + 0.01)
}

/** 登山ジャンプ。歩行 footstep を少し高くした「タッ」 */
/** 落ちていく「ひゅ〜」（下がっていく笛） */
function playClimbFall(ctx: AudioContext) {
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(880, now)
  osc.frequency.exponentialRampToValueAtTime(180, now + 1.1)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.09, now + 0.06)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.15)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(now)
  osc.stop(now + 1.2)
}

function playClimbJump(ctx: AudioContext) {
  playFootstepTap(ctx, 1.35)
}

let footstepNoiseBuffer: AudioBuffer | null = null

function getFootstepNoiseBuffer(ctx: AudioContext) {
  const duration = 0.055

  if (footstepNoiseBuffer && footstepNoiseBuffer.sampleRate === ctx.sampleRate) {
    return footstepNoiseBuffer
  }

  const noiseLength = Math.max(1, Math.floor(ctx.sampleRate * duration))
  const buffer = ctx.createBuffer(1, noiseLength, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < noiseLength; i += 1) {
    data[i] = Math.random() * 2 - 1
  }

  footstepNoiseBuffer = buffer
  return buffer
}

function playClearFanfare(ctx: AudioContext) {
  const now = ctx.currentTime
  const notes = [
    { frequency: 523.25, offsetMs: 0, durationMs: 140, gain: 0.07 },
    { frequency: 659.25, offsetMs: 110, durationMs: 140, gain: 0.075 },
    { frequency: 783.99, offsetMs: 220, durationMs: 160, gain: 0.08 },
    { frequency: 1046.5, offsetMs: 340, durationMs: 280, gain: 0.085 },
  ]

  for (const note of notes) {
    scheduleBeep(ctx, {
      frequency: note.frequency,
      durationMs: note.durationMs,
      type: 'triangle',
      gain: note.gain,
      startTime: now + note.offsetMs / 1000,
    })
  }
}

function playTimeUpFail(ctx: AudioContext) {
  const now = ctx.currentTime
  const notes = [
    { frequency: 392.0, offsetMs: 0, durationMs: 200, gain: 0.08 },
    { frequency: 311.13, offsetMs: 160, durationMs: 220, gain: 0.085 },
    { frequency: 261.63, offsetMs: 340, durationMs: 280, gain: 0.09 },
    { frequency: 196.0, offsetMs: 520, durationMs: 420, gain: 0.08 },
  ]

  for (const note of notes) {
    scheduleBeep(ctx, {
      frequency: note.frequency,
      durationMs: note.durationMs,
      type: 'triangle',
      gain: note.gain,
      startTime: now + note.offsetMs / 1000,
    })
  }

  const buzz = ctx.createOscillator()
  buzz.type = 'sawtooth'
  buzz.frequency.setValueAtTime(130, now + 0.45)
  buzz.frequency.exponentialRampToValueAtTime(72, now + 1.15)

  const buzzFilter = ctx.createBiquadFilter()
  buzzFilter.type = 'lowpass'
  buzzFilter.frequency.value = 280

  const buzzGain = ctx.createGain()
  buzzGain.gain.setValueAtTime(0, now + 0.45)
  buzzGain.gain.linearRampToValueAtTime(0.045, now + 0.5)
  buzzGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2)

  buzz.connect(buzzFilter)
  buzzFilter.connect(buzzGain)
  buzzGain.connect(ctx.destination)
  buzz.start(now + 0.45)
  buzz.stop(now + 1.25)
}

function playTimerStart(ctx: AudioContext) {
  const now = ctx.currentTime
  scheduleBeep(ctx, {
    frequency: 523.25,
    durationMs: 55,
    type: 'triangle',
    gain: 0.065,
    startTime: now,
  })
  scheduleBeep(ctx, {
    frequency: 523.25,
    durationMs: 55,
    type: 'triangle',
    gain: 0.065,
    startTime: now + 0.1,
  })
  scheduleBeep(ctx, {
    frequency: 880,
    durationMs: 220,
    type: 'triangle',
    gain: 0.1,
    startTime: now + 0.2,
  })
}

function playTargetFound(ctx: AudioContext) {
  const now = ctx.currentTime
  scheduleBeep(ctx, {
    frequency: 523.25,
    durationMs: 100,
    type: 'sine',
    gain: 0.07,
    startTime: now,
  })
  scheduleBeep(ctx, {
    frequency: 659.25,
    durationMs: 130,
    type: 'sine',
    gain: 0.075,
    startTime: now + 0.07,
  })
  scheduleBeep(ctx, {
    frequency: 783.99,
    durationMs: 160,
    type: 'triangle',
    gain: 0.065,
    startTime: now + 0.14,
  })
}

/**
 * 声の高さを from → to へすべらせる短い鳴き声。
 * vibratoHz を渡すと声をふるわせる（羊のメェ〜）。
 */
function scheduleAnimalVoice(
  ctx: AudioContext,
  options: {
    startTime: number
    durationMs: number
    fromHz: number
    toHz: number
    type: OscillatorType
    gain: number
    lowpassHz: number
    vibratoHz?: number
    vibratoDepth?: number
  },
) {
  const { startTime } = options
  const endTime = startTime + options.durationMs / 1000

  const osc = ctx.createOscillator()
  osc.type = options.type
  osc.frequency.setValueAtTime(options.fromHz, startTime)
  osc.frequency.exponentialRampToValueAtTime(options.toHz, endTime)

  if (options.vibratoHz) {
    const lfo = ctx.createOscillator()
    lfo.frequency.value = options.vibratoHz
    const depth = ctx.createGain()
    depth.gain.value = options.vibratoDepth ?? 12
    lfo.connect(depth)
    depth.connect(osc.frequency)
    lfo.start(startTime)
    lfo.stop(endTime + 0.02)
  }

  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = options.lowpassHz

  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, startTime)
  gain.gain.linearRampToValueAtTime(options.gain, startTime + 0.02)
  gain.gain.setValueAtTime(options.gain, endTime - (endTime - startTime) * 0.35)
  gain.gain.exponentialRampToValueAtTime(0.0001, endTime)

  osc.connect(filter)
  filter.connect(gain)
  gain.connect(ctx.destination)
  osc.start(startTime)
  osc.stop(endTime + 0.02)
}

/** 動物をなでたとき: 種類ごとの鳴き声 → 小さなうれしい音 */
function playAnimalPet(ctx: AudioContext, kind: 'petPig' | 'petCow' | 'petSheep' | 'petMeepet') {
  const now = ctx.currentTime
  let voiceEnd = now
  if (kind === 'petPig') {
    // ブッブッ（短い2回）
    for (const offset of [0, 0.16]) {
      scheduleAnimalVoice(ctx, {
        startTime: now + offset,
        durationMs: 110,
        fromHz: 260,
        toHz: 170,
        type: 'square',
        gain: 0.05,
        lowpassHz: 900,
      })
    }
    voiceEnd = now + 0.28
  } else if (kind === 'petMeepet') {
    // ワンッワンッ（高めの短い 2 回）
    for (const offset of [0, 0.17]) {
      scheduleAnimalVoice(ctx, {
        startTime: now + offset,
        durationMs: 95,
        fromHz: 760,
        toHz: 520,
        type: 'triangle',
        gain: 0.05,
        lowpassHz: 2200,
      })
    }
    voiceEnd = now + 0.27
  } else if (kind === 'petCow') {
    // モ〜（低く長く）
    scheduleAnimalVoice(ctx, {
      startTime: now,
      durationMs: 620,
      fromHz: 150,
      toHz: 118,
      type: 'sawtooth',
      gain: 0.06,
      lowpassHz: 520,
    })
    voiceEnd = now + 0.62
  } else {
    // メェ〜（ふるえる声）
    scheduleAnimalVoice(ctx, {
      startTime: now,
      durationMs: 480,
      fromHz: 470,
      toHz: 430,
      type: 'sawtooth',
      gain: 0.04,
      lowpassHz: 1500,
      vibratoHz: 11,
      vibratoDepth: 22,
    })
    voiceEnd = now + 0.48
  }
  scheduleBeep(ctx, { frequency: 880, durationMs: 90, type: 'triangle', gain: 0.035, startTime: voiceEnd + 0.03 })
  scheduleBeep(ctx, { frequency: 1174.66, durationMs: 140, type: 'triangle', gain: 0.03, startTime: voiceEnd + 0.1 })
}

/** スターライト発進: 低いエンジン唸り → 上昇スイープ */
function playStarlightLaunch(ctx: AudioContext) {
  const now = ctx.currentTime
  scheduleAnimalVoice(ctx, {
    startTime: now,
    durationMs: 1700,
    fromHz: 52,
    toHz: 150,
    type: 'sawtooth',
    gain: 0.075,
    lowpassHz: 520,
  })
  scheduleAnimalVoice(ctx, {
    startTime: now + 0.35,
    durationMs: 1300,
    fromHz: 240,
    toHz: 720,
    type: 'triangle',
    gain: 0.022,
    lowpassHz: 2400,
  })
}

/** スターライト係留: クランプが噛む 2 打 → 到着チャイム */
function playStarlightDock(ctx: AudioContext) {
  const now = ctx.currentTime
  for (const offset of [0, 0.16]) {
    scheduleAnimalVoice(ctx, {
      startTime: now + offset,
      durationMs: 130,
      fromHz: 150,
      toHz: 80,
      type: 'sine',
      gain: 0.1,
      lowpassHz: 900,
    })
  }
  scheduleBeep(ctx, { frequency: 783.99, durationMs: 160, type: 'triangle', gain: 0.04, startTime: now + 0.42 })
  scheduleBeep(ctx, { frequency: 1174.66, durationMs: 260, type: 'triangle', gain: 0.035, startTime: now + 0.56 })
}

export function playSfx(kind: SfxKind) {
  const ctx = getAudioContext()
  if (!ctx) return
  if (ctx.state !== 'running') return

  if (playTreatSfx(ctx, kind)) return

  if (kind === 'starlightLaunch') {
    playStarlightLaunch(ctx)
    return
  }

  if (kind === 'starlightDock') {
    playStarlightDock(ctx)
    return
  }

  if (kind === 'uiClick') {
    scheduleBeep(ctx, { frequency: 620, durationMs: 28, type: 'triangle', gain: 0.05 })
    return
  }

  if (kind === 'uiConfirm') {
    scheduleBeep(ctx, { frequency: 520, durationMs: 30, type: 'triangle', gain: 0.055 })
    scheduleBeep(ctx, { frequency: 780, durationMs: 26, type: 'triangle', gain: 0.04 })
    return
  }

  if (kind === 'popcornGet') {
    // ポンポンと弾ける音 → 明るい上昇 2 音
    const now = ctx.currentTime
    for (const [offset, freq] of [
      [0, 1180],
      [0.045, 1420],
      [0.08, 1260],
    ] as const) {
      scheduleBeep(ctx, { frequency: freq, durationMs: 22, type: 'square', gain: 0.025, startTime: now + offset })
    }
    scheduleBeep(ctx, { frequency: 659.25, durationMs: 90, type: 'triangle', gain: 0.06, startTime: now + 0.13 })
    scheduleBeep(ctx, { frequency: 987.77, durationMs: 140, type: 'triangle', gain: 0.055, startTime: now + 0.2 })
    return
  }

  if (kind === 'petPig' || kind === 'petCow' || kind === 'petSheep' || kind === 'petMeepet') {
    playAnimalPet(ctx, kind)
    return
  }

  if (kind === 'popcornToss') {
    // ゴミ箱へ落ちる低めのコトン
    const now = ctx.currentTime
    scheduleBeep(ctx, { frequency: 330, durationMs: 50, type: 'triangle', gain: 0.07, startTime: now })
    scheduleBeep(ctx, { frequency: 196, durationMs: 110, type: 'sine', gain: 0.08, startTime: now + 0.06 })
    return
  }

  if (kind === 'clear') {
    playClearFanfare(ctx)
    return
  }

  if (kind === 'footstep') {
    playFootstepTap(ctx)
    return
  }

  if (kind === 'climbFall') {
    playClimbFall(ctx)
    return
  }

  if (kind === 'climbJump') {
    playClimbJump(ctx)
    return
  }

  if (kind === 'timeUp') {
    playTimeUpFail(ctx)
    return
  }

  if (kind === 'targetFound') {
    playTargetFound(ctx)
    return
  }

  if (kind === 'timerStart') {
    playTimerStart(ctx)
    return
  }

  if (kind === 'shootGalleryFire') {
    playShootGalleryFire(ctx)
    return
  }

  if (kind === 'shootGalleryHit') {
    playShootGalleryHit(ctx)
    return
  }

  if (kind === 'shootGalleryHitGold') {
    playShootGalleryHitGold(ctx)
    return
  }

  if (kind === 'shootGalleryHitRed') {
    playShootGalleryHitRed(ctx)
    return
  }

  if (kind === 'unlock') {
    playUnlockFanfare(ctx)
    return
  }

  playTalkMurmur(ctx)
}

/** 遊園地の射的らしい軽い銃声 */
function playShootGalleryFire(ctx: AudioContext) {
  const now = ctx.currentTime
  scheduleBeep(ctx, {
    frequency: 420,
    durationMs: 35,
    type: 'square',
    gain: 0.04,
    startTime: now,
  })
  scheduleBeep(ctx, {
    frequency: 180,
    durationMs: 55,
    type: 'triangle',
    gain: 0.05,
    startTime: now,
  })
  const noiseLength = Math.max(1, Math.floor(ctx.sampleRate * 0.04))
  const buffer = ctx.createBuffer(1, noiseLength, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < noiseLength; i += 1) data[i] = Math.random() * 2 - 1
  const noise = ctx.createBufferSource()
  noise.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = 1800
  filter.Q.value = 0.8
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.07, now)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05)
  noise.connect(filter)
  filter.connect(gain)
  gain.connect(ctx.destination)
  noise.start(now)
  noise.stop(now + 0.06)
}

function playShootGalleryHit(ctx: AudioContext) {
  const now = ctx.currentTime
  scheduleBeep(ctx, { frequency: 660, durationMs: 55, type: 'triangle', gain: 0.06, startTime: now })
  scheduleBeep(ctx, { frequency: 880, durationMs: 70, type: 'sine', gain: 0.05, startTime: now + 0.04 })
}

function playShootGalleryHitGold(ctx: AudioContext) {
  const now = ctx.currentTime
  const notes = [523.25, 659.25, 783.99, 1046.5]
  notes.forEach((frequency, index) => {
    scheduleBeep(ctx, {
      frequency,
      durationMs: 90,
      type: 'triangle',
      gain: 0.07,
      startTime: now + index * 0.05,
    })
  })
}

function playShootGalleryHitRed(ctx: AudioContext) {
  const now = ctx.currentTime
  scheduleBeep(ctx, { frequency: 220, durationMs: 120, type: 'sawtooth', gain: 0.05, startTime: now })
  scheduleBeep(ctx, { frequency: 160, durationMs: 180, type: 'triangle', gain: 0.06, startTime: now + 0.08 })
}

function playUnlockFanfare(ctx: AudioContext) {
  const now = ctx.currentTime
  const notes = [
    { frequency: 392.0, offsetMs: 0, durationMs: 120, gain: 0.06 },
    { frequency: 523.25, offsetMs: 90, durationMs: 130, gain: 0.065 },
    { frequency: 659.25, offsetMs: 180, durationMs: 150, gain: 0.07 },
    { frequency: 783.99, offsetMs: 280, durationMs: 180, gain: 0.075 },
    { frequency: 987.77, offsetMs: 400, durationMs: 320, gain: 0.08 },
  ]

  for (const note of notes) {
    scheduleBeep(ctx, {
      frequency: note.frequency,
      durationMs: note.durationMs,
      type: 'triangle',
      gain: note.gain,
      startTime: now + note.offsetMs / 1000,
    })
  }
}

/** 短いノイズの塊（缶が落ちる・当たる音の芯） */
function scheduleNoiseHit(
  ctx: AudioContext,
  start: number,
  options: { duration: number; gain: number; filter: BiquadFilterType; frequency: number; q?: number },
) {
  const length = Math.max(1, Math.floor(ctx.sampleRate * options.duration))
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 2
  const src = ctx.createBufferSource()
  src.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = options.filter
  filter.frequency.value = options.frequency
  filter.Q.value = options.q ?? 0.8
  const gain = ctx.createGain()
  gain.gain.value = options.gain
  src.connect(filter)
  filter.connect(gain)
  gain.connect(ctx.destination)
  src.start(start)
}

/** なめらかに音程が動く単音 */
function scheduleSweep(
  ctx: AudioContext,
  start: number,
  options: { from: number; to: number; duration: number; gain: number; type: OscillatorType },
) {
  const osc = ctx.createOscillator()
  osc.type = options.type
  osc.frequency.setValueAtTime(options.from, start)
  osc.frequency.exponentialRampToValueAtTime(options.to, start + options.duration)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(options.gain, start + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + options.duration)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(start)
  osc.stop(start + options.duration + 0.02)
}

/** 自販機・缶・風船の音。扱ったら true */
function playTreatSfx(ctx: AudioContext, kind: SfxKind): boolean {
  const now = ctx.currentTime
  if (kind === 'vendingDrop') {
    // ボタンのピッ → 缶が転がり落ちる → 取り出し口でガコン
    scheduleBeep(ctx, { frequency: 1320, durationMs: 60, type: 'square', gain: 0.025, startTime: now })
    scheduleNoiseHit(ctx, now + 0.12, { duration: 0.18, gain: 0.08, filter: 'bandpass', frequency: 900, q: 1.4 })
    scheduleNoiseHit(ctx, now + 0.32, { duration: 0.22, gain: 0.22, filter: 'lowpass', frequency: 420 })
    scheduleSweep(ctx, now + 0.32, { from: 160, to: 70, duration: 0.22, gain: 0.16, type: 'sine' })
    scheduleBeep(ctx, { frequency: 2100, durationMs: 120, type: 'triangle', gain: 0.018, startTime: now + 0.34 })
    return true
  }
  if (kind === 'canRecycle') {
    scheduleNoiseHit(ctx, now, { duration: 0.08, gain: 0.07, filter: 'highpass', frequency: 2400 })
    scheduleBeep(ctx, { frequency: 2600, durationMs: 160, type: 'sine', gain: 0.035, startTime: now })
    scheduleBeep(ctx, { frequency: 3400, durationMs: 120, type: 'sine', gain: 0.025, startTime: now + 0.09 })
    scheduleNoiseHit(ctx, now + 0.16, { duration: 0.12, gain: 0.08, filter: 'bandpass', frequency: 1800, q: 2 })
    return true
  }
  if (kind === 'balloonGet') {
    // ゴムのキュッ → ポン
    scheduleSweep(ctx, now, { from: 700, to: 1400, duration: 0.12, gain: 0.04, type: 'sawtooth' })
    scheduleSweep(ctx, now + 0.13, { from: 900, to: 420, duration: 0.09, gain: 0.08, type: 'sine' })
    return true
  }
  if (kind === 'balloonRelease') {
    scheduleSweep(ctx, now, { from: 520, to: 1250, duration: 0.7, gain: 0.05, type: 'sine' })
    scheduleSweep(ctx, now + 0.12, { from: 780, to: 1660, duration: 0.6, gain: 0.025, type: 'triangle' })
    return true
  }
  // 釣り: 竿の風切り音・浮きの着水・水しぶき
  if (kind === 'castWhoosh') {
    scheduleNoiseHit(ctx, now, { duration: 0.22, gain: 0.09, filter: 'bandpass', frequency: 1500, q: 1.2 })
    return true
  }
  if (kind === 'waterPlop') {
    scheduleSweep(ctx, now, { from: 520, to: 190, duration: 0.11, gain: 0.07, type: 'sine' })
    scheduleNoiseHit(ctx, now, { duration: 0.14, gain: 0.05, filter: 'lowpass', frequency: 1500 })
    return true
  }
  if (kind === 'waterSplash' || kind === 'waterSplashBig') {
    const big = kind === 'waterSplashBig'
    scheduleNoiseHit(ctx, now, { duration: big ? 0.6 : 0.3, gain: big ? 0.17 : 0.1, filter: 'lowpass', frequency: big ? 1300 : 2200 })
    scheduleNoiseHit(ctx, now + 0.05, { duration: big ? 0.45 : 0.2, gain: 0.045, filter: 'highpass', frequency: 3200 })
    if (big) scheduleSweep(ctx, now, { from: 170, to: 60, duration: 0.28, gain: 0.11, type: 'sine' })
    return true
  }
  return false
}
