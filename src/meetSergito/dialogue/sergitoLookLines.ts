/**
 * Sergito の「見た目の話」を増やすための追加セリフ。
 *
 * - SERGITO_TRAIT_SPECIFIC_EXTRA: trait ごとの専用セリフの追加分（sergitoDialogueData の分と合わせて使う）。
 *   元のセリフは「〇〇か。」で始まるものが多いので、ここでは書き出しを変えている。
 * - 2 行目の話の形：作るなら（craft）／色（color）／めずらしさ（rarity）／上下のバランス（balance）
 *
 * 書き方の決まり（memory-bank/parkNpcDialogue.md・meetSergitoCopyBrief.md）:
 * プレイヤーを番号で呼ばない・初対面のあいさつをしない・数字（何％など）を言わない。
 * Sergito は創業者ではない。口調は「〜だね」「〜なんだ」、二人称は「きみ」。
 */
import type { LocalizedText } from './sergitoDialogueData'

/** 見た目の特徴を文の中に入れるときの言い方 */
export type LookLabel = { ja: string; en: string }

// ---------------------------------------------------------------------------
// trait ごとの専用セリフ（追加分）
// ---------------------------------------------------------------------------

export const SERGITO_TRAIT_SPECIFIC_EXTRA: Record<string, Record<string, LocalizedText[]>> = {
  Hat: {
    'Backwards Cap': [
      { ja: '後ろ向きのつば、首の線まで続いて見える。横から見るのがいちばんだ。', en: 'The backwards brim seems to run into the neck line. Best from the side.' },
    ],
    Bandana: [
      { ja: '結び目の位置ひとつで、印象が変わる布なんだよね。そこ、ちょうどいい。', en: 'With a bandana, the knot placement changes everything. Yours is right where it should be.' },
    ],
    Brimmed: [
      { ja: 'つばが広いと、顔に小さな屋根ができる。その下の表情がいいね。', en: 'A wide brim puts a little roof over the face. The expression under it is good.' },
    ],
    Cap: [
      { ja: 'キャップって、かぶり方に性格が出る。きみのは素直な角度だ。', en: 'How someone wears a cap shows character. Yours sits at an honest angle.' },
    ],
    Headphones: [
      { ja: '頭の両側に丸があると、顔がまんなかに寄って見える。うまい形だ。', en: 'Circles on both sides pull the face to the center. Smart shape.' },
    ],
    'Snoutz Cap': [
      { ja: '頭の上でロゴが笑ってる。本人は真顔なのが、またいい。', en: 'The logo up top is grinning. You keep a straight face. Even better.' },
    ],
    'Trucker Cap': [
      { ja: '前は面で、後ろは網。一個の帽子に表と裏の話がある。', en: 'Solid in front, mesh in back. One hat, two sides to the story.' },
    ],
    'Wool Hat': [
      { ja: '毛糸の帽子は、頭を丸く見せる。顔の四角さとちょうど釣り合ってる。', en: 'A knit hat rounds off the head. It balances the squareness of the face.' },
    ],
  },
  Glasses: {
    '3D': [
      { ja: '赤と青のレンズ、片目ずつちがう世界を見てるんだね。工房はどう見えてる？', en: 'Red and blue lenses — a different world in each eye. How does the shop look?' },
    ],
    Aviators: [
      { ja: 'レンズのしずく形が、顔を少し下へ引っぱってる。落ち着いて見えるのはそのせいだ。', en: 'The teardrop lenses pull the face down a touch. That’s why you look so calm.' },
    ],
    Elvis: [
      { ja: 'そのフレーム、横に張り出してる。顔の幅をひとまわり広く見せてるね。', en: 'Those frames flare out to the sides. They make the face look a size wider.' },
    ],
    Frameless: [
      { ja: '枠がないと、レンズの光だけが残る。目の近くに小さな窓があるみたいだ。', en: 'No frame, so only the glint stays. Like little windows by the eyes.' },
    ],
    Nerdy: [
      { ja: '太い枠が目を囲ってる。話を聞くとき、すごく真剣に見えるよ。', en: 'Thick frames around the eyes. You look very serious when you listen.' },
    ],
    'Round Glasses': [
      { ja: '四角い顔に丸を二つ。それだけで、やわらかい人に見える。', en: 'Two circles on a square face. That alone makes you look gentle.' },
    ],
    Specs: [
      { ja: '細いメガネは、かけてるのを忘れそうになる。でも外すと寂しくなるやつだ。', en: 'Thin specs you almost forget you’re wearing. Take them off and something’s missing.' },
    ],
    Sunglasses: [
      { ja: '目が見えないぶん、口元と立ち方で話してる。それがちゃんと伝わってくる。', en: 'With the eyes hidden, the mouth and stance do the talking. It comes through.' },
    ],
  },
  Shirt: {
    Hoodie: [
      { ja: '肩の落ち方が自然だね。着慣れてる服だってすぐわかる。', en: 'The shoulders fall naturally. I can tell it’s a well-worn favorite.' },
    ],
    'Hoodie Up': [
      { ja: 'フードの影の中から、目だけこっちを見てる。ちょっとドキッとするね。', en: 'Just the eyes looking out from the hood’s shadow. Gives me a little jolt.' },
    ],
    'Heart Hoodie': [
      { ja: '胸のハート、大きすぎず小さすぎず。ちょうど目が止まる大きさだ。', en: 'The heart on the chest — not too big, not too small. Just enough to stop the eye.' },
    ],
    'Oversized Hoodie': [
      { ja: '袖がちょっと余ってる。その余り方まで、かわいげになってる。', en: 'The sleeves run a bit long. Even that extra length has charm.' },
    ],
    'Snoutz Hoodie': [
      { ja: 'フードつきでロゴ入り。楽な服に、ちゃんと名札をつけてきた感じだ。', en: 'Hooded, with a logo. Comfy clothes that still wear a name tag.' },
      { ja: 'あまり見かけない一枚だね。着てる人に会うと、ちょっと得した気分になる。', en: 'Not one you see often. Running into it feels like a small bit of luck.' },
    ],
    'Stylized Hoodie': [
      { ja: '胸の絵、近くで見ると線が細かい。遠くから見るのとは別の服みたいだ。', en: 'Up close, the chest art has fine lines. Almost a different garment than from afar.' },
      { ja: 'フーディって形は楽なのに、絵が入るとよそいきになる。ふしぎだね。', en: 'A hoodie is an easy shape, but add art and it turns dressy. Funny how that works.' },
    ],
    Tee: [
      { ja: '無地の一枚は、着る人の形がそのまま出る。ごまかしがきかない服だよ。', en: 'A plain tee shows the wearer as they are. No hiding in it.' },
    ],
    'Skull Tee': [
      { ja: '胸のどくろ、よく見ると笑ってるみたいだ。怖いより、愛嬌が勝ってる。', en: 'Look closely — the skull on the chest is almost smiling. Charm beats scary.' },
      { ja: 'どくろの白が、顔のほうへ視線を戻してくれる。いい配置だ。', en: 'The skull’s white bounces the eye back up to the face. Good placement.' },
    ],
    'Ghost Tee': [
      { ja: 'おばけの絵って、ちょっと抜けてるのがいいんだよね。服全体がやさしくなる。', en: 'A ghost print works because it’s a little goofy. It softens the whole outfit.' },
      { ja: '夜の工房だと、その胸のおばけがいちばん似合うかもしれない。', en: 'In the workshop at night, that chest ghost might fit best of all.' },
    ],
    'Heart Tee': [
      { ja: '小さなハートがひとつ。大声じゃなく、小声で好きって言ってる服だ。', en: 'One small heart. A shirt that says “I like it” in a whisper, not a shout.' },
      { ja: 'あまり見かけない柄だね。来てくれたお客さんの中でも、覚えてる一枚になりそうだ。', en: 'Not a print I see often. One I’ll remember among all the guests.' },
    ],
    'Logo Tee': [
      { ja: '胸の文字、つい読もうとして近づいちゃった。服に呼ばれたね。', en: 'I leaned in to read the letters on the chest. The shirt pulled me over.' },
      { ja: 'ロゴがあると、胸の高さに目印ができる。全身の地図がわかりやすくなるんだ。', en: 'A logo puts a landmark at chest height. Makes the whole figure easier to read.' },
    ],
    'Diagonal Tee': [
      { ja: '斜めの線が一本あるだけで、止まってても動いて見える。', en: 'One diagonal line, and you look like you’re moving even standing still.' },
      { ja: '線の角度、肩から腰へ流れてる。ちゃんと体に沿ってるね。', en: 'The angle runs from shoulder to hip. It follows the body well.' },
    ],
    'Tie-dyed Tee': [
      { ja: 'にじみの模様は、二つと同じのがない。その一枚はきみだけのものだね。', en: 'No two tie-dye patterns match. That one’s yours alone.' },
      { ja: '色がにじんでる境目がきれいだ。木目にちょっと似てるんだよ。', en: 'The blurred edges between colors are beautiful. A bit like wood grain.' },
    ],
    'Flamingo Tee': [
      { ja: '片足で立つ鳥を胸にのせて、本人は両足でしっかり立ってる。いい組み合わせだ。', en: 'A one-legged bird on the chest, and you standing firm on two. Nice pairing.' },
      { ja: 'めったに見ない柄だね。シーエリアの帰りなら、いちばん似合う服だよ。', en: 'A rare print. Coming back from the Sea District, nothing suits you better.' },
    ],
    'Punk Tee': [
      { ja: '尖った絵なのに、着てる本人はおだやか。その差に味があるんだ。', en: 'An edgy print, and you’re perfectly calm. The gap gives it flavor.' },
      { ja: 'めったに見ない一枚だ。棚のフィギュアにも、まだこれを着てる子はいないよ。', en: 'A rare one. None of the shelf figures wear it yet.' },
    ],
    'Invader Tee': [
      { ja: '胸のドット絵、工房のブロックと気が合いそうだ。四角い仲間だね。', en: 'The pixel art on the chest would get along with my blocks. Fellow squares.' },
      { ja: 'よく見る柄だけど、きみが着ると色の出方がちがう。', en: 'A common print, but on you the colors come out differently.' },
    ],
    'Meepet Tee': [
      { ja: '胸の子と、きみ。二人で来てくれたみたいだ。', en: 'The little one on your chest, and you. Feels like two guests walked in.' },
      { ja: '小さいキャラが胸にいると、顔までやさしく見えてくるね。', en: 'A little character on the chest makes the face look kinder too.' },
    ],
    'Snoutz Tee': [
      { ja: 'Snoutz の顔が胸にいる。きみの顔と、どっちを先に見るか迷うよ。', en: 'The Snoutz face on your chest. I can’t decide which face to look at first.' },
      { ja: 'ロゴの一枚って、着る人の明るさで見え方が変わる。今日はいい方だ。', en: 'A logo tee reads differently depending on the wearer’s energy. Today it reads well.' },
    ],
    'Snoutz Skull Tee': [
      { ja: 'どくろの怖さを、Snoutz が笑いに変えてる。胸の上で小さな劇をやってるね。', en: 'Snoutz turns the skull’s menace into a joke. A little play on your chest.' },
      { ja: 'なかなか会えない一枚だよ。見られてうれしい。', en: 'Not one I get to see often. Glad I did.' },
    ],
    Jersey: [
      { ja: 'ジャージのメッシュ、光が通って肩が軽く見えるね。', en: 'The jersey mesh lets light through. The shoulders look lighter.' },
    ],
    'Basketball Jersey': [
      { ja: '袖がないぶん、肩の形がはっきりする。立ち姿が強く見えるよ。', en: 'No sleeves, so the shoulder shape is clear. A strong stance.' },
      { ja: '試合の服で工房に来るなんて、試合のあと？ それとも前？', en: 'Game gear in the workshop — before the game, or after?' },
    ],
    'Classic Jersey': [
      { ja: '襟まわりの線が古いスポーツの形だね。今の服と並べても負けてない。', en: 'The collar trim is an old-school sports shape. Holds up next to anything new.' },
      { ja: 'すこし昔の空気がある服だ。木の工房と相性がいいよ。', en: 'There’s an older feel to it. Goes well with a wood shop.' },
    ],
    'Snoutz Jersey': [
      { ja: '運動の服に遊びのロゴ。まじめとふざけの、ちょうどまんなかだ。', en: 'Sportswear with a playful logo. Right between serious and silly.' },
      { ja: 'めったに会えない一枚だね。いいものを見せてもらった。', en: 'A rare one. Thanks for letting me see it.' },
    ],
    Suit: [
      { ja: '肩のラインがまっすぐだ。それだけで、話し方まできちんとして聞こえる。', en: 'Straight shoulder line. Even your voice sounds more composed.' },
    ],
    'Suit Jacket': [
      { ja: 'ジャケットの前が少し開いてる。きちんとしすぎない、そのすき間がいい。', en: 'The jacket’s a little open in front. That gap keeps it from being too formal.' },
      { ja: '上だけ正装っていうのは、上半身で話す人の服だね。', en: 'Formal only on top — clothes for someone who talks with their upper half.' },
    ],
    Hawaiian: [
      { ja: '花柄の中に、ちゃんと休みの日の時間が流れてる。', en: 'There’s a whole day off flowing through that floral print.' },
    ],
    'Bare Chest': [
      { ja: '服がないと、体の形そのものが作品になる。削る前の木みたいだ。', en: 'Without clothes, the body itself becomes the piece. Like wood before carving.' },
    ],
    'No Shirt': [
      { ja: '上に何も着てないのは、かなりめずらしい。思い切ったね。', en: 'Nothing on top — that’s very rare. Bold move.' },
      { ja: '上が空いてるぶん、下と頭の話がよく聞こえる。', en: 'With the top empty, the head and legs speak louder.' },
    ],
    'Halter Top': [
      { ja: '首から吊る形は、首の長さがよくわかる。すっと伸びて見えるね。', en: 'A halter shows off the neck. Yours looks long and straight.' },
      { ja: '肩が出てると、工房の光がそこに集まるんだ。いい照明になってる。', en: 'Bare shoulders gather the workshop light. You’re catching it nicely.' },
    ],
    'Tube Top': [
      { ja: '胸の帯が一本、体をまっすぐ横切ってる。全身の水平線になってるね。', en: 'One band across the chest. It’s the horizon line of the whole figure.' },
      { ja: '短い服は、上と下の境目がはっきりする。そこがきれいに決まってる。', en: 'A short top makes the top-bottom break clear. Yours lands cleanly.' },
    ],
    Windbreaker: [
      { ja: '海風の中でも歩けそうな服だね。ここに来るのにぴったりだ。', en: 'You could walk through the sea wind in that. Perfect for getting here.' },
      { ja: 'つるっとした生地は、光の筋がきれいに出る。肩のところ、見てごらん。', en: 'Smooth fabric shows clean streaks of light. Look at your shoulders.' },
    ],
    'CGA Shirt': [
      { ja: 'あの四色、ぼくも好きなんだ。限られた色で描くと、かえって形が立つ。', en: 'I love those four colors. Fewer colors make the shapes stand out more.' },
      { ja: 'めったに見ない一枚だね。古い画面の光を着て来たみたいだ。', en: 'A rare one. Like you walked in wearing the glow of an old screen.' },
    ],
    'Glyph Shirt': [
      { ja: '胸の記号、意味はわからないけど、形がきれいだ。それで十分だよ。', en: 'I can’t read the symbols on the chest, but the shapes are beautiful. That’s enough.' },
      { ja: 'ほとんど見かけない一枚だよ。今日ここで会えたのは運がいい。', en: 'Almost never see this one. Lucky it walked in today.' },
    ],
    Lines: [
      { ja: '細い線が並ぶと、体の丸みがよくわかる。線が曲がるところに形があるんだ。', en: 'Rows of thin lines show the body’s curves. The shape lives where the lines bend.' },
      { ja: 'すっきりした柄だね。ほかを何にしても、受け止めてくれる服だ。', en: 'A clean pattern. It’ll take whatever else you pair with it.' },
    ],
    'Long-sleeved': [
      { ja: '袖が手首まであると、腕の動きがゆっくりに見える。落ち着いた人の服だね。', en: 'Sleeves to the wrist make the arms look unhurried. A calm person’s shirt.' },
      { ja: '一枚で完結してる服だ。余計なものを足さない判断がいい。', en: 'A shirt that stands on its own. Good call not adding more.' },
    ],
  },
  Overshirt: {
    'Athletic Jacket': [
      { ja: '袖のラインが腕を長く見せてる。歩くと、もっときれいだろうね。', en: 'The sleeve stripes make the arms look longer. Even better when you walk, I bet.' },
    ],
    'Collar Shirt': [
      { ja: '襟がちゃんと立ってる。そこだけで、今日は大事な日に見えるよ。', en: 'The collar stands up properly. That alone makes today look like a big day.' },
    ],
    'Jean Jacket': [
      { ja: '色が少し抜けてるところがいい。着た時間がそのまま出てる。', en: 'I like where the color has faded. The time you’ve spent in it shows.' },
    ],
    'Leather Jacket': [
      { ja: '革は着るほど体の形になる。そのジャケット、もうきみの形になりかけてる。', en: 'Leather takes the body’s shape over time. That jacket is already becoming yours.' },
    ],
    Trenchcoat: [
      { ja: '長いコートって、入ってくるときがいちばんかっこいいんだ。さっき見たよ。', en: 'A long coat looks best on the way in. I caught it just now.' },
    ],
  },
  Pants: {
    'Athletic Shorts': [
      { ja: '膝が出てると、立ち方がよくわかる。まっすぐでいい足だ。', en: 'Bare knees show how you stand. Straight, good legs.' },
    ],
    'Cargo Pants': [
      { ja: 'そのポケット、工具を入れたら便利そうだ。ちょっとうらやましい。', en: 'Those pockets would be handy for tools. I’m a little jealous.' },
    ],
    Leggings: [
      { ja: 'ぴったりした下は、上の服をふくらませて見せる。上下の差がいいね。', en: 'Fitted below makes the top look fuller. Nice contrast between the two.' },
    ],
    'Short Leggings': [
      { ja: '膝下が見えると、全身の比率が変わる。脚が長く見えるよ。', en: 'Showing the lower leg changes the proportions. Your legs look longer.' },
      { ja: '動きやすそうな下だね。工房の中を一周してもらいたくなる。', en: 'Easy to move in. Makes me want you to take a lap around the shop.' },
    ],
    'Regular Pants': [
      { ja: 'まっすぐな脚の線。シンプルな下ほど、立ち方の上手さが出るんだ。', en: 'A straight leg line. The simpler the pants, the more the stance shows.' },
    ],
    'Ripped Jeans': [
      { ja: '破れ方って、人によってちがうんだよね。きみのは、膝の位置がいい。', en: 'Everyone’s rips are different. Yours sit right at the knee.' },
    ],
    Skirt: [
      { ja: 'すそが広がると、足元に三角ができる。全身がしっかり床に立って見える。', en: 'The flare makes a triangle at the base. The whole figure looks well grounded.' },
    ],
    'Suit Pants': [
      { ja: '折り目がまっすぐ一本通ってる。脚の線を、定規みたいにきれいにしてる。', en: 'A single straight crease. It rules the leg line like a straightedge.' },
    ],
    Trackpants: [
      { ja: '横のラインが、脚を縦に長く見せてる。うまくできた服だ。', en: 'The side stripe makes the legs look taller. Well-made pants.' },
      { ja: 'いつでも走り出せそうな下だね。でも今日はゆっくりしていって。', en: 'Pants ready to break into a run. Stay a while today, though.' },
    ],
  },
  Shoes: {
    Sneakers: [
      { ja: '靴ひもの結び方まで、ちゃんと見えるよ。几帳面なんだね。', en: 'I can see how carefully the laces are tied. You’re meticulous.' },
    ],
    'Neon Sneakers': [
      { ja: '足元が光ってるみたいだ。夜のパークでも、きみの歩いた跡がわかりそう。', en: 'Your feet practically glow. I could follow your trail through the park at night.' },
      { ja: '派手な靴は、上を落ち着かせてくれる。重心が下にあるっていいね。', en: 'Loud shoes calm the top half. Good to have the weight down low.' },
    ],
    'High Boots': [
      { ja: 'ブーツが膝のほうまで来てる。脚の半分を靴が引き受けてるね。', en: 'The boots ride up toward the knee. They carry half the leg.' },
    ],
    Workboots: [
      { ja: 'つま先がしっかりしてる。何か落としても平気そうだ。工房向きだね。', en: 'Solid toes. Safe if something drops. Workshop-ready.' },
    ],
    'Urban Boots': [
      { ja: '街の石畳を歩いてきた靴だ。砂の上だと、ちょっと照れてるみたい。', en: 'Shoes made for city streets. On sand they look a little shy.' },
      { ja: '底がしっかりしてると、立ち姿がぶれない。きみはずっとまっすぐだ。', en: 'A firm sole keeps the stance steady. You’ve stood straight this whole time.' },
    ],
    Sandals: [
      { ja: 'つま先が見えると、全身がのんびりして見える。海の近くにはそれがいい。', en: 'Open toes make the whole figure look relaxed. Right for being by the sea.' },
      { ja: '砂を払わずに来たでしょ。床が少しざらざらしてる。いいんだよ。', en: 'You didn’t brush off the sand, did you. The floor’s a little gritty. That’s fine.' },
    ],
    Slides: [
      { ja: 'かかとが自由な靴は、歩く音が軽い。入ってくる音でわかったよ。', en: 'Open-heeled shoes make a light sound. I heard you coming.' },
      { ja: '気取らない足元だね。上の服がちゃんとしてるから、ちょうどいい力の抜け方だ。', en: 'Unfussy feet. With a sharp top, it’s just the right amount of ease.' },
    ],
    Canvas: [
      { ja: 'よく見る靴だけど、汚れ方は一人ずつちがう。きみのは、たくさん歩いた靴だね。', en: 'Common shoes, but everyone scuffs them differently. Yours have walked a lot.' },
      { ja: 'つま先のゴムの白が、足元に区切りをつけてる。全身が締まって見えるよ。', en: 'The white rubber toe marks the end of the figure. Tightens the whole look.' },
    ],
    Basketball: [
      { ja: '足首のまわりがしっかり守られてる。跳ぶ準備ができてる靴だ。', en: 'The ankles are well protected. Shoes ready to jump.' },
      { ja: '底が厚いと、ほんの少し背が高く見える。気づいてた？', en: 'Thick soles make you look a touch taller. Did you know?' },
    ],
    Classic: [
      { ja: '昔からある形には、理由があるんだ。その靴は、どの服にも合う。', en: 'Old shapes stick around for a reason. Those shoes go with anything.' },
      { ja: '足元が静かだと、上の服の話がよく聞こえる。いい引き方だね。', en: 'Quiet feet let the clothes above speak. Nice restraint.' },
    ],
    'High Tops': [
      { ja: '足首を包む靴は、立ち方を少し強くする。踏ん張りがきいてるね。', en: 'Shoes that wrap the ankle strengthen the stance. You look well planted.' },
      { ja: 'ひもが上まで続いてる。脚と靴の境目が、きれいにつながってるよ。', en: 'The laces go all the way up. Leg and shoe flow together nicely.' },
    ],
    Running: [
      { ja: '軽そうな靴だ。ここまで走ってきた？ 息は落ち着いてるみたいだけど。', en: 'Light-looking shoes. Did you run here? Your breathing seems calm.' },
      { ja: '底のカーブがきれいだね。前へ進む形をしてる。', en: 'Lovely curve on the sole. A shape that leans forward.' },
    ],
    Skater: [
      { ja: 'つま先が少しすれてる。ちゃんと使ってる靴は、見ていて気持ちいい。', en: 'The toes are a bit scuffed. Shoes that get used are a pleasure to see.' },
      { ja: '平たくて広い靴は、床をしっかりつかむ。立ち姿が安定してるのはそのおかげだ。', en: 'Flat, wide shoes grip the floor. That’s why your stance looks so steady.' },
    ],
    'LL Baby Blue': [
      { ja: '足元だけ、やさしい空の色だね。床の木の色とよく合う。', en: 'Soft sky blue, just at the feet. It goes well with the wood floor.' },
      { ja: 'その水色、塗料で作ろうとすると、白をかなり入れないと出ないんだ。', en: 'To mix that light blue in paint, you need a lot of white.' },
      { ja: 'ほかがどんな色でも、その靴が全体を明るくしてる。', en: 'Whatever else you wear, those shoes brighten the whole look.' },
    ],
    'LL High Tops': [
      { ja: '足首まである LL の靴か。めずらしい形を、ふつうの顔で履いてる。', en: 'LL shoes up to the ankle. A rare shape, worn like it’s nothing.' },
      { ja: '高さのある靴は、全身の重心を下げる。どっしり見えていいね。', en: 'Tall shoes lower the center of gravity. You look nicely grounded.' },
      { ja: 'あまり見かけない靴だね。棚のフィギュアにも、まだ履かせてないんだ。', en: 'Not a shoe I see much. None of my shelf figures wear it yet.' },
    ],
    'LL Orange': [
      { ja: '足元のオレンジが、夕方の光みたいだ。一日じゅう夕方を連れて歩いてるね。', en: 'That orange at the feet looks like evening light. You carry sunset with you all day.' },
      { ja: 'オレンジの靴は勇気がいる。ちゃんと似合わせてるのがすごいよ。', en: 'Orange shoes take nerve. You make them work.' },
      { ja: '下が明るいと、目が上から下まで一往復するんだ。全身を見てもらえる靴だね。', en: 'Bright shoes send the eye top to bottom and back. They get the whole figure seen.' },
    ],
    'LL Tall': [
      { ja: '背の高い靴だね。いつもより少し上から工房を見てる気分？', en: 'Tall shoes. Does the workshop look different from up there?' },
      { ja: '底が高いと、立ち方が変わる。少し胸を張って見えるよ。', en: 'A high sole changes your posture. You look like you’re standing proud.' },
      { ja: 'めったに見ない形だ。どうやって作られてるのか、底を見せてほしいくらいだよ。', en: 'A rare shape. I’d love a look at the sole to see how it’s built.' },
    ],
    'LL Retro': [
      { ja: '少し昔の形をした靴だね。古いのに、古く見えない。', en: 'Shoes with an older shape. Old, but they don’t look dated.' },
      { ja: '昔の形を今の足に合わせる。ぼくがフィギュアでやりたいことと同じだ。', en: 'An old shape fitted to today’s feet. That’s what I try to do with figures.' },
      { ja: 'めずらしい靴だよ。ここに来る人の中でも、そう何人もいない。', en: 'Rare shoes. Not many guests come in wearing them.' },
    ],
    'LL RGB': [
      { ja: '赤と緑と青。光の三色が、足元にそろってる。', en: 'Red, green, and blue. All three colors of light, right at your feet.' },
      { ja: '色が多いのに、靴の形がしっかりしてるから散らからないんだ。', en: 'Lots of color, but the solid shape keeps it from getting messy.' },
      { ja: 'めったに会えない靴だね。今日は工房の床がにぎやかだ。', en: 'A rare pair. The workshop floor is lively today.' },
    ],
    'LL Moonboots': [
      { ja: '月を歩くための靴で、木の床に立ってる。一歩ずつ、ふわっとしてそうだ。', en: 'Shoes for walking on the moon, standing on a wood floor. Every step must feel floaty.' },
      { ja: 'ぽってりした靴は、全身をかわいく見せる。うまい足元だね。', en: 'Puffy boots make the whole figure look sweet. Smart footwear.' },
      { ja: 'めったに見ない靴だよ。アストロエリアの帰りかと思った。', en: 'Rare boots. I thought you’d come back from the Astro District.' },
    ],
    'LL 86': [
      { ja: 'その靴、ずいぶん前の年の空気をまとってる。いい年だったんだろうね。', en: 'Those shoes carry the air of some year long ago. Must have been a good one.' },
      { ja: 'ほとんど見かけない靴だ。足元を見るまで、気づかなかったのがくやしい。', en: 'Almost never see these. I’m annoyed I didn’t notice them sooner.' },
      { ja: '形がすっきりしてる。古い道具みたいな、まじめな靴だね。', en: 'A clean shape. Earnest shoes, like a good old tool.' },
    ],
    'LL Alien': [
      { ja: 'その靴、どこの星から来たんだい？ 地面との付き合い方がちがう。', en: 'Which planet are those shoes from? They treat the ground differently.' },
      { ja: 'ほとんど会えない靴だよ。今日、この工房に来てくれてよかった。', en: 'Shoes I almost never meet. Glad they came into the shop today.' },
      { ja: 'ふしぎな形なのに、ちゃんと足の形に沿ってる。よく考えて作られてるね。', en: 'A strange shape, but it follows the foot. Thoughtfully made.' },
    ],
    'No Shoes': [
      { ja: '裸足で来たの？ 木の床は気持ちいいでしょ。', en: 'Barefoot? The wood floor feels nice, right?' },
      { ja: '靴がないと、足の形そのものが見える。めったにない来かただね。', en: 'No shoes, so the feet themselves show. A rare way to arrive.' },
    ],
  },
  Beard: {
    Big: [
      { ja: 'その髭、顔の半分を引き受けてる。口元の表情は、髭の動きで読むんだね。', en: 'That beard takes half the face. I read your expression by how it moves.' },
      { ja: '髭が大きいと、顔の下に重心ができる。どっしりした人に見えるよ。', en: 'A big beard puts weight low on the face. You look steady.' },
    ],
    Full: [
      { ja: '顎まわりがしっかり埋まってる。横顔の輪郭が、すごくはっきりしてる。', en: 'The jaw is fully covered. Your profile is crisp.' },
      { ja: '手入れのいい髭だね。毎朝の時間が見える。', en: 'A well-kept beard. I can see the morning routine in it.' },
    ],
    Stubble: [
      { ja: 'うっすらした髭は、顔に影をひとつ足す。大人っぽく見えるね。', en: 'Light stubble adds one more shadow to the face. You look grown-up.' },
      { ja: '剃るか迷った跡みたいで、そこが人間らしい。', en: 'Looks like you debated shaving. That’s the human part.' },
    ],
    Mustache: [
      { ja: '鼻の下に一本の線。それだけで、顔に句読点がつくんだ。', en: 'One line under the nose. Like punctuation for the face.' },
      { ja: '口ひげのある顔は、笑ったときに形が変わる。ちょっと笑ってみて。', en: 'A mustache changes shape when you smile. Try smiling for me.' },
    ],
    'Biker Mustache': [
      { ja: '口の両側に下りる髭は、顔を縦に長く見せる。渋い形だね。', en: 'A mustache that drops at the corners makes the face look longer. Rugged.' },
      { ja: 'その髭、風を受けて走ってきた顔に見える。似合ってるよ。', en: 'That mustache looks like it’s ridden through the wind. Suits you.' },
    ],
    Muttonchops: [
      { ja: '頬の髭が顔を横に広げてる。正面から見ると、どっしりした額縁みたいだ。', en: 'The cheek whiskers widen the face. From the front, like a sturdy frame.' },
      { ja: '顎は出して、頬だけ髭。めずらしい選び方だね。', en: 'Clean chin, whiskered cheeks. An uncommon choice.' },
    ],
    'Medical Mask': [
      { ja: 'マスクの上の目、よく笑ってるのがわかるよ。', en: 'I can tell your eyes are smiling above the mask.' },
      { ja: '顔の半分が白いと、目の色がよく見える。いい対比だ。', en: 'With half the face in white, the eyes really show. Nice contrast.' },
    ],
  },
  Earring: {
    'Gold Earring': [
      { ja: '片耳だけ光ってると、顔に向きができる。こっち側から見るのがいいね。', en: 'One ear glinting gives the face a direction. This side is the one to see.' },
      { ja: '小さな金ひとつ。工房の明かりを、ちゃんと拾ってる。', en: 'One small bit of gold. It catches the workshop light just right.' },
    ],
    'Gold Earrings': [
      { ja: '両耳で光ると、顔のまわりに小さな枠ができる。きちんと見えるね。', en: 'Glints on both ears make a little frame around the face. Very put-together.' },
      { ja: '左右そろった金って、迷いのない人に見えるんだ。', en: 'Matching gold on both sides makes someone look decisive.' },
    ],
    'Gold Hoops': [
      { ja: '輪っかは、首を動かすたびに揺れて見える。止まってても動きがあるんだ。', en: 'Hoops seem to sway every time you turn. Motion, even standing still.' },
      { ja: '円が二つ、顔の横にある。四角い顔に、ちょうどいい丸だね。', en: 'Two circles beside the face. Just the right curves for a square face.' },
    ],
  },
  Tattoo: {
    Yes: [
      { ja: '腕の模様、よく見せて。…うん、線の迷いがない。', en: 'Let me see the arm art. …Yes, the lines don’t hesitate.' },
      { ja: 'タトゥーがあると、服を着てても肌の話が続くんだ。いいね。', en: 'With a tattoo, the skin keeps talking even under clothes. Nice.' },
      { ja: '体に描いた絵は、いっしょに歳をとる。木彫りと少し似てるよ。', en: 'Art on the body ages with you. A bit like carved wood.' },
    ],
  },
}

