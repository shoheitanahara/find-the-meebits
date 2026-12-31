import { getLocale, type Locale } from './locale'

type UiMessages = {
  title: string
  museumHunt: string
  afterHours: string
  museum: string
  station: string
  club: string
  gameMode: string
  challenge: string
  enjoy: string
  challengeDesc: (stages: number) => string
  enjoyDesc: string
  target: string
  targets: string
  random: string
  startVenue: (venue: string) => string
  backToMuseum: string
  enterAfterHours: string
  meebitsInVenue: (count: number, venue: string) => string
  you: string
  youHash: (n: number) => string
  move: string
  inspect: string
  next: string
  autoRun: string
  escClose: string
  pressEInspect: string
  pressEReadAbout: string
  inspectAction: string
  viewAction: string
  readAboutAction: string
  pressETossPopcorn: string
  pressETreat: { vending: string; recycle: string; balloon: string }
  treatAction: { vending: string; recycle: string; balloon: string }
  tossPopcornAction: string
  pressEPetAnimal: Record<'pig' | 'cow' | 'sheep' | 'meepet', string>
  petAction: string
  retry: string
  retryStage: string
  titleBtn: string
  tips: string
  beforeStart: string
  tipsMuseumLead: string
  tipsStationLead: string
  tipsClubLead: string
  tipsControls: string
  tipsControlsTouch: string
  gotIt: string
  preparingStage: string
  nearbyMeebits: (ready: number, total: number, meters: number) => string
  preloading: (ready: number, total: number, meters: number) => string
  timerStarts: string
  noTimerReady: string
  loading: string
  loadingMuseum: string
  loadingStation: string
  loadingClub: string
  loadingAvatar: string
  startingSoon: string
  timeLeft: string
  timeUp: string
  clearTime: string
  timeLimit: string
  stage: string
  stageN: (n: number) => string
  semifinal: string
  final: string
  grandFinal: string
  lastCall: string
  afterHoursN: (n: number) => string
  findTargetsAmong: (targets: number, npcs: number) => string
  findAllTargetsAmong: (targets: number, npcs: number) => string
  findOneTarget: (npcs: number) => string
  findTraitAmong: (count: number, traitValue: string, npcs: number) => string
  findTraitLabel: (count: number, traitValue: string) => string
  foundProgress: (found: number, total: number) => string
  traitHunt: string
  traitHuntPrototype: string
  traitIgnoreColor: string
  traitCompareMatch: string
  traitCompareMiss: (wanted: string) => string
  progressionMuseum: (first: number, last: number, challenge: number) => string
  progressionClub: (counts: string, max: number) => string
  progressionTraitHunt: string
  answer: string
  answerReveal: string
  followGoldGlow: string
  timeUpAnswerReveal: string
  timeUpMobileHint: string
  remainingTargets: string
  correctAvatar: string
  andGlowsGold: string
  sentenceEnd: string
  joinList: (items: string[]) => string
  findTheGlow: string
  youAreHere: string
  stageClear: string
  fullConquest: string
  afterHoursClear: string
  youFoundIt: string
  conqueredMuseum: string
  conqueredStation: string
  ownedNight: string
  finalTarget: string
  finalTargetHash: (n: number) => string
  complete: string
  nextStageLabel: string
  nextColon: (label: string, desc: string) => string
  nextStageNpcs: (n: number) => string
  conqueredMuseumBody: (n: number) => string
  conqueredStationBody: (n: number) => string
  conqueredClubBody: (n: number) => string
  newVenue: string
  afterHoursUnlocked: string
  returnTitleForAfterHours: string
  backToTitle: string
  nextStage: string
  clickToContinue: string
  tapToContinue: string
  unlockBody: string
  close: string
  done: string
  nextLine: string
  hint: string
  yourAvatar: string
  useThisAvatar: string
  loadErrorTitle: string
  loadErrorBody: string
  tipRedTitle: string
  tipRedMuseum: string
  tipRedClub: string
  tipNpcTitle: string
  tipNpcMuseum: string
  tipNpcStation: string
  tipNpcClubTitle: string
  tipNpcClub: string
  tipTargetTitle: string
  tipTargetMuseum: string
  tipTargetStation: string
  tipTargetClub: string
  langEn: string
  langJa: string
  meebitsCount: (n: number) => string
  stageWithMeebits: (stage: string, n: number) => string
  storyBrand: string
  storyGameTitle: string
  storyAbout: string
  storySetting: string
  storyMission: string
  storyPlay: string
  storyWish: string
  storyCta: string
  storySkip: string
}

