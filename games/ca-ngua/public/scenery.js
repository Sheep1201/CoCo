// Bản đồ chi tiết: công trình từng nước, hàng rào, cây cối, chủ đề thời tiết
'use strict';
const THEMES = {
  noel: { name: '🎄 Giáng Sinh', land: '#dfeef2', speck: ['#fff', '#c3dbe4', '#f4fbff'], leaf: 0x2f6b4f, sky: 'radial-gradient(120% 90% at 50% 20%,#35588a,#0b1630 75%)', sun: [0xdfeaff, .7], fall: 0xffffff },
  ngay: { name: '☀️ Ban ngày', land: '#86c25a', speck: ['#9bd36c', '#6fae47', '#b4df7e'], leaf: 0x3f8f3a, sky: 'radial-gradient(120% 90% at 50% 20%,#8fd3f4,#2b6f8f 75%)', sun: [0xfff2d8, .75] },
  xuan: { name: '🌸 Mùa xuân', land: '#a5cf6e', speck: ['#ffd1e3', '#8dbb58', '#fff0a8'], leaf: 0xf48fb1, sky: 'radial-gradient(120% 90% at 50% 20%,#ffd9e8,#8a5a86 75%)', sun: [0xfff0e6, .7], fall: 0xffa9c9 },
  dem: { name: '🌙 Ban đêm', land: '#35634a', speck: ['#3f7456', '#2b523d', '#4a805f'], leaf: 0x1f5138, sky: 'radial-gradient(120% 90% at 50% 20%,#27305e,#05060f 75%)', sun: [0x9fb4ff, .35], fall: 0xfff27a, rise: true },
};
let themeKey = store.get('nguaTheme') || (new Date().getMonth() === 11 ? 'noel' : 'ngay');
if (!THEMES[themeKey]) themeKey = 'ngay';
const theme = () => THEMES[themeKey];
function setTheme(k) {
  themeKey = k; store.set('nguaTheme', k); built = '';
  if (!S) return;
  buildBoard(); drawHorses(false); drawChoices();
}
const spinners = [], fallers = [];
let beacon = null;

