// Todos los sombreadores (WGSL): recorte en la grafica, sombras, superficie PBR, cielo y revelado.
const COMUN = /* wgsl */`
struct Cuadro {
  vp: mat4x4f, ivp: mat4x4f, sombra0: mat4x4f, sombra1: mat4x4f,
  ojo: vec4f, sol: vec4f, luzSol: vec4f, datos: vec4f, // datos: radio cascada 0, exposicion, tiempo, mips del cielo
  sh: array<vec4f, 9>,
};
struct Instancia { pos: vec3f, escala: f32, cs: vec2f, varia: f32, nada: f32 };
`;

const VERTICE = /* wgsl */`
@group(2) @binding(0) var<storage, read> instancias: array<Instancia>;
@group(2) @binding(1) var<storage, read> visibles: array<u32>;
struct Material { tinte: vec4f, p: vec4f, q: vec4f }; // p: escala uv, rugosidad, metal, recorte; q: translucido, cristal, viento, sin textura
@group(1) @binding(0) var<uniform> mat: Material;
@group(1) @binding(1) var tColor: texture_2d<f32>;
@group(1) @binding(2) var tNormal: texture_2d<f32>;
@group(1) @binding(3) var tArm: texture_2d<f32>;
@group(1) @binding(4) var muestra: sampler;
struct Pasa { @builtin(position) clip: vec4f, @location(0) mundo: vec3f, @location(1) normal: vec3f, @location(2) uv: vec2f, @location(3) varia: f32 };
fn coloca(ii: u32, p: vec3f, n: vec3f, tiempo: f32) -> Pasa {
  let o = instancias[visibles[ii]];
  let r = mat2x2f(o.cs.x, -o.cs.y, o.cs.y, o.cs.x); // x' = cs.x x + cs.y z, z' = -cs.y x + cs.x z
  var l = p * o.escala;
  let xz = r * l.xz;
  var w = vec3f(xz.x, l.y, xz.y) + o.pos;
  // el viento mueve mas cuanto mas arriba
  if (mat.q.z > 0.0) {
    let f = sin(tiempo * 1.7 + o.varia * 6.28 + w.x * 0.9) + 0.5 * sin(tiempo * 3.9 + w.z * 2.3 + w.y);
    w += vec3f(0.6, 0.0, 0.35) * f * mat.q.z * clamp(l.y * 0.35, 0.0, 1.0) * 0.035;
  }
  let nxz = r * n.xz;
  var s: Pasa;
  s.mundo = w; s.normal = vec3f(nxz.x, n.y, nxz.y); s.varia = o.varia;
  return s;
}
`;

export const SOMBRA = COMUN + VERTICE + /* wgsl */`
@group(0) @binding(0) var<uniform> luz: mat4x4f;
@vertex fn vs(@builtin(instance_index) ii: u32, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f) -> Pasa {
  var s = coloca(ii, p, n, 0.0);
  s.clip = luz * vec4f(s.mundo, 1.0); s.uv = uv * mat.p.x;
  return s;
}
@fragment fn fs(s: Pasa) {
  if (textureSample(tColor, muestra, s.uv).a * mat.tinte.a < mat.p.w) { discard; }
}
`;

