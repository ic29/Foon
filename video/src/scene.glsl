// =============================================================================
// Scroll-reactive object scene (pass 1 of 2; see post.frag.glsl for pass 2).
//
// - SIX FORMS (diamond, bar, ring, cube frame, pill, gem). The object morphs
//   from uFormA to uFormB (uFormMix) at each impact, so every slam reveals a
//   new shape.
// - While shattered, each shard becomes a DIFFERENT form and the shards take
//   one of FIVE FORMATIONS (scatter, orbit, row, helix, cluster).
// - Orbiting camera (yaw/pitch/roll/zoom from scroll + impacts); world-space
//   haze and dust so the camera movement reads.
// - The object turns toward the cursor.
// All uniforms come from src/webgl/Background.js.
// =============================================================================
precision highp float;

varying vec2 vUv;

// --- Frame -------------------------------------------------------------------
uniform vec2  uResolution;  // drawing-buffer size in pixels
uniform float uTime;        // seconds (scaled by mood speed + scroll speed)

// --- Scroll ------------------------------------------------------------------
uniform float uVelocity;    // smoothed scroll velocity -1..1 (+ impact kick)
uniform float uProgress;    // page progress 0..1
uniform float uIntensity;   // distortion multiplier: 1 desktop, ~0.6 mobile, 0 reduced motion
uniform float uSplit;       // 0 = one object, 1 = fully shattered
uniform float uImpact;      // 1 at an impact, decays to 0

// --- Form --------------------------------------------------------------------
uniform float uFormA;       // previous form index (0..5)
uniform float uFormB;       // current form index (0..5)
uniform float uFormMix;     // 0 → A, 1 → B (animated right after an impact)
uniform float uFormation;   // shard arrangement index (0..4)

// --- Camera ------------------------------------------------------------------
uniform float uCamYaw;      // orbit around the object (2*PI = full 360)
uniform float uCamPitch;    // orbit up/down
uniform float uCamRoll;     // screen roll
uniform float uCamZoom;     // focal multiplier (>1 = punch in, <1 = pull back)
uniform vec2  uShake;       // camera shake offset in UV units

// --- Shape (per-section mood) -------------------------------------------------
uniform vec2  uOffset;      // screen-space pan of the scene
uniform float uScale;       // size of the form
uniform float uLength;      // elongation
uniform float uTwist;       // twist along the long axis
uniform float uRotation;    // base rotation
uniform float uMorph;       // resting ripple (keep small for crisp edges)

// --- Colour -------------------------------------------------------------------
uniform vec3  uColorBg;
uniform vec3  uColorBody;
uniform vec3  uAccent;      // mood tint (soft violet / pink / mint)
uniform float uAccentMix;

uniform vec2  uMouse;       // -1..1 (object turns toward it)

#ifndef STEPS
#define STEPS 64
#endif
#ifndef SHARDS
#define SHARDS 5
#endif
#define SPREAD 1.55         // how far shards fly apart (world units; ~1.9 = screen edge)

// --- Ashima/Stefan Gustavson 3D simplex noise (MIT) ----------------------------
vec3 mod289(vec3 x){ return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x){ return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x){ return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g  = step(x0.yzx, x0.xyz);
  vec3 l  = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j  = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x  = x_ * ns.x + ns.yyyy;
  vec4 y  = y_ * ns.x + ns.yyyy;
  vec4 h  = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}

mat2 rot(float a){ float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }
float hash1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float hash3(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }

float smin(float a, float b, float k){
  if (k < 1e-4) return min(a, b);
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

// ---- Primitive SDFs (Inigo Quilez) -------------------------------------------
float sdOctahedron(vec3 p, float s){
  p = abs(p);
  float m = p.x + p.y + p.z - s;
  vec3 q;
  if (3.0 * p.x < m) q = p.xyz;
  else if (3.0 * p.y < m) q = p.yzx;
  else if (3.0 * p.z < m) q = p.zxy;
  else return m * 0.57735027;
  float k = clamp(0.5 * (q.z - q.y + s), 0.0, s);
  return length(vec3(q.x, q.y - s + k, q.z - k));
}
float sdBox(vec3 p, vec3 b, float r){
  vec3 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}
float sdBoxFrame(vec3 p, vec3 b, float e){
  p = abs(p) - b;
  vec3 q = abs(p + e) - e;
  return min(min(
    length(max(vec3(p.x, q.y, q.z), 0.0)) + min(max(p.x, max(q.y, q.z)), 0.0),
    length(max(vec3(q.x, p.y, q.z), 0.0)) + min(max(q.x, max(p.y, q.z)), 0.0)),
    length(max(vec3(q.x, q.y, p.z), 0.0)) + min(max(q.x, max(q.y, p.z)), 0.0));
}
float sdTorus(vec3 p, vec2 t){
  vec2 q = vec2(length(p.xz) - t.x, p.y);
  return length(q) - t.y;
}
// Dodecahedron from its plane normals (golden ratio) — crisp pentagonal facets.
float sdGem(vec3 p, float r){
  const float phi = 1.618034;
  p = abs(p);
  float d = max(max(dot(p, normalize(vec3(0.0, phi, 1.0))), dot(p, normalize(vec3(1.0, 0.0, phi)))),
                dot(p, normalize(vec3(phi, 1.0, 0.0))));
  return d - r;
}

// ---- One form, by index --------------------------------------------------------
// Each form decides how much it accepts the mood's elongation (a stretched
// ring or cube frame looks odd, a stretched diamond looks great).
float form(vec3 p, float idx, float s, float len, float tw){
  p.yz *= rot(p.x * tw);
  int i = int(idx + 0.5);
  float l = len;
  if (i == 2) l *= 0.25; else if (i == 3) l *= 0.1; else if (i == 5) l *= 0.2;
  vec3 q = p;
  q.x -= clamp(q.x, -l, l);
  if (i == 0) return sdOctahedron(q, s);                                        // diamond
  if (i == 1) return sdBox(q, vec3(s * 0.35, s * 0.55, s * 0.55), 0.03);         // bevelled bar
  if (i == 2) return sdTorus(q.xzy, vec2(s * 0.85, s * 0.2));                    // ring
  if (i == 3) return sdBoxFrame(q, vec3(s * 0.62), s * 0.07);                    // cube frame
  if (i == 4) return length(q) - s * 0.5;                                       // pill
  return sdGem(q, s * 0.6);                                                      // gem
}

// Main form with the A → B morph after an impact.
float mainForm(vec3 p, float s, float len, float tw){
  if (uFormMix > 0.999) return form(p, uFormB, s, len, tw);
  if (uFormMix < 0.001) return form(p, uFormA, s, len, tw);
  return mix(form(p, uFormA, s, len, tw), form(p, uFormB, s, len, tw), uFormMix);
}

// Where shard i sits (before scaling by split * SPREAD), per formation.
vec3 shardPos(float i, float t){
  int f = int(uFormation + 0.5);
  float n = float(SHARDS);
  if (f == 1) {                                     // orbit: tilted ellipse, circling
    float a = i / n * 6.2831 + t * 0.22;
    return vec3(cos(a) * 1.3, sin(a) * 0.28, sin(a) * 0.9);
  }
  if (f == 2) {                                     // row across the screen, gently bobbing
    return vec3((i - (n - 1.0) * 0.5) * 0.78, sin(t * 0.6 + i * 1.7) * 0.12, cos(i * 2.1) * 0.25);
  }
  if (f == 3) {                                     // vertical helix
    float a = i * 1.25 + t * 0.35;
    return vec3(cos(a) * 0.75, (i - (n - 1.0) * 0.5) * 0.42, sin(a) * 0.75);
  }
  if (f == 4) {                                     // cluster: tight bipyramid, one pushed out
    float a = i / n * 6.2831;
    float far = step(n - 1.5, i);
    return vec3(cos(a) * 0.5 + far * 0.9, (hash1(i + 3.0) - 0.5) * 0.6, sin(a) * 0.5);
  }
  float a = i * 2.39996 + 0.7 + t * 0.06;           // scatter: golden-angle fan
  float y = (hash1(i + 3.0) * 2.0 - 1.0) * 0.75;
  float r = sqrt(1.0 - y * y);
  return vec3(cos(a) * r * 1.35, y, sin(a) * r * 0.8);
}

float sdf(vec3 p){
  float v = uVelocity * uIntensity;
  p.y /= 1.0 + abs(v) * 0.35;   // velocity smear

  float t = uTime;
  // Turn toward the cursor, then the slow tumble.
  p.xz *= rot(-uMouse.x * 0.6);
  p.yz *= rot(uMouse.y * 0.45);
  p.xy *= rot(uRotation + t * 0.045);
  p.xz *= rot(uRotation * 0.55 + t * 0.07);
  p.yz *= rot(t * 0.05);

  float tw = uTwist + v * 0.9;
  float d;

  if (uSplit < 0.002) {
    d = mainForm(p, uScale, uLength, tw);
  } else {
    d = 1e3;
    float k = 0.6 * uSplit * (1.0 - uSplit);          // fusing bridges only mid-split
    float own = smoothstep(0.2, 0.6, uSplit);          // shards take their own shapes
    for (int i = 0; i < SHARDS; i++){
      float fi = float(i);
      float h = hash1(fi + 7.0);
      vec3 sp = p - shardPos(fi, t) * uSplit * SPREAD;
      float sc = uScale * mix(1.0, 0.42 + 0.22 * h, uSplit);
      float len = uLength * mix(1.0, 0.2 + 0.6 * hash1(fi + 11.0), uSplit);
      float bound = length(sp) - (sc * 1.4 + len);
      if (bound > d + k) continue;
      sp.xy *= rot(uSplit * (fi * 1.7 + 0.6 + t * 0.3 * (h - 0.5)));
      sp.xz *= rot(uSplit * (fi * 2.3 + 1.1 + t * 0.2));
      float twi = tw * (1.0 - 0.5 * uSplit);
      float di;
      if (own < 0.001) di = mainForm(sp, sc, len, twi);
      else {
        float myForm = mod(uFormB + fi + 1.0, 6.0);
        float df = form(sp, myForm, sc, len, twi);
        di = own > 0.999 ? df : mix(mainForm(sp, sc, len, twi), df, own);
      }
      d = smin(d, di, k);
    }
  }

  float rip = uMorph * 0.06 + abs(v) * 0.15;
  if (rip > 0.001) d += snoise(p * 2.6 + vec3(0.0, 0.0, t * 0.6)) * rip;
  return d * 0.5;
}

vec3 calcNormal(vec3 p){
  const vec2 k = vec2(1.0, -1.0);
  const float e = 0.0015;
  return normalize(
    k.xyy * sdf(p + k.xyy * e) +
    k.yyx * sdf(p + k.yyx * e) +
    k.yxy * sdf(p + k.yxy * e) +
    k.xxx * sdf(p + k.xxx * e));
}

void main(){
  vec2 uv = vUv + uShake;
  float v = uVelocity * uIntensity;
  uv.x += sin(uv.y * 7.0 + uTime * 1.6) * v * 0.012;

  float aspect = uResolution.x / uResolution.y;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * 2.0;
  vec2 q = (p - uOffset) * rot(uCamRoll);

  // ---- Orbiting camera ------------------------------------------------------
  vec3 ro = vec3(0.0, 0.0, 3.4);
  vec3 rd = normalize(vec3(q, -1.8 * uCamZoom));
  mat2 ry = rot(uCamYaw);   ro.xz = ry * ro.xz; rd.xz = ry * rd.xz;
  mat2 rp = rot(uCamPitch); ro.yz = rp * ro.yz; rd.yz = rp * rd.yz;

  // ---- World-space background ----------------------------------------------
  float haze = snoise(rd * 1.4 + vec3(0.0, 0.0, uTime * 0.04)) * 0.5 + 0.5;
  vec3 col = uColorBg;
  col += uAccent * 0.03 * haze * uAccentMix;
  col += uColorBody * 0.35 * pow(max(dot(rd, normalize(-ro)), 0.0), 8.0);

  vec3 dd = rd * 24.0;
  vec3 cell = floor(dd);
  vec3 jit = vec3(hash3(cell + 1.0), hash3(cell + 2.0), hash3(cell + 3.0)) - 0.5;
  float dust = smoothstep(0.11, 0.0, length(fract(dd) - 0.5 - jit * 0.6)) * step(0.84, hash3(cell));
  col += mix(vec3(0.8, 0.8, 0.9), uAccent, 0.35) * dust * (0.2 + abs(v) * 0.4);

  // ---- Ray-march inside a bounding sphere ----------------------------------
  float accent = uAccentMix + uImpact * 1.5;
  float R = uScale * 1.4 + uLength + 0.35 + uSplit * SPREAD * 1.6 + abs(v) * 0.4;
  float b = dot(ro, rd);
  float c = dot(ro, ro) - R * R;
  float h = b * b - c;

  if (h > 0.0) {
    float sh = sqrt(h);
    float t = max(-b - sh, 0.0);
    float tMax = -b + sh;
    bool hit = false;
    float minD = 1e3;
    for (int i = 0; i < STEPS; i++) {
      float d = sdf(ro + rd * t);
      minD = min(minD, d);
      if (d < 0.001) { hit = true; break; }
      t += d;
      if (t > tMax) break;
    }

    if (hit) {
      vec3 pos = ro + rd * t;
      vec3 n = calcNormal(pos);
      vec3 l = normalize(vec3(-0.5, 0.8, 0.6));
      float diff = max(dot(n, l), 0.0);
      float fres = pow(1.0 - max(dot(n, -rd), 0.0), 2.5);
      vec3 refl = reflect(rd, n);
      float envMix = smoothstep(-0.4, 0.8, refl.y * 0.8 + refl.x * 0.45);
      vec3 env = mix(uColorBody * 0.5, uAccent * (0.35 + 0.65 * accent), envMix);
      float softbox = smoothstep(0.86, 0.97, dot(refl, normalize(vec3(-0.35, 0.75, 0.55))));
      float spec = pow(max(dot(refl, l), 0.0), 60.0);

      vec3 body = uColorBody * (0.28 + 0.6 * diff);
      body += env * (0.18 + 0.55 * fres);
      body += softbox * 0.35 + spec * 0.25;
      body += uAccent * uImpact * 0.45;
      col = body;
    } else {
      float edge = 1.0 - smoothstep(0.0, 0.018, minD);
      col = mix(col, uColorBody * 0.6 + uAccent * 0.5 * accent, edge * 0.75);
    }
  }

  gl_FragColor = vec4(col, 1.0);
}
