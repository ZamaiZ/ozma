/** Os programas da placa gráfica: o corpo iluminado e o desenho dos números, para saber o que foi tocado. */

export const VS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aData; layout(location=3) in vec2 aAo;
uniform mat4 uView, uProj; uniform float uDeep;
flat out int vId; flat out int vKind; flat out int vPiece; out vec3 vN, vP; out float vT, vAo;
void main() {
  gl_Position = uProj * uView * vec4(aPos, 1.);
  vN = mat3(uView) * aNor; vP = aPos;
  vId = int(aData.x + .5); vT = aData.y / 255.;
  int w = int(aData.w + .5); vKind = w & 15; vPiece = int(aData.z + .5) + (w >> 4) * 256;
  vAo = mix(aAo.x, aAo.y, uDeep);
}`

/** `uTone[n]`: o tom do músculo `n` (destaque ou nível), com 1 no alfa quando vale. */
export const FS = `#version 300 es
precision highp float;
precision highp sampler2D;
flat in int vId; flat in int vKind; flat in int vPiece; in vec3 vN, vP; in float vT, vAo;
uniform vec4 uTone[43]; uniform float uFiber;
uniform sampler2D uPiece; uniform vec3 uMuscle, uTendon, uBone;
out vec4 o;
// estrias na direção das fibras de cada músculo; somem de longe para não cintilar
float fibers(float px) {
  vec4 a = texelFetch(uPiece, ivec2(0, vPiece), 0), b = texelFetch(uPiece, ivec2(1, vPiece), 0), c = texelFetch(uPiece, ivec2(2, vPiece), 0);
  int type = int(a.w + .5);
  if (type == 0) return 0.;
  vec3 q = vP - a.xyz;
  float u, along, width = .5, seed = c.w;
  if (type == 1) { u = dot(q, b.xyz) / b.w; along = dot(q, c.xyz); width = b.w; }
  else if (type == 2) { u = atan(dot(q, c.xyz), dot(q, b.xyz)) / 6.2831853 * b.w; along = vP.y; }
  else if (type == 3) { u = atan(dot(q, c.xyz), dot(q, b.xyz)) * b.w; along = length(q); }
  else { u = length(q.xy * vec2(1., b.x)) / b.w; along = atan(q.y, q.x) * 2.; width = b.w; }
  u += .14 * sin(along * 1.3 + seed);
  float f = .5 * sin(6.2831853 * u + seed) + .3 * sin(12.5663706 * u + seed * 3. + along * .7) + .25 * sin(18.8495559 * u + seed * 7. - along * 1.9);
  return f * (1. - smoothstep(.3, .85, px / width));
}
void main() {
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  vec3 key = normalize(vec3(-.45, .55, .7)), fill = normalize(vec3(.7, .1, .45));
  float k = max(dot(n, key), 0.), f = max(dot(n, fill), 0.);
  float ao = mix(.4, 1.04, smoothstep(0., .8, vAo));
  float t = smoothstep(.3, .7, vT);
  vec3 base = vKind == 1 ? uBone : vKind == 2 ? mix(uMuscle, uTendon, .35) : vKind == 3 ? uMuscle * .5 : mix(uMuscle, uTendon, t);
  if (vKind == 0 && vId > 0 && uTone[vId].a > .5) base = mix(uTone[vId].rgb, mix(uTone[vId].rgb, uTendon, .65), t);
  float px = length(fwidth(vP));
  if (vKind == 0) base *= 1. + uFiber * fibers(px) * (1. - .55 * t);
  float rim = pow(1. - clamp(n.z, 0., 1.), 2.5);
  vec3 c = base * (.42 + .55 * k + .17 * f) * ao;
  c += pow(max(reflect(-key, n).z, 0.), 28.) * .07 + rim * .05;
  o = vec4(c, 1.);
}`

/** Vermelho = número do músculo, azul = tipo. */
export const ID_FS = `#version 300 es
precision highp float;
flat in int vId; flat in int vKind; in float vT;
out vec4 o;
void main() { o = vec4(float(vId) / 255., vT, float(vKind) / 255., 1.); }`