const LUZ = /* wgsl */`
@group(0) @binding(0) var<uniform> c: Cuadro;
@group(0) @binding(1) var mapaSombra: texture_depth_2d_array;
@group(0) @binding(2) var compara: sampler_comparison;
@group(0) @binding(3) var cielo: texture_2d<f32>;
@group(0) @binding(4) var muestraCielo: sampler;

fn latlong(d: vec3f) -> vec2f { return vec2f(atan2(d.z, d.x) * 0.1591549 + 0.5, acos(clamp(d.y, -1.0, 1.0)) * 0.3183099); }
fn irradiancia(n: vec3f) -> vec3f {
  return max(c.sh[0].rgb + c.sh[1].rgb * n.y + c.sh[2].rgb * n.z + c.sh[3].rgb * n.x + c.sh[4].rgb * n.x * n.y + c.sh[5].rgb * n.y * n.z
    + c.sh[6].rgb * (3.0 * n.z * n.z - 1.0) + c.sh[7].rgb * n.x * n.z + c.sh[8].rgb * (n.x * n.x - n.y * n.y), vec3f(0.0));
}
fn enSombra(w: vec3f, n: vec3f) -> f32 {
  let cerca = distance(w.xz, c.ojo.xz + normalize(c.vp[2].xz + vec2f(1e-5)) * 0.0) < c.datos.x * 1.5;
  var i = 0; var q = c.sombra0 * vec4f(w + n * 0.03, 1.0);
  if (!cerca || any(abs(q.xy) > vec2f(0.98))) { i = 1; q = c.sombra1 * vec4f(w + n * 0.12, 1.0); }
  if (any(abs(q.xy) > vec2f(1.0)) || q.z > 1.0) { return 1.0; }
  let uv = q.xy * vec2f(0.5, -0.5) + 0.5; let t = 1.0 / 2048.0;
  var s = 0.0;
  for (var x = -1; x <= 1; x++) { for (var y = -1; y <= 1; y++) {
    s += textureSampleCompareLevel(mapaSombra, compara, uv + vec2f(f32(x), f32(y)) * t * 1.2, i, q.z - 0.0006);
  } }
  return s / 9.0;
}
// normal del mapa sin tangentes guardadas: la base sale de las derivadas de posicion y uv
fn relieve(n: vec3f, w: vec3f, uv: vec2f, m: vec3f) -> vec3f {
  let dp1 = dpdx(w); let dp2 = dpdy(w); let du1 = dpdx(uv); let du2 = dpdy(uv);
  let a = cross(dp2, n); let b = cross(n, dp1);
  let T = a * du1.x + b * du2.x; let B = a * du1.y + b * du2.y;
  let k = inverseSqrt(max(max(dot(T, T), dot(B, B)), 1e-20));
  return normalize(mat3x3f(T * k, -B * k, n) * m);
}
fn ilumina(mundo: vec3f, n: vec3f, geo: vec3f, color: vec3f, rugosidad: f32, ao: f32, metal: f32, translucido: f32, cristal: f32) -> vec3f {
  var rug = rugosidad;
  let v = normalize(c.ojo.xyz - mundo); let l = c.sol.xyz; let h = normalize(v + l);
  let nl = max(dot(n, l), 0.0); let nv = max(dot(n, v), 1e-4); let nh = max(dot(n, h), 0.0); let vh = max(dot(v, h), 0.0);
  var f0 = mix(vec3f(0.04), color, metal);
  if (cristal > 0.5) { rug = 0.06; f0 = vec3f(0.12); }
  let a2 = pow(rug, 4.0);
  let D = a2 / max(3.14159 * pow(nh * nh * (a2 - 1.0) + 1.0, 2.0), 1e-6);
  let k = (rug + 1.0) * (rug + 1.0) / 8.0;
  let G = 0.25 / ((nv * (1.0 - k) + k) * (nl * (1.0 - k) + k));
  let F = f0 + (1.0 - f0) * pow(1.0 - vh, 5.0);
  let sombra = enSombra(mundo, geo);
  var luz = (color * (1.0 - metal) * (1.0 - F) / 3.14159 + D * G * F) * c.luzSol.rgb * nl * sombra;
  // ambiente: difuso del cielo y reflejo segun la rugosidad
  let Fa = f0 + (max(vec3f(1.0 - rug), f0) - f0) * pow(1.0 - nv, 5.0);
  luz += color * (1.0 - metal) * (1.0 - Fa) * irradiancia(n) * ao;
  var rr = reflect(-v, n);
  let espejo = textureSampleLevel(cielo, muestraCielo, latlong(rr), rug * c.datos.w).rgb;
  // bajo el horizonte se refleja la calle, no el cielo
  luz += mix(irradiancia(rr) * 0.35, espejo, smoothstep(-0.15, 0.25, rr.y)) * Fa * mix(ao, 1.0, 0.3);
  if (translucido > 0.0) { luz += color * c.luzSol.rgb * pow(max(dot(-v, l), 0.0), 3.0) * translucido * (0.35 + 0.65 * sombra) * 0.22 + color * c.luzSol.rgb * max(dot(-n, l), 0.0) * translucido * 0.12; }
  // perspectiva aerea
  let d = distance(c.ojo.xyz, mundo);
  let bruma = 1.0 - exp(-max(d - 25.0, 0.0) * 0.0022);
  var haz = normalize(mundo - c.ojo.xyz); haz.y = max(haz.y, 0.02);
  luz = mix(luz, textureSampleLevel(cielo, muestraCielo, latlong(normalize(haz)), 4.0).rgb, bruma);
  return luz;
}
`;