// ---------- Công trình đặc trưng ----------
function landmark(i) {
  const g = new T.Group(), c = (a, b, h, col, x, y, z, n) => cyl(a, b, h, col, x, y, z, g, n || 16);
  const b = (w, h, d, col, x, y, z) => box(w, h, d, col, x, y, z, g);
  const pyr = (r, h, col, x, y, z) => { const m = cyl(.001, r, h, col, x, y, z, g, 4); m.rotation.y = Math.PI / 4; return m; };
  b(1.9, .12, 1.5, 0xb9ab8c, 0, .06, 0);
  if (i === 0) { // Chùa Một Cột giữa hồ sen
    c(.8, .8, .05, 0x3b93c4, 0, .14, 0, 28); c(.12, .15, .8, 0xbfb8a8, 0, .5, 0);
    b(.8, .07, .8, 0x8a2f20, 0, .9, 0); b(.56, .34, .56, 0xc0462c, 0, 1.1, 0);
    pyr(.7, .4, 0x6b2a1c, 0, 1.46, 0); ball(.06, 0xffd34d, 0, 1.72, 0, g);
    for (const [x, z] of [[-.55, .3], [.5, -.35], [.45, .45], [-.4, -.5]]) { c(.13, .13, .02, 0x2f8f4e, x, .17, z); ball(.07, 0xff86b3, x, .23, z, g); }
  } else if (i === 1) { // Tháp Eiffel
    const iron = 0x6d6470;
    for (const x of [-1, 1]) for (const z of [-1, 1]) { const l = c(.04, .09, 1, iron, x * .34, .58, z * .34, 6); l.rotation.set(-z * .36, 0, x * .36); }
    b(.66, .08, .66, iron, 0, .72, 0); b(.4, .07, .4, iron, 0, 1.28, 0); c(.07, .2, .9, iron, 0, 1.5, 0, 4); c(.015, .05, .55, iron, 0, 2.2, 0, 4); ball(.05, 0xffd34d, 0, 2.5, 0, g);
  } else if (i === 2) { // Kim tự tháp
    pyr(.8, .95, 0xe0b865, -.2, .6, -.1); pyr(.48, .6, 0xcfa04e, .55, .42, .3); pyr(.3, .38, 0xd9ad5a, -.6, .31, .45);
    b(.12, .5, .12, 0xd8c08a, .65, .37, -.45); pyr(.1, .14, 0xffd34d, .65, .69, -.45);
  } else if (i === 3) { // Nữ thần Tự Do
    const cu = 0x6fbfa8;
    b(.6, .3, .6, 0xc9bfa5, 0, .27, 0); b(.42, .28, .42, 0xb5ab92, 0, .56, 0); c(.13, .25, .75, cu, 0, 1.07, 0); ball(.13, cu, 0, 1.55, 0, g);
    for (let k = -3; k <= 3; k++) { const s = cone(.025, .2, cu, Math.sin(k * .4) * .17, 1.55 + Math.cos(k * .4) * .17, 0, g); s.rotation.z = -k * .4; }
    const arm = c(.04, .05, .5, cu, .22, 1.6, 0); arm.rotation.z = -.35; c(.07, .04, .1, cu, .31, 1.87, 0); ball(.08, new T.MeshBasicMaterial({ color: 0xffb300 }), .31, 1.98, 0, g);
  } else if (i === 4) { // Cổng Torii và hoa anh đào
    const red = 0xc8321f;
    for (const x of [-.55, .55]) c(.07, .09, 1.2, red, x, .72, .1);
    b(1.5, .11, .16, 0x222222, 0, 1.39, .1); b(1.38, .1, .14, red, 0, 1.28, .1); b(1.2, .08, .1, red, 0, 1.02, .1); b(.12, .2, .06, red, 0, 1.15, .1);
    c(.06, .09, .6, 0x5a3a28, -.55, .42, -.45);
    for (const [x, y, z, r] of [[-.55, .9, -.45, .3], [-.3, .76, -.4, .2], [-.76, .8, -.5, .22]]) ball(r, 0xffb7cf, x, y, z, g);
  } else if (i === 5) { // Đền Taj
    const w = 0xf4efe2;
    b(1.3, .14, 1.1, 0xd8cfb8, 0, .19, 0); b(.75, .55, .65, w, 0, .53, 0); b(.22, .34, .02, 0x8a6f52, 0, .43, .33);
    const d = ball(.32, w, 0, .98, 0, g); d.scale.y = 1.15; cone(.05, .26, 0xffd34d, 0, 1.45, 0, g);
    for (const x of [-.58, .58]) for (const z of [-.46, .46]) { c(.055, .07, .9, w, x, .7, z); ball(.085, w, x, 1.18, z, g); }
    for (const x of [-.24, .24]) for (const z of [-.2, .2]) ball(.1, w, x, .88, z, g);
  } else if (i === 6) { // Cổng thành Hàn Quốc
    b(1.4, .55, .7, 0x9d9a94, 0, .39, 0); b(.36, .38, .02, 0x3a2a20, 0, .31, .36);
    for (const x of [-.45, -.15, .15, .45]) c(.04, .04, .36, 0xb23b2a, x, .84, .2);
    b(1.1, .32, .4, 0x2e7d6a, 0, .84, -.02);
    const r1 = pyr(1.05, .32, 0x33363f, 0, 1.16, 0); r1.scale.z = .65; b(.6, .22, .3, 0xb23b2a, 0, 1.36, 0); const r2 = pyr(.72, .3, 0x33363f, 0, 1.6, 0); r2.scale.z = .6;
  } else { // Lều yurt Mông Cổ
    c(.62, .66, .46, 0xf1e9d8, 0, .35, 0, 20); c(.1, .7, .36, 0xddd2bb, 0, .76, 0, 20); c(.12, .12, .07, 0xc4272f, 0, .96, 0);
    c(.665, .665, .07, 0xc4272f, 0, .46, 0, 20); b(.26, .34, .06, 0x015197, 0, .29, .64);
    c(.025, .025, 1.1, 0x5a3a28, .8, .67, .2); b(.3, .2, .02, 0xf9cf02, .96, 1.1, .2);
  }
  const flag = mesh(geo('bigflag', () => new T.PlaneGeometry(.6, .4)), new T.MeshBasicMaterial({ map: flagTexture(i), side: T.DoubleSide }), -.55, 1.5, .55, g);
  cyl(.025, .025, 1.6, 0xeeeeee, -.87, .9, .55, g);
  spinners.push((s) => { flag.rotation.y = Math.sin(s * 3 + i) * .25; });
  return g;
}
function tree(x, z, k, rnd) {
  const g = group(x, 0, z, boardG), t = theme();
  cyl(.05, .08, .35, 0x6b4a2f, 0, .17, 0, g);
  if (k < .55) { cone(.34, .55, t.leaf, 0, .55, 0, g); cone(.26, .45, t.leaf, 0, .84, 0, g); if (themeKey === 'noel') { cone(.13, .2, 0xffffff, 0, 1.05, 0, g); for (let i = 0; i < 4; i++) ball(.04, [0xff3b30, 0xffd34d][i % 2], Math.cos(i * 1.7) * .22, .45 + i * .1, Math.sin(i * 1.7) * .22, g); } }
  else if (k < .85) { ball(.28, t.leaf, 0, .55, 0, g); ball(.19, t.leaf, .18, .45, .05, g); }
  else { const r = ball(.22, themeKey === 'noel' ? 0xffffff : 0x9a968c, 0, -.2 + .28, 0, g); r.scale.y = .6; }
  g.scale.setScalar(.75 + rnd * .45);
}
function centerPiece() {
  const g = group(0, 0, 0, boardG), r = Math.max(.55, G.r0 - 1.3);
  cyl(r, r * 1.08, .16, 0x9d9a94, 0, .08, 0, g, 28); cyl(r * .7, r * .78, .18, 0xf4efe2, 0, .25, 0, g, 28);
  const top = group(0, .34, 0, g), gold = mat(0xffc629, { emissive: 0x6b4a00 });
  if (themeKey === 'noel') {
    for (let i = 0; i < 4; i++) cone(r * (.75 - i * .13), .55, 0x1f7a45, 0, .3 + i * .3, 0, top, 14);
    const star = mesh(geo('star', () => new T.OctahedronGeometry(.18)), gold, 0, 1.55, 0, top);
    const bulbs = Array.from({ length: 16 }, (_, i) => { const h = i / 16, a = i * 2.4, rr = r * (.68 - h * .55); return ball(.05, new T.MeshBasicMaterial({ color: 0xffffff }), Math.cos(a) * rr, .2 + h * 1.15, Math.sin(a) * rr, top); });
    spinners.push((s) => { star.rotation.y = s * 2; bulbs.forEach((b, i) => b.material.color.setHSL((Math.floor(s * 2 + i) % 5) / 5, .95, .6)); });
  } else {
    cyl(.07, .2, .18, gold, 0, .09, 0, top); cyl(.05, .05, .24, gold, 0, .29, 0, top); cyl(.34, .1, .42, gold, 0, .62, 0, top);
    for (const s of [-1, 1]) mesh(geo('handle', () => new T.TorusGeometry(.14, .035, 8, 20)), gold, s * .34, .66, 0, top);
    const gem = mesh(geo('gem', () => new T.OctahedronGeometry(.15)), gold, 0, 1.15, 0, top);
    spinners.push((s) => { top.rotation.y = s * .8; gem.position.y = 1.15 + Math.sin(s * 2) * .08; });
  }
}
function buildScenery() {
  spinners.length = 0; fallers.length = 0;
  const t = theme(), N = G.N;
  canvas.parentElement.parentElement.parentElement.style.background = t.sky;
  sun.color.set(t.sun[0]); sun.intensity = t.sun[1];
  centerPiece();
  const taken = [];
  for (let k = 0; k < N; k++) {
    const h = G.home(k), a = Math.atan2(h.y, h.x), d = G.rho + G.s + (N === 4 ? 1.35 : .85);
    const l = landmark(k), x = d * Math.cos(a), z = d * Math.sin(a);
    l.position.set(x, 0, z); l.rotation.y = Math.atan2(-x, -z) * .35; l.scale.setScalar(N === 4 ? 1.15 : .95);
    boardG.add(l); taken.push({ x, z, r: 1.35 });
    // hàng rào quanh chuồng, chừa cổng quay về tâm
    for (let i = 0; i < 28; i++) {
      const b = i * Math.PI / 14, diff = Math.abs(Math.atan2(Math.sin(b - a - Math.PI), Math.cos(b - a - Math.PI)));
      if (diff < .45) continue;
      const post = group(h.x + Math.cos(b) * (G.s - .1), 0, h.y + Math.sin(b) * (G.s - .1), boardG);
      post.rotation.y = -b;
      box(.09, .3, .09, 0x8a5a2b, 0, .15, 0, post); ball(.06, new T.Color(COLORS[k]).getHex(), 0, .33, 0, post);
      if (diff > .7) box(.05, .05, G.s * .2, 0xb07c45, 0, .2, .22, post);
    }
  }
  // cây cối ở chỗ trống
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cells = [];
  for (let i = 0; i < G.L; i++) cells.push(G.track(i));
  for (let k = 0; k < N; k++) for (let r = 1; r <= 6; r++) cells.push(G.ladder(k, r));
  for (let i = 0, n = 0; i < 1500 && n < N * 9; i++) {
    const x = (rnd() * 2 - 1) * G.R, z = (rnd() * 2 - 1) * G.R, d = Math.hypot(x, z);
    if (N === 4 ? Math.max(Math.abs(x), Math.abs(z)) > G.R - .35 : d > G.R - .4) continue;
    if (d < 2 || cells.some((c) => Math.hypot(c.x - x, c.y - z) < .95)) continue;
    if (Array.from({ length: N }, (_, k) => G.home(k)).some((h) => Math.hypot(h.x - x, h.y - z) < G.s + .3)) continue;
    if (taken.some((q) => Math.hypot(q.x - x, q.z - z) < q.r)) continue;
    taken.push({ x, z, r: .55 }); n++;
    tree(x, z, rnd(), rnd());
  }
  // đèn trụ ở đầu mỗi cánh
  for (let k = 0; k < N; k++) for (const v of [-1.85, 1.85]) {
    const a = k * 2 * Math.PI / N - Math.PI / 2, d = G.r0 + 6, x = -(d * Math.cos(a) - v * Math.sin(a)), z = d * Math.sin(a) + v * Math.cos(a);
    cyl(.035, .06, .8, 0x333844, x, .4, z, boardG);
    const lamp = ball(.11, new T.MeshBasicMaterial({ color: new T.Color(COLORS[k]) }), x, .86, z, boardG);
    spinners.push((s) => lamp.scale.setScalar(1 + Math.sin(s * 3 + k + v) * .15));
  }
  // mây / chim bay quanh bàn
  for (let i = 0; i < 4; i++) {
    const bird = group(0, 0, 0, boardG), col = themeKey === 'dem' ? 0x222233 : 0xffffff;
    const wings = [-1, 1].map((s) => { const w = group(0, 0, 0, bird); box(.16, .02, .34, col, 0, 0, s * .17, w); return w; });
    box(.3, .08, .1, col, 0, 0, 0, bird);
    spinners.push((s) => {
      const a = s * .22 + i * 1.7, rr = G.R * (.75 + i * .08);
      bird.position.set(Math.cos(a) * rr, 3 + i * .3 + Math.sin(s + i) * .2, Math.sin(a) * rr); bird.rotation.y = -a - Math.PI / 2;
      wings.forEach((w, j) => { w.rotation.x = Math.sin(s * 7 + i) * .6 * (j ? -1 : 1); });
    });
  }
  // tuyết / hoa rơi / đom đóm
  if (t.fall) for (let i = 0; i < 130; i++) {
    const m = box(.07, .07, .07, new T.MeshBasicMaterial({ color: t.fall }), 0, 0, 0, boardG); m.castShadow = false;
    fallers.push({ m, x: (rnd() * 2 - 1) * G.R, z: (rnd() * 2 - 1) * G.R, o: rnd() * 7, v: .4 + rnd() * .5, rise: t.rise });
  }
  // cột sáng báo chuồng đang tới lượt
  beacon = group(0, 0, 0, boardG);
  const glow = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .2, side: T.DoubleSide, depthWrite: false });
  const column = mesh(geo('beam', () => new T.CylinderGeometry(1, 1, 3, 32, 1, true)), glow, 0, 1.5, 0, beacon); column.castShadow = false;
  const ring = mesh(geo('bring', () => new T.TorusGeometry(1, .04, 8, 48)), new T.MeshBasicMaterial({ color: 0xffffff }), 0, .1, 0, beacon); ring.rotation.x = Math.PI / 2;
  beacon.visible = false;
  spinners.push((s) => {
    const p = S && S.started && S.phase !== 'over' ? cur() : null;
    beacon.visible = !!p && !demoing;
    if (!p) return;
    const h = G.home(p.seat);
    beacon.position.set(h.x, 0, h.y); beacon.scale.set(G.s, 1, G.s);
    glow.color.set(COLORS[p.seat]); ring.material.color.set(COLORS[p.seat]); glow.opacity = .13 + Math.sin(s * 4) * .06;
    ring.position.y = (s % 1.6) * 1.2;
  });
}
function animateScenery(s) {
  animateCards(s);
  spinners.forEach((f) => f(s));
  for (const f of fallers) {
    const k = (s * f.v * .5 + f.o) % 5;
    f.m.position.set(f.x + Math.sin(s + f.o) * .4, f.rise ? .2 + Math.sin(s * f.v + f.o) * .5 + .8 : 5 - k, f.z + Math.cos(s * .7 + f.o) * .3);
    f.m.rotation.x = f.m.rotation.y = s + f.o;
  }
}