// ---------------------------------------------------------------------------
// 作るなら（Sergito が、その部分をフィギュアにするときの話）
// 特徴の ID（buildFeatures の id）ごと
// ---------------------------------------------------------------------------

export const SERGITO_CRAFT_LINES: Record<string, LocalizedText[]> = {
  type: [
    { ja: 'その体をフィギュアにするなら、まず全体の輪郭から削るね。細かいところはそのあとだ。', en: 'If I made a figure of that body, I’d carve the outline first. Details come later.' },
    { ja: 'その形は、木目を縦に通すと映えると思う。もう頭の中で削りはじめてるよ。', en: 'That shape would look great with the grain running vertical. I’m already carving it in my head.' },
    { ja: 'ふつうの体と比べると、立たせ方がむずかしい形なんだ。だから作りがいがある。', en: 'It’s a tricky shape to stand upright compared to most. That’s what makes it worth making.' },
  ],
  overshirt: [
    { ja: '羽織りを作るときは、体と別に削って重ねるんだ。そのほうが厚みが出る。', en: 'For an outer layer, I carve it separately and fit it over. Gives it real thickness.' },
    { ja: 'そのはおりもの、肩のところで布が折れてるでしょ。木でそれを出すのが楽しいんだ。', en: 'See how the fabric folds at the shoulder? Getting that in wood is the fun part.' },
  ],
  hat: [
    { ja: '帽子のつばは、削るといちばん割れやすいところなんだ。その帽子なら三回は失敗するね。', en: 'A brim is the easiest part to crack when carving. Yours would take me three tries.' },
    { ja: 'フィギュアの帽子は、最後にかぶせるんだ。かぶせた瞬間に、その子の顔が決まる。', en: 'On a figure, the hat goes on last. The moment it does, the face is set.' },
  ],
  glasses: [
    { ja: 'メガネをフィギュアにすると、ほんとうに細い線になる。息を止めて塗るところだよ。', en: 'Glasses on a figure are very thin lines. I hold my breath painting those.' },
    { ja: 'その枠、木じゃなくて細い針金で作りたいな。そのほうが光がきれいに出る。', en: 'I’d make those frames from fine wire, not wood. The light would catch better.' },
  ],
  shirt: [
    { ja: 'シャツは体といっしょに削るんだ。だから、服のしわは体の形で決まる。', en: 'I carve the shirt with the body. So the wrinkles follow the body’s shape.' },
    { ja: 'その服の柄を描くなら、いちばん細い筆を出さないとね。', en: 'To paint that shirt, I’d need my finest brush.' },
  ],
  pants: [
    { ja: 'ズボンは脚の立ち方で形が変わるんだ。フィギュアを作るときは、そこからはじめる。', en: 'Pants change shape with the stance. I start a figure from there.' },
    { ja: 'その下を作るなら、膝の角度を何回も直すと思う。そこが自然に見えるかどうかなんだ。', en: 'If I made those pants, I’d fix the knee angle again and again. That’s what makes it look natural.' },
  ],
  shoes: [
    { ja: '靴はフィギュアの土台でもあるんだ。その靴なら、しっかり立つ子になるね。', en: 'Shoes are also a figure’s base. With those, it would stand nice and firm.' },
    { ja: '足元を作るときは、いつも小さいやすりを使う。その靴の形、削ってみたいな。', en: 'I always use a tiny file for feet. I’d love to try carving those shoes.' },
  ],
  earring: [
    { ja: '耳飾りは、フィギュアだと金の点ひとつ。その点を置く位置で、一時間迷うんだ。', en: 'On a figure, an earring is one dot of gold. I spend an hour deciding where it goes.' },
  ],
  hair: [
    { ja: '髪は一本ずつじゃなく、かたまりで削るんだ。その髪なら、三つのかたまりで作れそう。', en: 'I carve hair in clumps, not strands. Yours would take about three.' },
    { ja: 'その髪型、横から削るか上から削るか、迷うところだね。', en: 'With that hairstyle, I can’t decide whether to carve from the side or the top.' },
  ],
  beard: [
    { ja: '髭を彫るときは、刃を寝かせて細かく刻むんだ。その髭なら、半日はかかるね。', en: 'For a beard, I lay the blade flat and make tiny cuts. Yours would take half a day.' },
  ],
  tattoo: [
    { ja: 'タトゥーをフィギュアに入れるなら、彫らずに描くね。線がやわらかく出るから。', en: 'For a tattoo on a figure, I’d paint it, not carve it. The lines come out softer.' },
  ],
}

