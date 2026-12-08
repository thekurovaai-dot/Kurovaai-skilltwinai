/**
 * GLSL for the About experience. Particles are instanced triangles: each
 * instance carries its position in all six formations and morphs between the
 * two around the current scene, scattering into a drifting field mid-morph.
 * Depth of field, rim light, mouse repulsion and flowing light pulses are all
 * computed per particle here.
 */

const palette = /* glsl */ `
  const vec3 TEAL = vec3(0.176, 0.831, 0.749);
  const vec3 EMERALD = vec3(0.204, 0.827, 0.600);
  const vec3 CYAN = vec3(0.133, 0.827, 0.933);
  const vec3 VIOLET = vec3(0.655, 0.545, 0.980);
  const vec3 WHITE = vec3(0.930, 0.965, 1.000);
  const vec3 MINT = vec3(0.420, 0.969, 0.776);
  const vec3 DEEP_TEAL = vec3(0.016, 0.471, 0.463);

  vec3 pick(float w) {
    if (w < 0.27) return TEAL;
    if (w < 0.45) return EMERALD;
    if (w < 0.70) return CYAN;
    if (w < 0.91) return VIOLET;
    return WHITE;
  }
`;

export const particleVertex = /* glsl */ `
  attribute vec3 bary;
  attribute vec3 aP0;
  attribute vec3 aP1;
  attribute vec3 aP2;
  attribute vec3 aP3;
  attribute vec3 aP4;
  attribute vec3 aP5;
  attribute vec4 aRand;
  attribute vec4 aMeta;
  attribute vec4 aMeta2;

  uniform float uScene;
  uniform float uTime;
  uniform float uMotion;
  uniform float uScatter;
  uniform float uSize;
  uniform float uFocus;
  uniform float uAperture;
  uniform float uRadius;
  uniform float uIntensity;
  uniform vec3 uMouse;
  uniform float uMouseStrength;
  uniform vec3 uTwinCenter;
  uniform float uShade;

  varying vec3 vBary;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSoft;
  varying float vHollow;

  ${palette}

  vec3 rotAxis(vec3 p, vec3 axis, float a) {
    float c = cos(a);
    float s = sin(a);
    return p * c + cross(axis, p) * s + axis * dot(axis, p) * (1.0 - c);
  }

  // A light pulse travelling along a path parameter t in [0, 1].
  float pulse(float t, float speed, float offset) {
    float f = fract(t - uTime * speed * uMotion + offset);
    return smoothstep(0.82, 1.0, f);
  }

  void formation(int k, out vec3 p, out vec3 col, out float glow, out float rimMix) {
    col = pick(aRand.w);
    glow = 0.0;
    rimMix = 1.0;
    float t = uTime * uMotion;
    if (k == 0) {
      // Brain: iridescent bands across the folds, paler inside, vivid at the rim.
      p = aP0;
      float band = 0.5 + 0.5 * sin(p.y * 2.6 + p.x * 1.4 + aRand.w * 2.0);
      col = mix(col, mix(mix(TEAL, CYAN, band), VIOLET, smoothstep(0.45, 1.0, band)), 0.55);
      if (aMeta2.w > 2.5) { col = WHITE * 0.7; glow = -0.25; }
    } else if (k == 1) {
      // Network: neurons glow, synapses carry pulses outward.
      p = aP1;
      if (aMeta.x < 0.0) {
        col = mix(col, WHITE, 0.15);
        glow = 0.08;
      } else {
        col = mix(TEAL, CYAN, aMeta.x);
        glow = pulse(aMeta.x, 0.32, aRand.x * 0.15) * 1.8;
      }
    } else if (k == 2) {
      // Engine: gimbal rings precess around different axes.
      p = aP2;
      float g = aMeta.y;
      if (g < 0.5) { col = mix(WHITE, TEAL, 0.45); glow = 0.12; rimMix = 0.4; }
      else if (g < 1.5) { p = rotAxis(p, vec3(0.0, 1.0, 0.0), t * 0.42); col = mix(TEAL, EMERALD, aRand.w); }
      else if (g < 2.5) { p = rotAxis(p, normalize(vec3(1.0, 0.25, 0.0)), -t * 0.33); col = mix(CYAN, WHITE, aRand.w * 0.4); }
      else if (g < 3.5) { p = rotAxis(p, normalize(vec3(0.3, 0.4, 1.0)), t * 0.27); col = mix(VIOLET, CYAN, aRand.w * 0.5); }
      else if (g < 4.5) { p = rotAxis(p, vec3(0.0, 1.0, 0.0), t * 0.1); col = mix(TEAL, VIOLET, aRand.w); glow = -0.15; }
      else if (g < 5.5) { col = mix(CYAN, WHITE, 0.3); glow = 0.1; }
      else { glow = -0.2; }
    } else if (k == 3) {
      // Systems: each a small world; light flows along the links between them.
      p = aP3;
      if (aMeta.w > 1.5) {
        col = mix(CYAN, TEAL, aMeta.z);
        glow = pulse(aMeta.z, 0.24, aRand.x * 0.05) * 2.0;
      } else if (aMeta.w > 0.5) {
        col = mix(VIOLET, WHITE, 0.25);
      }
    } else if (k == 4) {
      p = aP4;
      float kind = aMeta2.x;
      if (kind < 0.5) {
        // The Kurova mark keeps the logo's teal gradient.
        float g = clamp((p.y + 1.35) / 2.7 * 0.65 + (p.x + 2.75) / 2.7 * 0.35, 0.0, 1.0);
        col = mix(DEEP_TEAL * 1.8, MINT, g);
        glow = 0.15;
        rimMix = 0.25;
      } else if (kind < 1.5) {
        col = WHITE * 0.95;
        rimMix = 0.25;
      } else if (kind < 3.5) {
        p = uTwinCenter + rotAxis(p - uTwinCenter, normalize(vec3(0.15, 1.0, 0.2)), t * 0.55);
        col = kind < 2.5 ? VIOLET : CYAN;
        glow = 0.2;
      } else if (kind < 4.5) {
        col = mix(TEAL, CYAN, aMeta2.y);
        glow = pulse(aMeta2.y, 0.3, 0.0) * 2.2;
      } else {
        col = mix(VIOLET, WHITE, 0.35);
        glow = -0.3;
      }
    } else {
      // Team: three interlocked rings, one hue each.
      p = rotAxis(aP5, normalize(vec3(0.25, 1.0, 0.18)), t * 0.09);
      float r = aMeta2.z;
      col = r < -0.5 ? WHITE : (r < 0.5 ? TEAL : (r < 1.5 ? VIOLET : CYAN));
      glow = r < -0.5 ? -0.3 : 0.05;
    }
  }

  void main() {
    float s = clamp(uScene, 0.0, 5.0);
    float i0 = min(floor(s), 4.0);
    float t = s - i0;
    float d = aRand.x * 0.34;
    float tp = clamp((t - 0.14 - d) / 0.48, 0.0, 1.0);
    tp = tp * tp * (3.0 - 2.0 * tp);

    vec3 pA; vec3 cA; float gA; float rA;
    vec3 pB; vec3 cB; float gB; float rB;
    formation(int(i0), pA, cA, gA, rA);
    formation(int(i0) + 1, pB, cB, gB, rB);
    vec3 p = mix(pA, pB, tp);
    vec3 col = mix(cA, cB, tp);
    float glow = mix(gA, gB, tp);
    float rimMix = mix(rA, rB, tp);

    // Mid-morph the shape dissolves into a drifting field, then re-forms.
    float sc = sin(tp * 3.14159) * uScatter;
    vec3 dir = normalize(vec3(fract(aRand.x * 91.31) - 0.5, fract(aRand.y * 57.17 + aRand.z) - 0.5, fract(aRand.z * 33.71) - 0.5) + 1e-4);
    p += dir * sc * (0.7 + 2.4 * fract(aRand.w * 13.13));
    p += vec3(sin(uTime * 0.37 + aRand.x * 31.0), cos(uTime * 0.29 + aRand.y * 17.0), sin(uTime * 0.23 + aRand.z * 11.0)) * 0.22 * sc;

    // Breathing.
    p += normalize(p + 1e-4) * sin(uTime * 1.1 + aRand.x * 40.0) * 0.012 * uMotion;

    // The pointer pushes particles aside and lights them up.
    vec3 toP = p - uMouse;
    float md = length(toP);
    float push = (1.0 - smoothstep(0.0, 0.95, md)) * uMouseStrength;
    p += normalize(toP + 1e-4) * push * 0.42;
    glow += push * 1.1;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);

    // Rim light: vivid colour at the silhouette, paler toward the core.
    vec4 cv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float r = length(mv.xy - cv.xy) / uRadius;
    float rim = smoothstep(0.3, 1.05, r);
    float rimAmt = mix(1.0, rim, rimMix);
    col = mix(mix(col, WHITE, 0.28), col, 0.3 + 0.7 * rimAmt);
    float bright = mix(0.42, 1.0, rimAmt) + glow;

    // Volume: a key light from the upper left and depth relative to the
    // structure's centre, so the near side reads brighter than the far side.
    vec3 n = normalize((modelViewMatrix * vec4(p, 0.0)).xyz + 1e-4);
    float lambert = max(dot(n, normalize(vec3(-0.55, 0.6, 0.6))), 0.0);
    float near = clamp((mv.z - cv.z) / uRadius * 0.5 + 0.5, 0.0, 1.0);
    float lit = (0.38 + 0.8 * lambert) * mix(0.5, 1.22, near);
    bright *= mix(1.0, lit, uShade);
    col = mix(col, mix(col * vec3(0.78, 0.86, 1.08), mix(col, WHITE, 0.18), near), uShade * 0.7);

    // Depth of field: out-of-focus particles grow, soften and dim.
    float depth = -mv.z;
    float coc = clamp(abs(depth - uFocus) * uAperture, 0.0, 1.0);
    float size = uSize * (0.55 + aRand.y * 2.1) * (1.0 + coc * 2.8) * (1.0 + max(glow, 0.0) * 0.35) * mix(1.0, 0.82 + 0.3 * near, uShade);

    float ang = aRand.z * 6.2831 + uTime * (aRand.z - 0.5) * 1.3 * uMotion;
    vec2 corner = mat2(cos(ang), sin(ang), -sin(ang), cos(ang)) * position.xy;
    mv.xy += corner * size;
    gl_Position = projectionMatrix * mv;

    vBary = bary;
    vColor = col * max(bright, 0.05);
    vSoft = coc;
    vHollow = step(0.4, fract(aRand.z * 7.31));
    float fade = smoothstep(28.0, 7.0, depth) * smoothstep(0.3, 1.4, depth);
    vAlpha = uIntensity * fade * mix(1.0, 0.18, coc);
  }
`;

