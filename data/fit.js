// 検証機能（tools/balance.mjs --fit）が書き出す、強さの補正。手で書き換えてもよい。
// stage / trial … そのステージ・腕試しの敵の体力と攻撃にかかる倍率
// idk … そのIDKの体力と攻撃にかかる倍率
// boss … ボスとの相性。そのボス戦（昼の侵攻）でだけ、そのIDKの体力と攻撃にかかる倍率（tools/bosstest.mjs --fit が書き出す）
export const FIT = {
  "stage": {
    "1-1": 1.8,
    "1-2": 1.91,
    "1-3": 1.46,
    "1-4": 1.27,
    "1-5": 0.78,
    "2-1": 1.06,
    "2-2": 1,
    "2-3": 0.71,
    "2-4": 0.95,
    "2-5": 0.425,
    "3-1": 0.7,
    "3-2": 0.49,
    "3-3": 0.44,
    "3-4": 0.35,
    "3-5": 0.22,
    "4-1": 0.95,
    "4-2": 0.58,
    "4-3": 0.39,
    "4-4": 0.56,
    "4-5": 0.45,
    "5-1": 1.03,
    "5-2": 0.81,
    "5-3": 0.51,
    "5-4": 0.48,
    "5-5": 0.295
  },
  "trial": {
    "zashiki": 0.94,
    "jinmenken": 1.02,
    "kappa": 0.67,
    "ittan": 0.68,
    "hanako": 0.53,
    "kuchisake": 0.53,
    "tsuchinoko": 0.71,
    "chupacabra": 0.47,
    "bigfoot": 0.39,
    "nessie": 0.38,
    "turbo_baba": 0.72,
    "suit_gaikotsu": 0.59,
    "kinniku_neko": 0.49,
    "nekoinu": 0.24,
    "yumeotoko": 0.23
  },
  "idk": {
    "jinmenken": 0.99,
    "kappa": 1.2,
    "zashiki": 0.83,
    "kuchisake": 0.68,
    "ittan": 1.4,
    "hanako": 0.62,
    "tsuchinoko": 0.91,
    "chupacabra": 1.05,
    "bigfoot": 0.92,
    "nessie": 1.08,
    "turbo_baba": 0.99,
    "suit_gaikotsu": 1.37,
    "kinniku_neko": 1.2,
    "nekoinu": 0.66,
    "yumeotoko": 1.18
  },
  "boss": {
    "2-5": {
      "hanako": 0.75,
      "ittan": 0.8,
      "kappa": 0.98,
      "jinmenken": 0.94,
      "zashiki": 0.96,
      "suit_gaikotsu": 1.08,
      "kuchisake": 1.2,
      "turbo_baba": 1.23
    },
    "5-5": {
      "zashiki": 0.5,
      "jinmenken": 0.74,
      "tsuchinoko": 0.93,
      "kappa": 0.97,
      "nekoinu": 0.87,
      "yumeotoko": 0.86,
      "hanako": 0.94,
      "kuchisake": 1.02,
      "turbo_baba": 1.21,
      "chupacabra": 1.08,
      "nessie": 1.62,
      "bigfoot": 1.09,
      "kinniku_neko": 1.19,
      "ittan": 1.39,
      "suit_gaikotsu": 1.07
    }
  }
};
