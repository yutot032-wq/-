// 画面の大きさ。高さは 720 で固定し、横幅は端末の画面の形に合わせて変わる（16:9 の 1280 〜 横長のスマホの 1680）。
// 画面ごとに、広がった横幅の使い方を決める（各画面のクラスの static layout）:
//   'wide'   … 横幅いっぱいを使う（街・ホーム・地図）。W が画面の横幅になる（切り欠きなどの安全な範囲の内側）。
//   'center' … 中身は 1280 の幅でまんなかに置き、背景だけ画面いっぱいに描く（そのほかの画面）。W は 1280 のまま。
// どちらでも、(0, 0) は「中身の左上」。画面ぜんたいを塗るときは FULL、端に寄せる物は EDGE を使う。
export let W = 1280; // いまの画面で、中身に使える横幅
export const H = 720;
export const BASE_W = 1280;
export const MAX_W = 1680;
export const PAD = { l: 0, r: 0 }; // 中身の外側に、さらに描ける幅（左・右）
export const EDGE = { l: 0, r: 1280 }; // 端に寄せるボタンや表示を置ける、いちばん左と右（切り欠きや角の丸みの内側）
export const FULL = { x: 0, w: 1280 }; // 画面ぜんたい（背景を塗る範囲）
// 実際の画面: w=横幅、safe=端末の安全な範囲までの余白、scale=1点が画面の何ピクセルか、touch=指で操作する端末か
export const SCREEN = { w: 1280, safe: { l: 0, r: 0 }, scale: 1, touch: false, layout: 'center' };

export function setScreen(w, safe, scale, touch) {
  SCREEN.w = w;
  SCREEN.safe = safe;
  SCREEN.scale = scale;
  SCREEN.touch = touch;
  setLayout(SCREEN.layout);
}
export function setLayout(mode) {
  SCREEN.layout = mode;
  const s = SCREEN.safe;
  if (mode === 'wide') {
    W = SCREEN.w - s.l - s.r;
    PAD.l = s.l;
    PAD.r = s.r;
    EDGE.l = 0;
    EDGE.r = W;
  } else {
    W = BASE_W;
    PAD.l = PAD.r = (SCREEN.w - BASE_W) / 2;
    EDGE.l = -PAD.l + s.l;
    EDGE.r = BASE_W + PAD.r - s.r;
  }
  FULL.x = -PAD.l;
  FULL.w = SCREEN.w;
}
// 指で押すボタンの、押せる範囲の最小の大きさ（実機で約7ミリ＝画面の44ピクセル）。マウスの端末では 0
export function minHit() {
  return SCREEN.touch ? Math.min(96, 44 / SCREEN.scale) : 0;
}
