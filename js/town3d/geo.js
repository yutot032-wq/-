// 立体の街の形づくり。箱・屋根・円柱などの「部品」を三角形の並びにする（Three.js は使わない、ただの計算）。
// 向きの決まり: x=右、y=上、z=手前。部品の p は「まんなかの x・底の y・まんなかの z」。
// 出来上がるもの: 置き場（バケツ）ごとの頂点の並び。
//   solid = 陰影と輪郭線のつく立体 / flat = 地面に敷くもの（輪郭線なし） / win = 窓と明かり（光る）
//   shadow = 足元の影 / tex:画像の場所 = 画像を貼る板（看板のアイコン）

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// 1つの部品の三角形をためる入れ物。slot は色の番号（0=c、1=c2）
function shape() {
  return { pos: [], nor: [], slot: [], uv: [] };
}
// 三角形を足す。ctr（形のまんなか）から見て外向きになるよう、向きを自動でそろえる。
// nf を渡すと、頂点ごとの法線（なめらかな陰影）をそれで決める。
function tri(g, a, b, c, ctr, slot = 0, nf = null) {
  let n = norm(cross(sub(b, a), sub(c, a)));
  const mid = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
  if (dot(n, sub(mid, ctr)) < 0) { [b, c] = [c, b]; n = [-n[0], -n[1], -n[2]]; }
  for (const v of [a, b, c]) {
    g.pos.push(v[0], v[1], v[2]);
    const m = nf ? nf(v) : n;
    g.nor.push(m[0], m[1], m[2]);
    g.slot.push(slot);
    if (g.uvf) g.uv.push(...g.uvf(v));
  }
}
function quad(g, a, b, c, d, ctr, slot, nf) {
  tri(g, a, b, c, ctr, slot, nf);
  tri(g, a, c, d, ctr, slot, nf);
}

