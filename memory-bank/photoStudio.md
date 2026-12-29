# Photo Booth — アバター操作・カメラの落とし所

最終更新: 2026-11-29

正方形 PFP / 来場証明書用スタジオ。ルート: `/photo-booth` `/jp/photo-booth`（互換 `/pfp-studio`）。  
正本: `src/photoStudio/`（`config.ts`・`poses.ts`・`player/StudioPlayer.tsx`・`world/`・`capture/`）

関連: **[meebitVrmArms.md](./meebitVrmArms.md)**（腕の軸）、`.cursor/rules/threejs-coordinates.mdc`（Y/Z 一般）

---

## 入口

スタートカードで Meebit ID を決め、「写真・来場証明書」か「GIF」を選ぶ（`PhotoStudioStartScreen`）。GIF は `/gif-generator` へ移動する（**[gifGenerator.md](./gifGenerator.md)**）。

入ったあとは操作パネル上端の `MeebitIdBar`（GIF と共用）で、ID の変更と入口へ戻る操作ができる。Meebit の読み込みが終わるまで（`avatarStatus`）撮影ボタンは押せない。

---

## 設計原則

1. **定数は `PHOTO_STUDIO`（`config.ts`）に置く** — マジックナンバーを JSX に直書きしない
2. **既存ロコモーションを再利用** — Walk / Jump / Shoot / Sit は `VRMLocomotion` と同じ関数を静止 or そのまま適用
3. **腕は捻らない** — 詳細は `meebitVrmArms.md`。例外は射撃／GM（前方出し）と Wave（顔横・`upperY`）
4. **小道具は右手ボーン追従** — `followRightHandProp`（オフセットは config）
5. **カメラはプリセット切替** — 上下回転の代わりに `cameraAngles`。左右 yaw はドラッグ

---

## ポーズ一覧（2026-08）

| id | 実装の要点 |
|----|------------|
| `attention` | 直立。腕 attention z |
| `bored` | 片足重心・猫背。腕はフィギュア下垂。顎引き（負 X） |
| `lookAway` | 直立のまま Head Y で顔を外す |
| `wave` | 右手顔横。`upperY` 寄せ + 肘。左は下ろし |
| `cheer` | 両手を z のみ上げ（捻りなし） |
| `point` | 射撃と同じ前方出し（`x ≈ π/2`）。銃なし。少し上を指す |
| `shoot` | `applyVRMShootingPose` + `ShootingPistol` 右手追従 |
| `gm` | 射撃と同じ腕。前傾リセット。顎上げ。マグ右手追従（白／黒選択・GM 文字は背景色） |
| `popcorn` | 直立ベース。左手はパークと同じ持ち方（`applyPopcornArmPose`）でカップ、右腕は直立と同じく下ろす（粒は持たない）。味（カップの色）を 7 種から選択（`popcornFlavorId`） |
| `walk` | `applyVRMLocomotion` を **左手前・右足前** の位相で固定（`WALK_POSE_ELAPSED`） |
| `jump` | `isAirborne: true`（Mountain と同じ脚たたみ）。`jumpLiftY` で浮かせる |
| `sit` | `applyVRMSitPose` + `StudioSitChair`（Sit 時のみ表示） |
| `sleep` | 胎児ポーズ + group を Z−90° で横向き。`StudioSleepSofa`（Sleep 時のみ） |
| `figure` | Stand と同じ直立 + 1段黒台座（`modelLiftY` で上面へ） |
| `custom` | 関節を自由に編集（下記「カスタムポーズ」）。小道具・家具なし |

分岐: `poses.ts` → `applyStudioPose`。UI は `PHOTO_STUDIO.poses` を map。

### Walk 位相

`applyVRMLocomotion` で `speed=7` のとき `sin(elapsed*7) = -1` → 左手前・右足前。  
`WALK_POSE_ELAPSED = 3π/14`。`+ Math.PI` すると左右入れ替え。

### Jump

Mountain 空中ポーズそのもの。床にしゃがんで見えないよう root Y に `jumpLiftY`（現状 ~0.28）を加算。

### GM / 射撃の胴

`applyVRMShootingPose` はわずかな前傾付き。GM では Hips/Spine/Chest を 0 に戻して直立寄りにする。

### 頭（顎）— 符号に注意

