// NOVA STUDIO promo — deterministic frame renderer.
// Scene + post shaders are Nova's own; the timeline below drives them like the site's director would.
const W = 1920, H = 1080, RS = +(new URLSearchParams(location.search).get('rs') || .6), DUR = 34;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t, a, d) => cl((t - a) / d);
const lerp = (a, b, k) => a + (b - a) * k;
const E = {
  expo: x => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x)),
  out: x => 1 - Math.pow(1 - x, 4),
  inq: x => x * x * x,
  io: x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
};
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const mixc = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
const hsh = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

// ---------- palette & moods (from Nova's director table) ----------
const TINT = { violet: '#7C5CFF', lilac: '#B49CFF', pink: '#F4A3CB', rose: '#E58FB8', mint: '#9EE6C1', sage: '#8FD3B0' };
const M = {
  intro:    { offset: [0, 0], drift: .4, scale: .5, length: .95, twist: .55, rotation: 0, morph: 0, bg: '#07080B', body: '#1C1838', tint: TINT.violet, accent: .8, speed: .6 },
  hero:     { offset: [1.12, .3], drift: 1, scale: .64, length: .95, twist: .55, rotation: 0, morph: 0, bg: '#0D0E12', body: '#1C1838', tint: TINT.violet, accent: 1, speed: 1 },
  problem:  { offset: [0, -.05], drift: .6, scale: .5, length: .9, twist: 1.5, rotation: 2.2, morph: .25, bg: '#0E0F13', body: '#1C1D24', tint: TINT.lilac, accent: .5, speed: 1.5 },
  solution: { offset: [.75, 0], drift: .5, scale: .55, length: .35, twist: 0, rotation: 3.6, morph: 0, bg: '#100E14', body: '#2A1A30', tint: TINT.pink, accent: 1.1, speed: .8 },
  packages: { offset: [1.38, .5], drift: .8, scale: .27, length: .5, twist: .8, rotation: 5, morph: 0, bg: '#0D0F10', body: '#16261F', tint: TINT.mint, accent: .95, speed: 1 },
  quote:    { offset: [-.1, -.66], drift: .7, scale: .36, length: .8, twist: .2, rotation: 2.4, morph: 0, bg: '#0E0D14', body: '#2A1F5A', tint: TINT.violet, accent: 1.4, speed: 1 },
  montage:  { offset: [0, 0], drift: 1, scale: .48, length: 1, twist: 2.2, rotation: 3.4, morph: .15, bg: '#110D13', body: '#30183A', tint: TINT.rose, accent: 1.3, speed: 1.6 },
  contact:  { offset: [0, 0], drift: .8, scale: .6, length: .5, twist: .6, rotation: 1, morph: 0, bg: '#0D0E12', body: '#1D1A36', tint: TINT.lilac, accent: 1.1, speed: .9 },
  final:    { offset: [0, .56], drift: .5, scale: .34, length: .75, twist: .55, rotation: 0, morph: 0, bg: '#0B0C10', body: '#1C1838', tint: TINT.violet, accent: 1.2, speed: .7 },
};
for (const k in M) { M[k].bg = hex(M[k].bg); M[k].body = hex(M[k].body); M[k].tint = hex(M[k].tint); }
const MONTAGE_TINTS = ['violet', 'pink', 'mint', 'lilac', 'rose', 'sage', 'violet', 'lilac'].map(k => hex(TINT[k]));

// ---------- sections & impacts (120 BPM, 1 beat = .5s) ----------
const SECT = [
  { t: 0, mood: 'intro', form: 4, split: 0 },
  { t: 4, mood: 'hero', form: 4, split: 0, imp: [0, .62, .55], label: '01 — SHAPE YOUR IDEAS' },
  { t: 8, mood: 'problem', form: 0, split: 1, formation: 0, imp: [1, .5, .5], label: '02 — THE USUAL AGENCY' },
  { t: 12, mood: 'solution', form: 5, split: 0, imp: [3, .7, .5], label: '03 — THE PRODUCT' },
  { t: 16, mood: 'packages', form: 2, split: 0, imp: [2, .5, .5], label: '04 — PACKAGES' },
  { t: 20, mood: 'quote', form: 1, split: 0, imp: [0, .72, .45], label: '05 — LIVE QUOTE' },
  { t: 24, mood: 'montage', form: 3, split: 1, formation: 1, imp: [1, .5, .5], label: '06 — WHY NOVA' },
  { t: 28, mood: 'contact', form: 3, split: 0, imp: [3, .5, .5], label: '07 — LET’S TALK' },
  { t: 30, mood: 'final', form: 4, split: 0, imp: [0, .5, .52] },
];
const IMPS = [];
SECT.forEach((s, i) => s.imp && IMPS.push({ t: s.t, type: s.imp[0], x: s.imp[1], y: s.imp[2], amp: 1, k: 3.0, dir: i % 2 ? 1 : -1, main: true }));
[8.5, 9.5, 10.5].forEach(t => IMPS.push({ t, type: 1, x: .3, y: .5, amp: .4, k: 6, dir: 1 }));
[20.75, 21.25, 21.75, 22.25].forEach((t, i) => IMPS.push({ t, type: 2, x: .74, y: .5, amp: .28, k: 7, dir: i % 2 ? 1 : -1 }));
IMPS.push({ t: 23, type: 0, x: .66, y: .3, amp: .95, k: 4, dir: 1 });
IMPS.push({ t: 18, type: 0, x: .5, y: .45, amp: .45, k: 5, dir: -1 });
for (let b = 1; b < 7; b++) IMPS.push({ t: 24 + b * .5, type: [2, 0, 3, 1, 2, 0][b - 1], x: .5 + .18 * Math.sin(b * 2.1), y: .5 + .14 * Math.cos(b * 3.3), amp: .75, k: 5.5, dir: b % 2 ? 1 : -1, beat: true });
IMPS.sort((a, b) => a.t - b.t);

