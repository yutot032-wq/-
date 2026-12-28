// 腕試しの「早わざ」の目安（秒）。ルールを3つとも守って、この時間のうちに勝つと星3つ（js/state.js の trialStars）。
// 決め方: 決まりどおりに進める手順（tools/sim.mjs の SCENARIOS。適正レベル+2）で20回戦い、まんなかの時間を1.15倍して5秒きざみに切り上げた。
// 相手や手順を変えたら、測り直して書きかえる。
export const TRIAL_PAR = {
  zashiki: 30, jinmenken: 55, kappa: 115, ittan: 85, hanako: 75, kuchisake: 100, tsuchinoko: 85, chupacabra: 85, bigfoot: 120, nessie: 235,
  turbo_baba: 110, suit_gaikotsu: 95, kinniku_neko: 100, nekoinu: 90, yumeotoko: 105, akachibi: 85, sky_fish: 80, yokaiz: 60, yukionna: 60,
  hand: 125, doll: 85, yeti: 125, tengu: 120, mothman: 120, mega: 185, ojisan: 60, amanojaku: 55, kinjiro: 140, suppai: 90, tsuchigumo: 85,
  kyubi: 85, gashadokuro: 115, kraken: 105, doppel: 115, happy: 120,
  bunnyman: 80, ponda: 100, ningyo: 85, alien: 105, lion: 100,
};
