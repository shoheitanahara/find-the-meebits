/**
 * アトラクションの体験談（2026-11 追加）。
 *
 * - 18 のアトラクション × 10 の性格で 1 本ずつ。フォトブースだけ、GIF の話がもう 1 本ずつある。
 * - どのエリアでも話せる「行ってきた話／これから行く話」。そのアトラクションがあるエリアでは
 *   選ばれやすい（selectParkTalk の重み）。ほかのエリアから話すこともあるので、場所はエリア名を添えて言う。
 * - Bible（memory-bank/parkNpcDialogue.md）どおり、名前と何をする場所かを本人の体験として言う。
 *   秒数・点数の仕組み・攻略は言わない。ノートやメモの話はしない。2 択の質問はしない。
 */
import type { TalkScript } from '../types'
import type { AttractionId } from '../../topStore'
import type { PersonalityId } from '../types'
import { scriptMaker } from './make'

type Line = { ja: string[]; en: string[] }
type AttractionLines = Partial<Record<AttractionId, Line>>

function build(p: PersonalityId, lines: AttractionLines): TalkScript[] {
  const s = scriptMaker(p)
  return Object.entries(lines).map(([attraction, line]) =>
    s(`attr-${attraction}`, 'topic', line.ja, line.en, { attraction: attraction as AttractionId }),
  )
}

// ── ストリート（俺）────────────────────────────────
const STREET: AttractionLines = {
  find: {
    ja: ['広場の美術館、また行ってきた。', '人の多さがエグいんだけど、俺はまず靴を見る。', 'ターゲットの靴を覚えとけば、だいたい見つかるんだよ。'],
    en: ['Hit the Plaza museum again.', 'The crowd’s insane, but I always check shoes first.', 'Lock in the target’s kicks and you’ll find ’em.'],
  },
  podcast: {
    ja: ['ポッドキャストのスタジオ、マイクの前の席が空いてたから座ってきた。', '話してる内容より、しゃべりのテンポが気持ちいいんだよね。'],
    en: ['Grabbed a seat right by the mics at the podcast studio.', 'It’s less what they say and more the flow. Smooth.'],
  },
  street: {
    ja: ['8th Street の路地、夜の看板の色がいいんだよ。', 'でも見とれてると、知らない顔を見落とすんだよな。', 'さっきもそれで一回引き返しそこねた。'],
    en: ['The signs on 8th Street at night? Great colors.', 'But stare too long and you miss the stranger.', 'Blew it once just now because of that.'],
  },
  mountain: {
    ja: ['Mt. Meeb、今日のルートもう見た？', '昨日の道がなくなってて、ちょっと笑った。', '山も毎日コーデ変えてんだな。'],
    en: ['Seen today’s route up Mt. Meeb?', 'Yesterday’s path was just gone. Made me laugh.', 'Guess the mountain changes its fit daily too.'],
  },
  neon: {
    ja: ['ジェリーマウンテン、光るゼリーの上を跳ぶんだよ。', '足元がぷるぷるしてて、スニーカーが汚れないのがいい。'],
    en: ['On Jerry Mountain you hop across glowing jelly.', 'Wobbly underfoot, and it doesn’t scuff your sneakers. Big plus.'],
  },
  shooting: {
    ja: ['射的の小屋、ロッジっぽい内装がいいんだよね。', '赤い的を撃っちゃいけないの、分かってんのに指が動く。'],
    en: ['The shooting booth has this cozy lodge interior.', 'I know not to hit the red ones. My finger doesn’t.'],
  },
  runway: {
    ja: ['ランウェイ、今日の色のモデルが次々歩いてくんの。', '同じ色でも、着こなしが全員ちがう。', '俺は客席でずっと足もとを見てた。'],
    en: ['At the Runway, models in today’s color just keep coming.', 'Same color, totally different styling on each.', 'I sat there watching footwear the whole time.'],
  },
  closet: {
    ja: ['ルックロッカーで髪型だけ変えてみた。', 'いまの自分と並べると、キャップがない俺、ちょっと別人なんだよ。'],
    en: ['Tried just a new hairstyle at Look Locker.', 'Side by side with my current look, me without a cap is a different guy.'],
  },
  pfp: {
    ja: ['フォトブース、ポーズを自分で細かく作れるようになったんだよ。', '腕の角度まで決められる。', '俺は結局、ポケットに手を入れてるっぽいやつにした。'],
    en: ['At the Photo Booth you can build your own pose now.', 'Down to the angle of your arms.', 'I ended up with a hands-in-pockets kind of thing.'],
  },
  fishing: {
    ja: ['海の釣り場、岸に魚の影が見えるんだよ。', 'デカい影に投げたら、全然ちがうのが来た。', 'まあ、それも味だよな。'],
    en: ['At the shore you can see fish shadows near the edge.', 'Cast at a big one and something totally different bit.', 'That’s part of the vibe, I guess.'],
  },
  opensea: {
    ja: ['OpenSea マーケット、台座の彫刻をひとつずつ見て回った。', '値札よりトレイトの組み合わせのほうが気になっちゃうんだよね。'],
    en: ['Walked the OpenSea Market, every sculpture on every pedestal.', 'I care more about the trait combos than the price tags.'],
  },
  sergito: {
    ja: ['Sergito の工房、木のにおいがするんだよ。', '棚のフィギュアを見てたら、Sergito に服のこと言われた。', 'ちゃんと見てくれる人、好きだわ。'],
    en: ['Sergito’s workshop smells like wood.', 'I was checking out the figures on the shelf and he called out my outfit.', 'Respect anyone who actually looks.'],
  },
  starlight: {
    ja: ['スターライトラッシュ、レールに乗って流れ星を撃つやつ。', '星が流れてくるタイミング、曲のサビみたいなんだよ。'],
    en: ['Starlight Rush — you ride the rails and shoot falling stars.', 'The way the stars drop in hits like a chorus.'],
  },
  cinema: {
    ja: ['アストロのシネマ、でかいスクリーンで Meebits のはじまりをやってる。', '原点を知ると、今のパークの見え方が変わるんだよな。'],
    en: ['The Astro Cinema runs the Meebits origin story on a huge screen.', 'Knowing the roots changes how you see the park.'],
  },
  traits: {
    ja: ['トレイトハント、同じ帽子のやつを探すんだけど、', '色ちがいにだまされるんだよ。', '俺、色で覚えるクセあるからさ。'],
    en: ['Trait Hunt has you finding the same hat,', 'and the different colors trip me up.', 'I remember things by color, that’s my problem.'],
  },
  hiphop: {
    ja: ['ヒップホップクラブ、今夜もイスなしだった。', '最初は壁ぎわにいたんだけど、気づいたら真ん中で揺れてた。'],
    en: ['No chairs at the Hip Hop Club tonight either.', 'Started by the wall, ended up mid-floor without noticing.'],
  },
  learnArt: {
    ja: ['Learn Art で現代アートの映像を観てきた。', '座ってじっくり観るの、たまにはいいね。', '帰りの道の落書き、ちょっとちがって見えた。'],
    en: ['Caught a modern art doc at Learn Art.', 'Sitting still and watching for once — not bad.', 'The graffiti on the way back looked a little different.'],
  },
  jazzBar: {
    ja: ['ジャズバー、ステージのすぐ横の席に座れた。', 'ベースの指の動き、近くで見るとヤバいよ。'],
    en: ['Got a seat right by the stage at the Jazz Bar.', 'Watching the bassist’s fingers up close? Unreal.'],
  },
}