const sectAt = t => { let i = 0; while (i + 1 < SECT.length && SECT[i + 1].t <= t) i++; return i; };

function velocity(t) {
  let v = 0;
  for (const m of IMPS) {
    if (t >= m.t) v += m.dir * m.amp * (m.main ? .95 : .45) * Math.exp(-(t - m.t) * 3.2);
    else if (m.main && t > m.t - .4) v += m.dir * .55 * Math.pow((t - (m.t - .4)) / .4, 2);
  }
  return Math.max(-1, Math.min(1, v));
}

function moodAt(t) {
  const i = sectAt(t), s = SECT[i], p = SECT[Math.max(0, i - 1)];
  const k = i === 0 ? 1 : E.expo(prog(t, s.t, .7));
  const a = M[p.mood], b = M[s.mood], o = {};
  for (const key in b) o[key] = Array.isArray(b[key]) ? mixc(a[key], b[key], k) : lerp(a[key], b[key], k);
  if (s.mood === 'montage') {
    const bi = Math.floor((t - 24) / .5);
    o.tint = MONTAGE_TINTS[Math.min(bi, 7)];
  }
  return o;
}

// shader time integrates mood speed so it never jumps
const timeCache = [0];
function shaderTime(t) {
  const dt = 1 / 120, n = Math.floor(t / dt);
  while (timeCache.length <= n) { const i = timeCache.length; timeCache.push(timeCache[i - 1] + moodAt(i * dt).speed * dt); }
  return timeCache[n] + moodAt(t).speed * (t - n * dt);
}

function state(t) {
  const i = sectAt(t), s = SECT[i], p = SECT[Math.max(0, i - 1)];
  const m = moodAt(t);
  let A = p.form, B = s.form, fm = i === 0 ? 1 : E.expo(prog(t, s.t, .45));
  let split = i === 0 ? s.split : lerp(p.split, s.split, E.io(prog(t, s.t, .8)));
  let formation = s.formation || 0;
  if (s.mood === 'montage') {
    const b = Math.floor((t - 24) / .5);
    if (b >= 1) { A = (3 + b - 1) % 6; B = (3 + b) % 6; fm = E.expo(prog(t, 24 + b * .5, .25)); }
    formation = [1, 3, 2, 4, 0, 1, 3, 3][Math.min(b, 7)];
  }
  // latest impact
  let imp = null; for (const x of IMPS) if (x.t <= t) imp = x;
  const I = imp ? imp.amp * Math.exp(-(t - imp.t) * imp.k) : 0;
  let mainI = 0, yawKick = 0, rollKick = 0, pitchKick = 0;
  IMPS.forEach((x, j) => {
    if (t < x.t) return;
    const d = t - x.t;
    if (x.main) mainI = Math.max(mainI, Math.exp(-d * 3));
    const w = x.main ? 1 : x.beat ? .45 : .12;
    yawKick += x.dir * .85 * w * E.expo(cl(d / 1.1));
    pitchKick += (hsh(j + 1) - .5) * .5 * w * E.expo(cl(d / 1.1));
    rollKick += x.dir * .16 * w * Math.exp(-d * 2.5);
  });
  const v = velocity(t);
  let scale = m.scale, zoom = 1 + .32 * mainI;
  if (t < 4) { scale *= .08 + .92 * E.out(prog(t, .2, 3.2)); zoom = lerp(.75, 1.7, E.inq(prog(t, 0, 4))); }
  const fade = Math.min(E.out(prog(t, 0, 1.4)), 1 - E.io(prog(t, 33, 1)));
  const flash = (imp && imp.main && t - imp.t < 1 / 30 + 1e-4 && t >= imp.t) ? .55 : 0;
  const st = shaderTime(t);
  const off = [m.offset[0] + Math.sin(st * .5) * .06 * m.drift, m.offset[1] + Math.cos(st * .4) * .05 * m.drift];
  const shakeA = I * .012;
  return {
    t, st, v, I, imp, mainI, flash, fade, m, A, B, fm, split, formation, scale, zoom, off,
    yaw: t * .11 + yawKick, pitch: .12 * Math.sin(t * .37) + pitchKick, roll: .04 * Math.sin(t * .29) + rollKick,
    shake: [(hsh(t * 61.3) - .5) * shakeA, (hsh(t * 47.1 + 3) - .5) * shakeA],
    mouse: [Math.sin(t * .55) * .5, Math.cos(t * .41) * .3],
  };
}

