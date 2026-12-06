/**
 * GLSL for the Kurova intelligence core. All geometry is procedural; no
 * external models or textures are loaded.
 */

// 3D simplex noise — Ian McEwan, Ashima Arts (MIT License)
export const simplexNoise = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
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
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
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
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
`;

export const coreVertex = /* glsl */ `
uniform float uTime;
uniform float uAmplitude;
varying vec3 vNormal;
varying vec3 vViewDir;
varying float vNoise;
varying vec3 vPos;
${simplexNoise}
void main() {
  float n = snoise(normal * 1.25 + vec3(uTime * 0.12));
  float n2 = snoise(normal * 3.2 - vec3(uTime * 0.18)) * 0.25;
  float displacement = (n + n2) * uAmplitude;
  vNoise = n + n2;
  vPos = normal;
  vec3 displaced = position + normal * displacement;
  vec4 mv = modelViewMatrix * vec4(displaced, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vViewDir = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;

export const coreFragment = /* glsl */ `
uniform vec3 uEmber;
uniform vec3 uLumen;
uniform float uIntensity;
uniform float uTime;
varying vec3 vNormal;
varying vec3 vViewDir;
varying float vNoise;
varying vec3 vPos;
void main() {
  float facing = max(dot(vNormal, vViewDir), 0.0);
  float fresnel = pow(1.0 - facing, 3.4);

  // Contour lines of the noise field read as a living topography of thought
  float field = vNoise * 5.0 + uTime * 0.12;
  float contour = abs(fract(field) - 0.5);
  float lines = 1.0 - smoothstep(0.015, 0.07, contour);
  float bright = smoothstep(-0.3, 0.9, vNoise);

  vec3 deep = vec3(0.006, 0.005, 0.014);
  vec3 color = deep;
  color += uEmber * lines * (0.55 + bright * 0.9);
  color += uLumen * fresnel * 1.2;
  color += uEmber * pow(facing, 6.0) * 0.18 * bright;

  float pulse = 0.9 + 0.1 * sin(uTime * 1.1);
  gl_FragColor = vec4(color * uIntensity * pulse, 1.0);
  #include <colorspace_fragment>
}
`;

export const haloVertex = /* glsl */ `
varying vec3 vNormal;
varying vec3 vViewDir;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vViewDir = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;

export const haloFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uIntensity;
varying vec3 vNormal;
varying vec3 vViewDir;
void main() {
  float rim = pow(1.0 - abs(dot(vNormal, vViewDir)), 3.0);
  gl_FragColor = vec4(uColor, rim * 0.35 * uIntensity);
  #include <colorspace_fragment>
}
`;

export const particleVertex = /* glsl */ `
uniform float uTime;
uniform float uSpread;
uniform float uVelocity;
uniform float uPixelRatio;
uniform float uSize;
attribute float aRandom;
attribute float aScale;
varying float vRandom;
varying float vAlpha;
void main() {
  vec3 p = position;
  float angle = uTime * (0.02 + aRandom * 0.05) + uVelocity * 0.6 * aRandom;
  float s = sin(angle);
  float c = cos(angle);
  p.xz = mat2(c, -s, s, c) * p.xz;
  p *= 1.0 + uSpread * (0.35 + aRandom * 0.5);
  p.y += sin(uTime * 0.3 + aRandom * 6.2831) * 0.08;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * aScale * uPixelRatio * (1.0 / max(-mv.z, 0.1));
  vRandom = aRandom;
  vAlpha = 0.35 + 0.65 * smoothstep(14.0, 2.0, -mv.z);
}
`;

export const particleFragment = /* glsl */ `
uniform vec3 uEmber;
uniform vec3 uLumen;
varying float vRandom;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  vec3 color = mix(uLumen, uEmber, step(0.72, vRandom));
  gl_FragColor = vec4(color, a * vAlpha * 0.8);
  #include <colorspace_fragment>
}
`;

export const synapseVertex = /* glsl */ `
attribute float aProgress;
attribute float aOffset;
varying float vProgress;
varying float vOffset;
void main() {
  vProgress = aProgress;
  vOffset = aOffset;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const synapseFragment = /* glsl */ `
uniform float uTime;
uniform vec3 uColor;
uniform vec3 uPulse;
uniform float uIntensity;
varying float vProgress;
varying float vOffset;
void main() {
  float head = fract(uTime * 0.25 + vOffset);
  float pulse = exp(-pow((vProgress - head) * 9.0, 2.0));
  vec3 color = mix(uColor, uPulse, pulse);
  float alpha = (0.14 + pulse * 0.85) * uIntensity;
  gl_FragColor = vec4(color, alpha);
  #include <colorspace_fragment>
}
`;