export const SUPERFICIE = COMUN + VERTICE + LUZ + /* wgsl */`
@vertex fn vs(@builtin(instance_index) ii: u32, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f) -> Pasa {
  var s = coloca(ii, p, n, c.datos.z);
  s.clip = c.vp * vec4f(s.mundo, 1.0); s.uv = uv * mat.p.x;
  return s;
}
@fragment fn fs(s: Pasa, @builtin(front_facing) frente: bool) -> @location(0) vec4f {
  var base = textureSample(tColor, muestra, s.uv);
  let texN = textureSample(tNormal, muestra, s.uv).xyz * 2.0 - 1.0;
  let arm = textureSample(tArm, muestra, s.uv).rgb;
  let lod = max(0.0, 0.5 * log2(max(dot(dpdx(s.uv), dpdx(s.uv)), dot(dpdy(s.uv), dpdy(s.uv))) * 1048576.0));
  var alfa = 1.0;
  if (mat.p.w > 0.0) {
    // el recorte conserva la cobertura aunque la textura se vea de lejos
    let a = base.a * (1.0 + lod * 0.22);
    alfa = clamp((a - mat.p.w) / max(fwidth(a), 1e-4) + 0.5, 0.0, 1.0);
    if (alfa <= 0.0) { discard; }
  }
  var n = normalize(s.normal);
  if (!frente) { n = -n; }
  if (mat.q.w < 0.5) { n = relieve(n, s.mundo, s.uv, texN); }
  var color = base.rgb * mat.tinte.rgb * (0.9 + 0.2 * s.varia);
  var rug = clamp(arm.g * mat.p.y, 0.05, 1.0); var ao = arm.r; let metal = clamp(arm.b * mat.p.z, 0.0, 1.0);
  // manchas amplias y suciedad al pie: rompen la repeticion de las texturas
  if (mat.q.x == 0.0) {
    let r = sin(s.mundo.x * 0.37 + sin(s.mundo.z * 0.23) * 2.0) * sin(s.mundo.z * 0.41 + s.mundo.y * 0.53);
    color *= 1.0 + r * 0.09;
    color *= mix(0.72, 1.0, clamp(s.mundo.y * 1.4 + 0.35 + n.y, 0.0, 1.0));
  }
  return vec4f(ilumina(s.mundo, n, normalize(s.normal) * select(-1.0, 1.0, frente), color, rug, ao, metal, mat.q.x, mat.q.y), alfa);
}
`;

export const CIELO = COMUN + /* wgsl */`
@group(0) @binding(0) var<uniform> c: Cuadro;
@group(0) @binding(3) var cielo: texture_2d<f32>;
@group(0) @binding(4) var muestraCielo: sampler;
struct P { @builtin(position) clip: vec4f, @location(0) q: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> P {
  let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0;
  return P(vec4f(q, 1.0, 1.0), q);
}
@fragment fn fs(s: P) -> @location(0) vec4f {
  let p = c.ivp * vec4f(s.q, 1.0, 1.0);
  let d = normalize(p.xyz / p.w - c.ojo.xyz);
  let uv = vec2f(atan2(d.z, d.x) * 0.1591549 + 0.5, acos(clamp(d.y, -1.0, 1.0)) * 0.3183099);
  return vec4f(textureSampleLevel(cielo, muestraCielo, uv, 0.0).rgb, 1.0);
}
`;