// ---------- WebGL ----------
const cvs = document.getElementById('c');
const gl = cvs.getContext('webgl', { preserveDrawingBuffer: true, antialias: false, alpha: false });
const VS = 'attribute vec2 p; varying vec2 vUv; void main(){ vUv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }';
function prog_(fs, defs = '') {
  const mk = (type, src) => { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); return sh; };
  const pr = gl.createProgram();
  gl.attachShader(pr, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, defs + fs));
  gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
  const u = {}; const n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(pr, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(pr, a.name); }
  return { pr, u };
}
const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

const SW = Math.round(W * RS), SH = Math.round(H * RS);
function tex(w, h) { const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(p => gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR));
  [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(p => gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE)); return tx; }
const sceneTex = tex(SW, SH), textTex = tex(W, H);
const fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneTex, 0);
gl.bindFramebuffer(gl.FRAMEBUFFER, null);

const tc = document.createElement('canvas'); tc.width = W; tc.height = H;
const ctx = tc.getContext('2d');

let SCENE, POST;
window.ready = (async () => {
  const [a, b] = await Promise.all(['scene.glsl', 'post_v.glsl'].map(f => fetch(f).then(r => r.text())));
  SCENE = prog_(a, '#define STEPS ' + (new URLSearchParams(location.search).get('steps') || 80) + '\n'); POST = prog_(b);
  const fams = ['500 10px SG', '600 10px SG', '700 10px SG', '400 10px IN', '500 10px IN', '400 10px SM', '700 10px SM'];
  await Promise.all(fams.map(f => document.fonts.load(f)));
  return true;
})();

function render(t) {
  const S = state(t);
  // pass 1: scene
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, SW, SH);
  gl.useProgram(SCENE.pr); const u = SCENE.u;
  const f1 = (n, v) => u[n] && gl.uniform1f(u[n], v), f2 = (n, v) => u[n] && gl.uniform2f(u[n], v[0], v[1]), f3 = (n, v) => u[n] && gl.uniform3f(u[n], v[0], v[1], v[2]);
  f2('uResolution', [SW, SH]); f1('uTime', S.st); f1('uVelocity', S.v); f1('uProgress', t / DUR); f1('uIntensity', 1);
  f1('uSplit', S.split); f1('uImpact', S.I); f1('uFormA', S.A); f1('uFormB', S.B); f1('uFormMix', S.fm); f1('uFormation', S.formation);
  f1('uCamYaw', S.yaw); f1('uCamPitch', S.pitch); f1('uCamRoll', S.roll); f1('uCamZoom', S.zoom); f2('uShake', S.shake);
  f2('uOffset', S.off); f1('uScale', S.scale); f1('uLength', S.m.length); f1('uTwist', S.m.twist); f1('uRotation', S.m.rotation); f1('uMorph', S.m.morph);
  f3('uColorBg', S.m.bg); f3('uColorBody', S.m.body); f3('uAccent', S.m.tint); f1('uAccentMix', S.m.accent); f2('uMouse', S.mouse);
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  // text layer
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
  drawText(t, S);
  gl.bindTexture(gl.TEXTURE_2D, textTex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tc);

  // pass 2: post
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
  gl.useProgram(POST.pr); const q = POST.u;
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sceneTex); gl.uniform1i(q.tScene, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, textTex); gl.uniform1i(q.tText, 1);
  gl.activeTexture(gl.TEXTURE0);
  const g1 = (n, v) => q[n] && gl.uniform1f(q[n], v);
  gl.uniform2f(q.uRes, W, H); g1('uAspect', W / H); g1('uTime', t); g1('uVelocity', S.v); g1('uImpact', S.I);
  g1('uImpactType', S.imp ? S.imp.type : 0); gl.uniform2f(q.uShock, S.imp ? S.imp.x : .5, S.imp ? S.imp.y : .5);
  gl.uniform3f(q.uAccent, ...S.m.tint); g1('uCursorFx', 0); g1('uFade', S.fade); g1('uFlash', S.flash);
  if (q.uTrail) gl.uniform3fv(q.uTrail, new Float32Array(36).map((_, i) => (i % 3 === 2 ? 1 : 0)));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.finish();
}
window.render = render;

