// Bàn cờ và quân ngựa 3D (three.js). Toàn bộ mô hình dựng bằng code, không cần tải hình.
import * as THREE from './three.module.min.js';

const PER = 13;
export const COLORS = ['#e23b2e', '#1e88e5', '#f2b200', '#23a455', '#8e44ad', '#f4701d', '#e84393', '#00a8a8'];
// Mỗi chuồng là một đạo quân: trang phục, vũ khí và đòn đánh riêng
export const NATIONS = [
  { name: 'Đại Việt', weapon: 'spear', verb: 'đâm ngã', horse: '#8a4b23', icon: '🔱' },
  { name: 'Ngự lâm Pháp', weapon: 'musket', verb: 'bắn hạ', horse: '#e8e2d4', icon: '🔫' },
  { name: 'Ai Cập', weapon: 'khopesh', verb: 'chém hạ', horse: '#c99a55', icon: '🗡️' },
  { name: 'Mông Cổ', weapon: 'bow', verb: 'bắn tên hạ', horse: '#5b3a24', icon: '🏹' },
  { name: 'La Mã', weapon: 'gladius', verb: 'chém hạ', horse: '#2f2a2a', icon: '⚔️' },
  { name: 'Viking', weapon: 'axe', verb: 'bổ rìu hạ', horse: '#a9a39a', icon: '🪓' },
  { name: 'Samurai Nhật', weapon: 'katana', verb: 'rút kiếm chém', horse: '#3b2b2b', icon: '⚔️' },
  { name: 'Cao bồi', weapon: 'revolver', verb: 'bắn hạ', horse: '#b5652f', icon: '🔫' },
];
const RANGED = new Set(['musket', 'bow', 'revolver']);

export function geometry(N) {
  const r0 = 1.5 / Math.tan(Math.PI / N);
  const s = N <= 4 ? 2.15 : N <= 6 ? 1.9 : 1.75;
  const rho = (1.5 + s + .2) / Math.sin(Math.PI / N);
  const R = Math.max(r0 + 6.4, rho + s + .4);
  const angle = (k) => k * 2 * Math.PI / N - Math.PI / 2;
  const at = (k, d, v) => ({ x: d * Math.cos(angle(k)) - v * Math.sin(angle(k)), z: d * Math.sin(angle(k)) + v * Math.cos(angle(k)), a: angle(k) });
  const track = (c) => { const k = Math.floor(c / PER), j = c % PER; return j < 6 ? at(k, r0 + .5 + j, -1) : j === 6 ? at(k, r0 + 5.5, 0) : at(k, r0 + .5 + 12 - j, 1); };
  const ladder = (k, r) => at(k, r0 + 5.5 - r, 0);
  const home = (k) => { const a = angle(k) + Math.PI / N; return { x: rho * Math.cos(a), z: rho * Math.sin(a) }; };
  return { N, r0, s, rho, R, track, ladder, home, angle, L: N * PER };
}