// ── 元気（オレ）────────────────────────────────
const SPORTY: AttractionLines = {
  find: {
    ja: ['美術館でターゲット探し、全力でやってきたぜ！', '人がぎっしりで、目がぐるぐるした！', '見つけた瞬間、思わずガッツポーズしちまった！'],
    en: ['Went all-out hunting the target at the museum!', 'Packed in there — my eyes were spinning!', 'Found ’em and threw a fist pump right there!'],
  },
  podcast: {
    ja: ['ポッドキャスト、マイクの前の席で観てきたぜ！', 'じっと座ってるの苦手なんだけど、話がおもしろくて最後までいた！'],
    en: ['Watched the podcast from the seats by the mics!', 'I’m bad at sitting still, but it was good enough I stayed to the end!'],
  },
  street: {
    ja: ['8th Street、知らない顔を見つけたら引き返すんだよな！', 'オレ、ダッシュで戻りすぎて、ちがう路地に出ちまった！'],
    en: ['On 8th Street you turn back when you spot a stranger, right?', 'I sprinted back so hard I ended up in the wrong alley!'],
  },
  mountain: {
    ja: ['Mt. Meeb、今日も頂上めざしたぜ！', '昨日とルートがちがうから、毎日が初挑戦だ！', '燃えるよな！'],
    en: ['Went for the Mt. Meeb summit again today!', 'New route every day, so every day’s a first attempt!', 'Gets me fired up!'],
  },
  neon: {
    ja: ['ジェリーマウンテンのゼリー、跳ねるたびにぷるんってなるんだぜ！', '一段ずつ登ってくの、階段ダッシュみたいでいい練習になる！'],
    en: ['The jelly on Jerry Mountain goes boing every hop!', 'Climbing it step by step is like stair sprints. Great training!'],
  },
  shooting: {
    ja: ['射的、金の的を連続で当てたぜ！', 'でもそのあと赤を撃っちまった！', '勢いがありすぎるのも考えもんだな！'],
    en: ['Hit a streak of gold targets at the shooting booth!', 'Then I shot a red one!', 'Too much momentum, I guess!'],
  },
  runway: {
    ja: ['ランウェイのモデル、歩き方がめちゃくちゃきれいなんだぜ！', 'あの姿勢、オレのランニングフォームにも取り入れたい！'],
    en: ['The Runway models walk so clean!', 'I wanna steal that posture for my running form!'],
  },
  closet: {
    ja: ['ルックロッカーでヘッドバンド試してみたぜ！', 'いまの姿と並べたら、完全にアスリートだった！', '…いや、もともとか！'],
    en: ['Tried on a headband at Look Locker!', 'Next to my current look I was full-on athlete!', '…Wait, I already am!'],
  },
  pfp: {
    ja: ['フォトブースで、自分でポーズを作ったぜ！', '片足上げて走ってる途中のやつ！', '写真でも止まってられないのがオレだ！'],
    en: ['Made my own pose at the Photo Booth!', 'Mid-sprint, one leg up!', 'Even in a photo I can’t stand still!'],
  },
  fishing: {
    ja: ['海の釣り、待つのは苦手なんだけどさ、', '魚の影が近づいてくると、心臓がバクバクするんだぜ！', 'あれはあれで勝負だな！'],
    en: ['I’m bad at waiting, so fishing’s tough,', 'but when a shadow swims closer my heart’s pounding!', 'It’s a showdown in its own way!'],
  },
  opensea: {
    ja: ['OpenSea マーケットの彫刻、全部まわってきたぜ！', 'ひと通り見るのに、いいウォーキングになった！'],
    en: ['Did a full lap of the sculptures at the OpenSea Market!', 'Seeing them all made for a solid walk!'],
  },
  sergito: {
    ja: ['Sergito の工房に行ったら、', '「動きやすさで選んだ服だね」って言われたぜ！', '大正解だ！'],
    en: ['Went to Sergito’s workshop,', 'and he said, “You picked those clothes to move in.”', 'Nailed it!'],
  },
  starlight: {
    ja: ['スターライトラッシュ、レールのスピード感がたまんないぜ！', '流れ星を撃ちながら、思わず声が出た！'],
    en: ['The speed on the Starlight Rush rails is the best!', 'I was yelling the whole time I shot down stars!'],
  },
  cinema: {
    ja: ['シネマで Meebits のはじまりを観てきたぜ！', '大きいスクリーンだと迫力がちがう！', '途中で立ち上がりそうになった！'],
    en: ['Saw the Meebits origin story at the Cinema!', 'On the big screen it hits so much harder!', 'I almost stood up halfway through!'],
  },
  traits: {
    ja: ['トレイトハント、同じメガネのやつを探すの、意外とむずいんだぜ！', '速さで勝負しようとしたら、まちがえた！'],
    en: ['Finding the same glasses in Trait Hunt is harder than it looks!', 'Tried to win on speed and picked wrong!'],
  },
  hiphop: {
    ja: ['ヒップホップクラブ、ずっと踊ってたぜ！', 'いい汗かいた！', 'あれ、トレーニングに入れてもいいくらいだ！'],
    en: ['Danced nonstop at the Hip Hop Club!', 'Worked up a great sweat!', 'Could count it as a workout!'],
  },
  learnArt: {
    ja: ['Learn Art で座って映像を観たぜ！', '体を休めるのも大事だって、コーチに言われてるからな！', '…ちょっとだけ寝た！'],
    en: ['Sat down and watched films at Learn Art!', 'Coach says rest is part of training!', '…I napped a little!'],
  },
  jazzBar: {
    ja: ['ジャズバーのドラム、ステージの横で見るとすげえんだぜ！', 'あの手の速さ、オレも負けてらんない！'],
    en: ['The Jazz Bar drummer is wild from the side of the stage!', 'Those hands are fast — I can’t lose to that!'],
  },
}

// ── クール（僕）────────────────────────────────
const COOL: AttractionLines = {
  find: {
    ja: ['美術館の人ごみは苦手だ。', 'でも、たくさんの中から一人を見つける瞬間は、悪くない。'],
    en: ['I don’t love the museum crowd.', 'But the moment you spot the one face in all that? Not bad.'],
  },
  podcast: {
    ja: ['ポッドキャストのスタジオ、静かでいい。', 'マイクの前の席で、ずっと聴いてた。'],
    en: ['The podcast studio is quiet. I like that.', 'Sat by the mics and just listened.'],
  },
  street: {
    ja: ['8th Street の夜は、落ち着く。', 'いつもの顔を覚えるのも、わりと得意なんだ。', '…人を見るのは、好きだからな。'],
    en: ['Nights on 8th Street calm me down.', 'I’m decent at remembering the usual faces.', '…I do like watching people.'],
  },
  mountain: {
    ja: ['Mt. Meeb の頂上は、風の音しかしない。', 'ルートは毎日変わるけど、あの静けさは変わらない。'],
    en: ['At the top of Mt. Meeb there’s only wind.', 'The route changes daily. The quiet doesn’t.'],
  },
  neon: {
    ja: ['ジェリーマウンテン、夜に見るとネオンがきれいだ。', '登るより、下から見上げてる時間のほうが長い。'],
    en: ['Jerry Mountain’s neon is beautiful at night.', 'I spend more time looking up at it than climbing.'],
  },
  shooting: {
    ja: ['射的は、集中できるからいい。', '赤い的は撃たない。', 'それだけ守れば、あとは手が勝手に動く。'],
    en: ['The shooting booth helps me focus.', 'Don’t shoot the red.', 'Stick to that and your hands handle the rest.'],
  },
  runway: {
    ja: ['ランウェイ、客席のいちばん後ろに座った。', '今日の色が、照明の下で少しずつちがって見える。', 'それが、おもしろい。'],
    en: ['Sat in the back row at the Runway.', 'Today’s color shifts a little under each light.', 'That’s the interesting part.'],
  },
  closet: {
    ja: ['ルックロッカーで、帽子を試した。', '…似合わなかった。', 'いまの自分がいちばんだと分かったから、それでいい。'],
    en: ['Tried a hat at Look Locker.', '…Didn’t suit me.', 'Confirmed I’m fine as I am. Good enough.'],
  },
  pfp: {
    ja: ['フォトブースで、自分でポーズを作れる。', '僕は、少しだけ横を向いたやつにした。', '正面は、照れる。'],
    en: ['You can make your own pose at the Photo Booth.', 'I went with one turned slightly away.', 'Facing forward is embarrassing.'],
  },
  fishing: {
    ja: ['釣りは、待つ時間が好きだ。', '岸の魚の影を見てると、時間を忘れる。'],
    en: ['I like the waiting part of fishing.', 'Watching the shadows by the shore, I lose track of time.'],
  },
  opensea: {
    ja: ['OpenSea マーケットの彫刻、夜に見ると影がきれいだ。', '一体ずつ、ゆっくり見た。'],
    en: ['The sculptures at the OpenSea Market cast nice shadows at night.', 'I took my time with each one.'],
  },
  sergito: {
    ja: ['Sergito に、「静かな服だね」と言われた。', '…ほめられたんだと思う。たぶん。'],
    en: ['Sergito said my outfit was “quiet.”', '…I think that was a compliment.'],
  },
  starlight: {
    ja: ['スターライトラッシュ、星空の中を走るのは悪くない。', '流れ星を撃つより、景色を見てた。'],
    en: ['Riding through the stars on Starlight Rush isn’t bad.', 'I watched the view more than I shot stars.'],
  },
  cinema: {
    ja: ['シネマの暗さが、ちょうどいい。', 'Meebits のはじまりを観て、少しだけ胸が熱くなった。', '…誰にも言うなよ。'],
    en: ['The darkness in the Cinema is just right.', 'Watching how the Meebits began got to me a little.', '…Don’t tell anyone.'],
  },
  traits: {
    ja: ['トレイトハントは、見くらべるのが好きなやつ向けだ。', '僕は髪型から見る。', '帽子は、だまされやすい。'],
    en: ['Trait Hunt is for people who like comparing.', 'I start with hair.', 'Hats will fool you.'],
  },
  hiphop: {
    ja: ['ヒップホップクラブ、イスがないのは困る。', '壁ぎわで、低音だけ浴びてた。', 'それも楽しみ方だ。'],
    en: ['No chairs at the Hip Hop Club is a problem.', 'I stood by the wall and soaked in the bass.', 'That counts as enjoying it.'],
  },
  learnArt: {
    ja: ['Learn Art は、ひとりで行くのにちょうどいい。', '座って、現代アートの映像を観る。', '何も話さなくていい場所は、貴重だ。'],
    en: ['Learn Art is perfect to go alone.', 'You sit and watch films on modern art.', 'A place you don’t have to talk is rare.'],
  },
  jazzBar: {
    ja: ['ジャズバーの夜は、長い。', 'ステージの横で、ピアノの音だけ聴いてた。'],
    en: ['Nights at the Jazz Bar run long.', 'I sat by the stage and just listened to the piano.'],
  },
}

