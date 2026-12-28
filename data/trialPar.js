// 腕試しの「早わざ」の目安（秒）。ルールを3つとも守って、この時間のうちに勝つと星3つ（js/state.js の trialStars）。
// 決め方: 決まりどおりに進める手順（tools/sim.mjs の SCENARIOS。適正レベル+2）で20回戦い、ルールを3つとも守って勝った回のまんなかの時間を1.15倍して5秒きざみに切り上げた。
// 二宮金次郎像は、昼と夜のうち長いほう。相手や手順を変えたら、測り直して書きかえる。
// 追加仕様08（何体でも出せる・戦場1.4倍・手下が増えた）に合わせて、全部測り直した。
export const TRIAL_PAR = {
  zashiki: 60, jinmenken: 50, kappa: 150, ittan: 95, hanako: 95, kuchisake: 110, tsuchinoko: 90, chupacabra: 85, bigfoot: 115, nessie: 140,
  turbo_baba: 120, suit_gaikotsu: 105, kinniku_neko: 100, nekoinu: 110, yumeotoko: 115, akachibi: 105, sky_fish: 80, yokaiz: 55, yukionna: 75,
  hand: 120, doll: 100, yeti: 170, tengu: 155, mothman: 145, mega: 195, ojisan: 70, amanojaku: 55, kinjiro: 170, suppai: 90, tsuchigumo: 95,
  kyubi: 85, gashadokuro: 95, kraken: 105, doppel: 165, happy: 135,
  bunnyman: 80, ponda: 105, ningyo: 100, alien: 125, lion: 95,
};