// ---------- Công cụ dựng hình ----------
const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
const prim = {
  box: new THREE.BoxGeometry(1, 1, 1),
  ball: new THREE.SphereGeometry(.5, 12, 9),
  cyl: new THREE.CylinderGeometry(.5, .5, 1, 12),
  cone: new THREE.ConeGeometry(.5, 1, 12),
  disc: new THREE.CylinderGeometry(.5, .5, 1, 28),
  half: new THREE.SphereGeometry(.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
  torus: new THREE.TorusGeometry(.5, .06, 6, 20),
  arc: new THREE.TorusGeometry(.5, .1, 6, 14, Math.PI * .9),
};
const nonIndexed = new Map();
const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), C = new THREE.Color();
// Gộp nhiều khối nhỏ thành một lưới để máy yếu vẫn mượt
function build(parts) {
  const pos = [], nor = [], col = [];
  for (const [shape, color, p, s, r = [0, 0, 0]] of parts) {
    if (!nonIndexed.has(shape)) nonIndexed.set(shape, prim[shape].index ? prim[shape].toNonIndexed() : prim[shape]);
    const g = nonIndexed.get(shape).clone();
    M.compose(new THREE.Vector3(...p), Q.setFromEuler(E.set(...r)), new THREE.Vector3(...s));
    g.applyMatrix4(M);
    C.set(color);
    const a = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < a.length; i += 3) { pos.push(a[i], a[i + 1], a[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(C.r, C.g, C.b); }
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}
const mesh = (parts) => new THREE.Mesh(build(parts), mat);
const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g; };

const SKIN = '#f1c29a', DARK = '#33261d', STEEL = '#cfd6de', WOOD = '#8a5a2b', GOLD = '#ffcc33', WHITE = '#ffffff';

// Trang phục riêng của từng đạo quân: [mũ, áo/đồ đeo]
function outfit(seat, c) {
  const head = [], body = [];
  if (seat === 0) { // Đại Việt: nón chóp, giáp vải thắt đai vàng
    head.push(['cone', GOLD, [0, .14, 0], [.42, .17, .42]], ['ball', c, [0, .24, 0], [.07, .07, .07]]);
    body.push(['box', GOLD, [0, -.08, 0], [.21, .05, .27]], ['box', '#a3150c', [.105, .04, 0], [.02, .14, .14]]);
  } else if (seat === 1) { // Pháp: mũ rộng vành gắn lông trắng, áo choàng thập tự
    head.push(['disc', DARK, [0, .08, 0], [.38, .03, .38]], ['cyl', DARK, [0, .14, 0], [.2, .1, .2]], ['ball', WHITE, [-.12, .2, .07], [.22, .09, .07], [0, 0, .5]]);
    body.push(['box', WHITE, [.108, .02, 0], [.012, .2, .05]], ['box', WHITE, [.108, .05, 0], [.012, .05, .16]], ['box', c, [-.12, -.02, 0], [.05, .34, .28], [0, 0, -.25]]);
  } else if (seat === 2) { // Ai Cập: khăn nemes sọc, vòng cổ vàng
    head.push(['half', GOLD, [0, .02, 0], [.3, .34, .3]], ['box', GOLD, [-.04, -.06, .13], [.1, .2, .05]], ['box', GOLD, [-.04, -.06, -.13], [.1, .2, .05]],
      ['box', '#1c4fa0', [0, .12, 0], [.31, .025, .2]], ['box', '#1c4fa0', [-.04, -.04, .157], [.1, .03, .01]], ['box', '#1c4fa0', [-.04, -.04, -.157], [.1, .03, .01]], ['ball', '#1c9c6a', [.14, .1, 0], [.05, .08, .05]]);
    body.push(['disc', GOLD, [0, .12, 0], [.27, .04, .3]], ['box', '#1c4fa0', [0, -.1, 0], [.21, .06, .26]]);
  } else if (seat === 3) { // Mông Cổ: mũ chóp viền lông, áo da
    head.push(['cyl', '#6b4a2e', [0, .08, 0], [.33, .07, .33]], ['cone', c, [0, .18, 0], [.24, .18, .24]], ['ball', GOLD, [0, .29, 0], [.05, .09, .05]]);
    body.push(['box', '#6b4a2e', [0, .13, 0], [.24, .06, .31]], ['box', '#6b4a2e', [0, -.11, 0], [.22, .06, .27]], ['cyl', WOOD, [-.14, .06, .08], [.08, .3, .08], [0, 0, .45]]);
  } else if (seat === 4) { // La Mã: mũ sắt mào đỏ ngang, giáp ngực
    head.push(['half', STEEL, [0, .03, 0], [.3, .28, .3]], ['box', STEEL, [.04, -.05, .13], [.08, .14, .03]], ['box', STEEL, [.04, -.05, -.13], [.08, .14, .03]], ['arc', '#d3201a', [0, .15, 0], [.3, .3, .5], [0, Math.PI / 2, 0]]);
    body.push(['box', STEEL, [.102, .04, 0], [.02, .18, .2]], ['box', GOLD, [0, -.09, 0], [.21, .05, .27]], ['box', '#c0201a', [-.12, -.03, 0], [.04, .34, .27], [0, 0, -.28]]);
  } else if (seat === 5) { // Viking: mũ sừng, râu vàng, áo lông
    head.push(['half', '#8d949c', [0, .03, 0], [.3, .28, .3]], ['cone', '#f4ead2', [0, .14, .18], [.08, .2, .08], [.7, 0, 0]], ['cone', '#f4ead2', [0, .14, -.18], [.08, .2, .08], [-.7, 0, 0]],
      ['box', '#e0a33a', [.1, -.1, 0], [.07, .14, .17]]);
    body.push(['ball', '#d9cbb0', [0, .13, 0], [.27, .1, .34]], ['box', '#5a3b22', [0, -.09, 0], [.21, .05, .27]]);
  } else if (seat === 6) { // Samurai: kabuto trăng vàng, giáp nhiều lớp
    head.push(['half', '#24202a', [0, .03, 0], [.32, .28, .32]], ['box', '#24202a', [-.09, -.03, 0], [.14, .08, .34], [0, 0, .5]], ['arc', GOLD, [.12, .2, 0], [.26, .26, .2], [0, Math.PI / 2, Math.PI]], ['ball', c, [.15, .06, 0], [.05, .05, .05]]);
    body.push(['box', '#24202a', [0, .03, 0], [.215, .03, .275]], ['box', '#24202a', [0, -.05, 0], [.215, .03, .275]], ['box', c, [0, .12, .18], [.2, .05, .12], [.35, 0, 0]], ['box', c, [0, .12, -.18], [.2, .05, .12], [-.35, 0, 0]], ['cyl', DARK, [-.08, -.12, .16], [.035, .42, .035], [0, 0, 1.25]]);
  } else { // Cao bồi: mũ da, khăn quàng, sao cảnh sát
    head.push(['disc', '#7a4a22', [0, .08, 0], [.42, .03, .34]], ['cyl', '#7a4a22', [0, .15, 0], [.2, .13, .2]], ['cyl', DARK, [0, .11, 0], [.205, .03, .205]]);
    body.push(['cone', '#d3201a', [.08, .1, 0], [.1, .14, .2], [Math.PI, 0, 0]], ['ball', GOLD, [.11, .02, .07], [.02, .06, .06]], ['box', '#5a3b22', [0, -.11, 0], [.21, .05, .27]]);
  }
  return { head, body };
}
// Vũ khí cầm ở tay phải, gốc đặt tại bàn tay
function weapon(kind) {
  if (kind === 'spear') return [['cyl', WOOD, [.1, .12, 0], [.035, .85, .035], [0, 0, -.45]], ['cone', STEEL, [.31, .55, 0], [.09, .17, .09], [0, 0, -.45]], ['ball', '#d3201a', [.27, .46, 0], [.11, .08, .11]]];
  if (kind === 'musket') return [['box', WOOD, [-.04, 0, 0], [.18, .08, .05], [0, 0, -.25]], ['cyl', '#4a4f57', [.27, .03, 0], [.045, .5, .045], [0, 0, -Math.PI / 2]], ['cyl', GOLD, [.1, .03, 0], [.06, .04, .06], [0, 0, -Math.PI / 2]]];
  if (kind === 'revolver') return [['box', DARK, [0, -.04, 0], [.05, .1, .045]], ['cyl', '#7c848f', [.1, .03, 0], [.05, .18, .05], [0, 0, -Math.PI / 2]], ['cyl', '#4a4f57', [.04, .02, 0], [.085, .08, .085], [0, 0, -Math.PI / 2]]];
  if (kind === 'bow') return [['arc', WOOD, [.04, 0, 0], [.36, .56, .5], [0, 0, -Math.PI * .45]], ['cyl', WHITE, [.07, 0, 0], [.008, .54, .008]]];
  if (kind === 'axe') return [['cyl', WOOD, [0, .2, 0], [.04, .55, .04]], ['box', STEEL, [.09, .41, 0], [.17, .18, .03]], ['box', '#8d949c', [0, .41, 0], [.07, .07, .05]]];
  const blade = kind === 'katana' ? [['box', WHITE, [.015, .33, 0], [.035, .5, .018], [0, 0, -.06]], ['disc', GOLD, [0, .07, 0], [.11, .02, .11]]]
    : kind === 'khopesh' ? [['box', '#d8a43a', [0, .2, 0], [.04, .26, .02]], ['arc', '#d8a43a', [.05, .42, 0], [.22, .26, .22], [0, 0, .2]]]
      : [['box', STEEL, [0, .26, 0], [.07, .34, .02]], ['cone', STEEL, [0, .47, 0], [.07, .09, .02]], ['box', GOLD, [0, .08, 0], [.14, .035, .05]]];
  return [['cyl', DARK, [0, .01, 0], [.045, .12, .045]], ...blade];
}

const templates = new Map();
function template(seat) {
  if (templates.has(seat)) return templates.get(seat);
  const c = COLORS[seat], n = NATIONS[seat], hc = n.horse, mane = seat === 1 ? '#c9b992' : DARK;
  const { head, body } = outfit(seat, c);
  const t = {
    horse: build([
      ['ball', hc, [0, .56, 0], [.82, .4, .38]], ['ball', hc, [.24, .6, 0], [.34, .42, .36]], ['ball', hc, [-.26, .59, 0], [.38, .4, .39]],
      ['cyl', hc, [.42, .78, 0], [.2, .42, .17], [0, 0, -.62]], ['ball', hc, [.58, .96, 0], [.26, .22, .2]], ['box', hc, [.69, .9, 0], [.2, .13, .14], [0, 0, -.45]],
      ['cone', hc, [.53, 1.11, .065], [.07, .13, .07]], ['cone', hc, [.53, 1.11, -.065], [.07, .13, .07]],
      ['ball', DARK, [.66, 1, .09], [.04, .04, .03]], ['ball', DARK, [.66, 1, -.09], [.04, .04, .03]], ['ball', DARK, [.775, .86, 0], [.05, .09, .12]],
      ['box', mane, [.34, .87, 0], [.1, .36, .06], [0, 0, -.62]], ['box', mane, [.53, 1.06, 0], [.14, .08, .06], [0, 0, -.4]],
      // yên và thảm yên màu quân
      ['box', c, [-.02, .72, 0], [.42, .08, .4]], ['box', c, [-.02, .57, .198], [.36, .3, .02]], ['box', c, [-.02, .57, -.198], [.36, .3, .02]],
      ['box', GOLD, [-.02, .43, .21], [.36, .03, .012]], ['box', GOLD, [-.02, .43, -.21], [.36, .03, .012]], ['box', '#5a3b22', [-.02, .78, 0], [.24, .07, .26]],
      ['torus', GOLD, [.61, .95, 0], [.25, .25, .7], [0, Math.PI / 2, 0]],
    ]),
    leg: build([['cyl', hc, [0, -.13, 0], [.11, .28, .11]], ['cyl', hc, [0, -.34, 0], [.075, .2, .075]], ['cyl', DARK, [0, -.45, 0], [.11, .07, .11]]]),
    tail: build([['cone', mane, [-.1, -.17, 0], [.17, .46, .13], [0, 0, -.5]]]),
    torso: build([
      ['box', c, [0, 0, 0], [.2, .3, .26]], ['cyl', SKIN, [0, .17, 0], [.09, .08, .09]],
      ['box', '#4a3426', [.08, -.16, .2], [.26, .1, .09], [0, 0, -.35]], ['box', '#4a3426', [.08, -.16, -.2], [.26, .1, .09], [0, 0, -.35]],
      ['box', DARK, [.18, -.32, .22], [.09, .2, .08]], ['box', DARK, [.18, -.32, -.22], [.09, .2, .08]], ...body,
    ]),
    head: build([['ball', SKIN, [0, 0, 0], [.24, .24, .23]], ['ball', DARK, [.108, .01, .05], [.03, .04, .03]], ['ball', DARK, [.108, .01, -.05], [.03, .04, .03]], ...head]),
    arm: build([['box', c, [.06, -.08, 0], [.09, .2, .09], [0, 0, .65]], ['box', c, [.16, -.15, 0], [.16, .075, .075]], ['ball', SKIN, [.25, -.15, 0], [.09, .09, .09]]]),
    weapon: build(weapon(n.weapon)),
    off: build([
      ['box', c, [.06, -.08, 0], [.08, .2, .08], [0, 0, .65]], ['ball', SKIN, [.16, -.16, 0], [.08, .08, .08]],
      ...(seat === 4 ? [['box', '#c0201a', [.17, -.14, -.04], [.04, .36, .24]], ['ball', GOLD, [.2, -.14, -.04], [.05, .09, .09]]]
        : seat === 5 ? [['disc', WOOD, [.17, -.14, -.06], [.34, .035, .34], [Math.PI / 2, 0, 0]], ['ball', STEEL, [.17, -.14, -.085], [.1, .1, .07]], ['torus', STEEL, [.17, -.14, -.08], [.34, .34, .3]]] : []),
    ]),
  };
  templates.set(seat, t);
  return t;
}

function makeHorse(seat, number) {
  const t = template(seat), root = new THREE.Group(), tilt = group(root), body = group(tilt);
  const add = (geo, parent) => { const m = new THREE.Mesh(geo, mat); parent.add(m); return m; };
  add(t.horse, body);
  const legs = [[.26, .13], [.26, -.13], [-.27, .13], [-.27, -.13]].map(([x, z]) => { const g = group(body, x, .48, z); add(t.leg, g); return g; });
  const tail = group(body, -.43, .68, 0); add(t.tail, tail);
  const rider = group(body, -.02, 1.02, 0);
  add(t.torso, rider);
  const head = group(rider, 0, .31, 0); add(t.head, head);
  const arm = group(rider, 0, .1, .17); add(t.arm, arm);
  const hand = group(arm, .25, -.15, .02); add(t.weapon, hand);
  const off = group(rider, 0, .1, -.17); add(t.off, off);
  const shadow = new THREE.Mesh(prim.disc, new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .28, depthWrite: false }));
  shadow.scale.set(.95, .005, .6); shadow.position.y = .012; root.add(shadow);
  const badge = textSprite(String(number), COLORS[seat]); badge.position.set(-.35, 1.55, 0); badge.scale.set(.36, .36, 1); root.add(badge);
  return { root, tilt, body, legs, tail, rider, head, arm, hand, off, shadow, badge, seat, gait: 0, idle: Math.random() * 6 };
}
function restPose(h) {
  h.tilt.rotation.set(0, 0, 0); h.tilt.position.set(0, 0, 0); h.tilt.scale.set(1, 1, 1);
  h.body.rotation.set(0, 0, 0); h.body.position.set(0, 0, 0);
  h.rider.position.set(-.02, 1.02, 0); h.rider.rotation.set(0, 0, 0);
  h.arm.rotation.set(0, 0, 0); h.hand.rotation.set(0, 0, 0); h.head.rotation.set(0, 0, 0);
  h.legs.forEach((l) => l.rotation.set(0, 0, 0));
  h.shadow.visible = true; h.badge.visible = true;
}

