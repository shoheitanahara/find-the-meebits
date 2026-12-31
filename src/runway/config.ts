/** Meebits Runway 会場の寸法・演出タイミング。白黒基調の暗室。 */

export const RUNWAY = {
  /** 室内の歩行可能半サイズ（壁側席で視点を回してもカメラが壁に食い込まない幅） */
  roomHalfX: 13.0,
  roomMinZ: -13.5,
  /** 手前（入口側）を広げて観客スペースを確保 */
  roomMaxZ: 16.5,
  wallHeight: 6.2,
  ceilingY: 6.0,
  /** 手前壁の入口半幅 */
  entranceHalf: 4.2,

  /** 入口付近にスポーン（ランウェイ方向を向く） */
  playerStart: { x: 0, z: 12.8, rotationY: Math.PI },
  moveSpeed: 7,
  playerRadius: 0.42,
  /**
   * プレイヤー group Y（+Y = 上）。
   * VRMLoader 内蔵 +0.06 との合成で見た目調整。Runway では +0.05 前後。
   */
  playerGroundY: -0.05,
  /** ベンチ group Y（負 = 下） */
  benchGroundY: 0.04,
  /** 台座を床方向へ延長（正 = 下へ埋める） */
  benchLegEmbed: 0.09,
  /** 着席 VRM group Y（benchGroundY に合わせて調整） */
  audienceSeatY: -0.06,
  /** 背もたれなしの長椅子。座面 2 枚＋奥まった台座（local X=長辺） */
  benchShape: {
    cushion: { length: 1.19, height: 0.14, depth: 0.7, gap: 0.02, topY: 0.48, radius: 0.035 },
    /** overlap は座面へ食い込ませる量（面を重ねないため） */
    base: { length: 2.1, depth: 0.4, overlap: 0.02 },
  },
  /** ベンチ当たり判定（RunwayRoom の box 2.4×0.7、local X=長辺 / local Z=奥行） */
  benchCollision: {
    /** 列の端（前後に隣ベンチがない側） */
    halfLengthOuter: 1.15,
    /** 前後の隣ベンチとの間（local X の列間側） */
    halfLengthGap: 0.72,
    /** 座席側の半奥行（local +Z＝ランウェイ列 / 壁列では local -Z） */
    halfDepthSeat: 0.3,
    /** 2列間の通路側（local -Z＝ランウェイ列 / 壁列では local +Z） */
    halfDepthAisle: 0.18,
    /** 背中側（local -Z）へ中心をずらす量 */
    backShift: 0.28,
    /** 同列ベンチの z 間隔（config.benches の並び） */
    rowSpacing: 4.0,
  },

  /** ランウェイ（中央・奥→手前）。先端は観客エリアの手前で止める */
  runwayHalfWidth: 1.15,
  runwayStartZ: -10.2,
  runwayEndZ: 2.8,
  runwayY: 0.12,
  pauseZ: 1.6,
  modelWalkSpeed: 1.55,
  pauseSeconds: 2.8,

  /** プレイヤーがパークへ戻る出口（入口すぐ手前） */
  playerExit: {
    x: 0,
    z: 14.6,
    halfX: 1.8,
    halfZ: 1.1,
  },

  /** より水平寄りの三人称視点（デフォルトはプレイヤー後方 +Z） */
  cameraFollow: { x: 0, y: 2.85, z: 5.6 },
  cameraLookY: 1.45,
  /** 三人称のまま視点を回す（マウス / タッチ） */
  orbitPitchMaxUp: (28 * Math.PI) / 180,
  orbitPitchMaxDown: (18 * Math.PI) / 180,
  mouseLookSensitivity: 0.0024,
  touchLookSensitivity: 0.0065,

  /** 背面スクリーン */
  screen: {
    x: 0,
    y: 3.15,
    z: -12.85,
    width: 8.0,
    height: 4.2,
  },

  /** 客席ベンチ（左右×2列。1列目の |x|=5.6 を基準に壁側へ ROW_GAP） */
  benches: [
    // 左・ランウェイ側
    { x: -5.6, z: -6.5, rotationY: Math.PI / 2 },
    { x: -5.6, z: -2.5, rotationY: Math.PI / 2 },
    { x: -5.6, z: 1.5, rotationY: Math.PI / 2 },
    { x: -5.6, z: 6.5, rotationY: Math.PI / 2 },
    // 左・壁側（2列目）
    { x: -7.8, z: -6.5, rotationY: Math.PI / 2 },
    { x: -7.8, z: -2.5, rotationY: Math.PI / 2 },
    { x: -7.8, z: 1.5, rotationY: Math.PI / 2 },
    { x: -7.8, z: 6.5, rotationY: Math.PI / 2 },
    // 右・ランウェイ側
    { x: 5.6, z: -6.5, rotationY: -Math.PI / 2 },
    { x: 5.6, z: -2.5, rotationY: -Math.PI / 2 },
    { x: 5.6, z: 1.5, rotationY: -Math.PI / 2 },
    { x: 5.6, z: 6.5, rotationY: -Math.PI / 2 },
    // 右・壁側（2列目）
    { x: 7.8, z: -6.5, rotationY: -Math.PI / 2 },
    { x: 7.8, z: -2.5, rotationY: -Math.PI / 2 },
    { x: 7.8, z: 1.5, rotationY: -Math.PI / 2 },
    { x: 7.8, z: 6.5, rotationY: -Math.PI / 2 },
  ] as const,

  /** 照明（白のみ・固定）。距離減衰なしなので intensity がそのまま照度になる */
  lighting: {
    ambient: 0.65,
    hemisphere: 0.4,
    key: { position: [0, 10, 12.5], target: [0, 0.1, -3], angle: 0.42, intensity: 2.1 },
    pools: { y: 5.9, z: [-8.6, -5.2, -1.8, 1.6], angle: 0.36, intensity: 1.5 },
    rim: { position: [0, 5.6, -12.4], target: [0, 0.8, -1], angle: 0.42, intensity: 1.4 },
    audience: { x: 1.3, y: 3.6, z: -0.2, targetX: 7, targetY: 0.7, angle: 1.0, intensity: 1.5 },
  },
  /** 壁の足元から立ち上がる間接光 */
  wallWash: { panelWidth: 2.2, intensity: 0.1 },
  /** スクリーン裏のにじみ（枠からの広がり m）。上は天井で切れない高さまで */
  screenGlow: { spreadX: 1.9, spreadY: 0.72, opacity: 0.13 },
  /** ランウェイ脇の床へのにじみ（m） */
  runwayGlow: { spread: 1.5, opacity: 0.1 },
  /** 床の映り込み（PC のみ）。blur は画面に対するぼけ半径 */
  floorReflection: { resolution: 512, strength: 0.05, blur: 0.016 },
  /** 天井の細いライン照明（ランウェイの縁と平行） */
  ceilingLine: { x: 1.15, width: 0.035, color: '#b8b8b8' },
  /** 接地影。床と重ならない高さに浮かせる */
  contactShadow: { y: 0.018, opacity: 0.75 },

  colors: {
    floor: '#141414',
    wall: '#141414',
    ceiling: '#0c0c0c',
    runway: '#dcdcdc',
    runwayEdge: '#ffffff',
    seat: '#a6a6a6',
    seatBase: '#161616',
    screenBg: '#050505',
    screenText: '#f5f5f5',
    accent: '#ffffff',
  },
} as const

export type RunwayAudienceSeat = {
  meebitNumber: number
  x: number
  z: number
  rotationY: number
  sitY: number
}
