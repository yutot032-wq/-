// 時刻と長さの書き方（設定の控え、タイトル、にっき、るすのあいだ で共通）
// 「12月24日 22時05分」
export const stamp = (t) => { const d = new Date(t); return `${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}時${String(d.getMinutes()).padStart(2, '0')}分`; };
// 「3日と4時間」「2時間10分」「40分」
export const spanText = (ms) => { const m = Math.floor(ms / 60000); const d = Math.floor(m / 1440); const h = Math.floor((m % 1440) / 60); return d ? `${d}日と${h}時間` : h ? `${h}時間${m % 60 ? `${m % 60}分` : ''}` : `${m}分`; };
