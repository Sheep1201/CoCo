// Bàn cờ và quân cờ 3D (Three.js)
'use strict';
const NATIONS = [
  { name: 'Việt Nam', flag: '🇻🇳', hat: 'coi', weapon: 'sung', coat: 0x8b4a22 },
  { name: 'Pháp', flag: '🇫🇷', hat: 'phap', weapon: 'kiem', coat: 0xf1ede4 },
  { name: 'Ai Cập', flag: '🇪🇬', hat: 'aicap', weapon: 'cung', coat: 0xc9a46a },
  { name: 'Mỹ', flag: '🇺🇸', hat: 'my', weapon: 'sung', coat: 0x5a3a28 },
  { name: 'Nhật Bản', flag: '🇯🇵', hat: 'nhat', weapon: 'kiem', coat: 0x2b2b30 },
  { name: 'Ấn Độ', flag: '🇮🇳', hat: 'an', weapon: 'kiem', coat: 0xe8e2d6 },
  { name: 'Hàn Quốc', flag: '🇰🇷', hat: 'han', weapon: 'cung', coat: 0x6e4632 },
  { name: 'Mông Cổ', flag: '🇲🇳', hat: 'mong', weapon: 'thuong', coat: 0x9a6b3f },
];
const T = THREE, canvas = $('board');
const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1, .5, 400);
scene.add(new T.HemisphereLight(0xffffff, 0x557755, .75));
const sun = new T.DirectionalLight(0xfff2d8, .75);
sun.position.set(-8, 22, 10); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22 });
scene.add(sun);
const boardG = new T.Group(), horsesG = new T.Group(), hintsG = new T.Group(), fxG = new T.Group();
scene.add(boardG, horsesG, hintsG, fxG);
const V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

// ---------- Hình học bàn cờ: N cánh xếp quanh tâm ----------
let G;
function geometry(N) {
  const r0 = 1.5 / Math.tan(Math.PI / N);
  const s = N <= 4 ? 2.15 : N <= 6 ? 1.9 : 1.65;
  const rho = (1.5 + s + .2) / Math.sin(Math.PI / N);
  // 4 cánh: bàn vuông; nhiều cánh: bàn tròn bao trọn đầu cánh (không cắt mất ô)
  const R = N === 4 ? Math.max(r0 + 6.6, rho + s + .4) : Math.max(Math.hypot(r0 + 6, 1.5) + .75, rho + s + 1.6);
  const angle = (k) => k * 2 * Math.PI / N - Math.PI / 2;
  // lật ngang để quân đi ngược chiều kim đồng hồ
  const at = (k, d, v) => ({ x: -(d * Math.cos(angle(k)) - v * Math.sin(angle(k))), y: d * Math.sin(angle(k)) + v * Math.cos(angle(k)), a: Math.PI - angle(k) });
  const track = (c) => { const k = Math.floor(c / PER), j = c % PER; return j < 6 ? at(k, r0 + .5 + j, -1) : j === 6 ? at(k, r0 + 5.5, 0) : at(k, r0 + .5 + 12 - j, 1); };
  const ladder = (k, r) => at(k, r0 + 5.5 - r, 0);
  const home = (k) => { const a = angle(k) + Math.PI / N; return { x: -rho * Math.cos(a), y: rho * Math.sin(a) }; };
  return { N, r0, s, rho, R, track, ladder, home, L: N * PER };
}
function place(seat, h, pos) {
  let q;
  if (pos < 0) {
    const c = G.home(seat), K = S.settings.horses, cols = K <= 1 ? 1 : K <= 4 ? 2 : 3, rows = Math.ceil(K / cols), gap = G.s * .58;
    q = { x: c.x + (h % cols - (cols - 1) / 2) * gap, y: c.y - G.s * .16 + (Math.floor(h / cols) - (rows - 1) / 2) * gap * (rows > 2 ? .8 : 1) };
  } else q = pos < G.L ? G.track((seat * PER + 7 + pos) % G.L) : G.ladder(seat, pos - G.L + 1);
  return V3(q.x, 0, q.y);
}
// Hướng mặt của ngựa: nhìn về ô kế tiếp
function heading(seat, pos) {
  if (pos >= 0) {
    const a = place(seat, 0, pos), b = pos >= G.L - 1 ? V3() : place(seat, 0, pos + 1);
    return Math.atan2(-(b.z - a.z), b.x - a.x);
  }
  const c = G.home(seat); return Math.atan2(c.y, -c.x);
}

