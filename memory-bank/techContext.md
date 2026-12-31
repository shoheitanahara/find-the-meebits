# Tech Context

## スタック

| 層 | 技術 |
|----|------|
| ビルド | Vite 6 |
| UI | React 19 + TypeScript |
| スタイル | Tailwind CSS 4（`@tailwindcss/vite`） |
| 3D | Three.js + React Three Fiber + Drei |
| アバター | `@pixiv/three-vrm` |
| 状態管理 | Zustand |
| ゲーム本体ホスティング | **Vercel**（静的サイトのみ） |
| **VRM 配信** | **Cloudflare R2 + Worker** |
| 分析 | `@vercel/analytics/react`（`App.tsx`） |

**Next.js ではない。** Analytics は `@vercel/analytics/next` ではなく `/react` を使う。

## ルーティング / SPA fallback

- URL パスで edition を判定（`src/game/appEdition.ts`）。`/` `/jp` = Park（`top`）
- ルート一覧: `/`(`top`), `/find-the-meebit`(`v1`), `/v2`(`v2`), `/8th-street`, `/runway`, `/mountain`, `/neon-stack`, `/opensea-market`(`opensea`)、各 `/jp` 版
- 新ルート追加時は 2 箇所に登録:
  - `vite.config.ts` の `SPA_FALLBACK_PATHS`（ローカル dev/preview 用）
  - `vercel.json` の `rewrites`（本番用）
- OpenSea API: `api/opensea/meebits-listings.ts`（依存ゼロの単一 Serverless）+ Vite `openseaListingsDevApi`。出品 `listings/.../best` と 48h 売却 `events/.../sale` を同一レスポンスに混在。環境変数 `OPENSEA_API_KEY`（Portal 永続キー、`VITE_` なし）。詳細は `memory-bank/openSeaMarket.md`
- 旧 `/`（本編）→ `/find-the-meebit` に移設。**互換リダイレクトなし**
- ページメタ（title/OGP/canonical）は `src/game/pageMetadata.ts` の `applyPageMetadata` が edition 別に適用

## 開発コマンド

```bash
npm run dev              # Vite + VRM Worker 同時起動（concurrently）
npm run dev:vite         # Vite のみ
npm run build            # tsc -b && vite build
npm run preview          # プレビュー
npm run vrm-worker:dev   # Worker のみ（wrangler dev）
npm run vrm-worker:deploy
npm run vrm:seed         # 彫刻9体+デフォルトプレイヤーを R2 に事前アップロード
```

## TypeScript 落とし穴（頻出・ビルド落ち）

`npm run build` は `tsc -b` を通す。次のパターンは **繰り返し Vercel / ローカルで TS2345 を出す**。

### 1. 設定オブジェクトの数値リテラルがデフォルト引数の型になる

```ts
// config
export const SHORE_FISHING = {
  playerCollisionRadius: 0.45, // ← 型は literal `0.45`
}

// ❌ radius の型が `0.45` になり、0.38 などを渡せない
export function canStandOnIsland(x: number, z: number, radius = SHORE_FISHING.playerCollisionRadius) {}

// ✅ 引数に number を明示
export function canStandOnIsland(
  x: number,
  z: number,
  radius: number = SHORE_FISHING.playerCollisionRadius,
) {}
```

**症状:** `Argument of type '0.38' is not assignable to parameter of type '0.45'.`

**なぜ:** オブジェクトリテラルの数値プロパティは拡大されず、デフォルト引数の推論がそのまま literal になる。`as const` オブジェクトでも同様（より厳格）。

**ルール:**
- config 由来の数値をデフォルト引数にするときは **必ず `param: number = CONFIG.foo`**
- 複数箇所で共有する半径・秒数・距離も、関数シグネチャは `number` / `string` など widened 型にする
- 「プレイヤー専用定数」でも NPC 半径など別値を渡すなら、最初から `number` にする

### 2. 関連して起きやすいもの

| パターン | 対処 |
|----------|------|
| `foo?: 0.45` のような optional literal | `foo?: number` |
| `ReadonlyArray<0.45>` 的な推論 | 要素型を `number` にする／`as number` で widen |
| `as const` 全体に閉じた config から関数へ値を渡す | 受け側の型を widened にする（config 側を緩めない方が安全なことが多い） |

