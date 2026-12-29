import { getLocale } from '../i18n/locale'

type PhotoStudioCopy = {
  title: string
  subtitle: string
  storyLine: string
  choosePhoto: string
  choosePhotoHint: string
  chooseGif: string
  chooseGifHint: string
  rulesTitle: string
  controls: string
  meebitId: string
  meebitHint: string
  applyId: string
  background: string
  pose: string
  mugColor: string
  popcornFlavor: string
  drinkDesign: string
  customZoom: string
  customHeight: string
  balloonDesign: string
  framing: string
  cameraAngle: string
  brightness: string
  dragHint: string
  resetRotation: string
  capture: string
  downloading: string
  issuePass: string
  issuingPass: string
  entrance: string
  loadingMeebit: string
  loadError: string
  customHint: string
  customDragHint: string
  customJoint: string
  customMirror: string
  customResetJoint: string
  customUndo: string
  customRedo: string
  customGrounded: string
  customRebase: string
  customRebaseHint: string
}

const en: PhotoStudioCopy = {
  title: 'Photo Booth',
  subtitle: 'You were here.',
  storyLine: 'One square. Proof you came.',
  choosePhoto: 'Photo / Visitor Pass',
  choosePhotoHint: 'Strike a pose, take a square shot',
  chooseGif: 'GIF',
  chooseGifHint: 'Pick a move, add text',
  rulesTitle: 'Photo Booth',
  controls: 'Set your Meebit ID, then pick one.',
  meebitId: 'Meebit ID',
  meebitHint: '1 – 20,000',
  applyId: 'Use',
  background: 'Background',
  pose: 'Pose',
  mugColor: 'Mug',
  popcornFlavor: 'Flavor',
  drinkDesign: 'Drink',
  customZoom: 'Zoom',
  customHeight: 'Up / Down',
  balloonDesign: 'Balloon',
  framing: 'Framing',
  cameraAngle: 'Camera',
  brightness: 'Brightness',
  dragHint: 'Drag left/right to rotate',
  resetRotation: 'Reset rotation',
  capture: 'Capture Pic',
  downloading: 'Saving…',
  issuePass: 'Issue Visit Pass',
  issuingPass: 'Issuing…',
  entrance: 'Photo Booth entrance',
  loadingMeebit: 'Loading Meebit…',
  loadError: 'Could not load this Meebit. Try another ID.',
  customHint: 'Tap a dot on the preview, or pick a body part below. Left / right are the Meebit’s own.',
  customDragHint: 'Tap a dot to pick · drag to rotate',
  customJoint: 'Body part',
  customMirror: 'Copy to other side',
  customResetJoint: 'Reset this part',
  customUndo: 'Undo',
  customRedo: 'Redo',
  customGrounded: 'Keep feet on the floor',
  customRebase: 'Start over from a pose',
  customRebaseHint: 'Replaces the whole custom pose (you can undo).',
}

const ja: PhotoStudioCopy = {
  title: 'フォトブース',
  subtitle: '来た証明。',
  storyLine: '一枚撮って、来た証明。',
  choosePhoto: '写真・来場証明書',
  choosePhotoHint: 'ポーズを決めて撮る',
  chooseGif: 'GIF',
  chooseGifHint: '動きと文字を選んで作る',
  rulesTitle: 'フォトブース',
  controls: 'Meebit IDを決めて、作るものを選ぶ。',
  meebitId: 'Meebit ID',
  meebitHint: '1 ～ 20,000',
  applyId: '変更',
  background: '背景',
  pose: 'ポーズ',
  mugColor: 'マグ',
  popcornFlavor: '味',
  drinkDesign: 'ドリンク',
  customZoom: 'ズーム',
  customHeight: '上下',
  balloonDesign: '風船',
  framing: '構図',
  cameraAngle: 'カメラ',
  brightness: '明るさ',
  dragHint: '左右ドラッグで回転',
  resetRotation: '回転をリセット',
  capture: '写真を撮影',
  downloading: '保存中…',
  issuePass: '来場証明書を発行',
  issuingPass: '発行中…',
  entrance: 'フォトブースの入口へ',
  loadingMeebit: 'Meebitを読み込み中…',
  loadError: 'このMeebitを読み込めませんでした。別のIDを試してください。',
  customHint: 'プレビューの白い点をタップするか、下から部位を選んでください。左右は Meebit 本人から見た向きです。',
  customDragHint: '点をタップで選択・ドラッグで回転',
  customJoint: '部位',
  customMirror: '反対側にコピー',
  customResetJoint: 'この部位をリセット',
  customUndo: '元に戻す',
  customRedo: 'やり直す',
  customGrounded: '足を床につける',
  customRebase: 'ポーズから作り直す',
  customRebaseHint: 'カスタムポーズ全体を置き換えます（元に戻せます）。',
}

export function photoStudioUi() {
  return getLocale() === 'ja' ? ja : en
}