// ---------- Vẽ mặt bàn lên canvas ----------
function boardTexture() {
  const N = G.N, R = G.R, W = 2048, c = document.createElement('canvas');
  c.width = c.height = W;
  const x = c.getContext('2d');
  x.scale(W / (2 * R), W / (2 * R)); x.translate(R, R);
  const text = (t, px, py, size, fill, stroke, rot = 0) => {
    x.save(); x.translate(px, py); x.rotate(rot); x.scale(size / 100, size / 100);
    x.font = '900 100px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (stroke) { x.lineWidth = 16; x.lineJoin = 'round'; x.strokeStyle = stroke; x.strokeText(t, 0, 4); }
    x.fillStyle = fill; x.fillText(t, 0, 4); x.restore();
  };
  const circle = (px, py, r, fill) => { x.beginPath(); x.arc(px, py, r, 0, 7); x.fillStyle = fill; x.fill(); };
  const sq = (p, fill, line = '#8d7748', lw = .05, size = .94) => {
    x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.beginPath(); x.roundRect ? x.roundRect(-size / 2, -size / 2, size, size, .16) : x.rect(-size / 2, -size / 2, size, size);
    x.fillStyle = fill; x.fill(); x.lineWidth = lw; x.strokeStyle = line; x.stroke(); x.restore();
  };
  // nền cỏ / tuyết
  const th = theme();
  x.fillStyle = th.land; x.fillRect(-R, -R, 2 * R, 2 * R);
  for (let i = 0; i < 2600; i++) circle((Math.random() * 2 - 1) * R, (Math.random() * 2 - 1) * R, .03 + Math.random() * .07, th.speck[i % 3]);
  // viền đá trang trí
  x.setLineDash([.5, .12]); x.lineWidth = .34; x.strokeStyle = '#c9b183';
  x.beginPath(); if (N === 4) x.rect(-R + .25, -R + .25, 2 * R - .5, 2 * R - .5); else x.arc(0, 0, R - .25, 0, 7); x.stroke(); x.setLineDash([]);
  // đường lát đá dưới các ô
  x.lineCap = x.lineJoin = 'round';
  const road = (w, col) => {
    x.lineWidth = w; x.strokeStyle = col; x.beginPath();
    for (let i = 0; i < G.L; i++) { const p = G.track(i); x[i ? 'lineTo' : 'moveTo'](p.x, p.y); }
    x.closePath(); x.stroke();
    for (let k = 0; k < N; k++) { const p = G.ladder(k, 0), q = G.ladder(k, 6); x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(q.x, q.y); x.stroke(); }
  };
  road(1.45, '#7a5a30'); road(1.24, '#d9bd85');
  const owner = (k) => S.players.find((p) => p.seat === k && !p.kicked);
  for (let k = 0; k < N; k++) {
    const h = G.home(k), o = owner(k);
    circle(h.x, h.y, G.s, o ? COLORS[k] : '#b9b4a4'); circle(h.x, h.y, G.s - .22, '#fffbee');
    circle(h.x, h.y, G.s - .34, (o ? COLORS[k] : '#b9b4a4') + '44');
    const nm = o ? (o.name.length > 10 ? o.name.slice(0, 9) + '…' : o.name) : 'Trống';
    text(nm, h.x, h.y + G.s - .82, .48, '#14233b', '#fff');
    text(`${NATIONS[k].flag} ${NATIONS[k].name}`, h.x, h.y + G.s - .42, .36, '#14233b', '#fff');
  }
  for (let i = 0; i < G.L; i++) {
    const p = G.track(i), k = Math.floor(i / PER), j = i % PER;
    sq(p, j === 7 ? COLORS[k] : '#fffdf4');
    if (j === 7) text('★', p.x, p.y, .66, '#fff');
    else if (j !== 6 && i % 3 === 1) { // mũi tên chỉ hướng đi
      const q = G.track((i + 1) % G.L); text('›', p.x, p.y, .7, '#b3945c', null, Math.atan2(q.y - p.y, q.x - p.x));
    }
    if (j === 6) { sq(p, COLORS[k] + '55', COLORS[k], .13, .84); text('⌂', p.x, p.y, .66, COLORS[k], '#fff'); }
  }
  // Ô về đích: tô màu theo quân, đánh số to 1..6
  for (let k = 0; k < N; k++) for (let r = 1; r <= 6; r++) {
    const p = G.ladder(k, r);
    sq(p, COLORS[k], '#fff', .11);
    text(String(r), p.x, p.y, .74, '#fff', '#14233b');
  }
  const cr = Math.max(.75, G.r0 - .9); // hoa văn giữa bàn
  circle(0, 0, cr, '#7a5a30'); circle(0, 0, cr - .1, '#f6e3ac');
  for (let i = 0; i < N * 2; i++) { const a = i * Math.PI / N - Math.PI / 2; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, cr - .16, Math.PI - a - .16, Math.PI - a + .16); x.fillStyle = i % 2 ? '#c99a3f' : COLORS[i / 2]; x.fill(); }
  return c;
}
let built = '';
const horseObjs = new Map(), shown = new Map();
let viewR = 8;
function buildBoard() {
  const key = JSON.stringify([themeKey, S.arms, S.settings.horses, S.players.map((p) => [p.seat, p.name, p.kicked]).sort()]);
  if (key === built) return;
  built = key; G = geometry(S.arms); viewR = G.R;
  shown.clear(); horseObjs.clear(); horsesG.clear(); boardG.clear(); clearHints();
  const N = G.N, R = G.R, sides = N === 4 ? 4 : 64, rim = N === 4 ? R * Math.SQRT2 : R;
  const pts = Array.from({ length: sides }, (_, i) => { const a = i * 2 * Math.PI / sides - Math.PI / 2 + (N === 4 ? Math.PI / 4 : 0); return new T.Vector2(rim * Math.cos(a), -rim * Math.sin(a)); });
  const shape = new T.Shape(pts);
  const base = new T.Mesh(new T.ExtrudeGeometry(shape, { depth: .6, bevelEnabled: true, bevelSize: .14, bevelThickness: .12, bevelSegments: 2 }), mat(0x8a5a14));
  base.rotation.x = -Math.PI / 2; base.position.y = -.74;
  boardG.children.forEach((m) => m.material?.map?.dispose());
  const top = new T.ShapeGeometry(shape), pos = top.attributes.position, uv = top.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + R) / (2 * R), (pos.getY(i) + R) / (2 * R));
  const tex = new T.CanvasTexture(boardTexture()); tex.anisotropy = 8;
  const face = new T.Mesh(top, new T.MeshLambertMaterial({ map: tex }));
  face.rotation.x = -Math.PI / 2; face.position.y = .005; face.receiveShadow = true;
  boardG.add(base, face);
  buildScenery();
}

// ---------- Khối cơ bản ----------
const mats = new Map(), geos = new Map();
function mat(color, extra) {
  const k = color + JSON.stringify(extra || '');
  if (!mats.has(k)) mats.set(k, new T.MeshLambertMaterial({ color, ...extra }));
  return mats.get(k);
}
const geo = (k, make) => geos.get(k) || geos.set(k, make()).get(k);
function mesh(g, color, x = 0, y = 0, z = 0, parent) {
  const m = new T.Mesh(g, typeof color === 'object' ? color : mat(color));
  m.position.set(x, y, z); m.castShadow = true; parent?.add(m); return m;
}
const box = (w, h, d, c, x, y, z, p) => mesh(geo(`b${w},${h},${d}`, () => new T.BoxGeometry(w, h, d)), c, x, y, z, p);
const ball = (r, c, x, y, z, p) => mesh(geo(`s${r}`, () => new T.SphereGeometry(r, 14, 10)), c, x, y, z, p);
const cyl = (a, b, h, c, x, y, z, p, n = 12) => mesh(geo(`c${a},${b},${h},${n}`, () => new T.CylinderGeometry(a, b, h, n)), c, x, y, z, p);
const cone = (r, h, c, x, y, z, p, n = 10) => cyl(0.001, r, h, c, x, y, z, p, n);
const group = (x = 0, y = 0, z = 0, p) => { const g = new T.Group(); g.position.set(x, y, z); p?.add(g); return g; };

const flagTex = [];
function flagTexture(i) {
  if (flagTex[i]) return flagTex[i];
  const c = document.createElement('canvas'); c.width = 96; c.height = 64;
  const x = c.getContext('2d');
  const R = (col, px, py, w, h) => { x.fillStyle = col; x.fillRect(px, py, w, h); };
  const O = (col, px, py, r, a = 0, b = 7) => { x.fillStyle = col; x.beginPath(); x.arc(px, py, r, a, b); x.fill(); };
  const star = (col, px, py, r) => { x.fillStyle = col; x.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, d = k % 2 ? r * .4 : r; x.lineTo(px + d * Math.cos(a), py + d * Math.sin(a)); } x.fill(); };
  [
    () => { R('#da251d', 0, 0, 96, 64); star('#ffde00', 48, 33, 22); },
    () => { R('#0055a4', 0, 0, 32, 64); R('#fff', 32, 0, 32, 64); R('#ef4135', 64, 0, 32, 64); },
    () => { R('#ce1126', 0, 0, 96, 22); R('#fff', 0, 22, 96, 21); R('#111', 0, 43, 96, 21); O('#c09300', 48, 32, 8); },
    () => { for (let k = 0; k < 13; k++) R(k % 2 ? '#fff' : '#b22234', 0, k * 64 / 13, 96, 5); R('#3c3b6e', 0, 0, 42, 34); for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) star('#fff', 7 + a * 10, 7 + b * 10, 3.5); },
    () => { R('#fff', 0, 0, 96, 64); O('#bc002d', 48, 32, 19); },
    () => { R('#f93', 0, 0, 96, 22); R('#fff', 0, 22, 96, 21); R('#138808', 0, 43, 96, 21); x.strokeStyle = '#008'; x.lineWidth = 2.5; x.beginPath(); x.arc(48, 32, 8, 0, 7); x.stroke(); },
    () => { R('#fff', 0, 0, 96, 64); O('#cd2e3a', 48, 32, 17, Math.PI, 0); O('#0047a0', 48, 32, 17, 0, Math.PI); for (const [a, b] of [[10, 8], [72, 8], [10, 48], [72, 48]]) for (let k = 0; k < 3; k++) R('#111', a, b + k * 4, 14, 2.5); },
    () => { R('#c4272f', 0, 0, 96, 64); R('#015197', 32, 0, 32, 64); R('#f9cf02', 12, 14, 8, 36); O('#f9cf02', 16, 11, 5); },
  ][i]();
  return (flagTex[i] = new T.CanvasTexture(c));
}

