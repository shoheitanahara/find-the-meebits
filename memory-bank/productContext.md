# Product Context

## ゲーム構成（ハブ + 複数ゲーム）

| ルート | エディション | 内容 |
|--------|-------------|------|
| `/` `/jp` | `top` | Meebits Park（ハブ） |
| `/find-the-meebit` | `v1` | Find the Meebit（Museum / After Hours） |
| `/v2` | `v2` | Trait Hunt |
| `/8th-street` | `8th-street` | 8th Street |
| `/runway` | `runway` | Meebits Runway |
| `/mountain` | `mountain` | Mt. Meeb |
| `/neon-stack` | `neon` | Jerry Mountain（互換ルート） |
| `/opensea-market` | `opensea` | OpenSea Market（出品／直近売却の彫刻ギャラリー） |

## Meebits Park（`top`）

- テーマランドの連なり（**海の島ではない**）。外周は川・滝・崖・壁へ移行中
- **マルチゾーン**: 共通骨格（東西南北カージナル＋最大3アトラクション）。詳細は [parkDesigner.md](./parkDesigner.md)
- 次エリアへは **橋を渡りゲートをくぐる**（ディズニー的境界）
- 起動時にアバター選択カード（番号 / ランダム / 実 VRM プレビュー）。決定でパーク入場
- 三人称・固定追従カメラ。移動速度は本編と同一
- アトラクションは `TOP_ATTRACTIONS`（ゾーン所属・footprint 付き）
- 各入口にストーリーテリング調の説明看板（`description` / `storyTitle`、EN/JA）
- **コピー正本**: [attractionCopy.md](./attractionCopy.md)（文字量・ディズニー入口トーン）
- 入口を通過すると自動でゲームへ遷移（アバター ID 引継ぎ）
- Plaza では NPC 群衆が徘徊。Mountain は山岳テーマ（Coming Soon 可）
- Culture の Meebits Runway は**入場可**（Open）
- 噴水中央に Meebit #11143 の銅像（Plaza）
- **時間帯ライティング**: 朝/昼/夕/夜（端末ローカル自動 + DEV 手動）。`parkTimeOfDay.ts`
- **クリスマスシーズン**（11–12月・Sea 除外）: look / デコ差し替え。積雪と降る雪だけは 2月末まで残す。`parkChristmas.ts`

### アトラクション説明トーン

入口看板とスタートカード上段は **ディズニーの入口**。機能説明・秒数・操作は書かない。  
文字量と例は **[attractionCopy.md](./attractionCopy.md)**。

### ワールドの日替わり・ランダム（重要）

このパークの核: **毎回・毎日、景色や顔ぶれが新鮮**。

| 体験 | 内容 |
|------|------|
| Mt. Meeb / Jerry Mountain | コースが日替わり。進捗も毎日 Stage 1 から。7レーン |
| 8th Street | 歩行者・異変の感じがランごとに違う |
| Find the Meebit | 群衆が常にランダムで新鮮 |
| Plaza | 噴水 Featured・テーマトレイトが日付で変わる |
| Meebits Runway | 日替わり衣装カラーテーマ・観客顔ぶれ・空席位置 |
| OpenSea Market | ライブ出品＋48時間以内の売却を彫刻として展示（顔ぶれは API 依存） |
| Visit Pass | 日替わり紙色テーマ。季節デコ（11–12月）。各アトラクションの当日記録を1枚に |

NPC はこの魅力を **来場者の生活・失敗・寄り道** としてにじませる（仕様説明・広告口調にしない）。詳細は [parkNpcDialogue.md](./parkNpcDialogue.md)（Dialogue Bible）。

### Park レイアウトを触るとき

- 必ず **[parkDesigner.md](./parkDesigner.md)** に従う
- カージナル導線を塞がない。エリア追加はテーマ差し替えが主
- 海・砂浜を外周に戻さない。見た目と `topCollisions` をセットで更新する

## OpenSea Market（`opensea`）

- Sea 中央の Digital Sculpture ギャラリー。**出品個体は歩かない**（案内 NPC のみ徘徊）
- WEST / MAIN / EAST の3室。MAIN に最新30。左右ゲートで切替。EXIT は MAIN のみ
- 48時間以内の売却を最大10体混ぜる。値札に赤い SOLD リボン
- 彫刻会話は価格または「直近で売れた」。リンクで OpenSea へ
- 正本: [openSeaMarket.md](./openSeaMarket.md)

## Meebits Runway（`runway`）

- Culture District のファッションショー会場。白黒基調の暗室＋発光ランウェイ
- **観賞＋着席**: 日替わりカラーに合うモデルが歩くのを見る。空席があれば座れる（タイムアタックやターゲット探しではない）
- 三人称オービット視点。スマホの上下スワイプは「指の方向＝見る方向」（マウスとは pitch 符号が逆）
- 定数・座標の注意は `src/runway/config.ts` と `.cursor/rules/threejs-coordinates.mdc`

