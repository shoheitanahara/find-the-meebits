/** Photo Booth（正方形 PFP + 来場証明書）定数の正本。 */

export const PHOTO_STUDIO = {
  canvasElementId: 'photo-studio-canvas',
  /** 書き出し解像度（正方形） */
  exportSize: 1024,
  /**
   * 撮影時に描き直す正方形の解像度（px）。exportSize の 2 倍で描いて縮小し、輪郭をくっきりさせる。
   * GPU 上限を超える端末では自動で抑える（`renderStudioSnapshot`）。
   */
  captureRenderSize: 2048,
  /**
   * プレビュー Canvas の最大 DPR。
   * パーク全体のモバイル制限（DPR1・AAオフ）は使わず、PC/SP とも同じ高画質にする。
   */
  canvasMaxDpr: 2,
  meebitIdMin: 1,
  meebitIdMax: 20000,
  modelScale: 1.0,
  /** VRM_FEET_Y_OFFSET(0.06) 分沈めて影受け面に接地 */
  modelGroundY: -0.055,
  /** Jump ポーズ時に少し浮かせる（着地に見えないよう） */
  jumpLiftY: 0.14,

  /**
   * PFP 映えする単色背景。
   * 先頭がデフォルト。ストアは backgrounds[0] を初期値に使う。
   */
  backgrounds: [
    { id: 'punk-blue', color: '#638596', label: { en: 'Punk Blue', ja: 'パンクブルー' } },
    { id: 'meebit-blue', color: '#2b0fa1', label: { en: 'Meebit Blue', ja: 'ミービットブルー' } },
    { id: 'punk-purple', color: '#8550a0', label: { en: 'Punk Purple', ja: 'パンクパープル' } },
    { id: 'punk-teal', color: '#4a8a8a', label: { en: 'Punk Teal', ja: 'パンクティール' } },
    { id: 'lemon', color: '#f5e84c', label: { en: 'Lemon Yellow', ja: 'レモンイエロー' } },
    { id: 'cyan', color: '#2bb5b0', label: { en: 'Cyan', ja: 'シアン' } },
    { id: 'crimson', color: '#d23c3c', label: { en: 'Crimson', ja: 'クリムゾン' } },
    { id: 'terracotta', color: '#c4785a', label: { en: 'Terracotta', ja: 'テラコッタ' } },
    { id: 'bayc-yellow', color: '#f2c94c', label: { en: 'Ape Yellow', ja: 'エイプイエロー' } },
    { id: 'bayc-orange', color: '#e89a3c', label: { en: 'Ape Orange', ja: 'エイプオレンジ' } },
    { id: 'bayc-blue', color: '#3d6bb3', label: { en: 'Ape Blue', ja: 'エイプブルー' } },
    { id: 'bayc-violet', color: '#6b4c9a', label: { en: 'Ape Violet', ja: 'エイプバイオレット' } },
    { id: 'mint', color: '#7ec8b0', label: { en: 'Mint', ja: 'ミント' } },
    { id: 'peach', color: '#f0b090', label: { en: 'Peach', ja: 'ピーチ' } },
    { id: 'coral', color: '#e07a6a', label: { en: 'Coral', ja: 'コーラル' } },
    { id: 'hot-pink', color: '#e05aa0', label: { en: 'Hot Pink', ja: 'ホットピンク' } },
    { id: 'lime', color: '#9bc53d', label: { en: 'Lime', ja: 'ライム' } },
    { id: 'ice', color: '#d8eef8', label: { en: 'Ice', ja: 'アイス' } },
    { id: 'sky', color: '#9ec9e8', label: { en: 'Sky', ja: 'スカイ' } },
    { id: 'navy', color: '#1e3a5f', label: { en: 'Navy', ja: 'ネイビー' } },
    { id: 'lavender', color: '#c4b0e0', label: { en: 'Lavender', ja: 'ラベンダー' } },
    { id: 'cream', color: '#f0e6d8', label: { en: 'Cream', ja: 'クリーム' } },
    { id: 'sand', color: '#d4c4a8', label: { en: 'Sand', ja: 'サンド' } },
    { id: 'forest', color: '#3d6b4f', label: { en: 'Forest', ja: 'フォレスト' } },
    { id: 'maroon', color: '#7a3040', label: { en: 'Maroon', ja: 'マルーン' } },
    { id: 'slate', color: '#8a95a5', label: { en: 'Slate', ja: 'スレート' } },
    { id: 'charcoal', color: '#2c2c2c', label: { en: 'Charcoal', ja: 'チャコール' } },
  ] as const,

  framings: [
    { id: 'full', label: { en: 'Full body', ja: '全身' } },
    { id: 'knee', label: { en: 'Knees', ja: '膝上' } },
    { id: 'waist', label: { en: 'Waist', ja: 'ウエスト' } },
    { id: 'bust', label: { en: 'Bust', ja: 'バストアップ' } },
    { id: 'close', label: { en: 'Close-up', ja: '顔アップ' } },
  ] as const,

  /**
   * カメラ角度。ドラッグの上下回転の代わりにプリセットで切替。
   * 左右ドラッグの yaw はそのまま使える。
   */
  cameraAngles: [
    {
      id: 'default',
      label: { en: '3/4 view', ja: '斜め' },
      setups: {
        full: {
          fov: 32,
          cameraPosition: [-1.55, 1.35, 4.6] as const,
          cameraLookAt: [0, 0.85, 0] as const,
        },
        knee: {
          fov: 31,
          cameraPosition: [-1.32, 1.42, 3.85] as const,
          cameraLookAt: [0, 1.01, 0] as const,
        },
        waist: {
          fov: 29,
          cameraPosition: [-1.08, 1.48, 3.05] as const,
          cameraLookAt: [0, 1.18, 0] as const,
        },
        bust: {
          fov: 28,
          cameraPosition: [-0.85, 1.55, 2.35] as const,
          cameraLookAt: [0, 1.35, 0] as const,
        },
        close: {
          fov: 26,
          cameraPosition: [-0.58, 1.62, 1.62] as const,
          cameraLookAt: [0, 1.5, 0] as const,
        },
      },
    },
    {
      id: 'high',
      label: { en: 'High angle', ja: '上から' },
      setups: {
        // 3/4 をわずかに上げる。lookAt を下げて枠の中央に寄せる
        full: {
          fov: 32,
          cameraPosition: [-1.45, 1.95, 4.45] as const,
          cameraLookAt: [0, 0.82, 0] as const,
        },
        knee: {
          fov: 31,
          cameraPosition: [-1.24, 1.92, 3.75] as const,
          cameraLookAt: [0, 0.97, 0] as const,
        },
        waist: {
          fov: 29,
          cameraPosition: [-1.03, 1.89, 3.0] as const,
          cameraLookAt: [0, 1.12, 0] as const,
        },
        bust: {
          fov: 28,
          cameraPosition: [-0.8, 1.85, 2.25] as const,
          cameraLookAt: [0, 1.28, 0] as const,
        },
        close: {
          fov: 26,
          cameraPosition: [-0.56, 1.81, 1.52] as const,
          cameraLookAt: [0, 1.44, 0] as const,
        },
      },
    },
    {
      id: 'higher',
      label: { en: 'Higher', ja: 'もっと上から' },
      setups: {
        // High より少しだけ高い（極端なあおりにはしない）
        full: {
          fov: 32,
          cameraPosition: [-1.4, 2.4, 4.35] as const,
          cameraLookAt: [0, 0.95, 0] as const,
        },
        knee: {
          fov: 31,
          cameraPosition: [-1.2, 2.32, 3.66] as const,
          cameraLookAt: [0, 1.08, 0] as const,
        },
        waist: {
          fov: 29,
          cameraPosition: [-1.0, 2.24, 2.96] as const,
          cameraLookAt: [0, 1.21, 0] as const,
        },
        bust: {
          fov: 28,
          cameraPosition: [-0.78, 2.15, 2.2] as const,
          cameraLookAt: [0, 1.35, 0] as const,
        },
        close: {
          fov: 26,
          cameraPosition: [-0.55, 2.05, 1.48] as const,
          cameraLookAt: [0, 1.49, 0] as const,
        },
      },
    },
    {
      id: 'low',
      label: { en: 'Low angle', ja: '少し下から' },
      setups: {
        // 少し見上げつつ、lookAt を胴寄りにして枠の中央に収める
        full: {
          fov: 32,
          cameraPosition: [-1.5, 0.65, 4.3] as const,
          cameraLookAt: [0, 0.88, 0] as const,
        },
        knee: {
          fov: 31,
          cameraPosition: [-1.29, 0.8, 3.64] as const,
          cameraLookAt: [0, 1.01, 0] as const,
        },
        waist: {
          fov: 29,
          cameraPosition: [-1.08, 0.95, 2.99] as const,
          cameraLookAt: [0, 1.14, 0] as const,
        },
        bust: {
          fov: 28,
          cameraPosition: [-0.85, 1.12, 2.25] as const,
          cameraLookAt: [0, 1.28, 0] as const,
        },
        close: {
          fov: 26,
          cameraPosition: [-0.62, 1.28, 1.55] as const,
          cameraLookAt: [0, 1.42, 0] as const,
        },
      },
    },
  ] as const,

  /**
   * スタジオポーズ。applyStudioPose でボーンを直接セット。
   * UpperArm Z=体側へ下ろす / X=前後 / LowerArm X=肘。
   */
  poses: [
    { id: 'attention', label: { en: 'Stand', ja: '直立' } },
    { id: 'bored', label: { en: 'Bored', ja: '退屈' } },
    { id: 'lookAway', label: { en: 'Look away', ja: 'そっぽ' } },
    { id: 'wave', label: { en: 'Wave', ja: '手を振る' } },
    { id: 'cheer', label: { en: 'Cheer', ja: '万歳' } },
    { id: 'point', label: { en: 'Point', ja: '指差し' } },
    { id: 'shoot', label: { en: 'Shoot', ja: '射撃' } },
    { id: 'gm', label: { en: 'GM', ja: 'GM' } },
    /** 左手にパークのポップコーン（味＝色を選べる）、右腕は下ろす */
    { id: 'popcorn', label: { en: 'Popcorn', ja: 'ポップコーン' } },
    /** 左手にパークの自販機の缶（柄を選べる）。腕はポップコーンと同じ構え */
    { id: 'drink', label: { en: 'Drink', ja: 'ドリンク' } },
    /** 左手首にパークの風船（柄を選べる）。腕は下ろしたまま */
    { id: 'balloon', label: { en: 'Balloon', ja: '風船' } },
    { id: 'walk', label: { en: 'Walk', ja: '歩き' } },
    { id: 'jump', label: { en: 'Jump', ja: 'ジャンプ' } },
    { id: 'sit', label: { en: 'Sit', ja: '座り' } },
    { id: 'sleep', label: { en: 'Sleep', ja: '睡眠' } },
    { id: 'figure', label: { en: 'Figure', ja: 'フィギュア' } },
    /** 関節を自由に動かす（customPose/）。小道具・家具なし */
    { id: 'custom', label: { en: 'Custom', ja: 'カスタム' } },
  ] as const,

  /** カスタムポーズ編集（customPose/） */
  customPose: {
    markers: {
      /** ワールド半径（m） */
      radius: 0.032,
      selectedScale: 1.45,
      color: '#ffffff',
      selectedColor: '#8eb4e8',
      outlineColor: '#101820',
    },
    /** プレビュー上のタップを関節選択とみなす最大距離（CSS px） */
    tapRadiusPx: 44,
    /** これ以上動いたらタップではなく回転ドラッグ（CSS px） */
    tapMoveTolerancePx: 6,
    /** 接地補正のメッシュ計測間隔（スライダー操作中の負荷を抑える, ms） */
    groundMeasureIntervalMs: 60,
  },

  /**
   * Shoot ポーズのピストル（射的場と同じ ShootingPistol）。
   * 右手ボーン追従時の高さオフセット。
   */
  shootPistol: {
    handOffsetY: 0.11,
    /** 手首持ちに見えないよう、銃を腕の前方（バレル方向＝local +Z）へ出す */
    handOffsetZ: 0.14,
    /** 右手ボーン未取得時のフォールバック位置 */
    fallbackPosition: [0.28, 1.1, 0.36] as const,
  },

  /**
   * GM ポーズのマグカップ（右手追従・射撃と同じ前方持ち）。
   * GM 文字色はスタジオ背景色に連動。本体色は白／黒を選択可。
   */
  gmMug: {
    /** マグ全体スケール（見た目の大きさ） */
    scale: 1.5,
    /** 掌に収まるよう少し内側・低め・手前寄り */
    handOffsetX: 0.1,
    handOffsetY: -0.08,
    handOffsetZ: 0.06,
    fallbackPosition: [0.26, 1.02, 0.3] as const,
    /** マグ直立（取っ手はメッシュ側で -X＝体側） */
    rotation: [0, 0, 0] as const,
    colorVariants: [
      {
        id: 'white',
        label: { en: 'White', ja: '白' },
        swatch: '#f4eee6',
        colors: {
          body: '#f4eee6',
          rim: '#ebe3d8',
          handle: '#ddd4c8',
          inside: '#4a3c34',
          coffee: '#2c211c',
        },
      },
      {
        id: 'black',
        label: { en: 'Black', ja: '黒' },
        swatch: '#1a1a1a',
        colors: {
          body: '#1c1c1c',
          rim: '#2a2a2a',
          handle: '#141414',
          inside: '#121212',
          coffee: '#1a1410',
        },
      },
    ] as const,
  },

  /**
   * Sit 用ボクセル長椅子（1 人用・Runway ベンチの短縮版）。
   * StudioPlayer の rotYaw group 内に置き、Meebit と一緒に回す。
   * 背もたれは local -Z（Runway と同じ）。
   */
  sitChair: {
    /** group 内オフセット（わずかに奥へ） */
    offset: [0, 0, -0.2] as const,
    seat: {
      size: [1.28, 0.12, 0.62] as const,
      /** 座面中心 Y（着席ヒップ下に合わせる） */
      y: 0.53,
    },
    back: {
      size: [1.28, 0.5, 0.1] as const,
      /** 背もたれ中心（座面より上・後ろ） */
      position: [0, 0.8, -0.26] as const,
    },
    leg: {
      size: [0.1, 0.45, 0.1] as const,
      /** 脚中心 Y（地面寄り） */
      y: 0.285,
      /** local [x, z] 四隅 */
      positions: [
        [-0.52, 0.2],
        [0.52, 0.2],
        [-0.52, -0.2],
        [0.52, -0.2],
      ] as const,
    },
    colors: {
      seat: '#6b5344',
      back: '#5a4538',
      leg: '#4a3a30',
    },
  },

  /**
   * Sleep 用ソファ。長辺は local X。背もたれは Sit と同じ local -Z。
   * 本体はボーンで倒さず、body.rotation で横向きに寝かせる。
   */
  sleepSofa: {
    offset: [0, 0, -0.12] as const,
    seat: {
      size: [2.2, 0.14, 0.86] as const,
      y: 0.4,
    },
    back: {
      size: [2.2, 0.7, 0.12] as const,
      position: [0, 0.78, -0.37] as const,
    },
    arm: {
      size: [0.14, 0.3, 0.86] as const,
      y: 0.62,
      x: 1.03,
    },
    leg: {
      size: [0.1, 0.33, 0.1] as const,
      y: 0.165,
      positions: [
        [-0.95, 0.32],
        [0.95, 0.32],
        [-0.95, -0.32],
        [0.95, -0.32],
      ] as const,
    },
    colors: {
      seat: '#5c4a56',
      back: '#4e3f4a',
      arm: '#534553',
      leg: '#3a3030',
    },
    /**
     * ヒップを回転中心にして Z−90°（右側面を下＝頭が +X）。
     * hipsOffsetY は足元原点をヒップへ戻す。
     */
    body: {
      position: [-0.06, 0.64, -0.02] as const,
      rotation: [0, 0, -Math.PI / 2] as const,
      hipsOffsetY: -0.9,
    },
  },

  /**
   * Figure 用の1段黒台座。
   * 底は影受け面（world y=0）、Meebit は modelLiftY で上面へ乗せる。
   */
  figurePedestal: {
    size: [0.96, 0.08, 0.96] as const,
    /** 中心 Y（group は modelGroundY。底が world 0 になるよう 0.055 + 高さ/2） */
    y: 0.095,
    color: '#000000',
    roughness: 1,
    metalness: 0,
    /** スタジオ IBL で上面が白く飛ばないように切る */
    envMapIntensity: 0,
    /**
     * 上面のワールド高さ。足元 = modelGroundY + VRM_FEET_Y_OFFSET(0.06) なので
     * modelLiftY = height - (modelGroundY + 0.06) = 0.08 - 0.005。
     */
    height: 0.08,
    modelLiftY: 0.075,
  },

  lighting: {
    /**
     * 公式 Meebit 寄りソフトボックス。
     * ブラウザの MToon ではオフライン公式レンダと完全一致はできないが、
     * 左上キー・接地影・弱い IBL で近づけている。
     */
    ambient: 0.34,
    ambientColor: '#f5f3ef',
    hemisphere: { sky: '#ffffff', ground: '#6a7280', intensity: 0.48 },
    environmentPreset: 'studio' as const,
    environmentIntensity: 0.38,
    /**
     * 正面やや右上からのキー。
     * 影は左後方へ伸びる（画面左へ見える）。
     */
    key: {
      position: [3.1, 6.6, 3.9] as const,
      intensity: 1.18,
      color: '#fff6ec',
    },
    fill: {
      position: [-3.0, 2.5, 2.0] as const,
      intensity: 0.4,
      color: '#d5e0f0',
    },
    top: {
      position: [0.15, 6.5, 1.0] as const,
      intensity: 0.28,
      color: '#ffffff',
    },
    rim: {
      position: [-1.4, 2.8, -3.3] as const,
      intensity: 0.45,
      color: '#e4ecfa',
    },
    castShadow: {
      mapSize: 2048,
      camExtent: 2.6,
      camNear: 1,
      camFar: 20,
      bias: -0.0002,
      normalBias: 0.04,
      opacity: 0.55,
      planeSize: 12,
      planeY: 0.001,
    },
    exposureDefault: 1.0,
    exposureMin: 0.4,
    exposureMax: 1.7,
  },

  /**
   * 左右ドラッグの yaw。
   * defaultYaw: 正面直当てを避け、入場／リセット時の「いい感じ」の向き。
   */
  orbit: {
    pixelsPerRadian: 160,
    /** ≈18° */
    defaultYaw: 0.32,
  },
} as const