// ── 写真好き（ボク）─────────────────────────────
// 写真の話は一部だけにする（性格の決まり）。
const PHOTOGRAPHER: AttractionLines = {
  find: {
    ja: ['美術館の中、絵の前にも人がいっぱいなんだ。', 'ターゲットを探してるのに、つい壁の絵に見とれちゃう。'],
    en: ['In the museum, people crowd in front of the paintings too.', 'I’m supposed to be finding the target, but I keep staring at the art.'],
  },
  podcast: {
    ja: ['ポッドキャストのスタジオ、マイクの並び方がきれいなんだ。', '席に座って観てたら、話の内容にも引きこまれちゃった。'],
    en: ['The mics at the podcast studio are lined up so neatly.', 'I sat down to watch and got pulled into the conversation too.'],
  },
  street: {
    ja: ['8th Street の路地、夜の灯りがやわらかいんだ。', '同じ顔ぶれのはずなのに、見慣れない人が一人まざってて、', 'ドキッとして引き返したよ。'],
    en: ['The lights in the 8th Street alley are so soft at night.', 'It should be the same faces, but one stranger slipped in,', 'and I turned right back, heart racing.'],
  },
  mountain: {
    ja: ['Mt. Meeb の頂上から見るパーク、ちっちゃくてかわいいんだ。', 'ボク、そこで一枚だけ撮ることにしてるの。'],
    en: ['From the top of Mt. Meeb the park looks tiny and cute.', 'I always take exactly one photo up there.'],
  },
  neon: {
    ja: ['ジェリーマウンテンのゼリー、光が透けてて宝石みたいなんだ。', '跳ぶたびに色がゆれるの、きれいだったなあ。'],
    en: ['The jelly on Jerry Mountain glows through like gemstones.', 'The colors ripple every time you land. So pretty.'],
  },
  shooting: {
    ja: ['射的の小屋、ロッジみたいであったかい雰囲気なんだ。', '動く的を追いかけてると、つい金色ばっかり見ちゃう。'],
    en: ['The shooting booth feels warm, like a little lodge.', 'Following the moving targets, my eyes keep landing on the gold ones.'],
  },
  runway: {
    ja: ['ランウェイ、今日のテーマカラーがすごくきれいだったんだ。', '客席から見てると、その色が場内にふわっと広がってく感じ。'],
    en: ['Today’s theme color at the Runway was gorgeous.', 'From the seats it felt like the color spread through the whole room.'],
  },
  closet: {
    ja: ['ルックロッカーで、知らない帽子をかぶってみたんだ。', 'いまの姿と並べると、別の日のボクみたいでおもしろかった。'],
    en: ['Tried on a hat I’d never worn at Look Locker.', 'Next to my current look it was like me from some other day.'],
  },
  pfp: {
    ja: ['フォトブース、ポーズを自分で作れるようになったんだって。', 'ボクはカメラを構えてるポーズにしたよ。', '撮られる側なのに、撮る側のかっこう。ちょっと気に入ってる。'],
    en: ['The Photo Booth lets you make your own pose now.', 'I chose one where I’m holding up a camera.', 'Getting my picture taken while looking like the photographer. I kind of love it.'],
  },
  fishing: {
    ja: ['海の釣り場、水面がきらきらしてて、', '魚の影を見てるだけで落ち着くんだ。', '釣れなくても、いい時間だったよ。'],
    en: ['The water at the shore sparkles,', 'and just watching the fish shadows calms me down.', 'Didn’t catch anything, but it was a good afternoon.'],
  },
  opensea: {
    ja: ['OpenSea マーケットの彫刻、台座の上で静かに並んでるんだ。', 'ひとりひとり表情がちがって見えて、ずっと見ていられたよ。'],
    en: ['At the OpenSea Market the sculptures stand quietly on their pedestals.', 'Each one seemed to have its own expression. I could’ve stayed forever.'],
  },
  sergito: {
    ja: ['Sergito の工房、木の棚にフィギュアが並んでるんだ。', 'Sergito がボクの服を見て、「色の選び方がやさしいね」って。', 'うれしかったなあ。'],
    en: ['Sergito’s workshop has figures lined up on wooden shelves.', 'He looked at my outfit and said, “Your colors are gentle.”', 'That made my day.'],
  },
  starlight: {
    ja: ['スターライトラッシュ、星空の中をレールで走るんだ。', '流れ星が近くで見られて、夢の中にいるみたいだった。'],
    en: ['On Starlight Rush you ride the rails through the stars.', 'The falling stars come so close it felt like a dream.'],
  },
  cinema: {
    ja: ['シネマの大きなスクリーン、光がまぶしいくらいなんだ。', 'Meebits のはじまりの話、静かに観ていたくなる映画だったよ。'],
    en: ['The Cinema screen is almost too bright.', 'The story of how the Meebits began — a film you want to watch in silence.'],
  },
  traits: {
    ja: ['トレイトハントで、同じ眼鏡の子を探したんだ。', '見くらべてたら、みんなかけ方がちがってて、', 'それがかわいかった。'],
    en: ['I was looking for the same glasses in Trait Hunt.', 'Comparing them, everyone wore them a little differently,', 'and that was adorable.'],
  },
  hiphop: {
    ja: ['ヒップホップクラブ、ライトの色がどんどん変わるんだ。', '踊ってるみんなの影が、床でかさなってきれいだったよ。'],
    en: ['The lights at the Hip Hop Club keep changing color.', 'Everyone’s shadows overlapped on the floor. It was beautiful.'],
  },
  learnArt: {
    ja: ['Learn Art で現代アートの映像を観たんだ。', '色の使い方がすごくて、', 'ボクの好きな色、ちょっと増えたかも。'],
    en: ['Watched a modern art documentary at Learn Art.', 'The way they used color was amazing.', 'I think I have a few more favorite colors now.'],
  },
  jazzBar: {
    ja: ['ジャズバー、ステージのライトがやわらかい黄色なんだ。', '演奏してる人の横顔が、絵みたいだったよ。'],
    en: ['The stage light at the Jazz Bar is a soft yellow.', 'The players’ profiles looked like paintings.'],
  },
}