function makeHat(kind, head, color) {
  const h = group(0, .09, 0, head);
  if (kind === 'coi') { mesh(geo('dome', () => new T.SphereGeometry(.15, 16, 8, 0, 7, 0, Math.PI / 2)), 0x4d6b2f, 0, -.01, 0, h); cyl(.2, .21, .025, 0x4d6b2f, 0, 0, 0, h); ball(.035, 0xda251d, .14, .05, 0, h); ball(.018, 0xffde00, .172, .05, 0, h); }
  else if (kind === 'phap') { const b = ball(.17, 0x14182a, 0, .05, 0, h); b.scale.set(.55, .75, 1.6); ball(.04, 0xef4135, .09, .09, 0, h); cone(.035, .16, 0xffffff, 0, .22, 0, h); }
  else if (kind === 'aicap') { box(.24, .12, .3, 0xf5c542, -.02, .02, 0, h); for (const z of [-.15, .15]) { box(.1, .24, .07, 0xf5c542, -.02, -.1, z, h); box(.11, .03, .08, 0x1f4fa8, -.02, -.07, z, h); box(.11, .03, .08, 0x1f4fa8, -.02, -.14, z, h); } box(.25, .03, .31, 0x1f4fa8, -.02, .05, 0, h); cone(.03, .1, 0xf5c542, .13, .1, 0, h); }
  else if (kind === 'my') { const d = ball(.16, 0x3f4a2a, 0, 0, 0, h); d.scale.set(1.1, .8, 1.1); cyl(.185, .19, .03, 0x333d22, 0, -.02, 0, h); box(.02, .06, .06, 0xffffff, .17, .03, 0, h); }
  else if (kind === 'nhat') { const d = ball(.16, 0x1b1b22, 0, 0, 0, h); d.scale.y = .8; cyl(.17, .24, .08, 0xa3182b, -.03, -.06, 0, h); for (const s of [-1, 1]) { const horn = cone(.028, .28, 0xffd34d, .12, .16, s * .08, h); horn.rotation.x = s * .5; } ball(.035, 0xffd34d, .15, .05, 0, h); }
  else if (kind === 'an') { const d = ball(.165, 0xff9933, -.01, .02, 0, h); d.scale.y = .85; const w = ball(.14, 0xffb04d, .01, .08, 0, h); w.scale.set(1.1, .6, 1.1); ball(.035, 0x22cc88, .15, .06, 0, h); cone(.02, .15, 0xffffff, .12, .17, 0, h); }
  else if (kind === 'han') { cyl(.27, .27, .018, 0x141414, 0, 0, 0, h, 20); cyl(.09, .11, .15, 0x141414, 0, .08, 0, h); ball(.03, 0xcd2e3a, 0, .17, 0, h); }
  else { cone(.17, .22, color, 0, .08, 0, h); cyl(.19, .19, .08, 0x6b4a2f, 0, -.02, 0, h); ball(.04, 0xffd34d, 0, .21, 0, h); }
}
function makeWeapon(kind, parent) {
  const w = group(0, 0, 0, parent);
  if (kind === 'sung') { box(.42, .05, .04, 0x222222, .14, 0, 0, w); box(.16, .1, .05, 0x7a4a21, -.08, -.03, 0, w); box(.05, .13, .04, 0x222222, .1, -.08, 0, w); }
  else if (kind === 'kiem') { box(.035, .5, .015, 0xe8eef5, 0, .3, 0, w); box(.14, .035, .05, 0xffd34d, 0, .05, 0, w); box(.035, .1, .035, 0x3a241a, 0, -.01, 0, w); }
  else if (kind === 'cung') { const a = mesh(geo('bow', () => new T.TorusGeometry(.24, .016, 6, 20, Math.PI * 1.1)), 0x7a4a21, -.08, 0, 0, w); a.rotation.z = -Math.PI * .55; box(.006, .46, .006, 0xffffff, -.1, 0, 0, w); }
  else { cyl(.018, .018, 1.1, 0x7a4a21, 0, .2, 0, w); cone(.05, .18, 0xdfe6ee, 0, .84, 0, w); ball(.05, 0xda251d, 0, .72, 0, w); }
  return w;
}
// Ngựa + lính; mặt hướng +X
function makeSoldierHorse(seat, num) {
  const nat = NATIONS[seat], color = new T.Color(COLORS[seat]).getHex(), coat = nat.coat, dark = 0x2a1a10;
  const root = new T.Group(), disc = cyl(.43, .47, .09, color, 0, .045, 0, root, 28);
  const rim = mesh(geo('rim', () => new T.TorusGeometry(.44, .025, 8, 32)), 0xffffff, 0, .092, 0, root); rim.rotation.x = Math.PI / 2;
  const body = group(0, .09, 0, root), horse = group(0, 0, 0, body);
  const trunk = mesh(geo('trunk', () => new T.CapsuleGeometry(.17, .34, 6, 14)), coat, 0, .46, 0, horse); trunk.rotation.z = Math.PI / 2;
  const legs = [[.2, .11], [.2, -.11], [-.2, .11], [-.2, -.11]].map(([x, z]) => {
    const leg = group(x, .42, z, horse);
    cyl(.055, .038, .36, coat, 0, -.18, 0, leg); cyl(.05, .06, .07, dark, 0, -.37, 0, leg);
    return leg;
  });
  const neck = group(.25, .52, 0, horse); neck.rotation.z = -.55;
  cyl(.08, .13, .36, coat, 0, .15, 0, neck); box(.06, .36, .05, dark, -.1, .17, 0, neck);
  const hh = group(.02, .34, 0, neck); hh.rotation.z = .55;
  box(.24, .15, .15, coat, .06, 0, 0, hh); box(.13, .11, .12, coat, .22, -.025, 0, hh);
  for (const z of [-.055, .055]) { cone(.032, .1, coat, -.03, .11, z, hh); ball(.022, 0x111111, .1, .03, z * 1.45, hh); }
  box(.02, .13, .17, color, .15, -.01, 0, hh);
  const tail = cone(.08, .42, dark, -.43, .36, 0, horse); tail.rotation.z = -.55;
  box(.36, .2, .37, color, -.02, .5, 0, horse); box(.38, .035, .39, 0xffd34d, -.02, .41, 0, horse);
  // Lính
  const rider = group(-.02, .64, 0, body);
  for (const s of [-1, 1]) { const l = box(.09, .3, .09, 0x2d3340, .04, -.06, s * .2, rider); l.rotation.z = .35; box(.14, .07, .1, dark, .11, -.21, s * .2, rider); }
  cyl(.1, .13, .28, color, 0, .17, 0, rider); box(.23, .05, .25, 0x3a241a, 0, .07, 0, rider); ball(.03, 0xffd34d, .12, .2, 0, rider);
  const head = group(0, .42, 0, rider);
  ball(.12, 0xf0c29a, 0, 0, 0, head);
  for (const z of [-.045, .045]) ball(.018, 0x151515, .11, .01, z, head);
  makeHat(nat.hat, head, color);
  const armL = group(0, .28, -.14, rider); box(.2, .065, .065, color, .08, -.05, 0, armL); ball(.04, 0xf0c29a, .2, -.07, 0, armL);
  const armR = group(0, .28, .14, rider); box(.2, .065, .065, color, .08, -.05, 0, armR); ball(.04, 0xf0c29a, .2, -.07, 0, armR);
  const hand = group(.2, -.07, .02, armR); makeWeapon(nat.weapon, hand);
  cyl(.012, .012, .7, 0x4a3018, -.16, .38, 0, rider);
  const flag = mesh(geo('flag', () => new T.PlaneGeometry(.32, .21)), new T.MeshBasicMaterial({ map: flagTexture(seat), side: T.DoubleSide }), -.33, .62, 0, rider);
  // Số ngựa
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'); x.beginPath(); x.arc(32, 32, 28, 0, 7); x.fillStyle = COLORS[seat]; x.fill(); x.lineWidth = 6; x.strokeStyle = '#fff'; x.stroke();
  x.font = '900 36px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(num, 32, 34);
  const badge = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false }));
  badge.position.set(.3, .12, .34); badge.scale.set(.3, .3, 1); badge.renderOrder = 5; root.add(badge);
  const ring = mesh(geo('sel', () => new T.TorusGeometry(.56, .07, 8, 32)), new T.MeshBasicMaterial({ color: 0xff2d20 }), 0, .08, 0, root);
  ring.rotation.x = Math.PI / 2; ring.visible = false; ring.castShadow = false;
  root.userData = { body, horse, rider, head, legs, neck, armR, armL, flag, ring, seat, phase: Math.random() * 7, busy: false, can: false };
  return root;
}
function horseObj(p, h) {
  const k = `${p.id}:${h}`;
  let o = horseObjs.get(k);
  if (!o) { o = makeSoldierHorse(p.seat, h + 1); horseObjs.set(k, o); horsesG.add(o); }
  return o;
}