// ---------- typography ----------
const WHITE = '#F2F1F5', LILAC = '#B49CFF', VIOLET = '#7C5CFF', DIM = '#9C9AAE';
function font(size, fam = 'SG', w = 500, ls = -0.04) { ctx.font = `${w} ${size}px ${fam}`; ctx.letterSpacing = (ls * size).toFixed(2) + 'px'; }
function widthOf(str) { return ctx.measureText(str).width; }

// per-character slide-up reveal inside a line mask (the site's split-text reveal)
function chars(str, x, y, size, o) {
  const { t, t0, st = .024, dur = .75, out = null, fam = 'SG', w = 500, ls = -0.04, color = WHITE, align = 'left', stroke = 0 } = o;
  if (t < t0) return 0;
  font(size, fam, w, ls);
  const total = widthOf(str);
  if (align === 'center') x -= total / 2; else if (align === 'right') x -= total;
  ctx.save();
  ctx.beginPath(); ctx.rect(x - 40, y - size * 1.02, total + 80, size * 1.3); ctx.clip();
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = stroke;
  let outK = out == null ? 0 : E.inq(prog(t, out, .3));
  for (let i = 0; i < str.length; i++) {
    const ch = str[i]; if (ch === ' ') continue;
    const p = E.expo(prog(t, t0 + i * st, dur));
    const ox = widthOf(str.slice(0, i));
    const dy = (1 - p) * size * 1.1 - E.inq(prog(t, out == null ? 1e9 : out + i * .008, .28)) * size * 1.15;
    if (stroke) ctx.strokeText(ch, x + ox, y + dy); else ctx.fillText(ch, x + ox, y + dy);
  }
  ctx.restore();
  return total;
}

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+/<>=$';
function scram(str, x, y, size, o) {
  const { t, t0, dur = .55, out = null, color = DIM, align = 'left', ls = .14, w = 400 } = o;
  if (t < t0) return;
  font(size, 'SM', w, ls);
  const total = widthOf(str);
  if (align === 'center') x -= total / 2; else if (align === 'right') x -= total;
  const p = prog(t, t0, dur), n = str.length;
  const shown = Math.floor(p * (n + 6)), solid = Math.floor(p * n);
  let a = 1; if (out != null) a = 1 - prog(t, out, .2);
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = color;
  const seed = Math.floor(t * 24);
  let s = '';
  for (let i = 0; i < n; i++) {
    if (i < solid || str[i] === ' ') s += str[i];
    else if (i < shown) s += GLYPHS[Math.floor(hsh(seed * 13.1 + i * 7.7) * GLYPHS.length)];
    else s += ' ';
  }
  ctx.fillText(s, x, y);
  ctx.restore();
}

function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

function pill(label, cx, cy, o) {
  const { t, t0, out = null, filled = false, size = 26, color = WHITE } = o;
  if (t < t0) return;
  const p = E.expo(prog(t, t0, .6)); let a = p;
  if (out != null) a *= 1 - prog(t, out, .2);
  if (a <= 0) return;
  font(size, 'SG', 500, -0.01);
  const tw = widthOf(label), w = tw + size * 2.2, h = size * 2.5;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, cy + (1 - p) * 40);
  rrect(-w / 2, -h / 2, w, h, h / 2);
  if (filled) { ctx.fillStyle = color; ctx.fill(); ctx.fillStyle = '#121218'; }
  else { ctx.strokeStyle = 'rgba(242,241,245,.35)'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = color; }
  ctx.textBaseline = 'middle'; ctx.fillText(label, -tw / 2, 2);
  ctx.restore();
  return w;
}