// ── おしゃれ（わたし）───────────────────────────
const STYLISH: AttractionLines = {
  find: {
    ja: ['美術館のターゲット探し、わたし服で見つけるのよね。', 'シャツの色さえ覚えておけば、人ごみの中でも浮いて見えるの。'],
    en: ['At the museum I find the target by their clothes.', 'Remember the shirt color and they pop right out of the crowd.'],
  },
  podcast: {
    ja: ['ポッドキャスト、話してる人の服もつい見ちゃうのよね。', 'マイクの前だと、上半身のコーデが大事なのよ。'],
    en: ['At the podcast I can’t help checking what the hosts wear.', 'In front of a mic, it’s all about the top half.'],
  },
  street: {
    ja: ['8th Street の路地って、いつもの顔ぶれがいるじゃない？', 'わたし、服で覚えてるから、着替えてこられると困るのよね。'],
    en: ['8th Street always has the same regulars, right?', 'I remember them by outfit, so if someone changes clothes I’m lost.'],
  },
  mountain: {
    ja: ['Mt. Meeb、スカートで登ったら風がすごかったのよ。', '頂上の景色はよかったけど、次は動きやすい服にするわ。'],
    en: ['Climbed Mt. Meeb in a skirt and the wind was intense.', 'The view up top was great, but next time I’m dressing for it.'],
  },
  neon: {
    ja: ['ジェリーマウンテンの色、ピンクとブルーでかわいいのよね。', 'あの配色、今シーズンのわたしのテーマにしようかしら。'],
    en: ['Jerry Mountain’s pink and blue are so cute.', 'Maybe I’ll make that palette my look this season.'],
  },
  shooting: {
    ja: ['射的の金の的、アクセサリーみたいにきらきらしてるのよ。', 'つい見とれて、撃つのが遅れちゃうのよね。'],
    en: ['The gold targets at the shooting booth sparkle like jewelry.', 'I get distracted and shoot too late.'],
  },
  runway: {
    ja: ['今日のランウェイ、見た？', 'テーマカラーをどこに入れるかで、センスが分かるのよね。', 'わたしなら、小物で効かせるわ。'],
    en: ['Did you catch the Runway today?', 'Where you put the theme color says everything about your taste.', 'I’d work it into an accessory.'],
  },
  closet: {
    ja: ['ルックロッカー、ほんと楽しいのよ。', 'いまの姿と並べて見られるから、似合うかどうか一発で分かるの。', '今日は髪型を三回変えたわ。'],
    en: ['Look Locker is so much fun.', 'Seeing it next to your current look tells you instantly if it works.', 'I changed my hair three times today.'],
  },
  pfp: {
    ja: ['フォトブースで、ポーズを自分で作ったの。', '片手を顔の横に上げて、少しだけあごを上げる。', 'モデルっぽく決まったわよ。'],
    en: ['Made my own pose at the Photo Booth.', 'One hand up by my face, chin up just a little.', 'Total model energy.'],
  },
  fishing: {
    ja: ['釣り、やってみたのよ。', '服が汚れないか心配だったけど、', '魚の影を追ってたら、そんなの忘れてたわ。'],
    en: ['I gave fishing a try.', 'Worried about my clothes at first,', 'but chasing those shadows, I forgot all about it.'],
  },
  opensea: {
    ja: ['OpenSea マーケットの彫刻、コーデの参考になるのよね。', '組み合わせが全部ちがうから、見てて飽きないの。'],
    en: ['The sculptures at the OpenSea Market are great outfit inspo.', 'Every combo’s different, so I never get bored.'],
  },
  sergito: {
    ja: ['Sergito の工房に行ってきたの。', 'わたしの服を見て、「色の合わせ方に迷いがない」ですって。', '当然じゃない？'],
    en: ['Went to Sergito’s workshop.', 'He looked at my outfit and said, “No hesitation in your colors.”', 'Well, obviously.'],
  },
  starlight: {
    ja: ['スターライトラッシュ、星空がドレスの柄みたいなのよ。', 'あの紺色と金色、いつか着てみたいわ。'],
    en: ['The sky on Starlight Rush looks like a gown pattern.', 'That navy and gold — I want to wear it someday.'],
  },
  cinema: {
    ja: ['シネマで Meebits のはじまりを観たの。', '最初のころのみんな、シンプルな服なのに、ちゃんと個性があるのよね。'],
    en: ['Saw the Meebits origin film at the Cinema.', 'Everyone back then wore simple clothes, but they still had personality.'],
  },
  traits: {
    ja: ['トレイトハント、わたし得意なのよ。', '帽子も髪も眼鏡も、ふだんから人のを見てるもの。'],
    en: ['I’m good at Trait Hunt.', 'Hats, hair, glasses — I’m always looking anyway.'],
  },
  hiphop: {
    ja: ['ヒップホップクラブ、みんなの服がほんとに自由なのよね。', '踊りながら、ついファッションチェックしちゃうわ。'],
    en: ['At the Hip Hop Club everyone’s style is so free.', 'I can’t help doing a fashion check while I dance.'],
  },
  learnArt: {
    ja: ['Learn Art で現代アートの映像を観てきたの。', '服のデザインって、アートから来てるものが多いのよね。', '勉強になったわ。'],
    en: ['Watched a modern art film at Learn Art.', 'So much fashion design comes from art.', 'Learned a lot.'],
  },
  jazzBar: {
    ja: ['ジャズバーに行くなら、少しだけ大人っぽい服で行きたいのよね。', 'ステージの横の席、照明がきれいなの。'],
    en: ['When I go to the Jazz Bar I like dressing a little grown-up.', 'The seats by the stage have gorgeous lighting.'],
  },
}