// ---------------------------------------------------------------------------
// 色の話（主役の特徴に色があるとき）
// ---------------------------------------------------------------------------

type ColorFamily = 'dark' | 'light' | 'red' | 'warm' | 'cool' | 'pattern' | 'material'

export const SERGITO_COLOR_FAMILY: Record<string, ColorFamily> = {
  Dark: 'dark',
  Black: 'dark',
  'Dark Gray': 'dark',
  Charcoal: 'dark',
  Gray: 'light',
  White: 'light',
  Silver: 'light',
  Bleached: 'light',
  Red: 'red',
  'Dark Red': 'red',
  'Dyed Red': 'red',
  Yellow: 'warm',
  Brown: 'warm',
  Blond: 'warm',
  Blonde: 'warm',
  Auburn: 'warm',
  Gold: 'warm',
  Orange: 'warm',
  Tan: 'warm',
  Purple: 'cool',
  'Purple Dye': 'cool',
  Magenta: 'cool',
  Green: 'cool',
  Blue: 'cool',
  'Light Blue': 'cool',
  Teal: 'cool',
  Cyan: 'cool',
  Pink: 'cool',
  Camo: 'pattern',
  'Blue Camo': 'pattern',
  'Green Plaid': 'pattern',
  'Red Plaid': 'pattern',
  'Leopard Print': 'pattern',
  Argyle: 'pattern',
  Rainbow: 'pattern',
  Denim: 'material',
  Luxe: 'material',
  Posh: 'material',
}