// ---------- Hoạt cảnh ----------
const tweens = new Set();
function tween(ms, fn) {
  return new Promise((done) => tweens.add({ t0: performance.now(), ms, fn, done }));
}
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
function moveArc(o, to, ms, high = 0) {
  const from = o.position.clone();
  return tween(ms, (t) => { o.position.lerpVectors(from, to, t); o.position.y += Math.sin(Math.PI * t) * high; });
}
const face = (o, to) => { o.rotation.y = Math.atan2(-(to.z - o.position.z), to.x - o.position.x); };
function gallop(o, on, t = 0) {
  o.userData.legs.forEach((l, i) => { l.rotation.z = on ? Math.sin(t * Math.PI * 2 + (i < 2 ? 0 : Math.PI) + i * .4) * .7 : 0; });
}
async function step(o, to, ms = 170) {
  face(o, to); o.userData.busy = true;
  const from = o.position.clone();
  await tween(ms, (t) => { o.position.lerpVectors(from, to, t); o.position.y += Math.sin(Math.PI * t) * .35; gallop(o, true, t); });
  gallop(o, false); o.userData.busy = false; tune([520]);
  burst(to.clone().setY(.1), [0xcbb78a, 0xffffff], 5, .35, .07, 350);
}
// Hạt hiệu ứng
function burst(at, colors, n = 24, power = 1.6, size = .09, ms = 700) {
  const parts = Array.from({ length: n }, (_, i) => {
    const m = box(size, size, size, new T.MeshBasicMaterial({ color: colors[i % colors.length], transparent: true }), at.x, at.y, at.z, fxG);
    const a = Math.random() * 7, r = Math.random() * power;
    m.userData.v = V3(Math.cos(a) * r, Math.random() * power + .3, Math.sin(a) * r);
    return m;
  });
  tween(ms, (t) => parts.forEach((m) => {
    const v = m.userData.v;
    m.position.set(at.x + v.x * t, Math.max(.05, at.y + v.y * t * 2 - 2.2 * t * t), at.z + v.z * t);
    m.rotation.x = m.rotation.y = t * 9; m.material.opacity = 1 - t * t;
  })).then(() => parts.forEach((m) => fxG.remove(m)));
}
function ringWave(at, color, size = 2, ms = 500) {
  const m = mesh(geo('wave', () => new T.TorusGeometry(.5, .05, 6, 32)), new T.MeshBasicMaterial({ color, transparent: true }), at.x, at.y + .15, at.z, fxG);
  m.rotation.x = Math.PI / 2;
  tween(ms, (t) => { m.scale.setScalar(.2 + t * size); m.material.opacity = 1 - t; }).then(() => fxG.remove(m));
}
function boomFx(at, big = 1) {
  noise(.6, 700, .5); shake(.35 * big); ringWave(at, 0xffd34d, 3 * big);
  burst(at.clone().setY(.4), [0xff5a00, 0xffc400, 0xfff1a8], Math.round(36 * big), 1.8 * big, .16);
  burst(at.clone().setY(.3), [0x555555, 0x888888], 18, 1.1, .2, 1100);
}
let shaking = 0;
const shake = (a) => { shaking = Math.max(shaking, a); };
function prop(build) { const g = group(0, 0, 0, fxG); build(g); return g; }
async function swingSword(A, scale = 2) {
  const s = prop((g) => makeWeapon('kiem', g)); s.scale.setScalar(scale);
  s.position.copy(A.position).add(V3(0, 1, 0)); s.rotation.order = 'YXZ'; s.rotation.y = A.rotation.y - Math.PI / 2;
  await tween(260, (t) => { s.rotation.x = -1.2 * ease(t); A.userData.armR.rotation.z = 1.6 * t; });
  noise(.18, 5000, .25);
  await tween(150, (t) => { s.rotation.x = lerp(-1.2, 2, t); A.userData.armR.rotation.z = lerp(1.6, -.5, t); });
  fxG.remove(s); A.userData.armR.rotation.z = 0;
}
function slashArc(at, color = 0xffffff, tilt = .7) {
  const m = mesh(geo('arc', () => new T.TorusGeometry(.62, .045, 4, 30, Math.PI * 1.2)), new T.MeshBasicMaterial({ color, transparent: true }), at.x, .8, at.z, fxG);
  m.quaternion.copy(camera.quaternion); m.rotateZ(tilt);
  tween(320, (t) => { m.scale.setScalar(.6 + t * .9); m.material.opacity = 1 - t * t; }).then(() => fxG.remove(m));
}
async function projectile(from, to, m, ms, high = 0, trail) {
  fxG.add(m); let last = 0;
  await tween(ms, (t) => {
    const p = from.clone().lerp(to, t); p.y += Math.sin(Math.PI * t) * high;
    const dir = p.clone().sub(m.position);
    m.position.copy(p);
    if (dir.lengthSq() > 1e-5) m.quaternion.setFromUnitVectors(V3(1, 0, 0), dir.normalize());
    if (trail && t - last > .08) { last = t; burst(p, trail, 4, .2, .09, 350); }
  });
  fxG.remove(m);
}
// Hạ gục: lính ngã ngựa, ngựa đổ, linh hồn bay lên
async function die(V, mode, dir) {
  const u = V.userData; u.busy = true;
  const local = dir.clone().applyAxisAngle(V3(0, 1, 0), -V.rotation.y);
  const r0 = u.rider.position.clone(), fly = mode === 'fly' ? 3.4 : mode === 'toss' ? 2 : .7;
  if (mode === 'flat') {
    await tween(180, (t) => { u.body.scale.set(1 + .6 * t, 1 - .88 * t, 1 + .6 * t); });
    await wait(350);
  } else {
    await tween(mode === 'fly' ? 900 : 700, (t) => {
      u.rider.position.set(r0.x + local.x * fly * t, lerp(r0.y, .12, t) + Math.sin(Math.PI * t) * (mode === 'drop' ? .25 : 1.6), r0.z + (local.z * fly + .25) * t);
      u.rider.rotation.z = -t * (mode === 'drop' ? Math.PI / 2 : Math.PI * 4.5); u.rider.rotation.x = t * 1.2;
      const k = ease(Math.min(1, t * 1.6)); u.horse.rotation.x = -1.45 * k; u.horse.position.y = .18 * k;
    });
  }
  burst(V.position.clone().setY(.2), [0xcbb78a, 0xe8dcb8], 14, .9, .12);
  const ghost = prop((g) => {
    const white = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .75 });
    ball(.17, white, 0, 0, 0, g); cone(.17, .36, white, 0, -.22, 0, g).rotation.x = Math.PI;
    const halo = mesh(geo('halo', () => new T.TorusGeometry(.14, .022, 6, 20)), new T.MeshBasicMaterial({ color: 0xffd34d }), 0, .24, 0, g); halo.rotation.x = Math.PI / 2;
  });
  tune([500, 400, 300, 200]);
  await tween(800, (t) => { ghost.position.set(V.position.x + Math.sin(t * 9) * .15, .5 + t * 2.2, V.position.z); });
  fxG.remove(ghost);
}
function revive(o) {
  const u = o.userData;
  u.rider.position.set(-.02, .64, 0); u.rider.rotation.set(0, 0, 0); u.horse.rotation.set(0, 0, 0); u.horse.position.set(0, 0, 0);
  u.body.scale.set(1, 1, 1); o.scale.set(1, 1, 1); o.visible = true; o.traverse((m) => { if (m.userData.keep) { m.material = m.userData.keep; delete m.userData.keep; } });
  u.busy = false;
}
const scorch = (o) => o.userData.body.traverse((m) => { if (m.isMesh && !m.userData.keep) { m.userData.keep = m.material; m.material = mat(0x1c1a1a); } });