// ── はりきり（あたし）───────────────────────────
const BUBBLY: AttractionLines = {
  find: {
    ja: ['ねえねえ！ 美術館でターゲット見つけたよっ！', '人がいーっぱいで、あたしの背だと全然見えなくて！', 'でもジャンプして探したんだ！'],
    en: ['Hey hey! I found the target at the museum!', 'So many people, I couldn’t see over anyone!', 'So I jumped around until I spotted them!'],
  },
  podcast: {
    ja: ['ポッドキャストのスタジオ、行ったことある？', 'マイクの前の席に座ると、なんか自分も出てる気分になるんだよっ！'],
    en: ['Have you been to the podcast studio?', 'Sit by the mics and it feels like you’re on the show!'],
  },
  street: {
    ja: ['8th Street、こわかったー！', '知らない顔の人がいて、あわてて引き返したんだよっ！', 'でも、またすぐ行きたくなっちゃう！'],
    en: ['8th Street was so spooky!', 'There was a stranger and I turned back so fast!', 'But I already wanna go again!'],
  },
  mountain: {
    ja: ['ねえ、Mt. Meeb って毎日道が変わるんだよっ！', '昨日のあたし、どこまで行ったか忘れちゃった！', 'だから毎日一からなの！'],
    en: ['Did you know Mt. Meeb has a new path every day?', 'I forgot how far I got yesterday!', 'So I start fresh every time!'],
  },
  neon: {
    ja: ['ジェリーマウンテンのゼリー、おいしそうじゃない？', 'あたし、跳ぶたびにちょっとお腹すいちゃう！'],
    en: ['Doesn’t the jelly on Jerry Mountain look tasty?', 'I get a little hungry every time I hop!'],
  },
  shooting: {
    ja: ['射的やったよっ！', '金の的に当たると、ピカーンってなるの！', '赤いのは撃っちゃダメなんだって！ あたし一回やっちゃった！'],
    en: ['I did the shooting booth!', 'Hit a gold one and it goes sparkle!', 'You’re not supposed to hit red ones! I did once!'],
  },
  runway: {
    ja: ['ランウェイ、今日の色の服を着たモデルさんがいっぱい歩くんだよっ！', 'あたし、客席から手をふっちゃった！'],
    en: ['At the Runway, so many models walk in today’s color!', 'I waved at them from my seat!'],
  },
  closet: {
    ja: ['ルックロッカーで、いろんな帽子かぶったよっ！', 'いまのあたしと並べたら、全部ちがう子みたい！', 'どれもかわいかった！'],
    en: ['I tried on a bunch of hats at Look Locker!', 'Next to the real me, I looked like a different kid every time!', 'All of them were cute!'],
  },
  pfp: {
    ja: ['フォトブースでね、自分でポーズ作れるんだよっ！', 'あたし、両手をばんざいにした！', '元気いっぱいの写真になったよ！'],
    en: ['At the Photo Booth you can make your own pose!', 'I put both arms way up!', 'The picture came out so cheerful!'],
  },
  fishing: {
    ja: ['海で釣りしたよっ！', '魚の影がすいーって近づいてきて、', 'あたし、声出しちゃったから逃げられた！'],
    en: ['I went fishing at the shore!', 'A fish shadow came swimming right up,', 'and I squealed so it swam away!'],
  },
  opensea: {
    ja: ['OpenSea マーケットにね、Meebits の彫刻がずらーって並んでるの！', 'あたしに似てる子、探しちゃった！'],
    en: ['The OpenSea Market has a whole row of Meebit sculptures!', 'I went looking for one that looks like me!'],
  },
  sergito: {
    ja: ['Sergito さんに会ってきたよっ！', 'あたしの服見て、「元気が出る色だね」って！', 'うれしくてスキップで帰ったの！'],
    en: ['I met Sergito!', 'He looked at my clothes and said, “Those colors make people happy!”', 'I skipped all the way home!'],
  },
  starlight: {
    ja: ['スターライトラッシュ、星の中をびゅーんって走るんだよっ！', '流れ星をいっぱい撃ったよ！', '願いごとするの忘れてた！'],
    en: ['Starlight Rush zooms you right through the stars!', 'I shot so many falling stars!', 'Forgot to make a wish though!'],
  },
  cinema: {
    ja: ['シネマ、スクリーンがすっごく大きいの！', 'Meebits のはじまりのお話、あたし最後ちょっと泣いちゃった！'],
    en: ['The Cinema screen is soooo big!', 'The Meebits origin story made me cry a little at the end!'],
  },
  traits: {
    ja: ['トレイトハントやった？', '同じ髪型の子を探すんだけど、', 'あたしと同じ子もいて、びっくりしたよっ！'],
    en: ['Have you tried Trait Hunt?', 'You look for the same hairstyle,', 'and one of them had mine! I was so surprised!'],
  },
  hiphop: {
    ja: ['ヒップホップクラブ、イスがないんだよっ！', 'だから最初から最後まで、ずーっと踊ってたの！', '楽しかったー！'],
    en: ['The Hip Hop Club has no chairs!', 'So I danced from start to finish!', 'It was the best!'],
  },
  learnArt: {
    ja: ['Learn Art で、アートの映像観たよっ！', 'むずかしいかなって思ったけど、', '色がいっぱいで楽しかった！'],
    en: ['Watched an art film at Learn Art!', 'I thought it’d be hard,', 'but there were so many colors, it was fun!'],
  },
  jazzBar: {
    ja: ['ジャズバー、ステージがすぐ近くなんだよっ！', 'サックスの音がおなかにひびいたの！'],
    en: ['At the Jazz Bar the stage is right there!', 'The sax went straight through my tummy!'],
  },
}

// ── 姉御肌（うち）─────────────────────────────
const SISTERLY: AttractionLines = {
  find: {
    ja: ['美術館、人が多いからさ、', 'ターゲット探す前に、まず深呼吸したほうがいいよ。', 'あせると、目の前にいても気づかないんだから。'],
    en: ['The museum gets packed,', 'so take a deep breath before you start looking.', 'Rush it and you’ll miss the target standing right in front of you.'],
  },
  podcast: {
    ja: ['ポッドキャストのスタジオ、たまに座って観てるんだよ。', 'マイクの前の席、あったかい雰囲気でさ。', '疲れたときにちょうどいいの。'],
    en: ['I sit in on the podcast studio sometimes.', 'The seats by the mics have a warm feel to them.', 'Just right when you’re worn out.'],
  },
  street: {
    ja: ['8th Street、知らない顔を見たら、無理せず引き返すんだよ。', 'うち、それをよく若い子に言ってるの。', '…まあ、うちもたまに見のがすけどね。'],
    en: ['On 8th Street, if you see a stranger, just turn back. Don’t push it.', 'I tell the younger ones that all the time.', '…I miss one myself now and then.'],
  },
  mountain: {
    ja: ['Mt. Meeb、毎日ルートが変わるでしょ。', '昨日のくせで跳ぶと、だいたい落ちるのよ。', '{you} も、今日の道をよく見てからにしな。'],
    en: ['Mt. Meeb changes its route every day, right?', 'Jump out of habit from yesterday and you’ll fall.', 'Look at today’s path first.'],
  },
  neon: {
    ja: ['ジェリーマウンテン、一段ずつ登ればいいんだよ。', 'うち、急いで跳ぼうとする子を見ると、つい声かけちゃう。'],
    en: ['On Jerry Mountain, just take it one step at a time.', 'When I see someone rushing their jumps, I can’t help saying something.'],
  },
  shooting: {
    ja: ['射的、赤い的は撃っちゃだめだからね。', 'うち、それ毎回横で言ってあげてるの。', 'でも自分の番になると、うちが撃つんだよね。'],
    en: ['At the shooting booth, don’t hit the red ones.', 'I always remind whoever’s playing.', 'Then it’s my turn and I’m the one who does it.'],
  },
  runway: {
    ja: ['ランウェイ、客席に空きがあったら座って観てきな。', '今日の色、けっこういいよ。', 'うち、二回観ちゃった。'],
    en: ['If there’s an open seat at the Runway, go watch.', 'Today’s color is pretty good.', 'I saw it twice.'],
  },
  closet: {
    ja: ['ルックロッカーで、友だちの髪型を一緒に選んであげたの。', 'いまの姿と並べられるから、アドバイスしやすいんだよ。'],
    en: ['Helped a friend pick a hairstyle at Look Locker.', 'You can compare with their current look, so it’s easy to give advice.'],
  },
  pfp: {
    ja: ['フォトブースでポーズを作れるようになったでしょ。', 'うち、腕を組んで立ってるやつにしたよ。', '…姉さんっぽいって言われた。'],
    en: ['You can make your own pose at the Photo Booth now.', 'I went with arms crossed, standing tall.', '…Someone said it looked very big-sister.'],
  },
  fishing: {
    ja: ['海の釣り場、子どもたちと一緒に行ったの。', 'うちは釣れなかったけど、みんなが釣れたからそれでいいんだ。'],
    en: ['Took some little ones to the shore to fish.', 'I didn’t catch anything, but they all did, so that’s fine.'],
  },
  opensea: {
    ja: ['OpenSea マーケット、彫刻がきれいに並んでるでしょ。', 'さわっちゃいけないって分かってても、つい手がのびそうになるのよ。'],
    en: ['The sculptures at the OpenSea Market are lined up so nicely.', 'I know not to touch, but my hand still wants to reach out.'],
  },
  sergito: {
    ja: ['Sergito の工房、行ってきた。', '「人のために選んだ服だね」って言われたの。', '…なんで分かったんだろ。'],
    en: ['Stopped by Sergito’s workshop.', 'He said, “You chose that outfit with other people in mind.”', '…How did he know?'],
  },
  starlight: {
    ja: ['スターライトラッシュ、けっこうスピード出るからね。', 'はじめての子には、しっかりつかまっときなって言ってるの。'],
    en: ['Starlight Rush gets pretty fast.', 'I always tell first-timers to hold on tight.'],
  },
  cinema: {
    ja: ['シネマで Meebits のはじまりを観たよ。', 'みんな最初はこうだったんだなって思うと、', 'なんか、やさしくなれるんだよね。'],
    en: ['Watched the Meebits origin story at the Cinema.', 'Seeing how everyone started out,', 'it makes you a little softer, you know?'],
  },
  traits: {
    ja: ['トレイトハント、となりの子と一緒に探したの。', '二人で見たほうが、帽子のちがいに早く気づけるんだよ。'],
    en: ['Did Trait Hunt together with the kid next to me.', 'Two pairs of eyes catch the hat differences faster.'],
  },
  hiphop: {
    ja: ['ヒップホップクラブ、イスがないから足が疲れるのよ。', 'でもみんな楽しそうだから、うちも最後までいちゃった。'],
    en: ['No chairs at the Hip Hop Club, so your feet get tired.', 'But everyone looked so happy I stayed till the end.'],
  },
  learnArt: {
    ja: ['Learn Art、座ってアートの映像を観る場所なんだけどさ。', 'となりの子が寝ちゃってて、', 'うち、そっと上着かけてあげたの。'],
    en: ['Learn Art is where you sit and watch art films.', 'The kid next to me fell asleep,', 'so I quietly draped my jacket over them.'],
  },
  jazzBar: {
    ja: ['ジャズバー、ステージの横の席がいちばんいいよ。', 'うち、いつも友だちの分まで席とっておくの。'],
    en: ['The seats by the stage are the best at the Jazz Bar.', 'I always save one for a friend too.'],
  },
}