/** 色の系統ごと。c は色の名前（「赤」「Red」など） */
const COLOR_FAMILY_LINES: Record<ColorFamily, (c: LookLabel) => LocalizedText[]> = {
  dark: (c) => [
    { ja: `${c.ja}は、黒い塗料を一回で塗らないのがコツなんだ。何度も重ねると、深い色になる。`, en: `The trick with ${c.en} is never painting it in one coat. Layer it, and it gets deep.` },
    { ja: `暗い色は形をはっきりさせる。その${c.ja}のおかげで、輪郭がくっきりしてるよ。`, en: `Dark colors sharpen shapes. That ${c.en} gives you a crisp outline.` },
    { ja: `${c.ja}って、工房の明かりの下だと少しだけ茶色っぽく見えるんだ。木の色をもらってるんだね。`, en: `Under the workshop lights, ${c.en} looks a touch brown. It borrows from the wood.` },
  ],
  light: (c) => [
    { ja: `${c.ja}は光をよく返す。そこだけ明かりが一段明るく見えるよ。`, en: `${c.en} reflects light well. That spot looks a step brighter.` },
    { ja: `明るい色の部分は、塗るときにいちばん気をつかうんだ。ほこりがすぐ目立つからね。`, en: `Light colors are the hardest to paint. Every speck of dust shows.` },
    { ja: `その${c.ja}、まわりの色を静かに受け止めてる。いい土台の色だね。`, en: `That ${c.en} quietly takes in the colors around it. A good base color.` },
  ],
  red: (c) => [
    { ja: `その${c.ja}、塗料棚の赤だと、三番目の瓶がいちばん近いかな。`, en: `For that ${c.en}, the third red jar on my paint shelf would be closest.` },
    { ja: `赤は、少しの面積で全体を引っぱる色なんだ。きみはその使い方がうまい。`, en: `Red pulls the whole figure with just a little area. You use it well.` },
    { ja: `${c.ja}を見ると、手が勝手に筆を探しちゃうんだ。いい赤だよ。`, en: `Seeing ${c.en} makes my hand reach for a brush. That’s a good red.` },
  ],
  warm: (c) => [
    { ja: `${c.ja}は、木の色と仲がいいんだ。この工房に入ると、ちょっと落ち着いて見える。`, en: `${c.en} gets along with wood. In this workshop, it looks right at home.` },
    { ja: `あたたかい色が一つあると、全身の温度が上がる。その${c.ja}がそうだね。`, en: `One warm color raises the temperature of the whole figure. That ${c.en} does it.` },
    { ja: `その${c.ja}、夕方の窓の光が当たったら、もっときれいだろうな。`, en: `That ${c.en} would glow in the evening window light.` },
  ],
  cool: (c) => [
    { ja: `${c.ja}って、木の工房の中だと浮き上がって見えるんだ。いい目立ち方をしてる。`, en: `${c.en} stands out against all this wood. In a good way.` },
    { ja: `その${c.ja}、混ぜて作るなら、何色と何色かな…。ちょっと考えさせて。`, en: `If I mixed that ${c.en}, which colors would I use… Let me think about it.` },
    { ja: `${c.ja}は、外の海の色とも相性がいい。ここまで来る道で、映えてただろうね。`, en: `${c.en} goes well with the sea outside. It must have looked great on the way here.` },
  ],
  pattern: (c) => [
    { ja: `${c.ja}の柄は、フィギュアだと一番手間がかかるんだ。筆を三本使い分けるよ。`, en: `${c.en} is the most work on a figure. I switch between three brushes.` },
    { ja: `柄ものは、遠くからと近くからで見え方が変わる。その${c.ja}もそうだね。`, en: `Patterns look different near and far. That ${c.en} does too.` },
    { ja: `その${c.ja}、柄の向きがちゃんと体に沿ってる。だから散らかって見えないんだ。`, en: `The ${c.en} pattern follows the body. That’s why it never looks messy.` },
  ],
  material: (c) => [
    { ja: `${c.ja}は色というより、生地の顔なんだよね。光の当たり方でそれがわかる。`, en: `${c.en} is less a color than the face of the fabric. You can tell from how the light hits it.` },
    { ja: `その${c.ja}の質感、塗料で出すのはむずかしいんだ。つやを少しだけ残すのがコツ。`, en: `That ${c.en} texture is hard to get with paint. The trick is leaving just a little sheen.` },
  ],
}