// Các kiểu hạ ngựa. A: ngựa tấn công (đứng cách ô đích), V: nạn nhân
const KILLS = {
  chem: ['⚔️', 'CHÉM BAY KHỎI NGỰA', async (A, V, d) => {
    await moveArc(A, V.position.clone().addScaledVector(d, -.85), 350, .5); face(A, V.position);
    await swingSword(A); slashArc(V.position, 0xffffff, .7); burst(V.position.clone().setY(.8), [0xffffff, 0xffe066], 18);
    await swingSword(A); slashArc(V.position, 0xff6a5c, 2.4); noise(.25, 3000, .3); shake(.2);
    await die(V, 'drop', d);
  }],
  ban: ['🔫', 'BẮN HẠ', async (A, V, d) => {
    face(A, V.position);
    const gun = prop((g) => makeWeapon('sung', g)); gun.scale.setScalar(1.8); gun.rotation.y = A.rotation.y;
    gun.position.copy(A.position).addScaledVector(d, .4).setY(1);
    await wait(350);
    for (let i = 0; i < 3; i++) {
      const muzzle = gun.position.clone().addScaledVector(d, .65);
      noise(.14, 2500, .45); burst(muzzle, [0xffe066, 0xff8c00], 10, .35, .1, 220); shake(.12);
      await projectile(muzzle, V.position.clone().setY(.8), ball(.07, new T.MeshBasicMaterial({ color: 0xffd000 })), 150);
      burst(V.position.clone().setY(.8), [0xffffff, 0xff5a5a], 10, .6);
      await tween(90, (t) => { V.userData.body.position.x = -Math.sin(t * Math.PI) * .12; });
    }
    fxG.remove(gun); await die(V, 'drop', d);
  }],
  da: ['🦵', 'NGỰA ĐÁ HẬU NGÃ NHÀO', async (A, V, d) => {
    await moveArc(A, V.position.clone().addScaledVector(d, -.9), 350, .4);
    face(A, A.position.clone().sub(d)); tune([700, 900]);
    await tween(300, (t) => { A.userData.horse.rotation.z = -.55 * ease(t); A.userData.horse.position.y = .2 * t; });
    await tween(120, (t) => { A.userData.legs[2].rotation.z = A.userData.legs[3].rotation.z = -1.7 * t; });
    noise(.35, 500, .6); shake(.35); burst(V.position.clone().setY(.6), [0xffffff, 0xffe066], 30, 1.4);
    const fall = die(V, 'fly', d);
    await wait(300);
    await tween(250, (t) => { A.userData.horse.rotation.z = -.55 * (1 - t); A.userData.horse.position.y = .2 * (1 - t); A.userData.legs[2].rotation.z = A.userData.legs[3].rotation.z = -1.7 * (1 - t); });
    await fall;
  }],
  cung: ['🏹', 'MƯA TÊN HẠ GỤC', async (A, V, d) => {
    face(A, V.position);
    const stuck = [];
    const shots = Array.from({ length: 6 }, async (_, i) => {
      await wait(i * 140);
      const a = prop((g) => { box(.5, .025, .025, 0x7a4a21, 0, 0, 0, g); cone(.05, .12, 0xdfe6ee, .3, 0, 0, g).rotation.z = -Math.PI / 2; box(.1, .1, .01, 0xffffff, -.23, 0, 0, g); });
      tune([900 - i * 60]);
      const hit = V.position.clone().add(V3((Math.random() - .5) * .4, .4 + Math.random() * .5, (Math.random() - .5) * .3));
      await projectile(A.position.clone().setY(1.1), hit, a, 420, 1.6);
      fxG.add(a); stuck.push(a); noise(.08, 1800, .25); burst(hit, [0xffffff], 5, .3);
    });
    await Promise.all(shots); await wait(200);
    const fall = die(V, 'drop', d); await wait(500); stuck.forEach((a) => fxG.remove(a)); await fall;
  }],
  daibac: ['💣', 'ĐẠI BÁC NỔ TUNG', async (A, V, d) => {
    face(A, V.position);
    const side = V3(-d.z, 0, d.x);
    const cannon = prop((g) => {
      const b = cyl(.14, .2, .8, 0x2c2f36, .1, .36, 0, g); b.rotation.z = -Math.PI / 2 + .35;
      for (const z of [-.24, .24]) cyl(.22, .22, .08, 0x7a4a21, -.1, .22, z, g, 16).rotation.x = Math.PI / 2;
    });
    cannon.position.copy(A.position).addScaledVector(side, .8); face(cannon, V.position);
    await tween(400, (t) => cannon.scale.setScalar(ease(t) * 1.2 + .01)); await wait(250);
    const muzzle = cannon.position.clone().addScaledVector(d, .6).setY(.7);
    boomFx(muzzle, .5);
    await projectile(muzzle, V.position.clone().setY(.5), ball(.2, 0x15161a), 700, 2.6, [0x999999, 0xff8c00]);
    boomFx(V.position, 1.3); scorch(V); await die(V, 'toss', d); fxG.remove(cannon);
  }],
  thuong: ['🔱', 'THÚC THƯƠNG XUYÊN TRẬN', async (A, V, d) => {
    face(A, V.position);
    const lance = prop((g) => { const s = cyl(.035, .035, 1.7, 0x7a4a21, .4, 0, 0, g); s.rotation.z = Math.PI / 2; cone(.09, .3, 0xdfe6ee, 1.38, 0, 0, g).rotation.z = -Math.PI / 2; });
    lance.rotation.y = A.rotation.y;
    const follow = () => lance.position.copy(A.position).setY(A.position.y + .85).addScaledVector(V3(d.z, 0, -d.x), .22);
    follow(); tune([392, 523, 659, 784]);
    await moveArc(A, A.position.clone().addScaledVector(d, -.8), 450); follow(); await wait(200);
    const from = A.position.clone(), to = V.position.clone().addScaledVector(d, -.5);
    await tween(380, (t) => { A.position.lerpVectors(from, to, t * t); gallop(A, true, t * 4); follow(); burst(A.position.clone().setY(.15), [0xcbb78a], 2, .3, .1, 300); });
    gallop(A, false); noise(.4, 1500, .5); shake(.4); ringWave(V.position, 0xffffff);
    await die(V, 'fly', d); fxG.remove(lance);
  }],
  set: ['⚡', 'TRIỆU SÉT ĐÁNH CHÁY ĐEN', async (A, V, d) => {
    face(A, V.position);
    for (let i = 0; i < 3; i++) ringWave(A.position, 0x6ecbff, 1.6 - i * .3, 500);
    tune([300, 450, 600, 900]);
    await tween(500, (t) => { A.userData.armR.rotation.z = 2 * t; });
    for (let k = 0; k < 3; k++) {
      const bolt = prop((g) => {
        let p = V3((Math.random() - .5), 6, (Math.random() - .5));
        const light = new T.MeshBasicMaterial({ color: k % 2 ? 0x9fe2ff : 0xfff7a0 });
        for (let i = 1; i <= 7; i++) {
          const q = V3((Math.random() - .5) * .6 * (i < 7), 6 - i * 6 / 7 + .2, (Math.random() - .5) * .6 * (i < 7));
          const v = q.clone().sub(p), m = cyl(.05, .05, 1, light, 0, 0, 0, g, 5);
          m.scale.y = v.length(); m.position.copy(p).addScaledVector(v, .5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), v.normalize()); p = q;
        }
      });
      bolt.position.copy(V.position); noise(.3, 6000, .45); shake(.3); burst(V.position.clone().setY(.6), [0x9fe2ff, 0xffffff], 16);
      await wait(130); fxG.remove(bolt); await wait(70);
    }
    scorch(V); A.userData.armR.rotation.z = 0; burst(V.position.clone().setY(.8), [0x333333, 0x666666], 20, .5, .16, 1000);
    await wait(350); await die(V, 'drop', d);
  }],
  luudan: ['🧨', 'NÉM LỰU ĐẠN', async (A, V, d) => {
    face(A, V.position);
    const bomb = prop((g) => { ball(.17, 0x2f4a2a, 0, 0, 0, g); box(.07, .1, .07, 0x999999, 0, .19, 0, g); });
    tween(250, (t) => { A.userData.armR.rotation.z = Math.sin(Math.PI * t) * 2.2; });
    const to = V.position.clone().addScaledVector(d, -.3).setY(.2);
    await projectile(A.position.clone().setY(1.2), to, bomb, 650, 1.8);
    fxG.add(bomb);
    for (let i = 0; i < 3; i++) { tune([1200]); burst(bomb.position.clone().setY(.45), [0xff2d20], 6, .2, .08, 200); await tween(220, (t) => bomb.scale.setScalar(1 + Math.sin(Math.PI * t) * .5)); }
    fxG.remove(bomb); boomFx(V.position, 1.1); await die(V, 'toss', d);
  }],
  giam: ['🐘', 'PHI NGỰA GIẪM BẸP', async (A, V, d) => {
    face(A, V.position);
    await tween(250, (t) => { A.userData.body.scale.y = 1 - .3 * ease(t); });
    A.userData.body.scale.y = 1; tune([400, 600, 800]);
    await moveArc(A, V.position.clone().setY(3), 500);
    await wait(180);
    await tween(160, (t) => { A.position.y = lerp(3, .1, t * t); });
    noise(.5, 350, .7); shake(.6); ringWave(V.position, 0xcbb78a, 4, 700); ringWave(V.position, 0xffffff, 2.5);
    await die(V, 'flat', d);
  }],
  xoay: ['🌪️', 'LỐC KIẾM QUÉT BAY', async (A, V, d) => {
    await moveArc(A, V.position.clone().addScaledVector(d, -.9), 300, .3);
    const s = prop((g) => { for (const k of [-1, 1]) { const w = makeWeapon('kiem', g); w.rotation.z = -k * Math.PI / 2; w.position.x = k * .2; w.scale.setScalar(1.7); } });
    const r = A.rotation.y, from = A.position.clone(), to = V.position.clone().addScaledVector(d, -.45);
    let last = 0;
    noise(.9, 3000, .2);
    await tween(1000, (t) => {
      A.position.lerpVectors(from, to, t); A.rotation.y = r + t * Math.PI * 10;
      s.position.copy(A.position).setY(.9); s.rotation.y = A.rotation.y;
      if (t - last > .07) { last = t; ringWave(A.position.clone().setY(t * 1.2), 0xdff6ff, 2, 300); }
    });
    fxG.remove(s); shake(.3); noise(.3, 2000, .4); await die(V, 'fly', d);
  }],
  lua: ['🔥', 'PHÓNG HỎA CẦU', async (A, V, d) => {
    face(A, V.position);
    await tween(350, (t) => { A.userData.horse.rotation.z = .4 * Math.sin(Math.PI * t / 2); });
    for (let i = 0; i < 3; i++) {
      noise(.3, 900, .3);
      const fire = prop((g) => { ball(.2, new T.MeshBasicMaterial({ color: 0xff6a00 }), 0, 0, 0, g); ball(.12, new T.MeshBasicMaterial({ color: 0xffee88 }), .1, 0, 0, g); });
      await projectile(A.position.clone().setY(1), V.position.clone().setY(.6), fire, 340, .7 * i, [0xff3b00, 0xffb000]);
      boomFx(V.position, .6);
    }
    A.userData.horse.rotation.z = 0; scorch(V);
    const fall = die(V, 'drop', d);
    for (let i = 0; i < 6; i++) { burst(V.position.clone().setY(.4), [0xff5a00, 0xffc400], 8, .35, .12, 450); await wait(150); }
    await fall;
  }],
};
let focus = null;
// A đang đứng trước ô đích; kết thúc: A tới ô đích, V về chuồng
async function killScene(A, V, cell, home, style, title, seat) {
  const [icon, text, run] = KILLS[style] || KILLS.chem;
  A.userData.busy = V.userData.busy = true;
  let d = V.position.clone().sub(A.position).setY(0);
  if (d.lengthSq() < .01) d.set(1, 0, 0);
  if (d.length() < 1.6) { // lùi lại để lấy đà
    d.normalize();
    await moveArc(A, V.position.clone().addScaledVector(d, -1.7), 260, .4);
  }
  d.normalize(); face(A, V.position);
  focus = V.position.clone();
  boom(seat, icon, `${text}!<br><small>${title}</small>`);
  await wait(250);
  await run(A, V, d);
  focus = null;
  await moveArc(A, cell, 350, .6);
  // hồi sinh ở chuồng
  revive(V); V.position.copy(home).setY(4);
  await tween(420, (t) => { V.position.y = 4 * (1 - t * t); });
  ringWave(home, 0xffffff, 1.6); burst(home.clone().setY(.2), [0xffffff, 0xcbb78a], 16, .9);
  A.userData.busy = false;
}