// revelado: oclusion de contacto en pantalla y curva filmica
export const REVELADO = COMUN + /* wgsl */`
@group(0) @binding(0) var<uniform> c: Cuadro;
@group(0) @binding(1) var escena: texture_2d<f32>;
@group(0) @binding(2) var fondo: texture_depth_multisampled_2d;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0, 0.0, 1.0);
}
fn punto(px: vec2i, tam: vec2f) -> vec3f {
  let q = clamp(px, vec2i(0), vec2i(tam) - 1);
  let z = textureLoad(fondo, q, 0);
  let n = (vec2f(q) + 0.5) / tam;
  let p = c.ivp * vec4f(n.x * 2.0 - 1.0, 1.0 - n.y * 2.0, z, 1.0);
  return p.xyz / p.w;
}
fn aces(x: vec3f) -> vec3f { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), vec3f(0.0), vec3f(1.0)); }
@fragment fn fs(@builtin(position) f: vec4f) -> @location(0) vec4f {
  let tam = vec2f(textureDimensions(escena));
  let px = vec2i(f.xy);
  var color = textureLoad(escena, px, 0).rgb;
  let p = punto(px, tam);
  let d = distance(p, c.ojo.xyz);
  if (d < 70.0) {
    var ax = punto(px + vec2i(1, 0), tam) - p; let bx = p - punto(px - vec2i(1, 0), tam);
    var ay = punto(px + vec2i(0, 1), tam) - p; let by = p - punto(px - vec2i(0, 1), tam);
    if (length(bx) < length(ax)) { ax = bx; }
    if (length(by) < length(ay)) { ay = by; }
    var n = normalize(cross(ax, ay));
    if (dot(n, c.ojo.xyz - p) < 0.0) { n = -n; }
    let radio = clamp(0.55 * tam.y / d, 4.0, 90.0);
    let giro = fract(52.98 * fract(dot(f.xy, vec2f(0.06711, 0.00584)))) * 6.2832;
    var oc = 0.0;
    for (var i = 0; i < 12; i++) {
      let t = (f32(i) + 0.5) / 12.0; let a = giro + f32(i) * 2.399963;
      let q = punto(px + vec2i(vec2f(cos(a), sin(a)) * radio * sqrt(t)), tam) - p;
      let l = length(q);
      oc += max(dot(n, q) / (l + 1e-4) - 0.08, 0.0) * (1.0 - smoothstep(0.35, 1.1, l));
    }
    color *= 1.0 - clamp(oc / 12.0 * 2.1, 0.0, 0.75) * (1.0 - smoothstep(45.0, 70.0, d));
  }
  var s = aces(color * c.datos.y);
  let u = f.xy / tam - 0.5;
  s *= 1.0 - dot(u, u) * 0.22;
  return vec4f(pow(s, vec3f(1.0 / 2.2)) + (fract(sin(dot(f.xy, vec2f(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0, 1.0);
}
`;

// recorte en la grafica: cada instancia va a la lista de su nivel de detalle y se escriben los argumentos de dibujo
export const RECORTE = /* wgsl */`
struct Instancia { pos: vec3f, escala: f32, cs: vec2f, varia: f32, nada: f32 };
struct Vista { planos: array<vec4f, 6>, ojo: vec4f, dist: vec4f }; // dist: nivel 0, nivel 1, maxima, radio del modelo
struct Tabla { n: u32, a: u32, b: u32, c: u32, nivel: array<vec4u, 8> };
@group(0) @binding(0) var<uniform> v: Vista;
@group(0) @binding(1) var<storage, read> instancias: array<Instancia>;
@group(0) @binding(2) var<storage, read_write> lista0: array<u32>;
@group(0) @binding(3) var<storage, read_write> lista1: array<u32>;
@group(0) @binding(4) var<storage, read_write> lista2: array<u32>;
@group(0) @binding(5) var<storage, read_write> cuenta: array<atomic<u32>, 3>;
@group(0) @binding(6) var<storage, read_write> args: array<u32>;
@group(0) @binding(7) var<uniform> tabla: Tabla;
@compute @workgroup_size(64) fn recorta(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= arrayLength(&instancias)) { return; }
  let o = instancias[i];
  let r = v.dist.w * o.escala;
  let centro = o.pos + vec3f(0.0, r * 0.7, 0.0);
  let d = distance(centro, v.ojo.xyz);
  if (d - r > v.dist.z) { return; }
  for (var k = 0; k < 6; k++) { if (dot(v.planos[k].xyz, centro) + v.planos[k].w < -r * 1.3) { return; } }
  // los objetos grandes conservan el detalle mas lejos
  let dl = d / clamp(r, 0.6, 2.5);
  if (dl < v.dist.x) { lista0[atomicAdd(&cuenta[0], 1u)] = i; }
  else if (dl < v.dist.y) { lista1[atomicAdd(&cuenta[1], 1u)] = i; }
  else { lista2[atomicAdd(&cuenta[2], 1u)] = i; }
}
@compute @workgroup_size(1) fn escribe() {
  for (var k = 0u; k < tabla.n; k++) { args[k * 5u + 1u] = atomicLoad(&cuenta[tabla.nivel[k / 4u][k % 4u]]); }
}
`;