const SHAPES = {
  // 箱
  box(g, [w, h, d]) {
    const x = w / 2, z = d / 2, c = [0, h / 2, 0];
    const v = (sx, sy, sz) => [sx * x, sy ? h : 0, sz * z];
    quad(g, v(-1, 0, 1), v(1, 0, 1), v(1, 1, 1), v(-1, 1, 1), c);
    quad(g, v(-1, 0, -1), v(1, 0, -1), v(1, 1, -1), v(-1, 1, -1), c);
    quad(g, v(-1, 0, -1), v(-1, 0, 1), v(-1, 1, 1), v(-1, 1, -1), c);
    quad(g, v(1, 0, -1), v(1, 0, 1), v(1, 1, 1), v(1, 1, -1), c);
    quad(g, v(-1, 1, -1), v(1, 1, -1), v(1, 1, 1), v(-1, 1, 1), c);
  },
  // 切妻屋根（棟は手前から奥へ。三角の面が手前と奥に出る）。三角の面は色 c2
  gable(g, [w, h, d]) {
    const x = w / 2, z = d / 2, c = [0, h * 0.3, 0];
    quad(g, [-x, 0, z], [0, h, z], [0, h, -z], [-x, 0, -z], c);
    quad(g, [x, 0, z], [0, h, z], [0, h, -z], [x, 0, -z], c);
    tri(g, [-x, 0, z], [x, 0, z], [0, h, z], c, 1);
    tri(g, [-x, 0, -z], [x, 0, -z], [0, h, -z], c, 1);
    quad(g, [-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z], c);
  },
  // 寄棟屋根（棟は左右。ridge は棟の長さ。0 ならとがった屋根）
  hip(g, [w, h, d], { ridge = 0 }) {
    const x = w / 2, z = d / 2, r = ridge / 2, c = [0, h * 0.3, 0];
    quad(g, [-x, 0, z], [x, 0, z], [r, h, 0], [-r, h, 0], c);
    quad(g, [-x, 0, -z], [x, 0, -z], [r, h, 0], [-r, h, 0], c);
    tri(g, [-x, 0, -z], [-x, 0, z], [-r, h, 0], c);
    tri(g, [x, 0, -z], [x, 0, z], [r, h, 0], c);
    quad(g, [-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z], c);
  },
  // 角の丸い箱（上から見て角が丸い。r = 丸みの半径）
  rbox(g, [w, h, d], { r = 0.08, seg = 3 }) {
    const c = [0, h / 2, 0];
    const rr = Math.min(r, w / 2 - 0.001, d / 2 - 0.001);
    const pts = [];
    for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, Math.PI / 2], [-1, -1, Math.PI], [1, -1, Math.PI * 1.5]]) {
      for (let i = 0; i <= seg; i++) {
        const a = a0 + (i / seg) * (Math.PI / 2);
        pts.push({ x: sx * (w / 2 - rr) + Math.cos(a) * rr, z: sz * (d / 2 - rr) + Math.sin(a) * rr, n: [Math.cos(a), 0, Math.sin(a)] });
      }
    }
    const find = (v) => pts.find((q) => Math.abs(q.x - v[0]) < 1e-6 && Math.abs(q.z - v[2]) < 1e-6).n;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      quad(g, [a.x, 0, a.z], [b.x, 0, b.z], [b.x, h, b.z], [a.x, h, a.z], c, 0, find);
      tri(g, [0, h, 0], [a.x, h, a.z], [b.x, h, b.z], c);
    }
  },
  // 片流れ屋根・くさび形（奥が高く、手前が低い。のこぎり屋根にも使う）
  wedge(g, [w, h, d]) {
    const x = w / 2, z = d / 2, c = [0, h * 0.3, -z * 0.3];
    quad(g, [-x, 0, z], [x, 0, z], [x, h, -z], [-x, h, -z], c);
    quad(g, [-x, 0, -z], [x, 0, -z], [x, h, -z], [-x, h, -z], c, 1);
    tri(g, [-x, 0, z], [-x, 0, -z], [-x, h, -z], c, 1);
    tri(g, [x, 0, z], [x, 0, -z], [x, h, -z], c, 1);
    quad(g, [-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z], c);
  },
  // 円柱（top で上の太さを変えると、すぼまった形や円すいになる）。d = [下の半径, 高さ]
  cyl(g, [r, h], { top = r, seg = 10 }) {
    const c = [0, h / 2, 0];
    const slope = (r - top) / h;
    const nf = (v) => norm([v[0], Math.hypot(v[0], v[2]) * slope || (top === 0 && v[1] === h ? 1 : 0), v[2]]);
    const textured = !!arguments[2].bucket && arguments[2].bucket.startsWith('tex:');
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const p = (a, rad, y) => [Math.cos(a) * rad, y, Math.sin(a) * rad];
      // 画像を巻く円柱（床屋のポールなど）: 横は一周で1、縦は高さ1マスで4回くり返す
      if (textured) g.uvf = (v) => [Math.abs(v[0] - Math.cos(a0) * (v[1] ? top : r)) < 1e-6 && Math.abs(v[2] - Math.sin(a0) * (v[1] ? top : r)) < 1e-6 ? i / seg : (i + 1) / seg, v[1] * 4];
      if (top > 0) {
        quad(g, p(a0, r, 0), p(a1, r, 0), p(a1, top, h), p(a0, top, h), c, 0, nf);
        tri(g, [0, h, 0], p(a0, top, h), p(a1, top, h), c);
        if (arguments[2].rx || arguments[2].rz) tri(g, [0, 0, 0], p(a0, r, 0), p(a1, r, 0), c); // 寝かせた円柱は底も見えるので、ふさぐ
      } else {
        const am = (a0 + a1) / 2;
        const tipN = norm([Math.cos(am), slope, Math.sin(am)]);
        tri(g, p(a0, r, 0), p(a1, r, 0), [0, h, 0], c, 0, (v) => (v[1] === h ? tipN : nf(v)));
      }
    }
  },
  // 球（sy で上下につぶす）。d = [半径]
  ball(g, [r], { sy = 1, seg = 10, rings = 6 }) {
    const c = [0, r * sy, 0];
    const nf = (v) => norm([v[0], (v[1] - r * sy) / (sy * sy), v[2]]);
    const p = (i, j) => {
      const th = (j / rings) * Math.PI, ph = (i / seg) * Math.PI * 2;
      return [Math.sin(th) * Math.cos(ph) * r, r * sy - Math.cos(th) * r * sy, Math.sin(th) * Math.sin(ph) * r];
    };
    for (let j = 0; j < rings; j++) {
      for (let i = 0; i < seg; i++) {
        if (j > 0) tri(g, p(i, j), p(i + 1, j), p(i + 1, j + 1), c, 0, nf);
        if (j < rings - 1) tri(g, p(i, j), p(i + 1, j + 1), p(i, j + 1), c, 0, nf);
      }
    }
  },
  // 地面に敷く四角。d = [幅, 奥行き]
  flat(g, [w, d]) {
    const x = w / 2, z = d / 2;
    quad(g, [-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z], [0, -1, 0]);
  },
  // 地面に敷く丸。d = [半径]
  disc(g, [r], { seg = 14 }) {
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      tri(g, [0, 0, 0], [Math.cos(a0) * r, 0, Math.sin(a0) * r], [Math.cos(a1) * r, 0, Math.sin(a1) * r], [0, -1, 0]);
    }
  },
  // 手前を向いた板（画像を貼る）。d = [幅, 高さ]
  plate(g, [w, h], opts) {
    const x = w / 2;
    const vs = [[-x, 0, 0], [x, 0, 0], [x, h, 0], [-x, h, 0]];
    const [u0, v0, u1, v1] = opts.uv || [0, 0, 1, 1];
    const uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      g.pos.push(...vs[i]);
      g.nor.push(0, 0, 1);
      g.slot.push(0);
      g.uv.push(...uv[i]);
    }
  },
};