export const particleFragment = /* glsl */ `
  varying vec3 vBary;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSoft;
  varying float vHollow;

  void main() {
    // Distance to the nearest triangle edge: 0 on an edge, 1/3 at the centre.
    float e = min(vBary.x, min(vBary.y, vBary.z));
    float soft = 0.012 + vSoft * 0.3;
    float fill = smoothstep(0.0, soft, e);
    float outline = (1.0 - smoothstep(0.065, 0.065 + soft + 0.025, e)) * smoothstep(0.0, soft * 0.6 + 0.004, e);
    float a = mix(fill * 0.6, outline, vHollow * (1.0 - vSoft));
    a *= vAlpha;
    if (a < 0.003) discard;
    gl_FragColor = vec4(vColor, a);
  }
`;

export const lineVertex = /* glsl */ `
  uniform float uTime;
  uniform float uSpread;
  varying float vDepth;
  varying float vSeed;
  void main() {
    vec3 p = position;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vDepth = -mv.z;
    vSeed = fract(sin(dot(position.xy, vec2(12.9898, 78.233))) * 43758.5453);
    gl_Position = projectionMatrix * mv;
  }
`;

export const lineFragment = /* glsl */ `
  uniform float uOpacity;
  uniform vec3 uColor;
  uniform float uTime;
  varying float vDepth;
  varying float vSeed;
  void main() {
    float flicker = 0.75 + 0.25 * sin(uTime * 2.0 + vSeed * 40.0);
    float fade = smoothstep(22.0, 6.0, vDepth);
    gl_FragColor = vec4(uColor, uOpacity * flicker * fade);
  }
`;