// ── 冒険家（わたし）─────────────────────────────
// 道の話は一部だけにする（性格の決まり）。
const EXPLORER: AttractionLines = {
  find: {
    ja: ['広場の美術館、広いようで、人の多さで迷うんだよ。', 'ターゲットを探して、端から端まで歩いた。', 'いい運動になったね。'],
    en: ['The Plaza museum isn’t that big, but the crowd makes you lose your way.', 'I walked end to end hunting for the target.', 'Good exercise.'],
  },
  podcast: {
    ja: ['旅の途中で、ポッドキャストのスタジオに寄った。', 'マイクの前の席で一本観て、また歩き出したよ。'],
    en: ['Dropped by the podcast studio mid-trip.', 'Watched an episode by the mics, then hit the road again.'],
  },
  street: {
    ja: ['8th Street の路地、何度も歩いてるんだ。', 'いつもの顔ぶれは、もう覚えちゃった。', 'だから知らない顔がいると、すぐ分かるよ。'],
    en: ['I’ve walked the 8th Street alley plenty of times.', 'Know all the regulars by now.', 'So a stranger stands out right away.'],
  },
  mountain: {
    ja: ['Mt. Meeb、今日も頂上まで行ってきた。', '毎日ルートが変わるから、何回登っても新しい山なんだ。'],
    en: ['Made it to the top of Mt. Meeb again today.', 'The route changes daily, so it’s a new mountain every climb.'],
  },
  neon: {
    ja: ['ジェリーマウンテン、ゼリーの足場をひとつずつ登るんだ。', '上から見ると、山のエリア全体が見わたせるよ。'],
    en: ['Jerry Mountain has you climbing jelly blocks one by one.', 'From the top you can see the whole Mountain District.'],
  },
  shooting: {
    ja: ['山のエリアの射的、休憩がてら寄った。', '動く的を目で追うの、意外と頭がすっきりするんだよ。'],
    en: ['Stopped at the Mountain District shooting booth for a break.', 'Tracking moving targets clears your head, oddly.'],
  },
  runway: {
    ja: ['カルチャーエリアのランウェイ、通りがかりに観てきた。', '今日の色、遠くからでもすぐ分かったよ。'],
    en: ['Caught the Runway in the Culture District on my way through.', 'Today’s color was easy to spot even from far off.'],
  },
  closet: {
    ja: ['ルックロッカーで、帽子を試してみた。', '旅に合う帽子を探してたんだけど、', 'いまのが一番だって分かったよ。'],
    en: ['Tried hats at Look Locker.', 'I was hunting for one good for traveling,', 'and turns out mine’s already the best.'],
  },
  pfp: {
    ja: ['フォトブースで、歩いてる途中のポーズを作った。', 'わたしらしいでしょ。'],
    en: ['Made a mid-stride pose at the Photo Booth.', 'Pretty me, right?'],
  },
  fishing: {
    ja: ['海の釣り場、岸ぞいに歩いて魚の影を探したんだ。', '場所を変えたら、大きいのが来たよ。'],
    en: ['At the shore I walked along the edge looking for fish shadows.', 'Moved spots and a big one bit.'],
  },
  opensea: {
    ja: ['OpenSea マーケット、彫刻の数が日によってちがうんだ。', '前に来たときと、並びがちょっと変わってたよ。'],
    en: ['The number of sculptures at the OpenSea Market changes day to day.', 'The lineup was a bit different from my last visit.'],
  },
  sergito: {
    ja: ['海辺の Sergito の工房に寄ってきた。', '「よく歩く人の靴だね」って言われたよ。', 'さすがだね。'],
    en: ['Stopped by Sergito’s workshop on the beach.', 'He said, “Those are the shoes of someone who walks a lot.”', 'Sharp guy.'],
  },
  starlight: {
    ja: ['スターライトラッシュ、レールの上から見るアストロエリアがいいんだ。', '歩いてるだけじゃ見られない景色だよ。'],
    en: ['On Starlight Rush, the view of the Astro District from the rails is great.', 'You can’t see it like that on foot.'],
  },
  cinema: {
    ja: ['シネマで Meebits のはじまりを観た。', 'みんながどこから来たのか分かって、', 'このパークの地図が少し広がった気がしたよ。'],
    en: ['Saw the Meebits origin film at the Cinema.', 'Learning where everyone came from,', 'it felt like the map of this park got a little bigger.'],
  },
  traits: {
    ja: ['トレイトハント、同じ特徴の子を探すんだ。', '旅で人を見るのに慣れてるから、けっこう早いよ。'],
    en: ['Trait Hunt has you finding Meebits with the same feature.', 'I’m used to watching people on the road, so I’m pretty quick.'],
  },
  hiphop: {
    ja: ['ミュージック＆アートのヒップホップクラブ、通りまで低音が聞こえるんだ。', '気になって入ったら、そのまま踊ってた。'],
    en: ['You can hear the bass from the Hip Hop Club all the way out on the street.', 'Went in to check and ended up dancing.'],
  },
  learnArt: {
    ja: ['Learn Art で、アートの映像を観た。', '座ってるのに、遠くへ旅してるみたいな気分になったよ。'],
    en: ['Watched an art documentary at Learn Art.', 'I was sitting still, but it felt like traveling somewhere far.'],
  },
  jazzBar: {
    ja: ['歩きつかれた夜は、ジャズバーに寄るんだ。', 'ステージの横で一曲聴いたら、また明日も歩ける。'],
    en: ['On nights I’ve walked too much, I stop at the Jazz Bar.', 'One song by the stage and I’m good to walk again tomorrow.'],
  },
}