// 輪郭線をふくらませる向き: 同じ場所にある頂点の法線（面ごとに違う）を足し合わせたもの。
// 箱の角なら斜め外向きになり、ふくらませても角にすきまができない。
function outlineDirs(g) {
  const map = new Map();
  const n = g.pos.length / 3;
  const key = (i) => `${Math.round(g.pos[i * 3] * 500)},${Math.round(g.pos[i * 3 + 1] * 500)},${Math.round(g.pos[i * 3 + 2] * 500)}`;
  for (let i = 0; i < n; i++) {
    const k = key(i);
    let e = map.get(k);
    if (!e) map.set(k, (e = { ns: [], sum: [0, 0, 0] }));
    const m = [g.nor[i * 3], g.nor[i * 3 + 1], g.nor[i * 3 + 2]];
    if (!e.ns.some((o) => dot(o, m) > 0.98)) {
      e.ns.push(m);
      e.sum = [e.sum[0] + m[0], e.sum[1] + m[1], e.sum[2] + m[2]];
    }
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    const s = map.get(key(i)).sum;
    const l = Math.hypot(s[0], s[1], s[2]);
    const k = l > 1.9 ? 1.9 / l : 1; // とがった先が伸びすぎないようにする
    out.push(s[0] * k, s[1] * k, s[2] * k);
  }
  return out;
}

// 窓: 壁から少し出た暗い枠（立体）と、その手前のガラス（光る）。face = f(手前) b(奥) l(左) r(右)
const FACE_RY = { f: 0, b: Math.PI, l: -Math.PI / 2, r: Math.PI / 2 };
function expand(part) {
  if (part.s === 'win') {
    const [w, h] = part.d;
    const ry = FACE_RY[part.face || 'f'];
    const off = (k) => [part.p[0] + Math.sin(ry) * k, part.p[1], part.p[2] + Math.cos(ry) * k];
    return [
      { s: 'box', p: off(0), d: [w + 0.09, h + 0.09, 0.05], c: part.frame || '#5a4c48', ry, py: -0.045 },
      { s: 'box', p: off(0.02), d: [w, h, 0.03], ry, bucket: 'win', glow: part.glow || 'window' },
      ...(part.bars === false ? [] : [
        { s: 'box', p: off(0.03), d: [0.03, h, 0.025], c: part.frame || '#5a4c48', ry, noLine: true },
        { s: 'box', p: off(0.03), d: [w, 0.03, 0.025], c: part.frame || '#5a4c48', ry, noLine: true, py: h / 2 - 0.015 },
      ]),
    ];
  }
  if (part.s === 'sign') {
    // 看板: 板（立体）と、その手前に貼るアイコン
    const [w, h] = part.d;
    const ry = part.ry || 0;
    if (part.img) {
      // 建物の絵から切り出した看板（crop = [左, 上, 幅, 高さ]。絵の大きさを1とした割合）
      const [cx, cy, cw, ch] = part.crop;
      return [
        { s: 'box', p: part.p, d: [w + 0.06, h + 0.06, 0.06], c: part.c || '#5a4c48', ry, py: -0.03 },
        { s: 'plate', p: [part.p[0] + Math.sin(ry) * 0.035, part.p[1], part.p[2] + Math.cos(ry) * 0.035], d: [w, h], ry, uv: [cx, 1 - cy - ch, cx + cw, 1 - cy], bucket: `tex:assets/building/${part.img}.png` },
      ];
    }
    const k = Math.min(w, h) * 0.86;
    return [
      { s: 'box', p: part.p, d: [w, h, 0.07], c: part.c || '#c9a184', ry },
      { s: 'plate', p: [part.p[0] + Math.sin(ry) * 0.04, part.p[1] + (h - k) / 2, part.p[2] + Math.cos(ry) * 0.04], d: [k, k], ry, bucket: `tex:assets/item/${part.icon}.png` },
    ];
  }
  return [part];
}

