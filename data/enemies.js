// 敵の手下（弱い怪異の影）。数値はすべて仮値。
export const MINIONS = {
  kage_small: {
    id: 'kage_small', name: '小さな影',
    hp: 70, atk: 9, interval: 1.0, range: 'near', speed: 'normal', size: 'small',
  },
  kage_mid: {
    id: 'kage_mid', name: '影',
    hp: 220, atk: 22, interval: 1.3, range: 'near', speed: 'slowish', size: 'normal',
  },
  kage_big: {
    id: 'kage_big', name: '大きな影',
    hp: 650, atk: 48, interval: 1.8, range: 'near', speed: 'slow', size: 'large',
  },
};