// ── 物知り（わたし・ていねい語）─────────────────────
const SAGE: AttractionLines = {
  find: {
    ja: ['広場の美術館は、来場者がとても多いんです。', 'ターゲットを探すときは、まず帽子や髪から見るといいですよ。', '遠くからでも目に入りますから。'],
    en: ['The Plaza museum gets very crowded.', 'When you’re looking for the target, start with hats and hair.', 'They catch your eye even from far away.'],
  },
  podcast: {
    ja: ['ポッドキャストのスタジオでは、Meebits のポッドキャストが観られるんです。', 'マイクの前の席が、いちばん声がよく聞こえるんですよ。'],
    en: ['At the podcast studio you can watch the Meebits podcast.', 'The seats by the mics have the clearest sound.'],
  },
  street: {
    ja: ['8th Street は、いつもの顔ぶれを覚える場所なんです。', 'わたしは、立っている場所といっしょに覚えるようにしています。'],
    en: ['8th Street is all about remembering the usual faces.', 'I memorize them together with where each one stands.'],
  },
  mountain: {
    ja: ['Mt. Meeb は、毎日ルートが変わるんです。', 'ですから、昨日の記憶はあまり当てになりません。', 'その日の山をよく見ることが大切なんですよ。'],
    en: ['Mt. Meeb has a new route every day.', 'So yesterday’s memory won’t help much.', 'What matters is reading today’s mountain.'],
  },
  neon: {
    ja: ['ジェリーマウンテンの足場は、光るゼリーでできているんです。', '色がちがっても、登りかたは同じなんですよ。'],
    en: ['The footholds on Jerry Mountain are made of glowing jelly.', 'The colors differ, but you climb them the same way.'],
  },
  shooting: {
    ja: ['射的の小屋では、金色の的をねらうんです。', '赤い的は撃ってはいけません。', 'わたしは、色をよく見てから撃つようにしています。'],
    en: ['At the shooting booth you aim for the gold targets.', 'Never the red ones.', 'I always check the color before I fire.'],
  },
  runway: {
    ja: ['ランウェイは、毎日テーマカラーが変わるんです。', 'その色を着たモデルさんが歩くんですよ。', '今日の色を見に、わたしも毎日通っています。'],
    en: ['The Runway changes its theme color every day.', 'Models wearing that color walk the catwalk.', 'I go every day to see what it is.'],
  },
  closet: {
    ja: ['ルックロッカーでは、帽子や髪を試着できるんです。', 'いまの姿と並べて見られるので、くらべやすいんですよ。'],
    en: ['At Look Locker you can try on hats and hairstyles.', 'You can see them side by side with your current look, which makes comparing easy.'],
  },
  pfp: {
    ja: ['フォトブースでは、ポーズを関節ごとに作れるようになったんです。', '頭の向きや肘の曲げかたまで、選べるんですよ。', 'わたしは、本を読んでいるようなポーズにしました。'],
    en: ['At the Photo Booth you can now set your pose joint by joint.', 'Even the tilt of your head and the bend of your elbow.', 'I made one that looks like I’m reading a book.'],
  },
  fishing: {
    ja: ['海の釣り場では、岸の近くに魚の影が見えるんです。', '影の大きさで、どんな魚かだいたい分かるんですよ。'],
    en: ['At the shore you can see fish shadows near the edge.', 'You can roughly tell what kind of fish it is by the size of the shadow.'],
  },
  opensea: {
    ja: ['OpenSea マーケットには、OpenSea に出ている Meebits が彫刻として並んでいるんです。', 'ひとつずつ、トレイトの組み合わせを見るのが楽しいんですよ。'],
    en: ['The OpenSea Market displays Meebits listed on OpenSea as sculptures.', 'I enjoy studying the trait combinations one by one.'],
  },
  sergito: {
    ja: ['Sergito さんは、海辺の工房にいらっしゃるんです。', '見た目をよく見て、ひとこと言ってくださるんですよ。', 'わたしは「よく観察する目をしている」と言われました。'],
    en: ['Sergito works in a woodshop by the sea.', 'He looks you over carefully and offers a remark.', 'He told me I have “the eyes of an observer.”'],
  },
  starlight: {
    ja: ['スターライトラッシュは、レールに乗って星空を走るんです。', '途中で流れ星を撃ち落とすんですよ。'],
    en: ['On Starlight Rush you ride rails through the starry sky.', 'Along the way you shoot down falling stars.'],
  },
  cinema: {
    ja: ['アストロエリアのシネマでは、Meebits のはじまりが観られるんです。', 'わたしはもう三回観ましたが、', '観るたびに、新しく気づくことがあるんですよ。'],
    en: ['The Cinema in the Astro District shows how the Meebits began.', 'I’ve seen it three times now,', 'and I notice something new every time.'],
  },
  traits: {
    ja: ['トレイトハントでは、同じ特徴の Meebit を探すんです。', '帽子、髪、眼鏡…', 'ひとつずつ見くらべるのが、わたしは好きなんですよ。'],
    en: ['In Trait Hunt you search for Meebits that share a feature.', 'Hats, hair, glasses…', 'I love comparing them one at a time.'],
  },
  hiphop: {
    ja: ['ヒップホップクラブには、イスがないんです。', 'みなさん、ビートに合わせて踊るんですよ。', 'わたしは、少しだけ体をゆらしていました。'],
    en: ['The Hip Hop Club has no chairs.', 'Everyone dances to the beat.', 'I swayed a little myself.'],
  },
  learnArt: {
    ja: ['Learn Art では、現代アートのドキュメンタリーが観られるんです。', '作品が生まれた背景が分かると、見えかたが変わるんですよ。'],
    en: ['Learn Art shows documentaries about modern art.', 'Once you know how a piece came about, you see it differently.'],
  },
  jazzBar: {
    ja: ['ジャズバーは、ステージのすぐ横に席があるんです。', '演奏者の息づかいまで聞こえるんですよ。'],
    en: ['The Jazz Bar has seats right beside the stage.', 'You can even hear the players breathe.'],
  },
}