/** 柄・素材の色だけの専用セリフ */
const COLOR_SPECIFIC_LINES: Record<string, LocalizedText[]> = {
  Camo: [
    { ja: '迷彩なのに、ここではちっとも隠れてないね。むしろ目立ってる。', en: 'Camo, and you’re not hiding at all in here. If anything, you stand out.' },
  ],
  'Blue Camo': [
    { ja: '青い迷彩って、海の中に隠れるための色みたいだ。シーエリアにぴったりだね。', en: 'Blue camo looks made for hiding in the ocean. Perfect for the Sea District.' },
  ],
  'Green Plaid': [
    { ja: '緑のチェック、森の小屋にいそうな色だ。木の工房にもよく似合う。', en: 'Green plaid looks like a forest cabin. It suits a wood shop too.' },
  ],
  'Red Plaid': [
    { ja: '赤いチェックは、木を切る人の柄なんだよ。ぼくより職人っぽいかもしれない。', en: 'Red plaid is a woodcutter’s pattern. You might look more like a craftsman than me.' },
  ],
  'Leopard Print': [
    { ja: 'ヒョウ柄を着こなせる人は多くないよ。強い柄に、きみが負けてない。', en: 'Not many people can pull off leopard. That bold print doesn’t overpower you.' },
  ],
  Argyle: [
    { ja: 'アーガイルのひし形、きれいに並んでる。几帳面な人の柄だね。', en: 'The argyle diamonds line up neatly. A pattern for a meticulous person.' },
  ],
  Rainbow: [
    { ja: '虹色か。塗料棚の瓶、ほとんど全部使わないと作れない色だよ。', en: 'Rainbow. I’d have to use nearly every jar on my paint shelf for that.' },
    { ja: 'めったに見ない色だね。工房がいっぺんに明るくなった。', en: 'A rare color. The whole workshop just lit up.' },
  ],
  Denim: [
    { ja: 'デニムの青は、着るほどいい色になる。いまがちょうどいいところだね。', en: 'Denim blue gets better the more you wear it. Yours is at a good stage.' },
  ],
  Luxe: [
    { ja: 'その生地、光の吸い込み方がちがう。いい素材を選んだね。', en: 'That fabric drinks in the light differently. You picked good material.' },
  ],
  Posh: [
    { ja: '上品な生地だね。工房の木くずがつかないか、ちょっと心配になるよ。', en: 'An elegant fabric. I worry a bit about the wood shavings getting on it.' },
  ],
}