// Bay: mọc cánh, lượn cao tới ô đích
async function flyTo(o, to) {
  o.userData.busy = true; face(o, to);
  const col = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide });
  const wings = [-1, 1].map((s) => { const w = group(0, .62, s * .15, o); for (let i = 0; i < 3; i++) box(.34 - i * .07, .03, .22, col, -.05 - i * .05, 0, s * (.12 + i * .2), w); return w; });
  const from = o.position.clone(); let last = 0;
  tune([523, 659, 784, 1047]);
  await tween(1300, (t) => {
    o.position.lerpVectors(from, to, ease(t)); o.position.y += Math.sin(Math.PI * t) * 3;
    wings.forEach((w, i) => { w.rotation.x = Math.sin(t * 40) * .7 * (i ? -1 : 1); });
    gallop(o, true, t * 6);
    if (t - last > .06) { last = t; burst(o.position.clone(), [0xffffff, 0x9fe2ff, 0xffe066], 4, .3, .08, 450); }
  });
  gallop(o, false); wings.forEach((w) => o.remove(w)); ringWave(to, 0x9fe2ff, 2); o.userData.busy = false;
}
async function drawHorses(animate, events = []) {
  const kicks = events.filter((e) => e.type === 'kick');
  if (!S.started) { horsesG.clear(); horseObjs.clear(); shown.clear(); return; }
  const walks = [], back = new Map();
  for (const p of S.players) {
    (S.horses[p.id] || []).forEach((pos, h) => {
      const k = `${p.id}:${h}`;
      if (p.kicked) { const o = horseObjs.get(k); if (o) { horsesG.remove(o); horseObjs.delete(k); } return; }
      const o = horseObj(p, h), from = shown.get(k);
      shown.set(k, pos);
      const settle = () => { revive(o); o.position.copy(place(p.seat, h, pos)); o.rotation.y = heading(p.seat, pos); };
      if (!animate || from === undefined || REDUCE || document.hidden) return settle();
      if (from === pos) return;
      if (pos < 0) return back.set(k, { o, q: place(p.seat, h, pos), settle });
      walks.push({ o, p, h, k, pos, from, settle });
    });
  }
  // các quân bị đổi chỗ / dịch chuyển cùng nhảy một lúc
  const jumpers = walks.filter((w) => events.some((x) => x.type === 'jump' && x.by === w.p.id && x.h === w.h) && !kicks.some((x) => x.by === w.p.id && x.h === w.h));
  await Promise.all(jumpers.map(async (w) => { await moveArc(w.o, place(w.p.seat, w.h, w.pos), 900, 2.6); w.settle(); }));
  for (const w of walks) {
    if (jumpers.includes(w)) continue;
    const e = kicks.find((x) => x.by === w.p.id && x.h === w.h), vk = e && `${e.victim}:${e.vh}`, victim = e && back.get(vk);
    const special = events.find((x) => (x.type === 'fly' || x.type === 'jump') && x.by === w.p.id && x.h === w.h);
    if (special) {
      const to = place(w.p.seat, w.h, w.pos);
      if (special.type === 'fly' && victim) { // bay tới ô kế bên rồi ra đòn
        back.delete(vk);
        const near = place(w.p.seat, w.h, w.pos - 1), vp = S.players.find((p) => p.id === e.victim);
        await flyTo(w.o, near);
        await killScene(w.o, victim.o, to, victim.q, e.style, `${esc(w.p.name)} hạ ${esc(vp.name)}`, w.p.seat);
        victim.settle();
      } else if (special.type === 'fly') await flyTo(w.o, to); else await moveArc(w.o, to, 800, 2.2);
      w.settle(); continue;
    }
    const dir = w.pos > w.from ? 1 : -1;
    const steps = w.from < 0 ? [w.pos] : Array.from({ length: Math.abs(w.pos - w.from) }, (_, i) => w.from + dir * (i + 1));
    const last = victim ? steps.pop() : null;
    if (w.from < 0) { tune([392, 523, 659]); burst(w.o.position.clone().setY(.2), [0xffffff, 0xffd34d], 20); pillar(w.o.position, new T.Color(COLORS[w.p.seat]).getHex()); }
    for (const s of steps) await step(w.o, place(w.p.seat, w.h, s), w.from < 0 ? 450 : 170);
    if (victim) {
      back.delete(vk);
      const vp = S.players.find((p) => p.id === e.victim);
      await killScene(w.o, victim.o, place(w.p.seat, w.h, last), victim.q, e.style, `${esc(w.p.name)} hạ ${esc(vp.name)}`, w.p.seat);
      victim.settle();
    }
    await tween(120, () => {});
    if (w.pos === G.L - 1) { pillar(place(w.p.seat, w.h, w.pos), 0xffd34d); tune([784, 988, 1175]); }
    w.settle();
  }
  // đá từ xa (thẻ bài): quân tấn công đứng yên tại chỗ rồi quay về
  for (const e of kicks) {
    const vk = `${e.victim}:${e.vh}`, victim = back.get(vk), A = horseObjs.get(`${e.by}:${e.h}`);
    if (!victim || !A) continue;
    back.delete(vk);
    const by = S.players.find((p) => p.id === e.by), vp = S.players.find((p) => p.id === e.victim), home = A.position.clone(), rot = A.rotation.y;
    await killScene(A, victim.o, home, victim.q, e.style, `${esc(by.name)} hạ ${esc(vp.name)}`, by.seat);
    A.rotation.y = rot; victim.settle();
  }
  for (const b of back.values()) { await moveArc(b.o, b.q, 600, 2); b.settle(); }
}
function fireworks() {
  for (let i = 0; i < 22; i++) setTimeout(() => {
    const at = V3((Math.random() - .5) * G.R * 1.4, 2 + Math.random() * 3, (Math.random() - .5) * G.R * 1.4);
    burst(at, [new T.Color(COLORS[i % 8]).getHex(), 0xffffff, 0xffd34d], 50, 2.2, .14, 1200); noise(.3, 2500, .2);
  }, i * 330);
}
function celebrate(seat, rank) {
  pillar(place(seat, 0, G.L - 1 + rank), 0xffd34d, 1100);
  const at = place(seat, 0, G.L - 1 + rank);
  for (let i = 0; i < 5; i++) setTimeout(() => { burst(at.clone().add(V3((Math.random() - .5) * 3, 1.5 + Math.random(), (Math.random() - .5) * 3)), [new T.Color(COLORS[seat]).getHex(), 0xffd34d, 0xffffff], 36, 1.4, .1, 900); noise(.25, 3000, .15); }, i * 220);
}
// Xem thử lần lượt mọi kiểu hạ ngựa
let demoing = false, demoAt = 0;
async function demo() {
  if (demoing || busy || !G) return;
  demoing = true; busy = true;
  const keys = Object.keys(KILLS).reverse(), style = keys[demoAt++ % keys.length];
  const a = demoAt % G.N, v = (a + 1) % G.N, A = makeSoldierHorse(a, 1), V = makeSoldierHorse(v, 2);
  horsesG.visible = false;
  const stage = group(0, 0, 0, scene);
  stage.add(A, V);
  A.position.set(-1.8, 0, G.r0 + 2.5); V.position.set(.9, 0, G.r0 + 2.5); V.rotation.y = Math.PI;
  try { await killScene(A, V, V.position.clone(), V3(2.5, 0, G.r0 + 4), style, `${NATIONS[a].name} đấu ${NATIONS[v].name}`, a); await wait(500); }
  finally { scene.remove(stage); horsesG.visible = true; focus = null; demoing = false; busy = false; pump(); }
}