// ---------- the edit ----------
function chrome(t, S) {
  if (t < .5 || t > 30.3) return;
  const a = Math.min(prog(t, .5, .6), 1 - prog(t, 30, .3));
  ctx.save(); ctx.globalAlpha = a;
  chars('NOVA STUDIO', 64, 78, 26, { t, t0: .5, st: .02, w: 700, ls: .01 });
  const sec = SECT[sectAt(t)].mood;
  const items = ['Packages', 'Work', 'Dashboard', 'Claude', 'Let’s talk'];
  const act = { packages: 'Packages', montage: 'Work', contact: 'Let’s talk' }[sec];
  font(20, 'IN', 500, 0);
  let x = 1460;
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i], w = widthOf(it) + (i >= 3 ? 18 : 0);
    x -= w;
    const pa = E.expo(prog(t, .7 + i * .06, .6));
    ctx.save(); ctx.globalAlpha = a * pa;
    font(20, 'IN', 500, 0);
    ctx.fillStyle = act === it ? WHITE : '#C8C6D4';
    ctx.fillText(it, x, 78 + (1 - pa) * 20);
    if (act === it) { ctx.fillStyle = LILAC; ctx.fillRect(x, 92, widthOf(it), 2); }
    if (i === 3) { ctx.fillStyle = '#E9A07F'; ctx.fillText('✦', x + widthOf(it) + 8, 76); }
    if (i === 4) { ctx.fillStyle = '#9EE6C1'; ctx.beginPath(); ctx.arc(x + widthOf(it) + 12, 71, 4, 0, 7); ctx.fill(); }
    ctx.restore();
    x -= 40;
  }
  ctx.globalAlpha = a;
  pill('Get a quote', 1612, 71, { t, t0: 1.1, size: 20, filled: sec === 'quote' });
  scram('EN / RU', 1856, 78, 16, { t, t0: 1.2, align: 'right', color: '#C8C6D4' });
  // bottom: section label + progress
  const si = sectAt(t), s = SECT[si];
  if (s.label) scram(s.label, 64, 1032, 16, { t, t0: s.t + .1, dur: .5, color: '#A9A6BD' });
  else scram('NOVA STUDIO · 2026', 64, 1032, 16, { t, t0: 1.4 });
  ctx.fillStyle = 'rgba(242,241,245,.18)'; ctx.fillRect(1616, 1026, 240, 2);
  ctx.fillStyle = LILAC; ctx.fillRect(1616, 1026, 240 * cl(t / 30), 2);
  scram('SCROLL', 1600, 1032, 16, { t, t0: 1.4, align: 'right', color: '#A9A6BD' });
  ctx.restore();
}

function intro(t) {
  if (t > 4) return;
  scram('A PRODUCTIZED WEB STUDIO', 960, 860, 22, { t, t0: 1.0, dur: .9, align: 'center', color: '#B9B6CC', ls: .3, out: 3.6 });
  scram('FIXED PRICE · FIXED TIMELINE · LIVE PREVIEW', 960, 900, 16, { t, t0: 2.0, dur: .9, align: 'center', color: '#7E7B92', ls: .3, out: 3.6 });
  // count-in ticks on the last bar
  [2.0, 2.5, 3.0, 3.5].forEach((b, i) => {
    if (t >= b && t < 4) {
      const k = 1 - prog(t, b, .5);
      ctx.save(); ctx.globalAlpha = k; font(18, 'SM', 400, .2); ctx.fillStyle = LILAC;
      ctx.fillText(String(4 - i).padStart(2, '0'), 960 - 12, 200); ctx.restore();
    }
  });
}

function hero(t) {
  if (t < 4 || t > 8) return;
  const out = 7.7;
  if (t >= 4.15 && t < out + .2) { ctx.save(); ctx.globalAlpha = E.expo(prog(t, 4.15, .4)) * (1 - prog(t, out, .2)); ctx.fillStyle = VIOLET; ctx.beginPath(); ctx.arc(147, 394, 7, 0, 7); ctx.fill(); ctx.restore(); }
  scram('Productized web studio · Booking January 2027', 166, 402, 21, { t, t0: 4.15, dur: .7, color: '#C9C6D8', ls: .02, out });
  chars('Shape your', 132, 640, 250, { t, t0: 4.0, st: .035, out });
  chars('ideas.', 132, 880, 250, { t, t0: 4.2, st: .035, color: LILAC, out: out + .05 });
  ['FIXED PRICE', 'FIXED TIMELINE', 'LIVE PREVIEW'].forEach((s, i) => scram(s, 1820, 640 + i * 42, 19, { t, t0: 5 + i * .5, dur: .45, align: 'right', color: '#C9C6D8', ls: .2, out }));
  pill('Build your quote', 1380, 940, { t, t0: 6.0, filled: true, out });
  pill('See packages', 1680, 940, { t, t0: 6.15, out });
}