Photo Booth の Head **正の X ≒ 顎上げ**、**負の X ≒ 顎引き**。  
（以前「負＝上げ」と書いて失敗した。見た目で確認すること）

---

## カスタムポーズ（2026-11）

正本: `src/photoStudio/customPose/`

- **データ** — normalized bone のローカル Euler `[x,y,z]`。プリセットを当てて `captureCustomPose` で読み取り、そこから編集（`customPoseBase` が「部位リセット」の戻り先）
- **部位** — 頭・胸・お腹・腰・左右腕・左右脚の 8 グループ。スライダーは意味単位（腕: 上げ下げ／前後／内に寄せる／肘を曲げる／前腕を回す）。**LowerArm の X は前腕の長軸＝ねじり**（腕の rest が横向きのため）。肘の曲げは **Y**（左側座標系で負＝前）。可動範囲は `CUSTOM_POSE_JOINTS` で絞り、Hand / Shoulder は常に 0（捻り防止）
- **左右** — 正中面の鏡像は `(x, −y, −z)`。スライダーは左側座標系で定義し右は鏡像表示 → 左右とも同じ向きに動く。「反対側にコピー」も同じ変換
- **接地** — 直立時と現在のスキニング後メッシュ最低点の差で y を補正（`customPoseGrounding.ts`）。`SkinnedMesh.computeBoundingBox()` の結果は **`mesh.boundingBox`**（`geometry.boundingBox` は変形前のまま）
- **マーカー** — depthTest なしの球。プレビューのタップは `pickCustomPoseJoint`（画面投影で最寄り）。`userData.studioCaptureHidden` で撮影画像から除外
- **履歴・保存** — Undo/Redo（⌘Z / ⇧⌘Z）。編集中ポーズは localStorage `photoStudio.customPose.v1` に自動保存

---

## 右手小道具

共通: `StudioPlayer` の `followRightHandProp`  
（手ワールド位置 → root local + `handOffsetX/Y/Z`。回転は identity）

| 道具 | config | 調整の勘所 |
|------|--------|------------|
| ピストル | `shootPistol` | `handOffsetZ` で前方へ（手首持ちに見えないように） |
| マグ | `gmMug` | `handOffsetX/Y/Z` で掌に載せる。`scale`・`colorVariants`（白／黒） |
| ポップコーン | — | カップ本体は `src/world/popcorn/` を共用（左手追従は `placePopcornAtHand`） |

**体型フィット**（mesh 基準）: `src/avatar/vrmHandPropFit.ts`  
細い mesh を bind 幅で検出。補正は root local の **素直な X/Y/Z**:  
`offsetXPerDeficit` / `offsetYPerDeficit` / `offsetZPerDeficit`（不足 1.0 あたりの移動量）。  
通常の `handOffset*` にも scale（下限 `minScale`）が掛かる。#11143 幅以上は補正なし。

マグ形状・GM ラベル: `world/StudioGmMug.tsx`  
- 取っ手は体側（-X）、本体に食い込ませて隙間なし  
- 本体は中空シェル（中実だとコーヒー液面が縁より下で消える）  
- GM 文字: 円弧シリンダー + CanvasTexture。角度は `LABEL_THETA_START` / `LABEL_ARC`

---

## Sit 椅子

`sitChair`（`config.ts`）+ `StudioSitChair.tsx`

| 項目 | キー |
|------|------|
| 座面高さ | `seat.y` |
| 脚の長さ | `leg.size[1]`（高さ） |
| 脚の上下位置 | `leg.y`（中心）。下端 ≈ `y - size[1]/2` |
| 短くするとき | 高さを減らし、上端が座面に届くよう `y` を半分の減分だけ上げる |

背もたれは local **-Z**（Runway ベンチと同じ）。

---

## Sleep ソファ

`sleepSofa`（`config.ts`）+ `StudioSleepSofa.tsx`

横倒しはボーンの正 X ではなく **group `rotation.z = −π/2`**（頭が +X、右側面が下）。  
`hipsOffsetY` で足元原点をヒップへ戻してから回す。膝曲げは Sit と同じ UpperLeg X。

| 項目 | キー |
|------|------|
| 座面 | `seat.y` / `seat.size` |
| 本体位置 | `body.position`（座面の上） |
| 横倒し | `body.rotation` |
| ヒップ合わせ | `body.hipsOffsetY` |

