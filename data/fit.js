// 検証機能（tools/balance.mjs --fit）が書き出す、強さの補正。手で書き換えてもよい。
// stage / trial … そのステージ・腕試しの敵の体力と攻撃にかかる倍率
// idk … そのIDKの体力と攻撃にかかる倍率
// boss … ボスとの相性。そのボス戦（昼の侵攻）でだけ、そのIDKの体力と攻撃にかかる倍率（tools/bosstest.mjs --fit が書き出す）
export const FIT = {
  "stage": {
    "1-1": 1.83,
    "1-2": 2.04,
    "1-3": 1.54,
    "1-4": 1.42,
    "1-5": 0.89,
    "2-1": 1.17,
    "2-2": 1.1,
    "2-3": 0.82,
    "2-4": 1.1,
    "2-5": 0.51,
    "3-1": 0.77,
    "3-2": 0.555,
    "3-3": 0.51,
    "3-4": 0.42,
    "3-5": 0.29,
    "4-1": 1.11,
    "4-2": 0.7,
    "4-3": 0.5,
    "4-4": 0.66,
    "4-5": 0.54,
    "5-1": 1.19,
    "5-2": 0.92,
    "5-3": 0.6,
    "5-4": 0.59,
    "5-5": 0.36
  },
  "trial": {
    "zashiki": 0.98,
    "jinmenken": 1.06,
    "kappa": 0.72,
    "ittan": 0.73,
    "hanako": 0.59,
    "kuchisake": 0.56,
    "tsuchinoko": 0.73,
    "chupacabra": 0.51,
    "bigfoot": 0.43,
    "nessie": 0.46,
    "turbo_baba": 0.75,
    "suit_gaikotsu": 0.63,
    "kinniku_neko": 0.52,
    "nekoinu": 0.28,
    "yumeotoko": 0.27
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
      "kappa": 0.93,
      "nekoinu": 0.84,
      "yumeotoko": 0.84,
      "hanako": 0.91,
      "kuchisake": 1.06,
      "turbo_baba": 1.25,
      "chupacabra": 1.1,
      "nessie": 1.63,
      "bigfoot": 1.04,
      "kinniku_neko": 1.28,
      "ittan": 1.38
    }
  }
};
