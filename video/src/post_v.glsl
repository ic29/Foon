// =============================================================================
// Pass 2: full-screen post-processing over the rendered scene.
//
// IMPACT EFFECTS (uImpactType, a different one per impact):
//   0 shockwave   ring expands from the impact point and refracts the image
//   1 tear        horizontal bands slide sideways (VHS / CRT glitch)
//   2 mosaic      the frame snaps to a coarse LED-pixel grid, then resolves
//   3 zoom blur   radial blur rushing toward the impact point
// CURSOR TRAIL (uTrail): the pointer leaves ripples that bend the image, glow
//   in the mood colour and turn the area right under it into LED pixels.
// ALWAYS: chromatic aberration + lens warp with scroll speed, CRT scanlines.
// =============================================================================
precision highp float;

varying vec2 vUv;
uniform sampler2D tScene;
uniform sampler2D tText;
uniform float uFade;
uniform float uFlash;
vec3 samp(vec2 q){ vec3 s = texture2D(tScene, q).rgb; vec4 t = texture2D(tText, q); return s * (1.0 - t.a) + t.rgb; }
uniform vec2  uRes;         // drawing-buffer size in px
uniform float uAspect;      // width / height
uniform float uTime;
uniform float uVelocity;    // -1..1 (already scaled by intensity in JS)
uniform float uImpact;      // 1 -> 0 after an impact
uniform float uImpactType;  // 0..3, see above
uniform vec2  uShock;       // impact centre in UV
uniform vec3  uAccent;      // current mood tint
uniform float uCursorFx;    // 0 disables the cursor trail (touch / reduced motion)

#define TRAIL 12
uniform vec3 uTrail[TRAIL]; // xy = UV of a trail point, z = age 0 (new) .. 1 (gone)

float hash(float n){ return fract(sin(n * 91.3458) * 47453.5453); }

void main(){
  vec2 uv = vUv;
  int type = int(uImpactType + 0.5);
  float I = uImpact;

  // ---- Cursor trail: ripples + LED pixel zone -------------------------------
  vec2 trailOff = vec2(0.0);
  float glow = 0.0;
  float led = 0.0;
  if (uCursorFx > 0.5) {
    for (int i = 0; i < TRAIL; i++) {
      vec3 tp = uTrail[i];
      if (tp.z >= 1.0) continue;
      vec2 dv = uv - tp.xy;
      dv.x *= uAspect;
      float d = length(dv);
      float life = 1.0 - tp.z;
      float radius = 0.015 + tp.z * 0.14;                       // ring grows as it ages
      float ring = exp(-pow((d - radius) * 38.0, 2.0)) * life;
      trailOff += (dv / max(d, 1e-4)) / vec2(uAspect, 1.0) * ring * 0.01;
      glow += ring * 0.5;
      led = max(led, smoothstep(0.07 * life + 0.01, 0.0, d) * life);
    }
  }
  uv -= trailOff;

  // ---- Impact distortions (per type) ----------------------------------------
  vec2 dir = uv - uShock;
  dir.x *= uAspect;
  float dist = length(dir);
  float ring = 0.0;

  if (type == 0) {                                       // shockwave
    float radius = (1.0 - I) * 1.7;
    ring = exp(-pow((dist - radius) * 9.0, 2.0)) * I;
    uv -= (dir / max(dist, 1e-4)) / vec2(uAspect, 1.0) * ring * 0.045;
  } else if (type == 1) {                                // tear
    float band = floor(uv.y * 26.0);
    float seed = floor(uTime * 24.0);
    float on = step(0.55, hash(band + seed * 1.7));
    uv.x += (hash(band * 3.1 + seed) - 0.5) * 0.16 * on * pow(I, 1.3);
  }

  // Scroll-speed glitch: rare thin tears while scrolling fast.
  float vb = floor(uv.y * 60.0);
  uv.x += (hash(vb + floor(uTime * 30.0)) - 0.5) * 0.02 * step(0.94, hash(vb * 7.0 + floor(uTime * 12.0))) * smoothstep(0.35, 1.0, abs(uVelocity));

  // Lens: barrel punch on impact, slight pincushion with speed.
  vec2 cc = uv - 0.5;
  float r2 = dot(cc, cc);
  uv = 0.5 + cc * (1.0 - I * 0.2 * r2 + abs(uVelocity) * 0.05 * r2);

  // ---- Mosaic (impact type 2, and the cursor's LED zone) --------------------
  float mosaicImpact = type == 2 ? smoothstep(0.0, 0.6, I) : 0.0;
  float cells = mix(uRes.y / 1.5, 34.0, mosaicImpact);           // fewer cells = bigger pixels
  float useCells = max(mosaicImpact, step(0.25, led));
  if (useCells > 0.0) {
    float c = led > 0.25 && mosaicImpact < 0.01 ? 110.0 : cells;
    vec2 grid = vec2(c * uAspect, c);
    uv = mix(uv, (floor(uv * grid) + 0.5) / grid, useCells);
  }

  // ---- Sample with chromatic aberration (or zoom blur) -----------------------
  float ca = abs(uVelocity) * 0.006 + I * 0.02 + ring * 0.02 + led * 0.004;
  vec2 off = (uv - 0.5) * ca;
  vec3 col;
  if (type == 3 && I > 0.01) {                            // zoom blur toward the shock
    vec2 toC = (uShock - uv) * I * 0.18;
    col = vec3(0.0);
    for (int s = 0; s < 8; s++) {
      vec2 suv = uv + toC * (float(s) / 7.0);
      col.r += samp(suv + off).r;
      col.g += samp(suv).g;
      col.b += samp(suv - off).b;
    }
    col /= 8.0;
  } else {
    col.r = samp(uv + off).r;
    col.g = samp(uv).g;
    col.b = samp(uv - off).b;
  }

  // LED dot mask inside mosaic areas (round "pixels" with dark gaps).
  if (useCells > 0.0) {
    float c = led > 0.25 && mosaicImpact < 0.01 ? 110.0 : cells;
    vec2 f = fract(vUv * vec2(c * uAspect, c)) - 0.5;
    float dotMask = smoothstep(0.5, 0.28, length(f));
    col *= mix(1.0, 0.45 + 1.0 * dotMask, useCells);
    col += uAccent * led * 0.3 * dotMask;
  }

  // ---- Light ---------------------------------------------------------------
  col += uAccent * (ring * 0.35 + glow * 0.22);
  col += vec3(pow(I, 8.0) * (type == 1 ? 0.12 : 0.26));

  // CRT scanlines (subtle) + a touch stronger during impacts
  float scan = 0.5 + 0.5 * sin(vUv.y * uRes.y * 1.2);
  col *= 1.0 - (0.035 + I * 0.08) * scan;

  // film grain + vignette + flash + fade (video only)
  vec2 vc = vUv - 0.5; vc.x *= uAspect * 0.75;
  col *= 1.0 - dot(vc, vc) * 0.55;
  col += (fract(sin(dot(vUv * uRes + floor(uTime * 30.0) * 17.13, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.045;
  col = mix(col, vec3(1.0), uFlash);
  gl_FragColor = vec4(col * uFade, 1.0);
}