function problem(t) {
  if (t < 8 || t > 12) return;
  const out = 11.72;
  scram('THE USUAL AGENCY EXPERIENCE', 144, 250, 20, { t, t0: 8.05, color: LILAC, ls: .2, out });
  const L = [['You don’t know the price.', 'Fixed price, shown before you order.'],
             ['You don’t know the timeline.', 'A delivery date printed on your quote.'],
             ['You don’t know what you’ll get.', 'Pick the style up front, review every step.']];
  L.forEach(([q, a], k) => {
    const b = 8 + k, y = 400 + k * 210, size = 96;
    const s = E.io(prog(t, b + .5, .28));
    const col = s > 0 ? `rgb(${mixc([242, 241, 245], [124, 92, 255], s * .8).map(Math.round).join(',')})` : WHITE;
    const w = chars(q, 140, y, size, { t, t0: b + .02, st: .012, dur: .55, color: col, out });
    if (w && s > 0 && t < out + .1) {
      ctx.save(); ctx.globalAlpha = 1 - prog(t, out, .15); ctx.fillStyle = VIOLET; ctx.fillRect(132, y - size * .3, (w + 16) * s, 7); ctx.restore();
    }
    if (t >= b + .6) {
      ctx.save(); ctx.globalAlpha = E.expo(prog(t, b + .6, .4)) * (1 - prog(t, out, .2));
      font(34, 'IN', 400, 0); ctx.fillStyle = LILAC; ctx.fillText('→', 146, y + 72); ctx.restore();
      chars(a, 194, y + 72, 34, { t, t0: b + .6, st: .008, dur: .5, fam: 'IN', w: 400, ls: 0, color: '#D4D2E0', out });
    }
  });
}

function solution(t) {
  if (t < 12 || t > 16) return;
  const out = 15.72;
  chars('So we turned', 140, 420, 150, { t, t0: 12.02, out });
  chars('websites into a', 140, 580, 150, { t, t0: 12.14, out });
  const w = chars('product.', 140, 740, 150, { t, t0: 12.26, color: LILAC, out });
  const u = E.io(prog(t, 13.5, .5));
  if (w && u > 0 && t < out + .2) { ctx.save(); ctx.globalAlpha = 1 - prog(t, out, .2); ctx.fillStyle = LILAC; ctx.fillRect(144, 772, w * u, 6); ctx.restore(); }
  scram('THREE PACKAGES · ONE LIVE QUOTE · A TRACKER THAT SHOWS EXACTLY WHERE YOUR SITE IS', 146, 860, 18, { t, t0: 13.0, dur: .9, color: '#B9B6CC', ls: .14, out });
}

function packages(t) {
  if (t < 16 || t > 20) return;
  const out = 19.7;
  scram('PACKAGES', 144, 160, 20, { t, t0: 16.05, color: LILAC, ls: .2, out });
  chars('Three sizes. Fixed prices.', 140, 270, 104, { t, t0: 16.02, st: .018, out });
  const C = [
    { n: '01', name: 'Landing', price: 250, desc: 'One sharp page that sells.', meta: '7 DAYS · 1 PAGE', f: ['1 long-scroll page', 'Copy polish', 'Contact form', 'Basic SEO'] },
    { n: '02 · MOST PICKED', name: 'Business Site', price: 550, desc: 'A full site for a growing business.', meta: '14 DAYS · 5 PAGES', f: ['Up to 5 pages', 'CMS for edits', 'Blog / news', 'Advanced SEO'], hot: true },
    { n: '03', name: 'Online Shop', price: 870, desc: 'Payments ready on day one.', meta: '21 DAYS · 8 PAGES', f: ['Product catalogue', 'Cart & checkout', 'Payments setup', 'Order emails'] },
  ];
  C.forEach((c, i) => {
    const t0 = 16.3 + i * .2, p = E.expo(prog(t, t0, .8));
    if (p <= 0) return;
    const q = E.inq(prog(t, out + i * .05, .3));
    const cx = 140 + i * 570, cy = 340, w = 520, h = 600;
    ctx.save();
    ctx.globalAlpha = Math.min(1, p * 1.4) * (1 - q);
    ctx.translate(cx + w / 2, cy + h / 2 + (1 - p) * 380 - q * 160);
    ctx.rotate((1 - p) * .14 * (i - 1) + (1 - p) * .05);
    ctx.translate(-w / 2, -h / 2);
    rrect(0, 0, w, h, 30);
    ctx.fillStyle = c.hot ? 'rgba(124,92,255,.16)' : 'rgba(255,255,255,.035)'; ctx.fill();
    const glow = c.hot ? E.out(prog(t, 18, .3)) * Math.exp(-Math.max(0, t - 18.3) * 1.2) : 0;
    ctx.strokeStyle = c.hot ? `rgba(180,156,255,${.45 + glow * .55})` : 'rgba(255,255,255,.12)';
    ctx.lineWidth = c.hot ? 2 + glow * 3 : 1.5;
    if (glow > 0) { ctx.shadowColor = LILAC; ctx.shadowBlur = 50 * glow; }
    ctx.stroke(); ctx.shadowBlur = 0;
    font(17, 'SM', 400, .18); ctx.fillStyle = c.hot ? LILAC : '#8E8BA3'; ctx.fillText(c.n, 40, 62);
    font(46, 'SG', 500, -0.02); ctx.fillStyle = WHITE; ctx.fillText(c.name, 40, 132);
    font(22, 'IN', 400, 0); ctx.fillStyle = '#8E8BA3'; ctx.fillText('from', 40, 222);
    const val = Math.round(c.price * E.out(prog(t, t0 + .25, .9)));
    font(100, 'SG', 600, -0.04); ctx.fillStyle = WHITE; ctx.fillText('$' + val, 102, 228);
    font(23, 'IN', 400, 0); ctx.fillStyle = '#A9A6BD'; ctx.fillText(c.desc, 40, 282);
    font(16, 'SM', 400, .18); ctx.fillStyle = '#8E8BA3'; ctx.fillText(c.meta, 40, 330);
    ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(40, 360, w - 80, 1);
    c.f.forEach((f, j) => {
      const fp = E.expo(prog(t, t0 + .45 + j * .08, .5)); if (fp <= 0) return;
      ctx.save(); ctx.globalAlpha *= fp; font(24, 'IN', 400, 0);
      ctx.fillStyle = c.hot ? LILAC : '#6F6C84'; ctx.fillText('–', 40 + (1 - fp) * 30, 412 + j * 46);
      ctx.fillStyle = '#D4D2E0'; ctx.fillText(f, 72 + (1 - fp) * 30, 412 + j * 46); ctx.restore();
    });
    ctx.restore();
  });
}