### 3. 確認コマンド

```bash
npx tsc --noEmit -p .
# または
npm run build
```

エディタ上は通っても CI / Vercel の `tsc -b` で落ちることがあるので、半径・秒・距離を「デフォルト引数 = config 定数」にしたら型を疑う。

## VRM 配信（Cloudflare R2 + Worker）

### なぜ Vercel 外か

- `files.meebits.app` 直リンクは **CORS 不可**
- Vercel `/api/vrm` プロキシや rewrite は **Fast Data / Origin Transfer が TB 級**になり得た
- R2 は **egress 無料**。Worker が CORS 付きで配信

### アーキテクチャ

```
本番:
  ブラウザ → Cloudflare Worker (/vrm/{id}.vrm)
           → R2 キャッシュヒット → 返却（CORS 付き）
           → ミス → files.meebits.app から取得 → R2 保存 → 返却

  ゲーム本体 → Vercel（HTML / JS / CSS のみ）
```

### 主要ファイル

| 用途 | パス |
|------|------|
| URL 生成 | `src/avatar/VRMLoader.ts` → `getMeebitVrmUrl()` |
| Worker | `workers/vrm-cache/src/index.ts` |
| Worker 設定 | `workers/vrm-cache/wrangler.toml` |
| R2 シード | `scripts/seed-vrm-sculptures.mjs` |
| 環境変数例 | `.env.example` |

### 本番 URL

- ゲーム本体（Vercel）: `https://meebits-park.vercel.app`
- Worker: `https://find-the-meebits-vrm.find-the-meebits-vrm.workers.dev`
- Vercel 環境変数: `VITE_VRM_BASE_URL`（末尾スラッシュなし）
- 生成 URL 形式: `{VITE_VRM_BASE_URL}/vrm/{meebitId}.vrm`

> **⚠️ CORS の落とし穴**: Vercel の本番ドメインを変更・追加したら、必ず Worker の
> `ALLOWED_ORIGINS`（`workers/vrm-cache/wrangler.toml`）に新ドメインを追加して
> `npm run vrm-worker:deploy` すること。追加漏れだと VRM が CORS で全滅する
> （`meebits-park.vercel.app` への移行時に実際に発生）。

### ローカル開発

- `VITE_VRM_BASE_URL` 未設定時: `getMeebitVrmUrl` は `/vrm/{id}.vrm`（相対パス）
- Vite が `/vrm/*` を `http://127.0.0.1:8787`（wrangler dev）へプロキシ（`vite.config.ts`）
- `npm run dev` で Vite + Worker を同時起動

### Worker 設定メモ

- R2 バケット: `meebits-vrm`、キー: `vrm/{id}.vrm`
- `ALLOWED_ORIGINS`: 本番 Vercel URL（`https://meebits-park.vercel.app`）+ localhost
- `Cache-Control: public, max-age=31536000, immutable`

### 削除済み（Vercel VRM 経路）

- `api/vrm/[id].ts`（Serverless プロキシ）
- `vercel.json`（`/vrm/*` rewrite）

## Git / リポジトリ

- `.gitignore`: `node_modules/`, `dist/`, `.wrangler/`, `.env`
- **`node_modules` と `dist` は Git 管理外**（Vercel がビルド）

### 環境変数（ビルド時）

| 変数 | 用途 |
|------|------|
| `VITE_VRM_BASE_URL` | VRM Worker URL（本番必須） |
| `VITE_BGM_BASE_URL` | BGM CDN ベース（任意、末尾スラッシュなし） |

## 静的アセット

- `public/favicon.jpg`
- `public/audio/museum-bgm.mp3`, `public/audio/club-bgm.mp3`
- `public/audio/runway/Meebits Runway.mp3`
- `public/audio/fishing/Meebits Shore Fishing.mp3`
- `public/audio/park/`（Park BGM）

## パフォーマンス設計（ブラウザ側がボトルネック）

ゲーム処理は **すべてクライアント**。VRM バイト転送は **Vercel 帯域に乗らない**。

