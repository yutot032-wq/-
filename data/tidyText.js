// 追加仕様08 P3（仲間集めの整理）で使う文: なかま手帳、一覧の並べ替え・絞り込み、おすすめ編成。
// {n} などは js 側で差しかえる。

// 一覧の並べ替え（編成・育成）。'book' は今までどおりの並び（図鑑の順）
export const SORTS = ['book', 'role', 'level', 'cost', 'new'];
export const SORT_NAMES = { book: '図鑑の順', role: '役割', level: 'レベル', cost: 'コスト', new: '新しい順' };
export const ROLE_ORDER = ['wall', 'fast', 'power', 'ranged'];

// おすすめ編成の理由に出す、ルールの相手の呼び方
export const TAG_NAMES = { water: '水に関わる仲間', large: '大型の仲間', blade: '刃物を持つ仲間', fire: '火を持つ仲間', heal: '回復の力を持つ仲間' };

export const TIDY = {
  // なかま手帳
  bookTab: 'なかま手帳',
  bookByRole: '役割ごと',
  bookByLineage: '系統ごと',
  bookUnseen: '第{n}章でうわさが出る',
  bookUnseenLast: '第5章のあとでうわさが出る',
  bookUnseenFirst: '最初からの仲間',
  bookNote: '会ったことのある仲間は、タップでくわしく見られる',
  // 一覧
  filterAll: 'すべて',
  favOnly: '★だけ',
  favOn: '★ お気に入り',
  favOff: '☆ お気に入りにする',
  listEmpty: 'あてはまる仲間がいない。絞り込みを変えてみよう',
  // 同じ種類の内わけ
  unitsTitle: '{name}　×{n}体の内わけ',
  unitsMain: '本人（街に住み、出撃する）',
  unitsSpare: '重なり（素材） {n}体',
  unitsKinds: 'ふつう {a}体　色違い★ {b}体',
  unitsNote: '重なりは、存在進化の素材になる。{n}体まで、能力も少し上がる',
  // おすすめ編成
  auto: 'おすすめ',
  autoHint: '「おすすめ」を押すと、相手に合わせて自動で組む',
  targetTrial: '{name}（腕試し）',
  targetStage: '{name}（侵攻）',
  targetNone: '相手を決めない',
  reasonBan: '禁じ手の『{what}』は外した',
  reasonNeed: '『{what}』を入れた',
  reasonItem: '{item}を積んだ',
  reasonNoItem: '{item}は持っていない',
  reasonLack: '{role}役はいない',
  saveSlot: '編成{n}',
  saveEmpty: '空き',
  save: '保存',
  load: '呼び出す',
  saved: '編成{n}に、いまの編成を保存した',
  loaded: '編成{n}を呼び出した',
  loadedDrop: '編成{n}を呼び出した（いまは無い仲間・道具は外した）',
  loadNone: '編成{n}の仲間が、いまは1体もいない',
};