// ---------- Chữ và cờ vẽ bằng canvas ----------
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function textSprite(text, bg) {
  return new THREE.Sprite(new THREE.SpriteMaterial({ depthWrite: false, map: canvasTexture(96, 96, (g) => {
    g.beginPath(); g.arc(48, 48, 42, 0, 7); g.fillStyle = bg; g.fill(); g.lineWidth = 8; g.strokeStyle = '#fff'; g.stroke();
    g.fillStyle = '#fff'; g.font = '900 56px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 48, 52);
  }) }));
}
function decal(text, color, size = .8) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTexture(128, 128, (g) => {
    g.font = '900 100px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = '#0007'; g.strokeText(text, 64, 70); g.fillStyle = color; g.fillText(text, 64, 70);
  }) }));
  m.rotation.x = -Math.PI / 2;
  return m;
}
function namePlate(title, sub, color) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ depthWrite: false, depthTest: false, map: canvasTexture(384, 128, (g) => {
    g.fillStyle = '#14233be6'; g.strokeStyle = color; g.lineWidth = 9; g.beginPath(); g.roundRect(6, 6, 372, 116, 28); g.fill(); g.stroke();
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '900 48px system-ui'; g.fillText(title, 192, 62, 350); g.fillStyle = '#ffd966'; g.font = '700 32px system-ui'; g.fillText(sub, 192, 106, 350);
  }) }));
  s.scale.set(2.4, .8, 1);
  return s;
}
function flagTexture(seat) {
  return canvasTexture(192, 128, (g, w, h) => {
    const c = COLORS[seat];
    g.fillStyle = c; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 8; g.lineCap = 'round';
    const star = (x, y, r, fill, n = 5) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, d = i % 2 ? r * .42 : r; g.lineTo(x + d * Math.cos(a), y + d * Math.sin(a)); } g.fillStyle = fill; g.fill(); };
    const line = (...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
    if (seat === 0) star(96, 66, 46, '#ffdd33');
    else if (seat === 1) { g.font = '900 96px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('⚜\uFE0E', 96, 68); }
    else if (seat === 2) { g.strokeStyle = '#1c4fa0'; line(46, 104, 96, 24, 146, 104, 46, 104); line(96, 24, 114, 104); }
    else if (seat === 3) { g.beginPath(); g.arc(80, 64, 40, -1.25, 1.25); g.stroke(); line(93, 26, 93, 102); line(50, 64, 148, 64); line(132, 50, 150, 64, 132, 78); }
    else if (seat === 4) { g.fillStyle = '#ffd966'; g.font = '900 52px serif'; g.textAlign = 'center'; g.fillText('SPQR', 96, 82); g.strokeStyle = '#ffd966'; line(40, 100, 152, 100); }
    else if (seat === 5) { line(76, 110, 118, 22); g.beginPath(); g.moveTo(106, 24); g.quadraticCurveTo(160, 20, 150, 76); g.quadraticCurveTo(128, 56, 100, 46); g.fill(); }
    else if (seat === 6) { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = c; g.beginPath(); g.arc(96, 64, 40, 0, 7); g.fill(); }
    else star(96, 66, 46, '#ffdd33', 6);
  });
}