## 8th Street（`8th-street`）

- 一人称。夜のクランク型路地を歩き、ループの中の変化を見破って進む
- 10 体の歩行者、8 回前進でクリア
- 夜のムード（温白色ナトリウム灯）。ワープ時のみ白フェード

## 会場（Find the Meebit / `v1`）

| ID | 表示名 | 解放 |
|----|--------|------|
| museum | Museum | 初期 |
| club | After Hours | Museum Grand Final クリア後 |

## ステージ進行（`gameProgression.ts`）

### Museum — PC

| # | 種別 | NPC 数 | ターゲット |
|---|------|--------|-----------|
| 1–5 | regular | 200→400 | 1 |
| 6–8 | challenge | 400 | 2 / 3 / 5 |

### Museum — モバイル（≤1023px）

| # | NPC 数 | ターゲット |
|---|--------|-----------|
| 1–5 | 100→200 | 1 |
| 6–8 | 200 | 2 / 3 / 5 |

### After Hours（Club）— PC

| # | kind | NPC 数 | ターゲット |
|---|------|--------|-----------|
| 1–3 | afterhours | 300→400 | 2 |
| 4 | afterhours | 400 | 3 |
| 5 | lastcall | 400 | 5 |

### After Hours — モバイル

| # | NPC 数 | ターゲット |
|---|--------|-----------|
| 1–3 | 150→200 | 2 |
| 4–5 | 200 | 3 / 5 |

## Shawn T. Art

- **Museum**: ギャラリー内クリエイター NPC、11 件専用セリフ（温かいトーン）
- **Club**: DJ ブース固定、Club 専用セリフ（`CLUB_CREATOR_DIALOGUE_LINES`）
- 会話は Meebit **#11143 番号単位**で回数記憶（会場共通）

## 会話方針

- 初回 / 再会でセリフプールを分ける（Museum / Club 各）
- 温かく親しみやすいトーン
- Museum の Shawn セリフ内容はユーザー指定 11 件を維持

## ヒント

- Museum: 色の展示室（青・赤・緑・黄・中央ホール・入口）+ 会場に 1 つだけの彫刻 + グレーの Meebit 像。近くに作品があっても 25% は展示室の名前だけ（簡単にしすぎない）。ガラス壁の外も案内する
- Trait Hunt の人数: 全 3 ステージで PC 200 → 300 → 400、スマホ 100 → 150 → 200（`traitHunt.ts`）。クリア・時間切れ画面の会場ごとの配色は `ui/huntPanelTheme.ts`
- Trait Hunt: 宇宙ステーション。部屋の境目と置き場所は Museum と共通で、呼び名（青い研究室・赤い機関室・緑の温室・黄色い貨物室・中央デッキ・ドック）と 8 つの展示が別（`stationLandmarks.ts`）
- After Hours: 床の色で分かれた区画（赤 / 青のラウンジ、ダンスフロア、奥）+ 1 か所だけの目印（水槽、ビリヤード、シャンパンタワーなど。`clubLandmarks.ts`）。25% は区画の名前だけ
- 確率: `TARGET_HINT_CHANCE = 0.25`
- 8 方向（NE 等）は使わない

## Club 演出

- ダークパープル会場、ネオン、スポットライト
- ミラーボール + 床ディスコ光（ダンスフロア）
- DJ ブース奥に Shawn — 頭うなずき + 横ステップ、腕は下ろす

## タブ・BGM

- タブ非表示 = **全部止める**（レンダー・タイマー・BGM）
- 復帰後すぐ動き再開（ランダム停止はリセット）
- BGM: Museum 控えめ / Club さらに控えめ（vol 0.11）/ Runway 専用 MP3（vol 0.05 前後）

## 共通ヘッダー / 導線

- 全ゲームに薄い常設ヘッダー: 左「Meebits Park」／右「Back to Top」
- 「Back to Top」は誤操作防止の確認ダイアログ付き（`ParkReturnButton`）
- タイトル画面でもヘッダーは出したまま
- パーク復帰時は元の建物の前にスポーンし、アバター選択カードは再表示しない（`?from=<attractionId>`）
- 各ゲームの既存 UI（タイマー / HUD / 言語切替）はヘッダー分だけ下げて重なりを回避

## UI

- タブレット = スマホ UI
- ゲーム内テキストは英語（`/jp` で日本語）
- Lucide アイコン（モバイル UI）

## インフラ方針

- VRM: Cloudflare R2 + Worker（Vercel 経由しない）
- BGM: デフォルト `public/audio/`、任意 CDN `VITE_BGM_BASE_URL`
- ゲーム本体: Vercel

## コミット・PR

- ユーザー明示依頼まで commit / push / PR しない

## 言語

- ユーザー会話: **日本語**
- ゲーム内: 英語