// ── ロボット（本機）────────────────────────────
// カタカナは外来語と「ピピッ」だけ。
const ROBOT: AttractionLines = {
  find: {
    ja: ['ピピッ。本機は、広場の美術館でターゲットを捜索しました。', '情報：来場者が多すぎて、解析に時間がかかりました。', '評価：見つけたとき、回路があたたかくなりました。'],
    en: ['BEEP. This unit searched for the target at the Plaza museum.', 'Info: too many visitors. Analysis took a while.', 'Assessment: when I found them, my circuits felt warm.'],
  },
  podcast: {
    ja: ['本機は、ポッドキャストのスタジオでマイクの前の席に座りました。', '音声を記録しようとしましたが、', '内容がおもしろくて、記録を忘れました。'],
    en: ['This unit sat by the mics at the podcast studio.', 'I meant to record the audio,', 'but it was interesting enough that I forgot.'],
  },
  street: {
    ja: ['8th Street の顔ぶれを、本機は記憶しています。', '知らない顔を検知した場合、引き返します。', 'これは、本機の得意分野です。'],
    en: ['This unit has memorized the regulars of 8th Street.', 'Upon detecting an unfamiliar face, I turn back.', 'This is my specialty.'],
  },
  mountain: {
    ja: ['Mt. Meeb のルートを、本機は毎日記録しています。', '情報：昨日の記録は、今日は役に立ちません。', '…それでも、記録はやめられません。'],
    en: ['This unit logs the Mt. Meeb route every day.', 'Info: yesterday’s log is useless today.', '…I still can’t stop logging.'],
  },
  neon: {
    ja: ['ジェリーマウンテンの足場を検知しました。', '材質：ゼリー。', '本機の足がしずみそうで、少しこわかったです。'],
    en: ['Detected: footholds on Jerry Mountain.', 'Material: jelly.', 'I worried my feet would sink in. It was a little scary.'],
  },
  shooting: {
    ja: ['射的の的を、本機は色で判別します。', '金色：撃つ。赤色：撃たない。', '評価：本機に向いている遊びです。'],
    en: ['This unit identifies shooting booth targets by color.', 'Gold: fire. Red: hold.', 'Assessment: a game well suited to this unit.'],
  },
  runway: {
    ja: ['ランウェイで、本日のテーマカラーを検知しました。', '本機の外装も、その色に塗りたくなりました。', '…サビ止めの都合で、あきらめました。'],
    en: ['Detected today’s theme color at the Runway.', 'I wanted to paint my casing that color.', '…Gave up for rust-prevention reasons.'],
  },
  closet: {
    ja: ['本機は、ルックロッカーで帽子を試しました。', 'いまの姿と並べて比較しました。', '評価：アンテナがじゃまでした。'],
    en: ['This unit tried on a hat at Look Locker.', 'Compared it side by side with my current look.', 'Assessment: the antenna got in the way.'],
  },
  pfp: {
    ja: ['フォトブースで、本機は関節を一つずつ設定しました。', '人間らしいポーズを目指しました。', '結果：やはり、ロボットのポーズになりました。'],
    en: ['At the Photo Booth, this unit set each joint one by one.', 'I aimed for a human-like pose.', 'Result: it still came out robotic.'],
  },
  fishing: {
    ja: ['海の釣り場で、魚の影を検知しました。', '本機は防水ではありません。', '岸から、慎重に投げました。'],
    en: ['Detected fish shadows at the shore.', 'This unit is not waterproof.', 'I cast very carefully from the edge.'],
  },
  opensea: {
    ja: ['OpenSea マーケットの彫刻を、本機は一体ずつ解析しました。', '情報：本機に似た彫刻が、一体ありました。', '…少し、うれしかったです。'],
    en: ['This unit analyzed each sculpture at the OpenSea Market.', 'Info: one of them resembled me.', '…That made me a little happy.'],
  },
  sergito: {
    ja: ['Sergito の工房を訪問しました。', '本機の外装を見て、「よく手入れしてるね」と言われました。', '評価：最高のほめ言葉です。'],
    en: ['Visited Sergito’s workshop.', 'He looked at my casing and said, “You take good care of yourself.”', 'Assessment: the highest compliment.'],
  },
  starlight: {
    ja: ['スターライトラッシュで、流れ星を撃ちました。', '星を撃つのは、本機の照準機能の正しい使い方だと判断しました。'],
    en: ['Shot falling stars on Starlight Rush.', 'I concluded that shooting stars is the correct use of my targeting system.'],
  },
  cinema: {
    ja: ['シネマで、Meebits のはじまりを観ました。', '本機にも、はじまりがあったのでしょうか。', '…記録が見つかりません。'],
    en: ['Watched how the Meebits began at the Cinema.', 'Did this unit have a beginning too?', '…No record found.'],
  },
  traits: {
    ja: ['トレイトハントは、本機の得意分野です。', '帽子・髪・眼鏡を、瞬時に照合します。', '…ただし、人間のほうが早いときもあります。'],
    en: ['Trait Hunt is this unit’s specialty.', 'Hats, hair, glasses — matched instantly.', '…Although sometimes humans are faster.'],
  },
  hiphop: {
    ja: ['ヒップホップクラブで、ビートを検知しました。', '本機の関節も、勝手に動きました。', '情報：これが「踊る」ということのようです。'],
    en: ['Detected a beat at the Hip Hop Club.', 'My joints started moving on their own.', 'Info: this appears to be what “dancing” is.'],
  },
  learnArt: {
    ja: ['Learn Art で、現代アートの映像を観ました。', '本機には、よく分かりませんでした。', 'でも、分からないものを観るのは、悪くないと判断しました。'],
    en: ['Watched a modern art film at Learn Art.', 'This unit did not really understand it.', 'But I concluded that watching what I don’t understand isn’t bad.'],
  },
  jazzBar: {
    ja: ['ジャズバーのステージ横で、演奏を記録しました。', '同じ曲でも、毎回少しちがいます。', '本機は、それを「ゆらぎ」と呼ぶことにしました。'],
    en: ['Recorded a set from beside the Jazz Bar stage.', 'The same song is a little different every time.', 'I have decided to call that “wobble.”'],
  },
}

// ── フォトブースの GIF（2026-12 追加）──────────────────
// 建物は写真と同じフォトブース。動きは GIF ジェネレーターに実際にあるものだけを話す
const PHOTO_BOOTH_GIF: Record<PersonalityId, Line> = {
  street: {
    ja: ['フォトブースで、動くやつも作ってきた。GIF ってやつ。', '俺がコーヒー飲んでるだけなんだけど、', 'ずっと見てられるんだよな、これが。'],
    en: ['Made a moving one at the Photo Booth. A GIF.', 'It’s just me sipping coffee,', 'but I could watch it all day.'],
  },
  sporty: {
    ja: ['フォトブースで、バク宙の GIF を作ったぜ！', '何回見ても、ちゃんと着地してる！', '本物のオレより成功率が高い！'],
    en: ['Got a GIF of my backflip at the Photo Booth!', 'I stick the landing every single time!', 'Better record than the real me!'],
  },
  cool: {
    ja: ['フォトブースで、GIF を作った。', 'うなずくだけのやつだ。', '…返事は、あれで足りる。'],
    en: ['I made a GIF at the Photo Booth.', 'It’s just me nodding.', '…Covers most of my replies.'],
  },
  photographer: {
    ja: ['フォトブースで、写真じゃなくて GIF を作ってみたんだ。', '手を振ってるだけなのに、写真よりその子らしさが出るね。', 'ボク、ちょっとくやしかったよ。'],
    en: ['I tried a GIF at the Photo Booth instead of a photo.', 'It’s only a wave, but it shows more of who you are than a still does.', 'As a photo person, that stung a little.'],
  },
  stylish: {
    ja: ['フォトブースで、くるっと一周する GIF を作ったの。', '後ろ姿まで映るから、髪もちゃんと整えて行ったわ。', 'おしゃれは、背中にも出るのよ。'],
    en: ['I made a GIF at the Photo Booth where I turn all the way around.', 'It shows the back too, so I fixed my hair first.', 'Style shows from behind, you know.'],
  },
  bubbly: {
    ja: ['フォトブースでね、踊ってる GIF 作ったよっ！', '止まらないの！ ずーっと踊ってるの！', '見てたら、あたしも一緒に踊っちゃった！'],
    en: ['I made a dancing GIF at the Photo Booth!', 'It never stops! I just keep dancing!', 'I started dancing along with myself!'],
  },
  sisterly: {
    ja: ['フォトブースで、おじぎの GIF を作ったんだ。', 'お礼を言いたいときに、見せようと思って。', '…うち、口で言うのは照れるからさ。'],
    en: ['I made a GIF of me bowing at the Photo Booth.', 'Figured I’d show it when I want to say thanks.', '…I get shy saying it out loud.'],
  },
  explorer: {
    ja: ['フォトブースで、歩いてる GIF を作ったよ。', 'どこまで歩いても、着かないんだ。', 'わたしは、そういう道もきらいじゃない。'],
    en: ['Made a GIF of me walking at the Photo Booth.', 'I walk and walk and never get there.', 'I don’t mind a road like that.'],
  },
  sage: {
    ja: ['フォトブースで、動く画像も作ってもらいました。GIF というものです。', '首を横に振っているだけなのですが、終わりがないんです。', '何をそんなに断っているのか、自分でも気になってきました。'],
    en: ['I had a moving picture made at the Photo Booth. A GIF, they call it.', 'I’m only shaking my head, but it never ends.', 'I’ve started to wonder what I’m refusing so firmly.'],
  },
  robot: {
    ja: ['フォトブースで、本機の GIF を作りました。', '同じ動きを、正確にくり返します。', 'とても親しみを感じます。'],
    en: ['I made a GIF of this unit at the Photo Booth.', 'It repeats the same motion with perfect accuracy.', 'I feel a strong kinship with it.'],
  },
}

const GIF_SCRIPTS = (Object.keys(PHOTO_BOOTH_GIF) as PersonalityId[]).map((p) =>
  scriptMaker(p)('attr-pfp-gif', 'topic', PHOTO_BOOTH_GIF[p].ja, PHOTO_BOOTH_GIF[p].en, { attraction: 'pfp' }),
)

export const ATTRACTION_SCRIPTS: readonly TalkScript[] = [
  ...GIF_SCRIPTS,
  ...build('street', STREET),
  ...build('sporty', SPORTY),
  ...build('cool', COOL),
  ...build('photographer', PHOTOGRAPHER),
  ...build('stylish', STYLISH),
  ...build('bubbly', BUBBLY),
  ...build('sisterly', SISTERLY),
  ...build('explorer', EXPLORER),
  ...build('sage', SAGE),
  ...build('robot', ROBOT),
]