const ease = (t) => (t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const out = (t) => 1 - (1 - t) ** 3;
const lerp = (a, b, t) => a + (b - a) * t;
const turnTo = (from, to, t) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * t;
const heading = (a, b) => Math.atan2(-(b.z - a.z), b.x - a.x); // ngựa nhìn theo trục +X

export function createScene(canvas, { onPickHorse, onPickHint, sound, reduced }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .1, 200);
  scene.add(new THREE.HemisphereLight('#ffffff', '#7a6a55', 2.1));
  const sun = new THREE.DirectionalLight('#fff2d6', 1.6); sun.position.set(6, 14, 8); scene.add(sun);
  const boardRoot = group(scene), horseRoot = group(scene), fxRoot = group(scene), hintRoot = group(scene);

  let G = null, K = 4, key = '';
  const horses = new Map(); // "id:h" -> { h, pos }
  const flags = [], tweens = new Set(), particles = [];
  const view = { yaw: 0, pitch: .93, zoom: 1, top: false };
  const cam = { x: 0, z: 0, dist: 30, yaw: 0, pitch: .93 };
  let cine = null, movable = [], selected = null;

  // ----- hoạt cảnh theo thời gian -----
  function tween(ms, fn) {
    if (document.hidden || reduced) { fn(1); return Promise.resolve(); }
    return new Promise((done) => tweens.add({ t0: performance.now(), ms, fn, done }));
  }
  const delay = (ms) => tween(ms, () => {});
  function flush() { for (const w of [...tweens]) { w.fn(1); tweens.delete(w); w.done(); } }
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

  // ----- hiệu ứng -----
  const glow = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
  function fxMesh(shape, color, p, s, opacity = 1) {
    const m = new THREE.Mesh(prim[shape], glow(color, opacity));
    m.position.copy(p); m.scale.set(...s); fxRoot.add(m);
    return m;
  }
  const drop = (m) => { fxRoot.remove(m); m.material.dispose(); };
  function spray(p, colors, n, power = 2.4, size = .1) {
    if (document.hidden || reduced) return;
    for (let i = 0; i < n; i++) {
      const m = fxMesh('box', colors[i % colors.length], p, [size, size, size]);
      const a = Math.random() * 6.28, s = (.3 + Math.random()) * power;
      particles.push({ m, v: new THREE.Vector3(Math.cos(a) * s * .6, 1 + Math.random() * power, Math.sin(a) * s * .6), life: .7 + Math.random() * .6 });
    }
  }
  function puff(p, color = '#ffffff', n = 7, size = .45) {
    for (let i = 0; i < n; i++) {
      const q = p.clone().add(new THREE.Vector3((Math.random() - .5) * .7, Math.random() * .3, (Math.random() - .5) * .7));
      const m = fxMesh('ball', color, q, [.1, .1, .1], .85);
      tween(500 + Math.random() * 350, (t) => { const s = .1 + size * out(t); m.scale.set(s, s, s); m.position.y = q.y + t * .5; m.material.opacity = .85 * (1 - t); if (t === 1) drop(m); });
    }
  }
  function ring(p, color, max = 3) {
    const m = fxMesh('torus', color, p, [.2, .2, .4]);
    m.rotation.x = Math.PI / 2;
    tween(550, (t) => { const s = .2 + max * out(t); m.scale.set(s, s, .4); m.material.opacity = 1 - t; if (t === 1) drop(m); });
  }
  function flash(p, color, size = .7) {
    const a = fxMesh('ball', color, p, [.1, .1, .1]), b = fxMesh('ball', '#ffffff', p, [.1, .1, .1]);
    tween(220, (t) => { const s = size * out(t); a.scale.set(s, s, s); b.scale.set(s * .5, s * .5, s * .5); a.material.opacity = b.material.opacity = 1 - t; if (t === 1) { drop(a); drop(b); } });
  }
  function pillar(p, color) {
    const m = fxMesh('cyl', color, new THREE.Vector3(p.x, p.y + 1.6, p.z), [1, 3.2, 1], .5);
    tween(1100, (t) => { const s = 1.1 - t * .8; m.scale.set(s, 3.2, s); m.material.opacity = .55 * (1 - t); if (t === 1) drop(m); });
  }

  // ----- vị trí -----
  function spot(seat, h, pos) {
    if (pos < 0) {
      const c = G.home(seat), cols = K <= 1 ? 1 : K <= 4 ? 2 : 3, rows = Math.ceil(K / cols), gap = G.s * (cols === 3 ? .56 : .66);
      return new THREE.Vector3(c.x + (h % cols - (cols - 1) / 2) * gap, .3, c.z + (Math.floor(h / cols) - (rows - 1) / 2) * gap * 1.05);
    }
    if (pos < G.L) { const q = G.track((seat * PER + 7 + pos) % G.L); return new THREE.Vector3(q.x, .2, q.z); }
    const r = pos - G.L + 1, q = G.ladder(seat, r);
    return new THREE.Vector3(q.x, .2 + r * .09, q.z);
  }
  function facing(seat, h, pos) {
    const p = spot(seat, h, pos);
    if (pos < 0) return heading(p, { x: 0, z: 0 });
    if (pos >= G.L - 1) return heading(p, { x: 0, z: 0 });
    return heading(p, spot(seat, h, pos + 1));
  }

  // ----- dựng bàn cờ -----
  function buildBoard(state) {
    const owner = (k) => state.players.find((p) => p.seat === k && !p.kicked);
    const next = JSON.stringify([state.arms, state.settings.horses, state.players.map((p) => [p.seat, p.name, p.kicked]), state.started]);
    if (next === key) return;
    key = next; G = geometry(state.arms); K = state.settings.horses;
    boardRoot.clear(); horseRoot.clear(); horses.clear(); flags.length = 0;
    const N = G.N, parts = [];
    const sides = N === 4 ? 4 : N, rim = N === 4 ? G.R * Math.SQRT2 * .99 : G.R * 1.02;
    const slab = (r, h, y, color) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, sides, 1, false, Math.PI / sides), new THREE.MeshLambertMaterial({ color }));
      m.position.y = y; boardRoot.add(m);
    };
    slab(rim, .55, -.33, '#8a5a14'); slab(rim * .965, .1, -.02, '#f1d999');
    for (let k = 0; k < N; k++) { // chuồng
      const c = G.home(k), o = owner(k), color = o ? COLORS[k] : '#b9b4a4';
      parts.push(['disc', color, [c.x, .13, c.z], [G.s * 2, .2, G.s * 2]], ['disc', o ? '#fff3df' : '#d8d3c4', [c.x, .16, c.z], [G.s * 1.72, .17, G.s * 1.72]]);
      for (let i = 0; i < 16; i++) { // hàng rào
        const a = i / 16 * 6.283, x = c.x + Math.cos(a) * G.s * .93, z = c.z + Math.sin(a) * G.s * .93;
        if (Math.cos(a - Math.atan2(-c.z, -c.x)) > .8) continue; // chừa cổng hướng vào giữa
        parts.push(['box', color, [x, .4, z], [.11, .36, .11]]);
      }
      const d = Math.hypot(c.x, c.z), fx = c.x * (d + G.s * .78) / d, fz = c.z * (d + G.s * .78) / d;
      parts.push(['cyl', '#6b4a2e', [fx, 1.15, fz], [.11, 2, .11]], ['ball', GOLD, [fx, 2.2, fz], [.2, .2, .2]]);
      if (!o) continue;
      const geo = new THREE.PlaneGeometry(1.35, .9, 10, 4); geo.translate(.68, 0, 0);
      const flag = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: flagTexture(k), side: THREE.DoubleSide }));
      flag.position.set(fx, 1.68, fz); boardRoot.add(flag); flags.push({ flag, base: geo.attributes.position.array.slice(), phase: k });
      const plate = namePlate(o.name, NATIONS[k].name, COLORS[k]); plate.position.set(c.x * (d + G.s * 1.12) / d, .42, c.z * (d + G.s * 1.12) / d); boardRoot.add(plate);
    }
    for (let c = 0; c < G.L; c++) { // đường đua
      const p = G.track(c), k = Math.floor(c / PER), j = c % PER, rot = [0, -p.a, 0];
      const color = j === 7 ? COLORS[k] : c % 2 ? '#fffdf4' : '#f4ead0';
      parts.push(['box', '#b39b66', [p.x, .07, p.z], [.95, .1, .95], rot], ['box', color, [p.x, .14, p.z], [.87, .11, .87], rot]);
      if (j === 7) { const d = decal('★', '#fff', .75); d.position.set(p.x, .2, p.z); boardRoot.add(d); }
      if (j === 6) { // ô cửa chuồng: viền màu quân, mũi tên chỉ vào đường về đích
        parts.push(['box', COLORS[k], [p.x, .175, p.z], [.72, .05, .72], rot]);
        const d = decal('➤', '#fff', .66); d.position.set(p.x, .208, p.z); d.rotation.z = Math.atan2(p.z, -p.x); boardRoot.add(d);
      }
    }
    for (let k = 0; k < N; k++) for (let r = 1; r <= 6; r++) { // đường về đích: bậc thang cao dần
      const p = G.ladder(k, r), top = .2 + r * .09;
      parts.push(['box', '#5a4726', [p.x, top / 2 - .05, p.z], [.95, top - .06, .95], [0, -p.a, 0]], ['box', COLORS[k], [p.x, top - .05, p.z], [.9, .1, .9], [0, -p.a, 0]]);
      const d = decal(String(r), '#fff', .86); d.position.set(p.x, top + .006, p.z); boardRoot.add(d);
    }
    const hub = Math.max(.42, G.r0 - 1.35);
    parts.push(['disc', '#8a5a14', [0, .12, 0], [hub * 2, .22, hub * 2]], ['disc', '#fff', [0, .15, 0], [hub * 1.8, .2, hub * 1.8]]);
    if (N > 4) parts.push(['cyl', GOLD, [0, .42, 0], [hub * .5, .35, hub * .5]], ['cyl', GOLD, [0, .75, 0], [hub * .18, .4, hub * .18]], ['half', GOLD, [0, 1.35, 0], [hub * .9, -hub * 1.1, hub * .9]]);
    boardRoot.add(mesh(parts));
    fitCamera();
  }

  // ----- đồng bộ quân -----
  function place(e, seat, h, pos) {
    restPose(e.o);
    e.o.root.position.copy(spot(seat, h, pos));
    e.o.root.rotation.y = facing(seat, h, pos);
    const s = pos < 0 ? Math.min(.88, G.s * (K > 4 ? .4 : .46)) : .86;
    e.o.root.scale.setScalar(s);
  }
  async function hopTo(o, to, ms, height = .45) {
    const from = o.root.position.clone(), r0 = o.root.rotation.y;
    const r1 = from.distanceToSquared(to) > .01 ? heading(from, to) : r0;
    await tween(ms, (t) => {
      o.root.position.lerpVectors(from, to, t); o.root.position.y += Math.sin(t * Math.PI) * height;
      o.root.rotation.y = turnTo(r0, r1, Math.min(1, t * 3));
      const swing = Math.sin(t * Math.PI);
      o.legs[0].rotation.z = o.legs[1].rotation.z = swing * .9; o.legs[2].rotation.z = o.legs[3].rotation.z = -swing * .7;
      o.body.rotation.z = Math.sin(t * Math.PI * 2) * .16;
      o.rider.position.y = 1.02 + swing * .07; o.tail.rotation.z = -swing * .8;
    });
  }
  async function walk(e, seat, h, from, to) {
    e.o.root.scale.setScalar(.86);
    if (from < 0) { // xuất chuồng: phi vọt ra
      sound([392, 523, 659, 784]);
      await rear(e.o, 280);
      await hopTo(e.o, spot(seat, h, to), 650, 2.2);
      puff(e.o.root.position, '#e8d6b0', 10, .6); ring(e.o.root.position, COLORS[seat], 2.4);
    } else {
      const many = to - from;
      for (let p = from + 1; p <= to; p++) {
        await hopTo(e.o, spot(seat, h, p), Math.max(95, 190 - many * 5), p >= G.L ? .8 : .42);
        sound([p % 2 ? 180 : 150]);
        if (p % 2 === 0) puff(e.o.root.position, '#d9c79c', 2, .22);
      }
      if (to >= G.L) {
        pillar(spot(seat, h, to), COLORS[seat]); spray(spot(seat, h, to).setY(1.2), [GOLD, '#fff', COLORS[seat]], 36, 3);
        sound([659, 880, 1047, 1319]);
        await rear(e.o, 700, true);
      }
    }
    place(e, seat, h, to);
  }
  // chồm hai chân trước, giơ vũ khí
  function rear(o, ms, raise = false) {
    return tween(ms, (t) => {
      const k = Math.sin(t * Math.PI);
      o.body.rotation.z = k * .7; o.body.position.y = k * .16;
      o.legs[0].rotation.z = k * (1.1 + Math.sin(t * 25) * .35); o.legs[1].rotation.z = k * (1.1 - Math.sin(t * 25) * .35);
      o.legs[2].rotation.z = o.legs[3].rotation.z = -k * .65;
      if (raise) o.arm.rotation.z = k * 1.6;
    });
  }

  // ----- các đòn đánh -----
  async function strikeMelee(a, v, target) {
    const kind = NATIONS[a.seat].weapon;
    if (kind === 'spear') { // lùi lấy đà rồi đâm
      await tween(380, (t) => { a.arm.rotation.z = -.35 * ease(t); a.hand.rotation.z = -1.1 * ease(t); a.rider.rotation.z = .2 * ease(t); });
      sound([200, 500, 900]);
      const from = a.root.position.clone(), lunge = from.clone().lerp(target, .45);
      await tween(160, (t) => { a.root.position.lerpVectors(from, lunge, out(t)); a.arm.rotation.z = lerp(-.35, .35, t); a.arm.position.x = .3 * t; a.rider.rotation.z = lerp(.2, -.45, t); });
      a.arm.position.x = 0;
    } else if (kind === 'katana') { // thu kiếm, lao vút qua để lại vệt sáng
      await tween(450, (t) => { a.arm.rotation.z = -.9 * ease(t); a.hand.rotation.z = -1.4 * ease(t); a.rider.rotation.z = -.25 * ease(t); });
      await delay(220);
      const from = a.root.position.clone(), past = from.clone().lerp(target, 1.55);
      sound([1200, 1500, 1800]);
      const streak = fxMesh('box', '#ffffff', from.clone().lerp(past, .5).setY(target.y + .9), [from.distanceTo(past), .07, .07]);
      streak.rotation.y = a.root.rotation.y;
      await tween(150, (t) => { a.root.position.lerpVectors(from, past, t); a.arm.rotation.z = lerp(-.9, 1.5, t); a.hand.rotation.z = lerp(-1.4, -1.8, t); });
      tween(600, (t) => { streak.material.opacity = 1 - t; streak.scale.y = .07 + t * .1; if (t === 1) drop(streak); });
      await delay(300);
    } else { // giơ cao rồi chém / bổ xuống
      const from = a.root.position.clone(), close = from.clone().lerp(target, .4);
      await tween(420, (t) => { a.root.position.lerpVectors(from, close, ease(t)); a.body.rotation.z = .42 * ease(t); a.arm.rotation.z = 1.7 * ease(t); a.hand.rotation.z = .7 * ease(t); a.legs[0].rotation.z = a.legs[1].rotation.z = .9 * ease(t); });
      sound([900, 600, 300]);
      const arc = fxMesh('arc', kind === 'axe' ? '#ffb347' : '#ffffff', target.clone().setY(target.y + 1), [1.7, 1.7, 1]);
      arc.rotation.y = a.root.rotation.y;
      tween(300, (t) => { arc.rotation.z = lerp(1.2, -1.6, t); arc.material.opacity = 1 - t * t; if (t === 1) drop(arc); });
      await tween(130, (t) => { a.arm.rotation.z = lerp(1.7, -.7, t); a.hand.rotation.z = lerp(.7, -1.5, t); a.body.rotation.z = lerp(.42, -.12, t); a.rider.rotation.z = -.5 * t; });
    }
  }
  async function strikeRanged(a, v, target) {
    const kind = NATIONS[a.seat].weapon;
    await tween(420, (t) => { a.arm.rotation.z = .55 * ease(t); a.rider.rotation.y = 0; a.head.rotation.z = -.15 * ease(t); a.off.rotation.z = .5 * ease(t); });
    a.root.updateMatrixWorld(true);
    const muzzle = a.hand.localToWorld(new THREE.Vector3(kind === 'revolver' ? .22 : .52, .03, 0));
    const hit = target.clone().setY(target.y + .75);
    if (kind === 'bow') {
      sound([500, 350]);
      const arrow = new THREE.Group();
      arrow.add(mesh([['cyl', WOOD, [0, 0, 0], [.04, .7, .04], [0, 0, -Math.PI / 2]], ['cone', STEEL, [.4, 0, 0], [.1, .14, .1], [0, 0, -Math.PI / 2]], ['box', '#d3201a', [-.32, 0, 0], [.14, .12, .02]]]));
      fxRoot.add(arrow);
      const mid = muzzle.clone().lerp(hit, .5); mid.y += 1.4;
      const curve = new THREE.QuadraticBezierCurve3(muzzle, mid, hit);
      await tween(520, (t) => { arrow.position.copy(curve.getPoint(t)); const d = curve.getTangent(t); arrow.rotation.set(0, Math.atan2(-d.z, d.x), Math.atan2(d.y, Math.hypot(d.x, d.z)), 'YZX'); });
      fxRoot.remove(arrow);
    } else {
      const shots = kind === 'revolver' ? 3 : 1;
      for (let i = 0; i < shots; i++) {
        sound([120, 90, 60]);
        flash(muzzle, '#ffaa22', kind === 'musket' ? .85 : .5);
        puff(muzzle, '#cfcfcf', kind === 'musket' ? 8 : 2, kind === 'musket' ? .55 : .3);
        const bullet = fxMesh('ball', '#fff2a8', muzzle, [.14, .14, .14]);
        await tween(130, (t) => { bullet.position.lerpVectors(muzzle, hit, t); });
        drop(bullet);
        spray(hit, ['#ffd23f', '#fff'], 8, 1.6, .07);
        tween(160, (t) => { a.arm.rotation.z = .55 + Math.sin(t * Math.PI) * .45; a.rider.rotation.z = Math.sin(t * Math.PI) * .2; });
        if (i < shots - 1) await delay(120);
      }
    }
  }
  async function strikeKick(a, v, target) { // quay đít, đá hậu
    const from = a.root.position.clone(), r0 = a.root.rotation.y, away = heading(target, from);
    await tween(420, (t) => { a.root.rotation.y = turnTo(r0, away, ease(t)); });
    await tween(260, (t) => { a.body.rotation.z = -.55 * ease(t); a.body.position.y = .18 * ease(t); });
    sound([150, 100]);
    const back = from.clone().lerp(target, .5);
    await tween(150, (t) => { a.root.position.lerpVectors(from, back, t); a.legs[2].rotation.z = a.legs[3].rotation.z = -1.7 * t; });
  }
  async function strikeCharge(a, v, target) { // phi nước đại, chồm lên giẫm
    const from = a.root.position.clone(), r = a.root.rotation.y;
    const start = from.clone().lerp(target, -.6);
    await tween(300, (t) => { a.root.position.lerpVectors(from, start, ease(t)); a.body.rotation.z = .55 * Math.sin(t * Math.PI); });
    sound([200, 260, 320, 420]);
    await tween(420, (t) => {
      a.root.position.lerpVectors(start, target, t * t); a.root.position.y = target.y + Math.sin(t * Math.PI) * 1.9;
      a.root.rotation.y = r; a.body.rotation.z = lerp(.6, -.35, t);
      a.legs[0].rotation.z = a.legs[1].rotation.z = 1.2; a.legs[2].rotation.z = a.legs[3].rotation.z = -.8;
      a.arm.rotation.z = 1.4;
    });
    ring(target, '#ffffff', 3.6); ring(target.clone().setY(target.y + .1), COLORS[a.seat], 2.6); puff(target, '#d9c79c', 14, .7);
  }

  // ----- nạn nhân gục -----
  async function die(v, style, dir) {
    v.badge.visible = false;
    const p = v.root.position.clone();
    spray(p.clone().setY(p.y + .8), ['#ffd23f', '#ffffff', COLORS[v.seat]], 24, 2.6);
    sound([330, 262, 196, 131]);
    const side = Math.random() < .5 ? 1 : -1;
    if (style === 'kick') { // lính bay văng xoay tít
      await tween(800, (t) => {
        v.rider.position.set(-.02 - t * 3.2, 1.02 + Math.sin(t * Math.PI) * 2.6 - t * .7, 0); v.rider.rotation.z = t * 14;
        v.tilt.rotation.x = side * 1.5 * out(t); v.tilt.position.y = Math.sin(t * Math.PI) * .25;
      });
    } else if (style === 'charge') { // bị giẫm bẹp
      await tween(260, (t) => { v.tilt.scale.set(1 + t * .7, 1 - t * .82, 1 + t * .7); });
      await delay(380);
    } else { // ngã khỏi ngựa, ngựa đổ nghiêng
      await tween(420, (t) => { v.rider.position.set(-.02 - .35 * t, 1.02 - .2 * t + Math.sin(t * Math.PI) * .35, side * .55 * t); v.rider.rotation.x = side * 1.5 * ease(t); v.rider.rotation.z = .7 * t; v.body.rotation.z = .2 * Math.sin(t * Math.PI); });
      await tween(520, (t) => {
        const k = t * t;
        v.tilt.rotation.x = side * 1.45 * k; v.rider.position.y = .82 - .5 * k;
        v.legs.forEach((l, i) => { l.rotation.z = Math.sin(t * 18 + i * 2) * .7 * (1 - t); });
      });
      puff(p, '#d9c79c', 8, .5);
    }
    // hồn lính bay lên trời
    const ghost = group(fxRoot, p.x, p.y + .5, p.z), gm = glow('#eaf6ff', .8);
    for (const [shape, pos, scale] of [['ball', [0, .42, 0], [.42, .42, .42]], ['cone', [0, .1, 0], [.4, .6, .4]], ['torus', [0, .74, 0], [.36, .36, .5]]]) {
      const m = new THREE.Mesh(prim[shape], gm); m.position.set(...pos); m.scale.set(...scale); ghost.add(m);
      if (shape === 'torus') m.rotation.x = Math.PI / 2;
      if (shape === 'cone') m.rotation.x = Math.PI;
    }
    tween(1500, (t) => { ghost.position.y = p.y + .5 + t * 3; ghost.position.x = p.x + Math.sin(t * 9) * .25; gm.opacity = .8 * (1 - t * t); if (t === 1) { fxRoot.remove(ghost); gm.dispose(); } });
    await delay(650);
    puff(v.root.position, '#ffffff', 10, .6);
  }

  async function combat(k, a, v, attacker, victim, toPos) {
    const target = spot(victim.seat, victim.h, victim.pos);
    // đến đứng cách mục tiêu một đoạn
    const prevPos = toPos > 0 ? toPos - 1 : 0;
    let stand = spot(attacker.seat, attacker.h, prevPos);
    if (toPos === 0 || stand.distanceTo(target) < .5) stand = target.clone().add(new THREE.Vector3(-Math.cos(v.root.rotation.y), 0, Math.sin(v.root.rotation.y)).multiplyScalar(1.7));
    const style = ['weapon', 'weapon', 'kick', 'charge'][k.style % 4];
    if (RANGED.has(NATIONS[attacker.seat].weapon) && style === 'weapon') stand = target.clone().add(stand.clone().sub(target).setLength(2.6));
    stand.y = target.y;
    // máy quay áp sát
    const mid = stand.clone().lerp(target, .5), dir = target.clone().sub(stand).normalize();
    const side = Math.atan2(-dir.z, dir.x), yaws = [side, side + Math.PI];
    const best = yaws.sort((p, q) => Math.abs(Math.atan2(Math.sin(p - view.yaw), Math.cos(p - view.yaw))) - Math.abs(Math.atan2(Math.sin(q - view.yaw), Math.cos(q - view.yaw))))[0];
    cine = { x: mid.x, z: mid.z, dist: RANGED.has(NATIONS[attacker.seat].weapon) && style === 'weapon' ? 9 : 7, yaw: best, pitch: .68 };
    await hopTo(a, stand, 520, 1.1);
    const face = heading(stand, target), vr = v.root.rotation.y;
    await tween(260, (t) => { a.root.rotation.y = turnTo(a.root.rotation.y, face, t); v.root.rotation.y = turnTo(vr, heading(target, stand), t); });
    await rear(v, 320, true); // địch cũng thủ thế
    if (style === 'kick') await strikeKick(a, v, target);
    else if (style === 'charge') await strikeCharge(a, v, target);
    else if (RANGED.has(NATIONS[attacker.seat].weapon)) await strikeRanged(a, v, target);
    else await strikeMelee(a, v, target);
    flash(target.clone().setY(target.y + .8), '#ffd23f', 1.5);
    shake = 1;
    await die(v, style, dir);
    restPose(a);
    await hopTo(a, spot(attacker.seat, attacker.h, toPos), 420, .9);
    sound([523, 659, 784]);
    await rear(a, 650, true);
    cine = null;
  }

  // state: { arms, settings, players, horses, started }; kicks: các sự kiện đá ngựa mới
  async function sync(state, animate, kicks = []) {
    buildBoard(state);
    if (!state.started) return;
    const walks = [], seen = new Set();
    for (const p of state.players) {
      (state.horses[p.id] || []).forEach((pos, h) => {
        const k = `${p.id}:${h}`;
        if (p.kicked) return;
        seen.add(k);
        let e = horses.get(k);
        if (!e) { e = { o: makeHorse(p.seat, h + 1), pos, seat: p.seat, h, id: p.id }; horseRoot.add(e.o.root); e.o.root.userData.k = k; horses.set(k, e); place(e, p.seat, h, pos); return; }
        if (e.pos === pos) { if (!animate) place(e, p.seat, h, pos); return; }
        walks.push({ e, from: e.pos, to: pos });
        e.pos = pos;
      });
    }
    for (const [k, e] of horses) if (!seen.has(k)) { horseRoot.remove(e.o.root); horses.delete(k); }
    const live = animate && !document.hidden && !reduced;
    if (!live) { walks.forEach((w) => place(w.e, w.e.seat, w.e.h, w.to)); return; }
    const done = new Set();
    for (const kick of kicks) {
      const a = walks.find((w) => w.e.id === kick.by && w.e.h === kick.byH), v = walks.find((w) => w.e.id === kick.victim && w.e.h === kick.victimH);
      if (!a || !v) continue;
      done.add(a); done.add(v);
      try {
        await combat(kick, a.e.o, v.e.o, { seat: a.e.seat, h: a.e.h }, { seat: v.e.seat, h: v.e.h, pos: v.from }, a.to);
      } finally { cine = null; }
      place(a.e, a.e.seat, a.e.h, a.to);
      place(v.e, v.e.seat, v.e.h, v.to); // hồi sinh trong chuồng
      puff(v.e.o.root.position, '#fff', 8, .5); ring(v.e.o.root.position, COLORS[v.e.seat], 1.8);
    }
    for (const w of walks) {
      if (done.has(w)) continue;
      if (w.to < 0) place(w.e, w.e.seat, w.e.h, w.to);
      else await walk(w.e, w.e.seat, w.e.h, w.from, w.to);
    }
  }

  // ----- gợi ý nước đi -----
  function setChoices(horseKeys, hints, sel) {
    movable = horseKeys; selected = sel;
    hintRoot.clear();
    for (const k of horseKeys) {
      const e = horses.get(k);
      if (!e) continue;
      const g = group(hintRoot, e.o.root.position.x, e.o.root.position.y + .04, e.o.root.position.z);
      const r = new THREE.Mesh(prim.torus, glow(k === sel ? '#ff2d20' : '#ffe100')); r.rotation.x = Math.PI / 2; r.scale.set(1, 1, 1.4); g.add(r);
      const arrow = new THREE.Mesh(prim.cone, glow('#ffe100')); arrow.rotation.x = Math.PI; arrow.scale.set(.34, .42, .34); g.add(arrow);
      g.userData = { horse: k, arrow };
    }
    for (const h of hints) {
      const p = spot(h.seat, h.h, h.to), g = group(hintRoot, p.x, p.y + .05, p.z);
      const r = new THREE.Mesh(prim.torus, glow('#ff2d20')); r.rotation.x = Math.PI / 2; r.scale.set(.95, .95, 1.2); g.add(r);
      const pad = new THREE.Mesh(prim.disc, glow('#ff2d20', .28)); pad.scale.set(.85, .02, .85); g.add(pad);
      g.userData = { hint: h.k, ring: r };
    }
  }
  function celebrate() {
    for (let i = 0; i < 9; i++) setTimeout(() => {
      const p = new THREE.Vector3((Math.random() - .5) * G.R, 2 + Math.random() * 3, (Math.random() - .5) * G.R);
      flash(p, COLORS[i % 8], 1.4); spray(p, [COLORS[i % 8], COLORS[(i + 3) % 8], '#fff'], 30, 3, .13);
    }, i * 280);
  }

  // ----- máy quay -----
  function fitCamera() {
    if (!G) return;
    const half = THREE.MathUtils.degToRad(camera.fov / 2);
    const need = G.R * (G.N === 4 ? 1.02 : 1.04);
    cam.base = need / Math.tan(half) / Math.min(1, camera.aspect) * .97;
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas.parentElement;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); fitCamera();
  }
  new ResizeObserver(resize).observe(canvas.parentElement);
  let shake = 0, last = performance.now(), snapped = false;
  renderer.setAnimationLoop(() => {
    const now = performance.now(), dt = Math.min(.05, (now - last) / 1000), time = now / 1000; last = now;
    for (const w of [...tweens]) {
      const t = Math.min(1, (now - w.t0) / w.ms);
      w.fn(t);
      if (t === 1) { tweens.delete(w); w.done(); }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt; p.v.y -= 9 * dt; p.m.position.addScaledVector(p.v, dt); p.m.rotation.x += dt * 7; p.m.rotation.y += dt * 5;
      if (p.m.position.y < .2) { p.m.position.y = .2; p.v.set(0, 0, 0); }
      p.m.material.opacity = Math.min(1, p.life * 2);
      if (p.life <= 0) { drop(p.m); particles.splice(i, 1); }
    }
    for (const f of flags) {
      const a = f.flag.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) { const x = f.base[i * 3]; a.setZ(i, Math.sin(x * 4.5 - time * 5 + f.phase) * .13 * x); }
      a.needsUpdate = true;
    }
    for (const e of horses.values()) { // thở, vẫy đuôi khi đứng yên
      const o = e.o, t = time * 2 + o.idle;
      if (!tweens.size) { o.tail.rotation.x = Math.sin(t * 1.3) * .25; o.head.rotation.y = Math.sin(t * .6) * .3; o.rider.position.y = 1.02 + Math.sin(t) * .012; }
    }
    for (const g of hintRoot.children) {
      if (g.userData.arrow) { g.userData.arrow.position.y = 2.05 + Math.sin(time * 6) * .14; g.userData.arrow.rotation.y = time * 3; }
      if (g.userData.ring) { const s = .95 + Math.sin(time * 6) * .1; g.userData.ring.scale.set(s, s, 1.2); }
    }
    // máy quay mượt tới vị trí mong muốn
    const want = cine || { x: 0, z: view.top ? 0 : (G ? G.R * .03 : 0), dist: (cam.base || 30) * view.zoom, yaw: view.yaw, pitch: view.top ? 1.569 : Math.min(1.4, view.pitch + (camera.aspect < .9 ? .19 : 0)) };
    const k = snapped ? 1 - Math.exp(-dt * 6) : 1; snapped = !!G;
    cam.x = lerp(cam.x, want.x, k); cam.z = lerp(cam.z, want.z, k); cam.dist = lerp(cam.dist, want.dist, k);
    cam.yaw = turnTo(cam.yaw, want.yaw, k); cam.pitch = lerp(cam.pitch, want.pitch, k);
    const flat = Math.cos(cam.pitch) * cam.dist;
    camera.position.set(cam.x + Math.sin(cam.yaw) * flat, Math.sin(cam.pitch) * cam.dist, cam.z + Math.cos(cam.yaw) * flat);
    camera.lookAt(cam.x, cine ? .7 : 0, cam.z);
    if (shake > 0) { camera.position.x += (Math.random() - .5) * shake * .5; camera.position.y += (Math.random() - .5) * shake * .5; shake = Math.max(0, shake - dt * 3); }
    renderer.render(scene, camera);
  });

  // ----- chạm: xoay, phóng to, chọn quân -----
  const ray = new THREE.Raycaster(), pointers = new Map();
  let moved = 0, pinch = 0;
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); if (pointers.size === 1) moved = 0; pinch = 0; });
  canvas.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev[0], dy = e.clientY - prev[1];
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    moved += Math.abs(dx) + Math.abs(dy);
    if (pointers.size === 2) {
      const [p, q] = [...pointers.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (pinch) view.zoom = THREE.MathUtils.clamp(view.zoom * pinch / d, .4, 1.3);
      pinch = d;
    } else if (moved > 8) {
      view.yaw -= dx * .008;
      if (!view.top) view.pitch = THREE.MathUtils.clamp(view.pitch + dy * .006, .35, 1.4);
    }
  });
  const up = (e) => {
    if (!pointers.delete(e.pointerId)) return;
    if (e.type !== 'pointerup' || moved > 8 || pointers.size) return;
    pick(e.clientX, e.clientY);
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); view.zoom = THREE.MathUtils.clamp(view.zoom * (1 + e.deltaY * .001), .4, 1.3); }, { passive: false });
  // chọn theo khoảng cách trên màn hình nên ngón tay to vẫn bấm trúng
  function screen(v) {
    const r = canvas.getBoundingClientRect(), p = v.clone().project(camera);
    return [r.left + (p.x + 1) / 2 * r.width, r.top + (1 - p.y) / 2 * r.height];
  }
  function pick(x, y) {
    let best = null, dist = 46;
    const test = (world, fn) => { const [sx, sy] = screen(world); const d = Math.hypot(sx - x, sy - y); if (d < dist) { dist = d; best = fn; } };
    for (const g of hintRoot.children) if (g.userData.hint !== undefined) test(g.position, () => onPickHint(g.userData.hint));
    for (const k of movable) { const e = horses.get(k); if (e) { test(e.o.root.position.clone().setY(e.o.root.position.y + .7), () => onPickHorse(k)); } }
    best?.();
  }

  return {
    sync, setChoices, celebrate,
    setTop(v) { view.top = v; view.yaw = 0; view.pitch = .93; view.zoom = 1; },
    resetView() { view.yaw = 0; view.pitch = .93; view.zoom = 1; },
    screenOf(k) { const e = horses.get(k); return e && screen(e.o.root.position.clone().setY(e.o.root.position.y + .7)); },
    get busy() { return tweens.size > 0; },
  };
}