---

## Figure 台座

`figurePedestal`（`config.ts`）+ `StudioFigurePedestal.tsx`

1段の黒ボクセル。底は影受け面（world y=0）、Meebit は `modelLiftY` で上面へ。ポーズは Stand と同じ。

---

## カメラ角度（構図の中央寄せ）

`cameraAngles[].setups.{full,bust}` — `cameraPosition` + `cameraLookAt` + `fov`

| id | 意図 |
|----|------|
| `default` | 斜め 3/4 |
| `high` | わずかに上から |
| `higher` | high より**少しだけ**高い（極端な真上は避ける） |
| `low` | 少し下から見上げ |

### アバターが枠の下寄り／上寄りになるとき

画面中央 = `cameraLookAt` の向く点。

- **下寄りすぎ** → `cameraLookAt` の **Y を下げる**（被写体がフレーム内で上がる）
- **上寄りすぎ** → lookAt Y を上げる
- アングルの「上から／下から」感は主に **cameraPosition.Y**（と lookAt との差）

`higher` は high の Y を少し足す程度に留める（例: full 1.95 → ~2.4）。頭上からの見下ろしはやりすぎになりやすい。

構図切替: `framings`（`full` / `knee` / `waist` / `bust` / `close`）。角度 × 構図は `getCameraSetup`。

| id | 意図 |
|----|------|
| `full` | 全身 |
| `knee` | 膝上（full と waist の間） |
| `waist` | ウエスト（knee と bust の間） |
| `bust` | バストアップ |
| `close` | 顔アップ（bust より寄る） |

---

## UI / ストア

- 状態: `store.ts`（pose / background / framing / cameraAngle / gmMugColor / brightness / rotYaw）
- パネル: `ui/PhotoStudioOverlays.tsx`  
  - GM 時のみマグ色スウォッチ  
  - 背景色スウォッチ（GM 文字色にも連動）
  - DEV: 来場証テーマピッカー / クリスマス Auto·On·Off
- 文言: `i18n.ts`

---

## Visit Pass（来場証明書）

合成正本: `capture/composeVisitPass.ts`。記録行: `src/park/dailyRecords.ts`。

| 項目 | 内容 |
|------|------|
| 日替わり色 | `visitPassTheme.ts`（5テーマ・UTC日付固定） |
| QR | 右上 |
| クリスマス | 11–12月（`isParkChristmasSeason`）。画素リース・サイド・降雪。写真枠と雪を重ねない |
| 登山クリア数 | `unlockedStage - 1`。全クリア後は保存値が **21**（`mountain/store`）。旧セーブは unlocked=20 かつ高度≥1000m で 20クリア |

マジックナンバーはテーマ／compose 側に集約。クリスマス用の画像 import は使わない（canvas 画素描画）。

---

## 主要ファイル

| 用途 | パス |
|------|------|
| 定数・ポーズ一覧・カメラ・マグ・椅子 | `src/photoStudio/config.ts` |
| ポーズ適用 | `src/photoStudio/poses.ts` |
| プレイヤー・小道具追従 | `src/photoStudio/player/StudioPlayer.tsx` |
| 来場証合成 | `src/photoStudio/capture/composeVisitPass.ts` |
| 来場証テーマ | `src/photoStudio/capture/visitPassTheme.ts` |
| 日次記録行 | `src/park/dailyRecords.ts` |
| マグ | `src/photoStudio/world/StudioGmMug.tsx` |
| Sit 椅子 | `src/photoStudio/world/StudioSitChair.tsx` |
| Figure 台座 | `src/photoStudio/world/StudioFigurePedestal.tsx` |
| Sleep ソファ | `src/photoStudio/world/StudioSleepSofa.tsx` |
| ロコモーション（Walk/Jump/Shoot/Sit/**Fishing**） | `src/avatar/VRMLocomotion.ts` |
| 腕規約メモ | `memory-bank/meebitVrmArms.md` |
| Shore Fishing | `memory-bank/shoreFishing.md` |

## 段差の陰（`src/photoStudio/contactShade.ts`）

鼻・つばなどの出っ張りのきわを少し暗くする（GIF ジェネレーターと共用）。`scene.onBeforeRender` で描画の直前に奥行きを描くので、プレビュー・写真・来場証明書のどれにも効く。撮影側での対応は不要。
