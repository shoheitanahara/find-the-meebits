# GIF Generator — `/gif-generator` `/jp/gif-generator`

最終更新: 2027-01-01

meebits-runway の GIF 生成を作り直したもの。専用の建物はなく、Photo Booth の入口の 2 択（写真・来場証明書 / GIF）から入る。URL 直接でも開く。Meebit ID は `playerStore` で引き継ぎ、「パークへ戻る」は Photo Booth（`pfp`）の前に戻る。
正本: `src/gifGenerator/`

## 設計原則

1. **動きは「位相 t（0..1）→ 姿勢」だけの関数** — 前のフレームに依存しない。だからプレビューと書き出しが一致し、必ず継ぎ目なくループする。`delta` や補間の持ち越しを入れない
2. **溜め → 動作 → 余韻** — `keys()`（行き過ぎない周期補間）でキーを打つ。頭・ひじ・手首は `t - 0.03` などで少し遅らせる
3. **見た目は Photo Booth と共通** — 照明・背景・カメラ・明るさ・回転は `usePhotoStudioStore` と `StudioEnvironment` / `StudioCamera` を使う
4. **パークの動きは作り直さない** — 歩く・走るは `applyVRMLocomotion`、ダンスは `applyClubMove`（`clubDance.ts`）
5. **つや消し** — 首を振る・回るときに面が一瞬白く光るため、`removeGloss` で roughness を 1 にする（静止画の Photo Booth は変えない）

開いたときは `GIF_MOTIONS` の先頭（Meebin）が、文字ごと選ばれている。

## 構図

ズームと上下のスライダーだけ（Photo Booth の全身・膝上などの選択肢は出さない）。
開いたときは全部の動きで `GIF_GENERATOR.defaultStage`（正面・胸から上）。歩く・走るだけは `walkStage`（全身・ななめ）で、文字は `pixel` を下に置く。動きを替えても、ユーザーが変えた構図・向き・文字は項目ごとに残す（`selectMotion`）。
カメラの状態は Photo Booth と共用なので、ページを出るときに元の構図へ戻す。

## GM の一口（`player/gmSip.ts`）

- 口の位置（奥行き）を Meebit ごとに 1 回測り、マグのふちがそこに触れるように右腕を逆算して曲げる。腕の角度は決め打ちしない
- マグは体から離して構え、前へふくらむ弧で口へ運ぶ（`SIP.restForward` / `arcForward`、全 Meebit 共通）。まっすぐ運ぶと、大きなあごひげ（Beard: Big / Full）に埋まる。口もとで止める奥行きだけは、ひげの厚みを測って決める（`measureMouth`）
- 脇は飲む前から開いておく（`SIP.elbowOut`）。閉じた腕から始めると、途中でひじが外へ出て不自然に見える
- 女の子の体（#375 など）は、骨の長さは同じでも見える腕が約 15cm 短い（手首の骨の手前で終わる）。骨で合わせると手が取っ手から離れるので、見える手を取っ手に合わせる（`gmSip.ts` の `SHORT_ARM`）。
- マグの位置・傾き・文字は体に対して固定。カメラの角度や回転には連動させない（2026-12-29 ユーザー指定）。最初の構図で文字が正面に見える

## Happy New Year（`motion/newYear.ts`・`player/newYearStage.ts`）

- 古い年の数字が転がって新しい年になり、同時に跳ぶ。動き・文字・数字・花火は `newYear.ts` の時間割を共有する
- 年は `getNewYear()`（7 月からは翌年）。変わる桁だけが転がる
- 最初のコマは「おめでとう」の場面（`FIRST_FRAME`）。動かない表示でも新年だと分かるように
- 文字は `backdrop` のとき、数字の上の細い 1 行になる（`placeHeadlineCaption`）。背景は、まだ選んでいなければ `navy` が入る
- 顔を大きく見せる（胸から上）。頭が数字を隠さないよう、構図は `newYearStage`、跳ぶ高さは低め。動物は出さない（2027-01-01 ユーザー指定）

## 段差の陰

豚の鼻のように、うしろの面と同じ向き・同じ色の出っ張りは光だけでは溶けて見えない。`photoStudio/contactShade.ts` が、段差のきわを少し暗くする（Photo Booth と共用）。
濃さは `CONTACT_SHADE.strength`、幅は `radius`。体に影を受けさせる方法（receiveShadow）は、鼻の輪郭が出ず帽子の影がまだらに乗るだけだった。

## 動きを足すとき

`motion/motions.ts` に `PoseFn` を書き、`GIF_MOTIONS` に 1 行足す（UI には自動で出る）。
腕の軸は [meebitVrmArms.md](./meebitVrmArms.md)。

## Meebin シリーズ（`motion/meebinMotions.ts`）

GIPHY の Meebits 公式コレクション（https://giphy.com/Meebits/community-gifs）の YOOO! / MEEBIN / Happy / NICE を参考にした動き。
文字（`presetCaption`）をセットで入れる（全部の動きにある。1 行に収まる 9 文字以内）。自分で打った文字は上書きしない（`selectMotion`）。
出し方の最初の値は `pop`。Welcome・GM・YES・NO・おじぎ・ジャンプ・バク宙・360°・ダンス全部は `backdrop`（`presetCaptionStyle`）。自分で選んだ出し方も上書きしない。

- `beckon`（表示名 Meebin）は原作のコマと並べて合わせた。手は横ではなく斜め前へ出す（`reachRightArm`）、顔はずっと手のほうを向く、素早く引き寄せてゆっくり戻す

## 文字（`caption/`）

| style | 中身 |
|-------|------|
| `pop`（既定） | 頭の骨についていく立体ドット文字。頭のうしろから出て、頭と一緒に傾く |
| `backdrop` | Meebit のうしろの大きな立体文字（HYPE 風） |
| `pixel` | 画面に重ねる単色のドット文字。縁取りなし、上か下に固定（`drawCaption.ts`） |
| `text` | 画面に重ねる白い文字。ページのフォント・縁取りつき、上か下に固定（`drawCaption.ts`） |

- 出し入れは動きごとの `caption(t)`（0 = 隠れる / 1 = 出きる）。動きと同じ位相なので必ず合う。新しい動きには一緒に書く
- 文字はフォントをドットに分解し（`dotText.ts`）、立体にする（`voxelText.ts`）か、そのまま塗る（`drawCaption.ts`）。英数字は Press Start 2P、日本語は DotGothic16（半ドットずれた字があるので `halfDotShift` でそろえる）
- 傾きの角度は sin で決める（宙返りで真っ逆さまになっても向きが飛ばない）
- 大きさは画面に対して決め、枠からはみ出すときは縮める → それでも頭と重なるときは手前に出す（`placeCaption.ts`）

## 書き出し

- コマの間隔は 1/100 秒単位なので 25 / 50fps だけ（割り切れない値は速さがずれる）
- 2 倍の解像度で描いて縮小
- パレットと色の割り当て表は全コマ共通（コマごとに選び直すと、止まっている所がちらつく）
- 背景ありは変わった画素だけ書く（dispose 1）。透過は毎コマ消して描く（dispose 2）、床の影は出さない