export function getColorLines(color: string, label: LookLabel): LocalizedText[] {
  const family = SERGITO_COLOR_FAMILY[color]
  const familyLines = family ? COLOR_FAMILY_LINES[family](label) : []
  return [...(COLOR_SPECIFIC_LINES[color] ?? []), ...familyLines]
}

// ---------------------------------------------------------------------------
// めずらしさの話（20,000 体の中で、その trait が少ないか多いか。数字は言わない）
// ---------------------------------------------------------------------------

export function getRareLines(f: LookLabel): LocalizedText[] {
  return [
    { ja: `その${f.ja}、めったに見ないんだ。ここに来たお客さんの中でも、思い出せるのは少しだけだよ。`, en: `I rarely see ${f.en}. I can only remember a few guests who wore it.` },
    { ja: `${f.ja}は、なかなか会えない。今日はいい日だ。`, en: `${f.en} is hard to come by. Today’s a good day.` },
    { ja: `棚のフィギュアにも、${f.ja}はまだいないんだ。作るなら、きみを手本にしたい。`, en: `None of my shelf figures has ${f.en} yet. If I make one, I want you as the model.` },
    { ja: `めずらしいものを、めずらしそうに見せない。その${f.ja}、自然に着こなしてるね。`, en: `You wear rare things like they’re nothing. That ${f.en} looks completely natural.` },
  ]
}