export const MIPS = /* wgsl */`
@group(0) @binding(0) var t: texture_2d<f32>;
@group(0) @binding(1) var m: sampler;
struct P { @builtin(position) clip: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> P {
  let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return P(vec4f(q * 2.0 - 1.0, 0.0, 1.0), vec2f(q.x, 1.0 - q.y));
}
@fragment fn fs(s: P) -> @location(0) vec4f { return textureSample(t, m, s.uv); }
`;

// ---- impostores octaedricos: 8x8 fotos repartidas por la media esfera; de lejos, dos triangulos por arbol
export const FOTO = COMUN + /* wgsl */`
struct Material { tinte: vec4f, p: vec4f, q: vec4f };
@group(1) @binding(0) var<uniform> mat: Material;
@group(1) @binding(1) var tColor: texture_2d<f32>;
@group(1) @binding(4) var muestra: sampler;
@group(0) @binding(0) var<uniform> vista: mat4x4f;
struct P { @builtin(position) clip: vec4f, @location(0) n: vec3f, @location(1) uv: vec2f, @location(2) y: f32 };
@vertex fn vs(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f) -> P { return P(vista * vec4f(p, 1.0), n, uv * mat.p.x, p.y); }
struct S { @location(0) color: vec4f, @location(1) normal: vec4f };
@fragment fn fs(s: P, @builtin(front_facing) frente: bool) -> S {
  let b = textureSample(tColor, muestra, s.uv);
  if (b.a < mat.p.w) { discard; }
  var n = normalize(s.n);
  if (!frente) { n = -n; }
  return S(vec4f(b.rgb * mat.tinte.rgb, 1.0), vec4f(n * 0.5 + 0.5, 1.0));
}
`;