### PC（`perfConfig.ts` / `gameConfig.ts`）

- 同時 VRM 上限: 300
- 同時ロード数: 24
- ステージ準備完了の最小 ready 数: **36**
- ウォームアップ先読み距離: **60m**（intro/preparing）
- 準備タイムアウト: **18秒**（`StagePrepareSystem`）

### モバイル・タブレット（幅 ≤ 1023px）

- NPC 数は PC の半分（会場別 `gameProgression.ts`）
- 同時 VRM 上限: 100（Club PC max 400 でも SP は 200）
- Canvas **DPR 最大 1**（`getMaxCanvasDpr()`）
- 同時ロード数: **12**
- ステージ準備完了の最小 ready 数: **18**
- ウォームアップ先読み距離: **50m**

### 描画回数を抑える仕組み（Museum / Trait Hunt / After Hours）

- `avatar/mergeVrmMeshes.ts`: Meebit VRM は色ごとに約 10 メッシュ。`loadVRM` で頂点カラーの 1 メッシュに統合（全アトラクション共通）
- `npc/NpcCrowdInstances.tsx`: シルエット全員・接地影全員をそれぞれ 1 描画
- `npc/npcView.ts`: 画面外の NPC はポーズ計算と行列更新も止める（移動・当たり判定は続ける）
- `world/vrmSculptureCache.ts`: グレー彫刻は骨なし 1 メッシュに焼き込み
- `meetSergito/world/WorkshopFigures.tsx`: 棚のフィギュアも `freezePosedVrm` で骨なしにして置く（色・質感・法線はそのまま）
- `world/vrmSculptureCache.ts` の `freezeVrmAsColorExhibit`（OpenSea Market の彫刻）: `freezePosedVrm(scene, 'root')` で骨なし。位置・向きは元のシーンのまま
- `npc/npcAvoidance.ts`: 歩く NPC どうしのよけ合い（パーク・ハント・Hip Hop Club・Sergito の工房・OpenSea Market・釣り場・Mt. Meeb で共有）。歩いている側だけがよけ、立ち止まっている人は動かさない。プレイヤーも `useNpcAvoidPlayer` でよける相手に入る（当たり判定はなく、プレイヤーは通り抜けられる）。`PERSONAL_DISTANCE` は立ち話・ジョグの間隔（`npcSocial`）より小さく保つ
- `meetSergito/world/WorkshopWalkers.tsx`: 歩く 4 体がたまに立ち話する。`top/npcSocial.ts` を `chatOnly`・同時 1 組で使い、身振りはパークと共通の `applySocialChat`（セリフは出さない）
- `hiphopClub/show/ClubAudience.tsx`: 踊る（14〜28 秒）→ 歩いて場所を変える、の繰り返し＋ときどき立ち話（`npcSocial` を `chatOnly`・同時 2 組）。振り付けは `clubDance.ts` の 6 種で全員共通の拍（YouTube の曲とは同期しない）。画面外の人は骨の計算を止める（`npcView`）
- プレイヤーの踊り: `ClubDanceButton`（F キー / 丸ボタン）→ `store.dance()` → `ClubPlayer` が `applySoloDance`。押すたびにランダムで別の踊り、16 拍で自動でも変わる。歩く・売店で話すとやめる。拍は NPC と共通
- `world/staticGeometry.ts`: 床以外の動かない箱ものは `staticBox` + `mergeStatic` でまとめる
- `world/sculptures/`: 彫刻は数式（SDF・回転体）から実行時に 1 回生成。陰は頂点カラー。配置は `SCULPTURE_PLACEMENTS`。形は 8 体とも別で、呼び名（`hint`）が会場で 1 つに決まるようにする。棚の小品には同じ形を使わない
- 美術館 / Trait Hunt の展示室: `world/museumGalleries.ts`（青＝西、赤＝東、緑＝奥、黄＝手前、中央ホール、入口）。床・展示壁の色、壁の文字、案内図、会話のヒントが同じ境目を使う。絵は裏の人の頭が隠れない高さに収める
- `Lighting.tsx`: 影の範囲はプレイヤー周辺だけ（追従）。点光源は増やさず床の光だまりで見せる
- `npcStore.setNpcPosition` は値を直接書き換え、購読側への通知は 100ms ごと