// ---------- Chọn nước ----------
let targets = [];
function clearHints() { hintsG.clear(); targets = []; horseObjs.forEach((o) => { o.userData.can = false; o.userData.ring.visible = false; }); canvas.classList.remove('pick'); }
function drawChoices() {
  clearHints();
  if (!myTurn() || S.phase !== 'move') { selected = null; return; }
  const p = cur();
  S.moves.forEach((m, k) => {
    const hs = m.kind === 'exit' ? S.horses[p.id].map((x, h) => (x < 0 ? h : -1)).filter((h) => h >= 0) : [m.h];
    hs.forEach((h) => {
      const o = horseObj(p, h); o.userData.can = true; o.userData.ring.visible = true;
      o.userData.ring.material.color.set(selected === h ? 0xffffff : 0xff2d20);
      targets.push({ at: o.position.clone().setY(.6), horse: h });
    });
    const q = place(p.seat, m.h, m.to);
    const hint = mesh(geo('hint', () => new T.TorusGeometry(.44, .075, 8, 28)), new T.MeshBasicMaterial({ color: 0xff2d20 }), q.x, .12, q.z, hintsG);
    hint.rotation.x = Math.PI / 2;
    if (m.kind === 'fly') hint.material.color.set(0x00c8ff);
    const arrow = cone(.17, .34, new T.MeshBasicMaterial({ color: 0xff2d20 }), q.x, 1.9, q.z, hintsG); arrow.rotation.x = Math.PI;
    targets.push({ at: q.clone().setY(.15), move: k });
  });
}
function pickAt(e) {
  const r = canvas.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
  let best = null, dist = Math.max(30, r.width / 22);
  for (const t of targets) {
    const v = t.at.clone().project(camera), d = Math.hypot((v.x + 1) / 2 * r.width - px, (1 - v.y) / 2 * r.height - py);
    if (d < dist) { dist = d; best = t; }
  }
  return best;
}
function tap(e) {
  const t = pickAt(e);
  if (!t) return;
  if (t.move !== undefined) return choose(t.move);
  const h = t.horse, list = S.moves.map((m, k) => ({ m, k })).filter(({ m }) => (m.kind === 'exit' ? S.horses[cur().id][h] < 0 : m.h === h));
  if (list.length === 1) return choose(list[0].k);
  selected = h; drawChoices(); toast('Chạm vào ô muốn đến (vòng đỏ)');
}