export type PhotoStudioBackgroundId = (typeof PHOTO_STUDIO.backgrounds)[number]['id']
export type PhotoStudioPoseId = (typeof PHOTO_STUDIO.poses)[number]['id']
export type PhotoStudioFramingId = (typeof PHOTO_STUDIO.framings)[number]['id']
export type PhotoStudioCameraAngleId = (typeof PHOTO_STUDIO.cameraAngles)[number]['id']
export type PhotoStudioGmMugColorId =
  (typeof PHOTO_STUDIO.gmMug.colorVariants)[number]['id']

export function clampMeebitId(value: number): number {
  if (!Number.isFinite(value)) return PHOTO_STUDIO.meebitIdMin
  return Math.max(
    PHOTO_STUDIO.meebitIdMin,
    Math.min(PHOTO_STUDIO.meebitIdMax, Math.floor(value)),
  )
}

export function getBackground(id: PhotoStudioBackgroundId) {
  return PHOTO_STUDIO.backgrounds.find((b) => b.id === id) ?? PHOTO_STUDIO.backgrounds[0]
}

export function getPose(id: PhotoStudioPoseId) {
  return PHOTO_STUDIO.poses.find((p) => p.id === id) ?? PHOTO_STUDIO.poses[0]
}

export function getFraming(id: PhotoStudioFramingId) {
  return PHOTO_STUDIO.framings.find((f) => f.id === id) ?? PHOTO_STUDIO.framings[0]
}