const en: UiMessages = {
  title: 'Find the Meebit',
  museumHunt: 'Meebits Museum Hunt',
  afterHours: 'After Hours',
  museum: 'Museum',
  station: 'Space Station',
  club: 'Club',
  gameMode: 'Game Mode',
  challenge: 'Challenge',
  enjoy: 'Enjoy',
  challengeDesc: (stages) => `3 min/stage. Clear all ${stages}.`,
  enjoyDesc: 'No timer. Find at your pace.',
  target: 'Target',
  targets: 'Targets',
  random: 'Random',
  startVenue: (venue) => `Start ${venue}`,
  backToMuseum: 'Back to Museum',
  enterAfterHours: 'Enter After Hours',
  meebitsInVenue: (count, venue) => `${count} Meebits in the ${venue}`,
  you: 'You',
  youHash: (n) => `You #${n}`,
  move: 'WASD: Move',
  inspect: 'E: Talk',
  next: 'Enter: Next',
  autoRun: 'Auto Run: On',
  escClose: 'Esc: Close',
  pressEInspect: 'Press E to talk',
  pressEReadAbout: 'Press E to read',
  inspectAction: 'Talk',
  viewAction: 'View',
  readAboutAction: 'Read',
  pressETossPopcorn: 'Press E to throw it away',
  pressETreat: { vending: 'Press E to get a drink', recycle: 'Press E to recycle the can', balloon: 'Press E to take a balloon' },
  treatAction: { vending: 'Get', recycle: 'Recycle', balloon: 'Balloon' },
  tossPopcornAction: 'Toss',
  pressEPetAnimal: {
    pig: 'Press E to pet the pig',
    cow: 'Press E to pet the cow',
    sheep: 'Press E to pet the sheep',
    meepet: 'Press E to pet the Meepet',
  },
  petAction: 'Pet',
  retry: 'Retry',
  retryStage: 'Retry Stage',
  titleBtn: 'Title',
  tips: 'Tips',
  beforeStart: 'Before you start',
  tipsMuseumLead: 'A few things that help in the museum.',
  tipsStationLead: 'A few things that help aboard the station.',
  tipsClubLead: 'A few things that help in After Hours.',
  tipsControls: 'Press E to talk to a nearby Meebit',
  tipsControlsTouch: 'Tap Talk when you are near a Meebit',
  gotIt: 'Got it',
  preparingStage: 'Preparing Stage',
  nearbyMeebits: (ready, total, meters) => `Nearby: ${ready}/${total} (within ${meters}m)`,
  preloading: (ready, total, meters) => `Preload: ${ready}/${total} (within ${meters}m)`,
  timerStarts: 'Timer starts when nearby avatars are ready.',
  noTimerReady: 'No timer — start when nearby avatars are ready.',
  loading: 'Loading',
  loadingMuseum: 'Loading the museum',
  loadingStation: 'Loading the station',
  loadingClub: 'Loading the club',
  loadingAvatar: 'Loading your Meebit...',
  startingSoon: 'Starting Soon',
  timeLeft: 'Time Left',
  timeUp: 'Time Up',
  clearTime: 'Clear Time',
  timeLimit: 'Time Limit',
  stage: 'Stage',
  stageN: (n) => `Stage ${n}`,
  semifinal: 'Semifinal',
  final: 'Final',
  grandFinal: 'Grand Final',
  lastCall: 'Last Call',
  afterHoursN: (n) => `After Hours ${n}`,
  findTargetsAmong: (targets, npcs) => `Find ${targets} among ${npcs} Meebits`,
  findAllTargetsAmong: (targets, npcs) => `Find all ${targets} among ${npcs} Meebits`,
  findOneTarget: (npcs) => `${npcs} Meebits · find 1`,
  findTraitAmong: (count, traitValue, npcs) =>
    `Find ${count} with ${traitValue} among ${npcs} Meebits`,
  findTraitLabel: (count, traitValue) => `Find ${count} · ${traitValue}`,
  foundProgress: (found, total) => `${found} / ${total} found`,
  traitHunt: 'Trait Hunt',
  traitHuntPrototype: 'Trait Hunt',
  traitIgnoreColor: 'Color & pattern do not matter.',
  traitCompareMatch: 'Match — this is one!',
  traitCompareMiss: (wanted) => `Looking for ${wanted}`,
  progressionMuseum: (first, last, challenge) =>
    `${first}–${last} ×5, then Semi(2)/Final(3)/Grand(5) at ${challenge}`,
  progressionClub: (counts, max) =>
    `${counts} (2 targets), then ${max}×3, Last Call×5`,
  progressionTraitHunt: '3 random trait stages',
  answer: 'Answer',
  answerReveal: 'Answer reveal',
  followGoldGlow: 'Follow the gold glow.',
  timeUpAnswerReveal: 'Time Up · Answer',
  timeUpMobileHint: 'glow gold. Go find them.',
  remainingTargets: 'Still looking for',
  correctAvatar: 'Answer is',
  andGlowsGold: 'Gold glow marks them. WASD to move.',
  sentenceEnd: '.',
  joinList: (items) => {
    if (items.length <= 1) return items[0] ?? ''
    if (items.length === 2) return `${items[0]} and ${items[1]}`
    return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`
  },
  findTheGlow: 'Find the glow',
  youAreHere: 'You are here',
  stageClear: 'Stage Clear',
  fullConquest: 'Full Conquest',
  afterHoursClear: 'After Hours Clear',
  youFoundIt: 'You found it.',
  conqueredMuseum: 'You conquered the museum.',
  conqueredStation: 'You conquered the Space Station.',
  ownedNight: 'You owned the night.',
  finalTarget: 'Final Target',
  finalTargetHash: (n) => `Final #${n}`,
  complete: 'Complete',
  nextStageLabel: 'Next Stage',
  nextColon: (label, desc) => `Next: ${label} — ${desc}`,
  nextStageNpcs: (n) => `Next: ${n} Meebits.`,
  conqueredMuseumBody: (n) => `Cleared Semi, Final, Grand Final at ${n} Meebits.`,
  conqueredStationBody: (n) => `Cleared all 3 trait stages, the last one among ${n} Meebits.`,
  conqueredClubBody: (n) => `Cleared all 5 After Hours stages. Last Call at ${n}.`,
  newVenue: 'New Venue',
  afterHoursUnlocked: 'After Hours Unlocked!',
  returnTitleForAfterHours: 'Back to title to enter After Hours.',
  backToTitle: 'Back to Title',
  nextStage: 'Next Stage',
  clickToContinue: 'Click to continue',
  tapToContinue: 'Tap to continue',
  unlockBody: 'Museum clear. Hunt under the club lights.',
  close: 'Close',
  done: 'Done',
  nextLine: 'Next',
  hint: 'Hint',
  yourAvatar: 'Your Avatar',
  useThisAvatar: 'Use This Avatar',
  loadErrorTitle: 'Could not load this Meebit.',
  loadErrorBody: 'Using placeholder. Check VRM path or network.',
  tipRedTitle: 'Red marker',
  tipRedMuseum: 'Walk up to a Meebit. A red dot above them means you can talk.',
  tipRedClub: 'Walk up to a Meebit on the floor. A red dot above them means you can talk.',
  tipNpcTitle: 'Friendly NPCs',
  tipNpcMuseum: 'Everyone in the museum is on your team. Chat often — someone may surprise you with a hint.',
  tipNpcStation: 'Everyone aboard is on your team. Chat often — someone may surprise you with a hint. Floor colors tell you which room you are in.',
  tipNpcClubTitle: 'Club crowd',
  tipNpcClub:
    'Everyone in After Hours is fair game to chat with. Learn the floor by color: the dance floor, the Red and Blue Lounges, and the bars in the back.',
  tipTargetTitle: 'Find your target',
  tipTargetStation: 'Check the trait shown in the corner and talk to a Meebit that has it. Wrong one? Keep searching.',
  tipTargetMuseum: 'Match the target shown in the corner. Wrong Meebit? Keep searching and keep talking.',
  tipTargetClub: 'Match the target in the corner. Wrong face? Keep moving through the lights and keep talking.',
  langEn: 'EN',
  langJa: '日本語',
  meebitsCount: (n) => `${n} Meebits`,
  stageWithMeebits: (stage, n) => `${stage} / ${n} Meebits`,
  storyBrand: 'Meebits',
  storyGameTitle: 'Find the Meebit',
  storyAbout:
    'Meebits are a collection of 20,000 generative voxel avatars — digital sculptures built for a three-dimensional internet.',
  storySetting: 'Tonight, a crowd of them fills the museum.',
  storyMission: 'Somewhere in that crowd is your target. Just one.',
  storyPlay: 'Talk to strangers. Chase the hints. Find them before time runs out.',
  storyWish: 'Hope you find a favorite of your own among the 20,000.',
  storyCta: 'Continue',
  storySkip: 'Skip',
}

const ja: UiMessages = {
  title: 'Find the Meebit',
  museumHunt: 'Meebits Museum Hunt',
  afterHours: 'After Hours',
  museum: 'Museum',
  station: '宇宙ステーション',
  club: 'Club',
  gameMode: 'モード',
  challenge: 'チャレンジ',
  enjoy: 'のんびり',
  challengeDesc: (stages) => `1ステージ3分。全${stages}ステージのクリアを目指す。`,
  enjoyDesc: '時間制限なし。好きなペースでターゲットを探せる。',
  target: 'ターゲット',
  targets: 'ターゲット',
  random: 'ランダム',
  startVenue: (venue) => `${venue}を開始`,
  backToMuseum: 'Museumへ戻る',
  enterAfterHours: 'After Hoursへ',
  meebitsInVenue: (count, venue) => `${venue}に${count}体`,
  you: 'あなた',
  youHash: (n) => `あなた #${n}`,
  move: 'WASD: 移動',
  inspect: 'E: 話す',
  next: 'Enter: 次へ',
  autoRun: '自動ダッシュ: ON',
  escClose: 'Esc: 閉じる',
  pressEInspect: 'Eで話す',
  pressEReadAbout: 'Eで記事を読む',
  inspectAction: '話す',
  viewAction: '見る',
  readAboutAction: '読む',
  pressETossPopcorn: 'Eでゴミ箱に捨てる',
  pressETreat: { vending: 'Eでドリンクをもらう', recycle: 'Eで缶をリサイクル', balloon: 'Eで風船をもらう' },
  treatAction: { vending: 'もらう', recycle: 'リサイクル', balloon: '風船' },
  tossPopcornAction: '捨てる',
  pressEPetAnimal: {
    pig: 'Eでブタをなでる',
    cow: 'Eでウシをなでる',
    sheep: 'Eでヒツジをなでる',
    meepet: 'EでMeepetをなでる',
  },
  petAction: 'なでる',
  retry: 'リトライ',
  retryStage: 'リトライ',
  titleBtn: 'タイトル',
  tips: 'ヒント',
  beforeStart: 'はじめる前に',
  tipsMuseumLead: 'ターゲットを見つけるための基本操作とヒントです。',
  tipsStationLead: 'ターゲットを見つけるための基本操作とヒントです。',
  tipsClubLead: 'After Hoursでターゲットを見つけるためのヒントです。',
  tipsControls: '近くのMeebitにEキーで話しかけます。',
  tipsControlsTouch: '近くのMeebitに「話す」をタップして話しかけます。',
  gotIt: 'わかった',
  preparingStage: '準備中',
  nearbyMeebits: (ready, total, meters) => `近く: ${ready}/${total}（${meters}m以内）`,
  preloading: (ready, total, meters) => `読込: ${ready}/${total}（${meters}m以内）`,
  timerStarts: '近くにいるアバターの準備が完了すると、タイマーが始まります。',
  noTimerReady: '近くにいるアバターの準備が完了すると、探索を始められます。時間制限はありません。',
  loading: '読込中',
  loadingMuseum: 'Museumを準備中',
  loadingStation: '宇宙ステーションを準備中',
  loadingClub: 'Clubを準備中',
  loadingAvatar: 'あなたのMeebitを読込中…',
  startingSoon: 'まもなく',
  timeLeft: '残り時間',
  timeUp: 'タイムアップ',
  clearTime: 'クリアタイム',
  timeLimit: '制限時間',
  stage: 'ステージ',
  stageN: (n) => `ステージ ${n}`,
  semifinal: 'セミファイナル',
  final: 'ファイナル',
  grandFinal: 'グランドファイナル',
  lastCall: 'ラストコール',
  afterHoursN: (n) => `After Hours ${n}`,
  findTargetsAmong: (targets, npcs) => `${npcs}体のMeebitからターゲットを${targets}体見つけよう`,
  findAllTargetsAmong: (targets, npcs) => `${npcs}体のMeebitからターゲット${targets}体すべてを見つけよう`,
  findOneTarget: (npcs) => `${npcs}体のMeebitからターゲットを1体見つけよう`,
  findTraitAmong: (count, traitValue, npcs) =>
    `${npcs}体の中から「${traitValue}」のMeebitを${count}体見つけよう`,
  findTraitLabel: (count, traitValue) => `${traitValue} を ${count}体`,
  foundProgress: (found, total) => `${found} / ${total} 発見`,
  traitHunt: 'トレイトハント',
  traitHuntPrototype: 'トレイトハント',
  traitIgnoreColor: '色や模様は関係ありません。',
  traitCompareMatch: '一致 — これだ！',
  traitCompareMiss: (wanted) => `探しているのは ${wanted}`,
  progressionMuseum: (first, last, challenge) =>
    `ステージ1〜5は${first}〜${last}体から1体を探します。その後は${challenge}体の中から、セミファイナルで2体・ファイナルで3体・グランドファイナルで5体を探します`,
  progressionClub: (counts, max) =>
    `ステージ1〜3では${counts}体の中から2体、ステージ4では${max}体の中から3体、最後のラストコールでは5体を探します`,
  progressionTraitHunt: 'ランダムなトレイトで3ステージ',
  answer: '正解',
  answerReveal: '答え合わせ',
  followGoldGlow: '金色の光が目印だよ。',
  timeUpAnswerReveal: 'タイムアップ・答え合わせ',
  timeUpMobileHint: 'が金色に光っているよ。会場で探してみよう。',
  remainingTargets: 'まだ見つかっていないのは',
  correctAvatar: '正解は',
  andGlowsGold: '金色に光っているよ。WASDで移動して探そう。',
  sentenceEnd: '。',
  joinList: (items) => {
    if (items.length <= 1) return items[0] ?? ''
    if (items.length === 2) return `${items[0]} と ${items[1]}`
    return `${items.slice(0, -1).join('、')} と ${items[items.length - 1]}`
  },
  findTheGlow: '光を探そう',
  youAreHere: 'いまここ',
  stageClear: 'ステージクリア',
  fullConquest: '全制覇',
  afterHoursClear: 'After Hours クリア',
  youFoundIt: '見つけた！',
  conqueredMuseum: 'Museumを制覇した。',
  conqueredStation: 'ステーションを制覇した。',
  ownedNight: '夜を制した。',
  finalTarget: '最終ターゲット',
  finalTargetHash: (n) => `最終 #${n}`,
  complete: '完了',
  nextStageLabel: '次のステージ',
  nextColon: (label, desc) => `次: ${label} — ${desc}`,
  nextStageNpcs: (n) => `次: ${n}体。`,
  conqueredMuseumBody: (n) => `セミファイナル、ファイナル、グランドファイナル（${n}体）をクリア。`,
  conqueredStationBody: (n) => `全3ステージをクリア。最後は${n}体の中から見つけた。`,
  conqueredClubBody: (n) => `After Hours全5クリア。ラストコール ${n}体。`,
  newVenue: '新会場',
  afterHoursUnlocked: 'After Hours 解放！',
  returnTitleForAfterHours: 'タイトルからAfter Hoursへ。',
  backToTitle: 'タイトルへ',
  nextStage: '次へ',
  clickToContinue: 'クリックで続く',
  tapToContinue: 'タップで続く',
  unlockBody: 'Museum制覇。クラブで探そう。',
  close: '閉じる',
  done: '完了',
  nextLine: '次へ',
  hint: 'ヒント',
  yourAvatar: '使用中',
  useThisAvatar: 'このアバターを使う',
  loadErrorTitle: 'Meebitを読めませんでした。',
  loadErrorBody: '仮アバター表示中。VRMや通信を確認。',
  tipRedTitle: '赤いマーカー',
  tipRedMuseum: 'Meebitに近づくと、頭上に赤い点が表示されます。赤い点が出ている相手には話しかけられます。',
  tipRedClub: 'フロアにいるMeebitへ近づくと、頭上に赤い点が表示されます。赤い点が出ている相手には話しかけられます。',
  tipNpcTitle: 'Meebitと会話する',
  tipNpcMuseum: 'Meebitには積極的に話しかけてみましょう。ターゲットの居場所についてヒントをくれることがあります。',
  tipNpcStation: 'Meebitには積極的に話しかけてみましょう。ターゲットの居場所についてヒントをくれることがあります。いまいる部屋は床の色で分かります。',
  tipNpcClubTitle: 'クラブのMeebitと会話する',
  tipNpcClub: 'クラブのMeebitは、ターゲットの居場所を知っているかもしれません。ダンスフロア、赤と青のラウンジ、奥のバーと、床の色で場所を見分けましょう。',
  tipTargetTitle: 'ターゲットを探す',
  tipTargetStation: '画面右上に表示される特徴を確認して、同じ特徴を持つMeebitを見つけて話しかけてください。',
  tipTargetMuseum: '画面右上に表示されるターゲット画像とMeebit番号を見比べて、同じアバターを見つけてください。',
  tipTargetClub: '画面右上に表示されるターゲット画像とMeebit番号を見比べて、同じアバターを見つけてください。',
  langEn: 'EN',
  langJa: '日本語',
  meebitsCount: (n) => `${n} Meebits`,
  stageWithMeebits: (stage, n) => `${stage} / ${n} Meebits`,
  storyBrand: 'Meebits',
  storyGameTitle: 'Find the Meebit',
  storyAbout:
    'Meebitsは、アルゴリズムで生まれた20,000体のボクセルアバター。デジタル時代のための、動く彫刻のコレクションです。',
  storySetting: '今夜、美術館には大勢のMeebitsが溢れています。',
  storyMission: 'その中のターゲットは、ただ一人。',
  storyPlay: '話しかけて、ヒントを集めて、走り回って見つけよう。',
  storyWish: '20,000体の中から、あなたのお気に入りが見つかるといいね。',
  storyCta: 'つづける',
  storySkip: 'スキップ',
}

const catalogs: Record<Locale, UiMessages> = { en, ja }

export function ui(): UiMessages {
  return catalogs[getLocale()]
}

export type { UiMessages }