### タブ非表示（`systems/tabPause.ts`）

- `GameCanvas`: `frameloop="never"` — useFrame 全停止
- ゲームタイマー: `getTabPausedMs()` を `getElapsedSeconds` から差し引き
- 復帰: 80ms のみ `clampFrameDeltaAfterTabResume`（常時クランプは使わない）

### 会場 BGM（`VenueBgmSystem.tsx`）

- Museum vol 0.7 / Club vol 0.11
- タブ hidden で pause、`cleared` 中も再生可

### 準備完了条件（`vrmLodState.ts`）

- `readyCount >= getStageReadyMinCount()`
- active の **85%** 以上 ready
- **40m 以内**（`NPC_VRM_ALWAYS_LOAD_DISTANCE`）の NPC が全員 ready
- または 18 秒タイムアウト

### VRM 彫刻キャッシュ（ワールド固定）

- `src/world/vrmSculptureCache.ts` — 9 体専用、NPC プールと分離
- `VrmSculpturePreloader.tsx` — 起動時 preload

### VRM プール（`vrmInstancePool.ts`）

- テンプレート LRU キャッシュ（上限: `getNpcMaxConcurrentVrm() + 12`）
- NPC は `SkeletonUtils.clone` で複製、primary はアニメーション用
- プレイヤー・TargetPreviewCapture は `exclusive: true` で独自ロード（プール外 deepDispose）

### ステージ切替 / RETRY のメモリ管理

1. `resetVrmInstancePoolForStageChange(keepMeebitIds)` — ロードキュー無効化、破棄は遅延
2. `npcLayoutVersion` 更新 → `NPCManager` が旧 NPC ツリーをアンマウント
3. `NPCManager` の `useLayoutEffect` で `finalizeVrmInstancePoolEviction()` — **アンマウント後**に不要テンプレート破棄
4. `clearTargetPreviewCacheExcept(keepMeebitIds)` — base64 プレビュー画像キャッシュ整理

**重要:** `queueMicrotask` で即 dispose すると描画中シーンが壊れ、RETRY 後に重くなる原因になる（修正済み）。

## ターゲットプレビュー（静止画）

- 全ステージで `<img>` 表示（`TargetPreview.tsx`）
- 共有キャプチャ: `TargetPreviewCapture.tsx` + `targetPreviewCache.ts`
- `PREVIEW_RENDER_VERSION` を上げるとキャッシュ無効化
- カメラ: 左斜前、Z=4 付近、足元が切れないフレーミング

## コスト（参考）

| サービス | 役割 | 帯域 |
|---------|------|------|
| Vercel PRO | ゲーム本体 | JS/CSS のみ（小） |
| Cloudflare R2 | VRM 保存 | egress **$0** |
| Cloudflare Worker | CORS + キャッシュミス時 fetch | 無料枠 10万 req/日、超過 $5/月 程度 |

## レスポンシブ