export function getCameraAngle(id: PhotoStudioCameraAngleId) {
  return PHOTO_STUDIO.cameraAngles.find((a) => a.id === id) ?? PHOTO_STUDIO.cameraAngles[0]
}

export function getGmMugColorVariant(id: PhotoStudioGmMugColorId) {
  return (
    PHOTO_STUDIO.gmMug.colorVariants.find((v) => v.id === id) ??
    PHOTO_STUDIO.gmMug.colorVariants[0]
  )
}

export type PhotoStudioCameraSetup = {
  fov: number
  cameraPosition: readonly [number, number, number]
  cameraLookAt: readonly [number, number, number]
}

/** 構図 × カメラ角度から実カメラ設定を返す */
export function getCameraSetup(
  framingId: PhotoStudioFramingId,
  angleId: PhotoStudioCameraAngleId,
): PhotoStudioCameraSetup {
  const angle = getCameraAngle(angleId)
  const setup = angle.setups[framingId] ?? angle.setups.full
  return {
    fov: setup.fov,
    cameraPosition: [setup.cameraPosition[0], setup.cameraPosition[1], setup.cameraPosition[2]],
    cameraLookAt: [setup.cameraLookAt[0], setup.cameraLookAt[1], setup.cameraLookAt[2]],
  }
}