function quote(t) {
  if (t < 20 || t > 24) return;
  const out = 23.72;
  scram('LIVE QUOTE', 144, 330, 20, { t, t0: 20.05, color: LILAC, ls: .2, out });
  chars('Every dollar', 140, 480, 150, { t, t0: 20.02, out });
  chars('has a line.', 140, 640, 150, { t, t0: 20.14, color: LILAC, out });
  chars('No hidden fees. No surprise invoices.', 146, 730, 32, { t, t0: 20.5, st: .006, dur: .5, fam: 'IN', w: 400, ls: 0, color: '#C9C6D8', out });
  // the receipt
  const p = E.expo(prog(t, 20.1, .7)); if (p <= 0) return;
  const q = E.inq(prog(t, out, .3));
  const X = 1150, Y = 150, Wd = 600, Ht = 790;
  ctx.save();
  ctx.translate(0, (1 - p) * 900 - q * 1000);
  ctx.translate(X + Wd / 2, Y + Ht / 2); ctx.rotate(.035 * (1 - p) + .02); ctx.translate(-Wd / 2, -Ht / 2);
  ctx.shadowColor = 'rgba(124,92,255,.45)'; ctx.shadowBlur = 80;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Wd, 0); ctx.lineTo(Wd, Ht);
  for (let x = Wd; x >= 0; x -= 30) ctx.lineTo(x - 15, Ht + ((x / 30) % 2 ? 0 : 14));
  ctx.closePath(); ctx.fillStyle = '#EEEBF6'; ctx.fill(); ctx.shadowBlur = 0;
  const ink = '#16141F', inkDim = '#6C6880';
  font(28, 'SG', 700, .02); ctx.fillStyle = ink; ctx.fillText('NOVA STUDIO', 44, 70);
  font(15, 'SM', 400, .14); ctx.fillStyle = inkDim; ctx.fillText('QUOTE #0427', 44, 102); ctx.textAlign = 'right'; ctx.fillText('26.11.2026', Wd - 44, 102); ctx.textAlign = 'left';
  const dash = y => { ctx.fillStyle = '#B9B4CC'; for (let x = 44; x < Wd - 44; x += 14) ctx.fillRect(x, y, 7, 2); };
  dash(132);
  const items = [['Business Site', 550], ['Extra page × 1', 40], ['Blog setup', 150], ['Rush delivery', 260]];
  const times = [20.75, 21.25, 21.75, 22.25];
  let prev = 0, cur = 0;
  items.forEach(([n, v], i) => {
    const ip = E.expo(prog(t, times[i], .4)); if (ip <= 0) return;
    const y = 196 + i * 66;
    ctx.save(); ctx.beginPath(); ctx.rect(0, y - 40, Wd, 60); ctx.clip();
    ctx.translate(0, (1 - ip) * -50);
    font(27, 'IN', 500, 0); ctx.fillStyle = ink; ctx.fillText(n, 44, y);
    font(27, 'SM', 400, 0); ctx.textAlign = 'right'; ctx.fillText('$' + v, Wd - 44, y); ctx.textAlign = 'left';
    ctx.restore();
    if (t >= times[i]) { prev = cur; cur += v; }
  });
  // running total
  let total = 0, acc = 0;
  items.forEach(([, v], i) => { if (t >= times[i]) { const k = E.out(prog(t, times[i], .35)); total = acc + v * k; acc += v; } });
  dash(470);
  font(16, 'SM', 400, .2); ctx.fillStyle = inkDim; ctx.fillText('TOTAL', 44, 520);
  ctx.fillText('DELIVERY', 44, 660);
  font(19, 'SM', 700, .1); ctx.fillStyle = ink; ctx.fillText(t >= 22.25 ? 'DEC 09 · 13 DAYS' : '—', 44, 692);
  font(120, 'SG', 600, -0.04); ctx.fillStyle = ink; ctx.textAlign = 'right';
  ctx.fillText('$' + Math.round(total).toLocaleString('en-US'), Wd - 40, 620); ctx.textAlign = 'left';
  // barcode
  for (let i = 0; i < 46; i++) { ctx.fillStyle = ink; const bw = 1 + Math.floor(hsh(i + 9) * 4); ctx.fillRect(44 + i * 11, 726, bw, 34); }
  // LOCKED stamp
  if (t >= 23) {
    const sp = prog(t, 23, .18), sc = 2.6 - 1.6 * E.out(sp);
    ctx.save(); ctx.globalAlpha = Math.min(1, sp * 4); ctx.translate(Wd - 190, 380); ctx.rotate(-.21); ctx.scale(sc, sc);
    ctx.strokeStyle = VIOLET; ctx.lineWidth = 7; rrect(-150, -56, 300, 112, 14); ctx.stroke();
    ctx.lineWidth = 2; rrect(-138, -44, 276, 88, 8); ctx.stroke();
    font(64, 'SG', 700, .06); ctx.fillStyle = VIOLET; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('LOCKED', 0, 4);
    ctx.restore();
  }
  ctx.restore();
}