- ブレークポイント: `TOUCH_UI_MAX_WIDTH_PX = 1023`（`perfConfig.ts`）
- UI の `md:` は `lg:` に統一済み（タブレット = SP UI）
- モバイル: `MobileTopBar`, `MobileControls`, 仮想ジョイスティック
- `src/concession/`: 施設の中の売店。Hip Hop Club = バーカウンター（Meebits のドリンク 7 種）＋ポップコーン、Jazz Bar = 控えめなバーカウンター（ブランドのドリンク 5 種、Glyph が中央）、Cinema / Learn Art / Podcast = 自販機＋ポップコーン。配置・当たり判定・味は `concessionConfig.ts`。**吹き出し・案内・赤い印はパークと同じ部品（`top/ParkDialogueFrame.tsx`・`top/ParkInteractionPin.tsx`）を使う**。自販機・ワゴンは `BakedModel` で数メッシュにまとめて描く
- **起動・読み込みの決まり**: `<Canvas>` の中身は必ず `<Suspense fallback={null}>` で包む（包まないとフォント・画像の待ちが App まで伝わり、画面全体が「読み込み中…」に戻る）。`WorldText` 側で受け止めるのは不可（開発時に drei `Html` の映像スクリーンが壊れる）。VRM の通信は `VRMLoader` が 8 秒無応答で打ち切り、計 3 回まで試す。NPC の「準備完了」の印は `NPC.tsx` だけが付け外しする
- 橋の街灯の光は `ParkPerimeter` の `BridgeLampLights`: 点光源は 2 つだけで、いちばん近い橋へ移して使い回す。遠くの橋は誘導灯として常に光って見えるよう、加算合成の光だまり＋にじみ（光源なし）を全橋に置く
- 美術館 / Trait Hunt の看板は `world/MuseumSigns.tsx`。立て看板は `SignStand`（台座・2 本の支柱・枠つきの板）で統一し、文字は必ず板や壁の面に載せる（面から 6mm）。位置と幅は `worldLandmarks.ts` にあり、当たり判定も同じ値を使う
- 8th Street の街並みは `src/eightStreet/world/`。`streetLayout.ts`（壁・街灯・店先の配置）→ `streetModel.ts`（窓・ドア・店構えなどの形）→ `StreetDressing.tsx`（素材ごとに 1 メッシュ）。窓とドアは壁を実際に切り抜いて奥にはめる。窓明かりは光源を使わず、描いた絵を明るさのまま表示する。当たり判定は `config.ts` の `clampToAlley` のままで、見た目とは独立。切り替え部の霧は `FogVeil.tsx`（面ごとに次の面・壁・地面までの霧の量を計算。歩行者が消える z=10 が見えない濃さを保つこと）

- 風船: 動きは `src/top/treats/balloonPhysics.ts`（浮力・空気抵抗・ひもの張り・体を避ける。固定刻み）、ひもは `balloonString.ts`（カメラを向く帯・1 描画）。左腕の構えは `usePopcornCarry.ts` の `applyCarryArmPose` をプレイヤー・NPC・Photo Booth で共用。`TetheredBalloon` は持ち主のポーズ更新より後に動くよう 1 回遅れて取り付ける
- After Hours（`world/Club*.tsx`）と宇宙ステーション（`world/StationWorld.tsx`、Trait Hunt 専用）の内装は `world/modelKit.tsx` の `KitModel` で組む。部品をいくつ足しても描画は最大 4 回。明るさは点光源を増やさず `pool`（床の光だまり）で足す。色の違う面を同じ平面に重ねない（ちらつく）
- Trait Hunt の当たり判定は Museum と共通（`DISPLAY_WALLS`・`SCULPTURE_PLACEMENTS`）。どちらかの配置を動かすと両方に効く
- ステージの準備完了は「目標の体数か、近くにいる全員」が読めたら（`vrmLodState.ts`）。出現位置しだいで近くの人数が目標に届かないことがある
- 開始前メニューの配色は `ui/huntPanelTheme.ts`
- シアター・クラブのスマホ右下のボタンは `concession/MobileActionCluster.tsx`。角は Talk / Next / Done と 座る / 踊る が同じ場所を使い、Talk 系が優先。その左にミュート、上に ±30
- Jungle の動物をなでる動き: 時間割・なで方は `top/jungle/jungleAnimalPet.ts`（`PET_STYLES`）、骨の動きは `petGesture.ts`。歩いて近づく → 手を弧で上から伸ばす → 頭に沿ってなで、浮かせて戻す。牛は頭が肩より高いので額から鼻すじ、Meepet は片膝をついておでこ。歩行側は前フレームの角度から補間するため、骨には足し算せず重みで置き換える
- Jungle の動物と来場者の重なり防止: 動物の体を前後に並べた円で表し、`npcAvoidance` の `reportAvoidCircle` で知らせる（来場者がよける）。動物側は `bodyOverlap` で止まる・向きを変えるのをやめる
- `youtube/skipUnplayable.ts`: 年齢制限などで再生できない動画（onError 5/100/101/150）を飛ばす。Learn Art・Jazz Bar・Hip Hop Club・Podcast はプレイリスト内の別の動画へ、DJ（`skipUnplayableTrack`）はリストの次の曲へ。2 と 153 は全動画共通の失敗なので飛ばさない