// ---------- Camera: kéo để xoay, lăn chuột / chụm 2 ngón để phóng to ----------
let azim = 0, zoom = 1, drag = null;
const pointers = new Map();
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, e);
  drag = { x: e.clientX, y: e.clientY, azim, moved: pointers.size > 1 };
});
canvas.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) { canvas.classList.toggle('pick', !!pickAt(e)); return; }
  const old = pointers.get(e.pointerId);
  if (pointers.size === 2) {
    const other = [...pointers.values()].find((p) => p.pointerId !== e.pointerId);
    const a = Math.hypot(old.clientX - other.clientX, old.clientY - other.clientY), b = Math.hypot(e.clientX - other.clientX, e.clientY - other.clientY);
    if (a) zoom = Math.min(2.5, Math.max(.7, zoom * b / a));
  }
  pointers.set(e.pointerId, e);
  if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag.moved = true;
  if (drag?.moved && pointers.size === 1) azim = drag.azim - (e.clientX - drag.x) * .008;
});
const release = (e) => { pointers.delete(e.pointerId); if (e.type === 'pointerup' && drag && !drag.moved) tap(e); if (!pointers.size) drag = null; };
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom = Math.min(2.5, Math.max(.7, zoom * (e.deltaY < 0 ? 1.1 : .9))); }, { passive: false });
canvas.addEventListener('dblclick', () => { azim = 0; zoom = 1; });

const look = V3(); let cine = 0;
// Khoảng cách gần nhất mà vẫn thấy trọn bàn (đo theo viền bàn)
function fitDistance(tilt) {
  if (!G) return 40;
  const t = Math.tan(camera.fov * Math.PI / 360);
  const dir = V3(Math.sin(azim) * Math.sin(tilt), Math.cos(tilt), Math.cos(azim) * Math.sin(tilt));
  const right = V3(Math.cos(azim), 0, -Math.sin(azim)), up = dir.clone().cross(right);
  let best = 0;
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16, c = Math.cos(a), s = Math.sin(a);
    const r = G.N === 4 ? G.R / Math.max(Math.abs(c), Math.abs(s)) : G.R;
    for (const y of [-.5, G.N === 4 || i % 4 ? .3 : 1.6]) {
      const p = V3(c * r, y, s * r);
      best = Math.max(best, p.dot(dir) + Math.abs(p.dot(right)) / (t * camera.aspect * .98), p.dot(dir) + Math.abs(p.dot(up)) / (t * .96));
    }
  }
  return best;
}
function frame(now) {
  requestAnimationFrame(frame);
  for (const tw of tweens) {
    const t = Math.min(1, (performance.now() - tw.t0) / tw.ms);
    tw.fn(t);
    if (t === 1) { tweens.delete(tw); tw.done(); }
  }
  const w = canvas.parentElement.clientWidth, h = canvas.parentElement.clientHeight;
  if (!w || !h) return;
  if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) {
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  const s = now / 1000;
  horseObjs.forEach((o) => {
    const u = o.userData;
    if (u.busy) return;
    u.neck.rotation.z = -.55 + Math.sin(s * 2 + u.phase) * .06;
    u.flag.rotation.y = Math.sin(s * 5 + u.phase) * .35;
    u.body.position.set(0, .09 + (u.can ? Math.abs(Math.sin(s * 6)) * .25 : 0), 0);
    u.ring.scale.setScalar(1 + Math.sin(s * 8) * .08);
  });
  hintsG.children.forEach((m) => { if (m.geometry.type === 'CylinderGeometry') m.position.y = 1.8 + Math.sin(s * 6) * .2; else m.scale.setScalar(1 + Math.sin(s * 7) * .1); });
  if (window.animateScenery) animateScenery(s);
  // camera
  cine = lerp(cine, focus ? 1 : 0, .07);
  if (focus) look.lerp(focus, .1); else look.multiplyScalar(.9);
  const tilt = lerp(view3d ? .7 : .001, .95, cine);
  const fit = fitDistance(tilt);
  const dist = lerp(fit / zoom, Math.min(fit, 11 / Math.min(1, camera.aspect)), cine);
  camera.position.set(Math.sin(azim) * Math.sin(tilt), Math.cos(tilt), Math.cos(azim) * Math.sin(tilt)).multiplyScalar(dist).add(look);
  camera.up.set(-Math.sin(azim), tilt < .01 ? 0 : 1, -Math.cos(azim));
  if (tilt >= .01) camera.up.set(0, 1, 0);
  camera.lookAt(look);
  if (shaking > .005) { camera.position.x += (Math.random() - .5) * shaking; camera.position.y += (Math.random() - .5) * shaking; shaking *= .9; }
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