// 色（#rrggbb）→ 0〜1 の3つの数（sRGB）。描くときに view.js が光の計算用の色に直す。
function rgb(hex) {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

function bucket(out, name) {
  return (out[name] ||= { pos: [], nor: [], col: [], uv: [], line: [], glow: [] });
}

// 模型（部品の並び）を、置き場ごとの頂点の並びにする。まんなかが原点。
// detail=false で、細かい飾り（detail: true の部品）を省く
export function compileModel(parts, { detail = true } = {}) {
  const out = {};
  let top = 0;
  for (const raw of parts) {
    if (!detail && raw.detail) continue;
    for (const part of expand(raw)) {
      const g = shape();
      SHAPES[part.s](g, part.d, part);
      // 回す順番: rx（前後に倒す）→ rz（左右に倒す）→ ry（上から見て回す）。どれも部品の底のまんなかが中心
      const ry = part.ry || 0;
      const cs = Math.cos(ry), sn = Math.sin(ry);
      const cx = Math.cos(part.rx || 0), sx = Math.sin(part.rx || 0);
      const cz = Math.cos(part.rz || 0), sz = Math.sin(part.rz || 0);
      const [px, py, pz] = part.p;
      const y0 = py + (part.py || 0);
      const rot = (arr, move) => {
        for (let i = 0; i < arr.length; i += 3) {
          let x = arr[i], y = arr[i + 1], z = arr[i + 2];
          [y, z] = [y * cx - z * sx, y * sx + z * cx];
          [x, y] = [x * cz - y * sz, x * sz + y * cz];
          arr[i] = x * cs + z * sn + (move ? px : 0);
          arr[i + 1] = y + (move ? y0 : 0);
          arr[i + 2] = -x * sn + z * cs + (move ? pz : 0);
        }
      };
      rot(g.pos, true);
      rot(g.nor, false);
      const name = part.bucket || (part.s === 'flat' || part.s === 'disc' ? 'flat' : 'solid');
      const b = bucket(out, name);
      const line = name === 'solid' && !part.noLine ? outlineDirs(g) : null;
      const c1 = rgb(part.c || '#ffffff');
      const c2 = rgb(part.c2 || part.c || '#ffffff');
      for (let i = 0; i < g.pos.length / 3; i++) {
        b.pos.push(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]);
        b.nor.push(g.nor[i * 3], g.nor[i * 3 + 1], g.nor[i * 3 + 2]);
        const c = g.slot[i] ? c2 : c1;
        b.col.push(c[0], c[1], c[2]);
        if (name === 'solid') b.line.push(line ? line[i * 3] : 0, line ? line[i * 3 + 1] : 0, line ? line[i * 3 + 2] : 0);
        if (name === 'win') b.glow.push(part.glow === 'lamp' ? 1 : 0);
        top = Math.max(top, g.pos[i * 3 + 1]);
      }
      if (g.uv.length) b.uv.push(...g.uv);
    }
  }
  return { buckets: out, top };
}

// 模型を街の中の場所（x, z）へ置いて、全体の入れ物 all に足す。rot は90度ずつ回す回数（1 で入口が右を向く）。
// 足した範囲を返す（窓の色を後で変えるため）。
const TURN = [[1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1], [0, -1, 1, 0]]; // [x←x, x←z, z←x, z←z]
export function place(all, model, x, z, rot = 0) {
  const ranges = {};
  const [a, b, c, d] = TURN[rot % 4];
  for (const [name, m] of Object.entries(model.buckets)) {
    const t = bucket(all, name);
    ranges[name] = [t.pos.length / 3, m.pos.length / 3];
    for (let i = 0; i < m.pos.length; i += 3) t.pos.push(m.pos[i] * a + m.pos[i + 2] * b + x, m.pos[i + 1], m.pos[i] * c + m.pos[i + 2] * d + z);
    for (const k of ['nor', 'line']) for (let i = 0; i < m[k].length; i += 3) t[k].push(m[k][i] * a + m[k][i + 2] * b, m[k][i + 1], m[k][i] * c + m[k][i + 2] * d);
    for (const k of ['col', 'uv', 'glow']) for (let i = 0; i < m[k].length; i++) t[k].push(m[k][i]);
  }
  return ranges;
}
