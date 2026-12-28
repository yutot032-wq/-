// 色違い。腕試しの相手が、低い確率で色違いになる。ルール3つを守って勝てば、色違いのまま仲間になる。
// 能力はふつうの個体とまったく同じ。違うのは見た目だけ。絵は描き足さず、いまの絵の色をコードで変えて作る（js/draw.js の shinyCanvas）。
//
// 色の変え方:
//   第1・第2形態 … 差し色だけを、hue の色に置きかえる（rotate12: true のIDKは、差し色が2色あるので、色相を shift だけ回す）
//   第3・第4形態 … 全体の色合いを変える（色相を shift 度まわす）
//   変えないもの  … 白・灰色・黒（輪郭線）と、肌の色（noSkin: true のIDKは、肌の色の除外をしない。毛の色が肌色に近いため）
//   tint: [形態] … その形態の絵には差し色が無い（白と灰色だけ）ので、灰色の模様や影に、うすく色をのせる
//   only: [下, 上] … 色相がこの間の所だけを変える（ポンダの紫）
//   dark: [形態] … その形態の絵は体がまっ黒（ドッペルゲンガー）。黒い所を、hue の暗い色に置きかえる
// hue は色相（0=赤 / 30=橙 / 60=黄 / 120=緑 / 180=水色 / 210=青 / 270=青紫）。ピンクやマゼンタ（285〜345）に寄らない色をえらんである。
// name は、その色違いの色の呼び名（図鑑に出す）。
export const SHINY = {
  chance: 1 / 40, // 腕試しの相手（本物のうわさ）が色違いになる確率
  colors: {
    jinmenken: { hue: 210, shift: 165, name: '青' },
    kappa: { hue: 270, shift: 60, name: '青紫' },
    zashiki: { hue: 215, shift: 215, name: '藍' },
    kuchisake: { hue: 150, shift: 150, name: '深緑' },
    ittan: { hue: 20, shift: 160, tint: [1, 2], name: '橙' },
    hanako: { hue: 140, shift: 150, name: '緑' },
    tsuchinoko: { hue: 225, shift: 100, tint: [2], name: '青' },
    chupacabra: { hue: 30, shift: 170, tint: [1, 2], name: '橙' },
    bigfoot: { hue: 120, shift: 100, tint: [2], noSkin: true, name: '苔色' },
    nessie: { hue: 15, shift: 200, tint: [2], name: '朱' },
    turbo_baba: { hue: 40, shift: 180, name: '茶' },
    suit_gaikotsu: { hue: 15, shift: 150, name: '朱' },
    kinniku_neko: { hue: 205, shift: 90, name: '青' },
    nekoinu: { hue: 5, shift: 150, rotate12: true, name: '赤と青' },
    yumeotoko: { hue: 25, shift: 160, name: '橙' },
    // 追加仕様05の10体
    akachibi: { hue: 210, shift: 150, name: '青' },
    sky_fish: { hue: 40, shift: 170, name: '金' },
    yokaiz: { hue: 150, shift: 140, name: '緑' },
    yukionna: { hue: 270, shift: 90, name: '藤' },
    hand: { hue: 200, shift: 160, tint: [1, 2], name: '水色' },
    doll: { hue: 180, shift: 150, name: '青緑' },
    yeti: { hue: 30, shift: 180, tint: [1, 2], name: '茶' },
    tengu: { hue: 220, shift: 150, name: '青' },
    mothman: { hue: 120, shift: 140, name: '緑' },
    mega: { hue: 15, shift: 160, name: '朱' },
    // 追加仕様06の10体
    ojisan: { hue: 5, shift: 150, name: '赤' }, // ジャージの青 → 赤
    amanojaku: { hue: 270, shift: 160, tint: [1, 2], name: '青紫' }, // 肌の緑（くすんでいて差し色に数えられないので、色をのせる）→ 青紫
    kinjiro: { hue: 25, shift: 200, tint: [1, 2], name: '赤銅' }, // 石の灰色に、赤銅色をのせる
    suppai: { hue: 5, shift: 150, noSkin: true, name: '朱' }, // 木の茶色（肌色に近いので、除外しない）→ 朱塗り
    tsuchigumo: { hue: 200, shift: 150, name: '水色' }, // 足の縞の黄土色 → 水色
    bunnyman: { hue: 200, shift: 170, name: '水色' }, // 斧の赤とつぎはぎ → 水色
    ponda: { hue: 150, shift: 250, only: [205, 300], name: '緑' }, // 紫の所だけを緑に（白は変えない。笹やキノコも変えない）
    ningyo: { hue: 280, shift: 130, name: '紫' }, // 髪の深い緑 → 紫
    alien: { hue: 30, shift: 280, name: '橙' }, // 肌の黄緑 → 橙
    lion: { hue: 215, shift: 200, tint: [1, 2], dark: [1, 2, 3, 4], name: '青' }, // まっ黒な体 → 暗い青（火の粉は青い炎に）
    kyubi: { hue: 210, shift: 180, noSkin: true, name: '青' }, // 耳と尾の橙（肌色に近いので、除外しない）→ 青
    gashadokuro: { hue: 270, shift: 150, tint: [1, 2], name: '紫' }, // 骨の影に、紫をのせる
    kraken: { hue: 15, shift: 190, name: '赤茶' }, // 触手の青緑 → 赤茶
    doppel: { hue: 270, shift: 150, tint: [1, 2, 4], dark: [1, 2, 4], name: '紫' }, // まっ黒な体 → 暗い紫
    happy: { hue: 210, shift: 150, name: '青' }, // スカーフの赤 → 青
  },
};

// 遭遇の演出（気配 → 物音 → 影 → 出現）。結果（本物・ガセ・色違い）を先に決めてから、演出をえらぶ（js/scenes/investigate.js）。
// 各段階に「ふつう」と「強い」があり、下の表は、結果ごとに「強い演出」が出る確率。
// 強い演出ほど、本物や色違いである割合が高くなる。金色の影は、色違いのときだけ出る（色違いが確定）。
//   kehai … 気配が濃い（霧が濃く、明るい）／ oto … 物音が大きい（草が大きく揺れ、画面が小さく揺れる）
//   kage … 影が大きい ／ gold … 影が金色に光る
export const ENCOUNTER = {
  strong: {
    //            色違い        本物          待ち伏せ      何も出ない
    kehai: { shiny: 0.8, real: 0.4, ambush: 0.25, nothing: 0.1 },
    oto: { shiny: 0.85, real: 0.45, ambush: 0.3, nothing: 0.1 },
    kage: { shiny: 1, real: 0.5, ambush: 0.2, nothing: 0.05 },
    gold: { shiny: 0.6, real: 0, ambush: 0, nothing: 0 },
  },
};