export const dustVertex = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform float uPixelRatio;
  varying float vTwinkle;
  void main() {
    vec3 p = position;
    p.y += sin(uTime * 0.05 + aSeed * 30.0) * 0.3;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = (1.0 + aSeed * 2.2) * uPixelRatio * (12.0 / -mv.z);
    vTwinkle = 0.45 + 0.55 * sin(uTime * (0.4 + aSeed) + aSeed * 50.0);
    gl_Position = projectionMatrix * mv;
  }
`;

export const dustFragment = /* glsl */ `
  uniform float uOpacity;
  varying float vTwinkle;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float a = smoothstep(0.5, 0.0, length(c));
    gl_FragColor = vec4(vec3(0.75, 0.9, 1.0), a * vTwinkle * uOpacity);
  }
`;

/**
 * Full-screen backdrop behind the 3D scene. Two soft light pools (one behind
 * the structure, one across from it) and slow nebula wisps, in colours that
 * change with each scene.
 */
export const backdropVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const backdropFragment = /* glsl */ `
  uniform vec3 uBase;
  uniform vec3 uGlowA;
  uniform vec3 uGlowB;
  uniform vec2 uCenter;
  uniform float uAspect;
  uniform float uTime;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; }
    return v;
  }

  void main() {
    vec2 q = vec2((vUv.x - 0.5) * uAspect, vUv.y - 0.5);
    vec2 c = vec2((uCenter.x - 0.5) * uAspect, uCenter.y - 0.5);
    vec2 o = vec2(-c.x * 0.9, -0.32);

    float a = exp(-pow(length(q - c) / 0.55, 2.0));
    float b = exp(-pow(length(q - o) / 0.75, 2.0));
    float wisp = fbm(q * 2.2 + vec2(uTime * 0.012, -uTime * 0.008));
    float w = smoothstep(0.45, 0.95, wisp);

    vec3 col = uBase;
    col += uGlowA * a * (0.55 + 0.45 * w);
    col += uGlowB * b * (0.35 + 0.5 * w);
    col += mix(uGlowA, uGlowB, vUv.x) * w * 0.05;
    // Fine grain keeps the gradients from banding.
    col += (hash(vUv * 913.0 + uTime) - 0.5) * 0.012;
    gl_FragColor = vec4(col, 1.0);
  }
`;