// ---------- Hiệu ứng mới ----------
function pillar(at, color, ms = 900) {
  const m = mesh(geo('pillar', () => new T.CylinderGeometry(.5, .5, 4, 24, 1, true)), new T.MeshBasicMaterial({ color, transparent: true, side: T.DoubleSide, depthWrite: false }), at.x, 2, at.z, fxG);
  m.castShadow = false;
  tween(ms, (t) => { m.scale.set(1 - t * .8, 1, 1 - t * .8); m.material.opacity = .65 * (1 - t); }).then(() => fxG.remove(m));
  ringWave(at, color, 2.5, ms);
}
const flash = (color) => {
  const d = document.createElement('div');
  d.style.cssText = `position:fixed;inset:0;background:${color};pointer-events:none;z-index:15;opacity:.55;transition:opacity .45s`;
  document.body.append(d); requestAnimationFrame(() => requestAnimationFrame(() => { d.style.opacity = 0; })); setTimeout(() => d.remove(), 600);
};
Object.assign(KILLS, {
  thienthach: ['☄️', 'THIÊN THẠCH GIÁNG XUỐNG', async (A, V, d) => {
    face(A, V.position);
    await tween(400, (t) => { A.userData.armR.rotation.z = 2.2 * t; });
    ringWave(V.position, 0xff3b00, 2, 700); tune([200, 250, 320, 400]);
    const rock = prop((g) => { mesh(geo('rock', () => new T.DodecahedronGeometry(.55)), 0x4a2c20, 0, 0, 0, g); ball(.45, new T.MeshBasicMaterial({ color: 0xff6a00, transparent: true, opacity: .6 }), -.3, 0, 0, g); });
    await projectile(V.position.clone().add(V3(-4, 8, -2)), V.position.clone().setY(.4), rock, 900, 0, [0xff5a00, 0xffc400, 0x444444]);
    flash('#ff9a3c'); boomFx(V.position, 1.8); scorch(V); A.userData.armR.rotation.z = 0; await die(V, 'toss', d);
  }],
  ufo: ['🛸', 'ĐĨA BAY BẮT CÓC', async (A, V, d) => {
    face(A, V.position);
    const ufo = prop((g) => {
      const disc = ball(.75, 0xb8c2d0, 0, 0, 0, g); disc.scale.y = .25; ball(.33, new T.MeshBasicMaterial({ color: 0x7ef9ff, transparent: true, opacity: .8 }), 0, .17, 0, g);
      for (let i = 0; i < 8; i++) ball(.06, new T.MeshBasicMaterial({ color: i % 2 ? 0xffe066 : 0xff4d6d }), Math.cos(i * .785) * .68, 0, Math.sin(i * .785) * .68, g);
    });
    const hover = V.position.clone().setY(3), far = V.position.clone().add(V3(9, 7, -5));
    tune([300, 500, 700, 500, 700, 900]);
    await tween(700, (t) => { ufo.position.lerpVectors(far, hover, ease(t)); ufo.rotation.y = t * 12; });
    const beam = mesh(geo('ufobeam', () => new T.CylinderGeometry(.25, .7, 3, 24, 1, true)), new T.MeshBasicMaterial({ color: 0x9dffb0, transparent: true, opacity: .4, side: T.DoubleSide, depthWrite: false }), V.position.x, 1.5, V.position.z, fxG);
    const y0 = V.position.y;
    await tween(1100, (t) => { V.position.y = y0 + 2.6 * ease(t); V.rotation.y += .25; V.scale.setScalar(1 - .85 * t); ufo.rotation.y = t * 14; });
    V.visible = false; fxG.remove(beam); noise(.3, 4000, .2);
    await tween(500, (t) => { ufo.position.lerpVectors(hover, far.clone().add(V3(-18, 0, 0)), t * t); }); fxG.remove(ufo);
  }],
  bang: ['❄️', 'ĐÓNG BĂNG VỠ VỤN', async (A, V, d) => {
    face(A, V.position);
    for (let i = 0; i < 3; i++) {
      const shard = prop((g) => { mesh(geo('ice', () => new T.OctahedronGeometry(.18)), new T.MeshBasicMaterial({ color: 0xbdefff }), 0, 0, 0, g).scale.x = 2; });
      tune([1400 - i * 200]);
      await projectile(A.position.clone().setY(1), V.position.clone().setY(.7), shard, 260, .3, [0xffffff, 0x9fe2ff]);
    }
    const ice = mesh(geo('cube', () => new T.BoxGeometry(1.15, 1.6, 1.15)), new T.MeshLambertMaterial({ color: 0x9fe2ff, transparent: true, opacity: .55 }), V.position.x, .85, V.position.z, fxG);
    await tween(350, (t) => ice.scale.setScalar(.2 + .8 * ease(t)));
    await wait(500); await swingSword(A, 2.4);
    fxG.remove(ice); V.visible = false; flash('#cdf3ff'); noise(.5, 8000, .5); shake(.45);
    burst(V.position.clone().setY(.8), [0xffffff, 0x9fe2ff, 0x5cc8ff], 70, 2.2, .18, 1100);
    await wait(900);
  }],
  rong: ['🐉', 'RỒNG THẦN NUỐT CHỬNG', async (A, V, d) => {
    face(A, V.position);
    const col = new T.Color(COLORS[A.userData.seat]).getHex();
    const parts = Array.from({ length: 16 }, (_, i) => prop((g) => {
      ball(.3 - i * .014, i % 2 ? 0xffc629 : col, 0, 0, 0, g);
      if (!i) { box(.34, .14, .3, col, .28, -.08, 0, g); for (const z of [-.13, .13]) { ball(.07, 0xffffff, .18, .17, z, g); ball(.035, 0x111111, .24, .18, z, g); cone(.05, .34, 0xfff2c0, -.1, .36, z, g); } }
      else if (i % 2) cone(.08, .2, 0xda251d, 0, .3 - i * .01, 0, g);
    }));
    const v = V.position, path = new T.CatmullRomCurve3([v.clone().add(V3(-7, 3, 4)), v.clone().add(V3(-2.5, 3.5, -2.5)), v.clone().add(V3(1.5, 3, 0)), v.clone().setY(.6), v.clone().add(V3(2, 2.5, 2)), v.clone().add(V3(8, 6, -3))]);
    noise(1.2, 400, .5); tune([160, 200, 240]);
    let eaten = false;
    await tween(2400, (t) => {
      parts.forEach((p, i) => {
        const k = t * 1.45 - i * .028;
        p.visible = k > 0 && k < 1;
        if (!p.visible) return;
        p.position.copy(path.getPoint(k)); p.position.y += Math.sin(k * 30 - i) * .12;
        const tan = path.getTangent(k); p.rotation.y = Math.atan2(-tan.z, tan.x);
      });
      if (!eaten && t * 1.45 > .6) { eaten = true; V.visible = false; shake(.4); noise(.4, 700, .6); burst(v.clone().setY(.6), [0xffc629, 0xff5a00], 40, 1.8, .15); }
    });
    parts.forEach((p) => fxG.remove(p));
  }],
  bua: ['🔨', 'BÚA THẦN NỆN DẸP', async (A, V, d) => {
    face(A, V.position);
    const pivot = prop((g) => { const s = cyl(.09, .09, 2.2, 0x7a4a21, 0, 1.1, 0, g); box(1.1, .75, .75, 0x8d96a5, 0, 2.4, 0, g); for (const x of [-.56, .56]) box(.08, .8, .8, 0xffc629, x, 2.4, 0, g); return s; });
    pivot.position.copy(V.position).addScaledVector(d, -2.4).setY(0); pivot.rotation.order = 'YXZ'; pivot.rotation.y = Math.atan2(d.x, d.z);
    await tween(500, (t) => { pivot.scale.setScalar(ease(t) + .01); pivot.rotation.x = -.6 * ease(t); });
    await wait(150); await tween(260, (t) => { pivot.rotation.x = lerp(-.6, 1.45, t * t * t); });
    noise(.6, 300, .8); shake(.8); flash('#fff'); ringWave(V.position, 0xffc629, 4, 700);
    await die(V, 'flat', d); await wait(200); fxG.remove(pivot);
  }],
});