export function getCommonLines(f: LookLabel): LocalizedText[] {
  return [
    { ja: `${f.ja}はよく見かける。でも、きみのは着方がちがうんだ。`, en: `I see ${f.en} a lot. But you wear it differently.` },
    { ja: `みんなが選ぶ${f.ja}を選ぶのは、実はいちばんむずかしいんだよ。差が出るからね。`, en: `Choosing ${f.en}, which everyone picks, is actually the hardest. The differences show.` },
    { ja: `よくある${f.ja}なのに、ほかの子と並んでもきみだとわかる。そこがいいね。`, en: `Common ${f.en}, but I’d still pick you out of a lineup. That’s the good part.` },
  ]
}

// ---------------------------------------------------------------------------
// 上下のバランスの話（上半身の特徴と、下半身の特徴）
// ---------------------------------------------------------------------------

export function getBalanceLines(top: LookLabel, bottom: LookLabel): LocalizedText[] {
  return [
    { ja: `上は${top.ja}、下は${bottom.ja}。上と下で、ちょうど話がつながってる。`, en: `${top.en} on top, ${bottom.en} below. The top and bottom carry one story.` },
    { ja: `${top.ja}で目を引いて、${bottom.ja}で地面に下ろす。全身の流れがきれいだ。`, en: `${top.en} catches the eye, ${bottom.en} brings it back to the ground. Lovely flow.` },
    { ja: `${bottom.ja}がしっかりしてるから、${top.ja}が浮かずに乗ってるんだ。`, en: `${bottom.en} is solid, so ${top.en} sits on it without floating.` },
    { ja: `頭から足まで見て、最後に${bottom.ja}で止まる。止まる場所があるのは大事なんだよ。`, en: `My eye runs head to toe and stops at ${bottom.en}. Having a place to stop matters.` },
    { ja: `${top.ja}と${bottom.ja}、離れてるのに同じ人の選び方に見える。それが着こなしってことだね。`, en: `${top.en} and ${bottom.en} are far apart, but clearly picked by the same person. That’s style.` },
  ]
}