const IMPOSTOR = /* wgsl */`
@group(2) @binding(0) var<storage, read> instancias: array<Instancia>;
@group(2) @binding(1) var<storage, read> visibles: array<u32>;
struct Especie { d: vec4f, sol: vec4f }; // d: altura del centro, radio
@group(1) @binding(0) var<uniform> esp: Especie;
@group(1) @binding(1) var tColor: texture_2d<f32>;
@group(1) @binding(2) var tNormal: texture_2d<f32>;
@group(1) @binding(3) var muestra: sampler;
struct Pasa { @builtin(position) clip: vec4f, @location(0) mundo: vec3f, @location(1) q: vec2f, @location(2) rejilla: vec2f, @location(3) @interpolate(flat) giro: vec2f, @location(4) @interpolate(flat) varia: f32 };
// orienta el cuadrado hacia "hacia" (camara o sol) con la misma base con que se hizo la foto
fn planta(vi: u32, ii: u32, ojo: vec3f, direccional: bool) -> Pasa {
  let o = instancias[visibles[ii]];
  let centro = o.pos + vec3f(0.0, esp.d.x * o.escala, 0.0);
  var w = ojo;
  if (!direccional) { w = normalize(ojo - centro); }
  var d = vec3f(o.cs.x * w.x - o.cs.y * w.z, max(w.y, 0.02), o.cs.y * w.x + o.cs.x * w.z);
  d = normalize(d);
  let t = d.xz / (abs(d.x) + d.y + abs(d.z));
  var arriba = vec3f(0.0, 1.0, 0.0);
  if (d.y > 0.999) { arriba = vec3f(0.0, 0.0, -1.0); }
  let der = normalize(cross(arriba, d)); let alto = cross(d, der);
  var esquinas = array<vec2f, 6>(vec2f(-1, -1), vec2f(1, -1), vec2f(1, 1), vec2f(-1, -1), vec2f(1, 1), vec2f(-1, 1));
  let e = esquinas[vi];
  let l = (der * e.x + alto * e.y) * esp.d.y * o.escala;
  var s: Pasa;
  s.mundo = centro + vec3f(o.cs.x * l.x + o.cs.y * l.z, l.y, -o.cs.y * l.x + o.cs.x * l.z);
  s.q = vec2f(e.x * 0.5 + 0.5, 0.5 - e.y * 0.5);
  s.rejilla = (vec2f(t.x + t.y, t.x - t.y) * 0.5 + 0.5) * 7.0;
  s.giro = o.cs; s.varia = o.varia;
  return s;
}
// mezcla las tres fotos vecinas; devuelve color y normal premultiplicados
struct Foto { color: vec4f, normal: vec3f };
fn foto(q: vec2f, g: vec2f) -> Foto {
  let i0 = clamp(floor(g), vec2f(0.0), vec2f(6.0)); let f = g - i0; let arriba = f.x + f.y > 1.0;
  var a = i0; var p = vec3f(1.0 - f.x - f.y, f.x, f.y);
  if (arriba) { a = i0 + 1.0; p = vec3f(f.x + f.y - 1.0, 1.0 - f.y, 1.0 - f.x); }
  let c = clamp(q, vec2f(0.006), vec2f(0.994));
  let u0 = (a + c) / 8.0; let u1 = (i0 + vec2f(1.0, 0.0) + c) / 8.0; let u2 = (i0 + vec2f(0.0, 1.0) + c) / 8.0;
  let dx = dpdx(q) / 8.0; let dy = dpdy(q) / 8.0;
  let col = textureSampleGrad(tColor, muestra, u0, dx, dy) * p.x + textureSampleGrad(tColor, muestra, u1, dx, dy) * p.y + textureSampleGrad(tColor, muestra, u2, dx, dy) * p.z;
  let nor = textureSampleGrad(tNormal, muestra, u0, dx, dy) * p.x + textureSampleGrad(tNormal, muestra, u1, dx, dy) * p.y + textureSampleGrad(tNormal, muestra, u2, dx, dy) * p.z;
  return Foto(col, nor.xyz / max(nor.a, 1e-4) * 2.0 - 1.0);
}
`;

export const IMPOSTOR_SOMBRA = COMUN + IMPOSTOR + /* wgsl */`
@group(0) @binding(0) var<uniform> luz: mat4x4f;
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> Pasa {
  var s = planta(vi, ii, esp.sol.xyz, true);
  s.clip = luz * vec4f(s.mundo, 1.0);
  return s;
}
@fragment fn fs(s: Pasa) { if (foto(s.q, s.rejilla).color.a < 0.4) { discard; } }
`;

export const IMPOSTOR_SUPERFICIE = COMUN + LUZ + IMPOSTOR + /* wgsl */`
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> Pasa {
  var s = planta(vi, ii, c.ojo.xyz, false);
  s.clip = c.vp * vec4f(s.mundo, 1.0);
  return s;
}
@fragment fn fs(s: Pasa) -> @location(0) vec4f {
  let f = foto(s.q, s.rejilla);
  let alfa = clamp((f.color.a - 0.4) / max(fwidth(f.color.a), 1e-4) + 0.5, 0.0, 1.0);
  if (alfa <= 0.0) { discard; }
  let m = f.normal;
  let n = normalize(vec3f(s.giro.x * m.x + s.giro.y * m.z, m.y, -s.giro.y * m.x + s.giro.x * m.z));
  let color = f.color.rgb / max(f.color.a, 1e-4) * (0.9 + 0.2 * s.varia);
  return vec4f(ilumina(s.mundo, n, n, color, 0.85, 0.85, 0.0, 1.0, 0.0), alfa);
}
`;