const WORDS = ['Fixed price.', 'Fixed timeline.', 'Live preview.', '64 sites shipped.', '13-day average.', '98% happy clients.', 'Zero guesswork.'];
function montage(t) {
  if (t < 24 || t > 28) return;
  const b = Math.min(6, Math.floor((t - 24) / .5)), t0 = 24 + b * .5, word = WORDS[b];
  const lt = t - t0;
  let size = 230; font(size, 'SG', 600, -0.05);
  const fit = Math.min(1, 1640 / widthOf(word)); size = Math.round(size * fit);
  const style = b === 6 ? 0 : b % 3;
  const pop = 1.28 - .28 * E.expo(cl(lt / .3)) + (b === 6 ? E.io(prog(t, 27, 1)) * .08 : 0);
  const a = b === 6 ? 1 - E.inq(prog(t, 27.82, .18)) : 1;
  ctx.save(); ctx.globalAlpha = a;
  ctx.translate(960, 560); ctx.scale(pop, pop); ctx.translate(-960, -560);
  font(size, 'SG', 600, -0.05);
  const w = widthOf(word), x = 960 - w / 2, y = 560 + size * .35;
  if (style === 2) { ctx.strokeStyle = WHITE; ctx.lineWidth = 3; ctx.strokeText(word, x, y); }
  else { ctx.fillStyle = style === 1 ? LILAC : WHITE; ctx.fillText(word, x, y); }
  ctx.restore();
  scram(String(b + 1).padStart(2, '0') + ' / 07', 960, 340, 18, { t, t0, dur: .25, align: 'center', color: LILAC, ls: .3 });
}

function contact(t) {
  if (t < 28 || t > 30) return;
  const out = 29.75;
  chars('Your idea.', 960, 500, 210, { t, t0: 28.02, st: .03, align: 'center', out });
  chars('Our shape.', 960, 710, 210, { t, t0: 28.16, st: .03, align: 'center', color: LILAC, out });
  pill('Build your quote', 820, 850, { t, t0: 28.6, filled: true, out });
  pill('Let’s talk', 1080, 850, { t, t0: 28.72, out });
}

function final(t) {
  if (t < 30) return;
  chars('NOVA STUDIO', 960, 580, 220, { t, t0: 30.02, st: .04, dur: .9, w: 700, ls: -0.035, align: 'center' });
  scram('PRODUCTIZED WEB STUDIO', 960, 660, 22, { t, t0: 30.6, dur: .7, align: 'center', color: '#B9B6CC', ls: .34 });
  chars('Shape your ideas.', 960, 790, 60, { t, t0: 31.0, st: .02, align: 'center', color: LILAC, ls: -0.02 });
  pill('Booking January 2027  →', 960, 900, { t, t0: 31.6, size: 24 });
}

function drawText(t, S) {
  // velocity skew, like the site's [data-skew] elements
  const sk = Math.max(-1, Math.min(1, S.v)) * Math.tan(5 * Math.PI / 180), sy = 1 + Math.abs(S.v) * .06;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.translate(960, 540); ctx.transform(1, 0, -sk, sy, 0, 0); ctx.translate(-960, -540);
  ctx.textBaseline = 'alphabetic';
  intro(t); hero(t); problem(t); solution(t); packages(t); quote(t); montage(t); contact(t); final(t);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  chrome(t, S);
}
