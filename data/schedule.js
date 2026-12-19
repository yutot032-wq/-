// IDKの1日の生活（時間割・休日・立ち話のせりふ）。数値はすべて仮値。端末の時刻に連動する。
// 時間割は活動の型（data/idk.js の active）ごと。時刻は 0〜23 時。
//   wake=起床 / work=出勤 / lunch=食事（1時間）/ off=退勤 / sleep=就寝。退勤から就寝までが自由時間。
export const SCHEDULES = {
  day: { wake: 6, work: 9, lunch: 12, off: 17, sleep: 22 }, // 昼型
  night: { wake: 18, work: 20, lunch: 0, off: 4, sleep: 8 }, // 夜型
  evening_night: { wake: 14, work: 16, lunch: 19, off: 23, sleep: 3 }, // 夕方型
  dawn_dusk: { wake: 4, work: 5, lunch: 9, off: 13, sleep: 19 }, // 朝型（夜明けから動く）
};
export const LUNCH_HOURS = 1;
export const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];
// 休日: IDKの並び順 × この数 を7で割った余りの曜日。全部の店が同じ日に休まないよう、ずらしてある。
export const HOLIDAY_STEP = 3;

export const ACTIVITY_NAMES = { sleep: '寝ている', work: '働いている', lunch: '食事中', free: '自由時間', holiday: '休日' };

// 近くにいるIDK同士の立ち話（短い吹き出し）
export const CHAT_LINES = ['やあ', 'おつかれ', 'いい天気', 'それでね', 'へえ〜', 'ほんと？', 'またね', 'あそぼ', 'わかる', 'きいて'];
// 公園などで一緒に遊んでいるとき
export const PLAY_LINES = ['♪', 'わーい', 'それっ', 'もう一回'];