// ---------- Ô thẻ bài và khiên ----------
const cardsG = new T.Group(); scene.add(cardsG);
let cardTex;
function cardTexture() {
  if (cardTex) return cardTex;
  const c = document.createElement('canvas'); c.width = 96; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#ffd34d'; x.fillRect(0, 0, 96, 128); x.fillStyle = '#6a2fb5'; x.fillRect(7, 7, 82, 114);
  x.font = '900 82px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText('?', 48, 68);
  return (cardTex = new T.CanvasTexture(c));
}
function drawCards() {
  cardsG.clear();
  if (!S.started || S.phase === 'over' || !G) return;
  for (const c of S.cells) {
    const q = G.track(c), g = group(q.x, 0, q.y, cardsG);
    const card = mesh(geo('card', () => new T.PlaneGeometry(.5, .68)), new T.MeshBasicMaterial({ map: cardTexture(), side: T.DoubleSide }), 0, .6, 0, g);
    const ring = mesh(geo('cardring', () => new T.TorusGeometry(.4, .05, 8, 28)), new T.MeshBasicMaterial({ color: 0xc77dff }), 0, .07, 0, g);
    ring.rotation.x = Math.PI / 2; g.userData = { card, phase: c };
  }
  for (const k in S.shield) {
    const o = horseObjs.get(k);
    if (!o) continue;
    const b = ball(.68, new T.MeshBasicMaterial({ color: 0x6ee7ff, transparent: true, opacity: .28, depthWrite: false }), o.position.x, .55, o.position.z, cardsG);
    b.castShadow = false;
  }
}
function animateCards(s) {
  for (const g of cardsG.children) if (g.userData.card) { g.userData.card.rotation.y = s * 2 + g.userData.phase; g.userData.card.position.y = .62 + Math.sin(s * 3 + g.userData.phase) * .1; }
}
