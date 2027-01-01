(()=>{var ie=`
struct Cuadro {
  vp: mat4x4f, ivp: mat4x4f, sombra0: mat4x4f, sombra1: mat4x4f,
  ojo: vec4f, sol: vec4f, luzSol: vec4f, datos: vec4f, // datos: radio cascada 0, exposicion, tiempo, mips del cielo
  sh: array<vec4f, 9>,
};
struct Instancia { pos: vec3f, escala: f32, cs: vec2f, varia: f32, nada: f32 };
`,je=`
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
`,Ne=ie+je+`
@group(0) @binding(0) var<uniform> luz: mat4x4f;
@vertex fn vs(@builtin(instance_index) ii: u32, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f) -> Pasa {
  var s = coloca(ii, p, n, 0.0);
  s.clip = luz * vec4f(s.mundo, 1.0); s.uv = uv * mat.p.x;
  return s;
}
@fragment fn fs(s: Pasa) {
  if (textureSample(tColor, muestra, s.uv).a * mat.tinte.a < mat.p.w) { discard; }
}
`,Ve=`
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
`,De=ie+je+Ve+`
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
`,ke=ie+`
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
`,Xe=ie+`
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
`,We=`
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
`,Ye=`
@group(0) @binding(0) var t: texture_2d<f32>;
@group(0) @binding(1) var m: sampler;
struct P { @builtin(position) clip: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> P {
  let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return P(vec4f(q * 2.0 - 1.0, 0.0, 1.0), vec2f(q.x, 1.0 - q.y));
}
@fragment fn fs(s: P) -> @location(0) vec4f { return textureSample(t, m, s.uv); }
`,He=ie+`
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
`,$e=`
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
`,Ke=ie+$e+`
@group(0) @binding(0) var<uniform> luz: mat4x4f;
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> Pasa {
  var s = planta(vi, ii, esp.sol.xyz, true);
  s.clip = luz * vec4f(s.mundo, 1.0);
  return s;
}
@fragment fn fs(s: Pasa) { if (foto(s.q, s.rejilla).color.a < 0.4) { discard; } }
`,Ze=ie+Ve+$e+`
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
`;var Oe=async e=>{let a=await fetch(e);if(!a.ok)throw new Error(`${e}: ${a.status}`);return a};function Qe(e){let a=e.createSampler({magFilter:"linear",minFilter:"linear"}),t=new Map,o=l=>{let n=t.get(l);if(!n){let r=e.createShaderModule({code:Ye});t.set(l,n=e.createRenderPipeline({layout:"auto",vertex:{module:r},fragment:{module:r,targets:[{format:l}]}}))}return n};function c(l){let n=o(l.format),r=e.createCommandEncoder();for(let f=1;f<l.mipLevelCount;f++){let m=r.beginRenderPass({colorAttachments:[{view:l.createView({baseMipLevel:f,mipLevelCount:1}),loadOp:"clear",storeOp:"store"}]});m.setPipeline(n),m.setBindGroup(0,e.createBindGroup({layout:n.getBindGroupLayout(0),entries:[{binding:0,resource:l.createView({baseMipLevel:f-1,mipLevelCount:1})},{binding:1,resource:a}]})),m.draw(3),m.end()}e.queue.submit([r.finish()])}let v=(l,n,r,f=255,m="rgba8unorm")=>{let y=e.createTexture({size:[1,1],format:m,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});return e.queue.writeTexture({texture:y},new Uint8Array([l,n,r,f]),{bytesPerRow:4},[1,1]),y};async function i(l,n){let r=await createImageBitmap(await(await Oe(l)).blob(),{premultiplyAlpha:"none",colorSpaceConversion:"none"}),f=e.createTexture({size:[r.width,r.height],format:n?"rgba8unorm-srgb":"rgba8unorm",mipLevelCount:1+Math.floor(Math.log2(Math.max(r.width,r.height))),usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT});return e.queue.copyExternalImageToTexture({source:r},{texture:f,premultipliedAlpha:!1},[r.width,r.height]),c(f),r.close(),f}return{carga:i,lisa:v,mips:c}}async function et(e){let a=await(await Oe(e)).arrayBuffer(),t=new DataView(a).getUint32(0,!0),o=JSON.parse(new TextDecoder().decode(new Uint8Array(a,4,t)));return{...o,vertices:new Float32Array(a,4+t,o.nv*8),indices:new Uint32Array(a,4+t+o.nv*32,o.ni)}}function yt(e){let a=new Uint8Array(e),t=0,o=()=>{let f="";for(;a[t]!==10;)f+=String.fromCharCode(a[t++]);return t++,f};for(;o()!=="";);let[,c,,v]=o().split(" "),i=+v,l=+c,n=new Float32Array(i*l*3),r=new Uint8Array(i*4);for(let f=0;f<l;f++){t+=4;for(let m=0;m<4;m++)for(let y=0;y<i;){let E=a[t++];if(E>128){E-=128;let u=a[t++];for(;E--;)r[y++*4+m]=u}else for(;E--;)r[y++*4+m]=a[t++]}for(let m=0;m<i;m++){let y=r[m*4+3],E=y?2**(y-136):0;for(let u=0;u<3;u++)n[(f*i+m)*3+u]=r[m*4+u]*E}}return{W:i,H:l,d:n}}var tt=new Float32Array(1),ht=new Uint32Array(tt.buffer),Je=e=>{tt[0]=e;let a=ht[0],t=a>>>16&32768,o=(a>>>23&255)-112;return o<=0?t:o>=31?t|31743:t|o<<10|a>>>13&1023};async function at(e,a){let{W:t,H:o,d:c}=yt(await(await Oe(a)).arrayBuffer()),v=-1,i=0,l=0;for(let u=0;u<o/2;u++)for(let d=0;d<t;d++){let g=c[(u*t+d)*3]+c[(u*t+d)*3+1]+c[(u*t+d)*3+2];g>v&&(v=g,i=d,l=u)}let n=(u,d)=>{let g=(u/t-.5)*2*Math.PI,h=d/o*Math.PI;return[Math.sin(h)*Math.cos(g),Math.cos(h),Math.sin(h)*Math.sin(g)]},r=n(i+.5,l+.5);for(let u=0;u<c.length;u++)c[u]=Math.min(c[u],9);let f=Array.from({length:9},()=>[0,0,0]);for(let u=0;u<o;u+=4)for(let d=0;d<t;d+=4){let[g,h,M]=n(d+.5,u+.5),R=Math.sin((u+.5)/o*Math.PI)*(Math.PI/o*4)*(2*Math.PI/t*4),G=(u*t+d)*3,A=[1,h,M,g,g*h,h*M,3*M*M-1,g*M,g*g-h*h],P=h<0?[.32,.28,.23]:[c[G],c[G+1],c[G+2]];A.forEach((x,s)=>{for(let S=0;S<3;S++)f[s][S]+=P[S]*x*R})}let m=[.282095**2,.488603**2*2/3,.488603**2*2/3,.488603**2*2/3,.858086**2/4,.858086**2/4,.247708**2/4,.858086**2/4,.429043**2/4];f.forEach((u,d)=>{for(let g=0;g<3;g++)u[g]*=m[d]});let y=7,E=e.createTexture({size:[t,o],format:"rgba16float",mipLevelCount:y,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});for(let u=0,d=t,g=o,h=c;u<y;u++){let M=new Uint16Array(d*g*4);for(let P=0;P<d*g;P++){for(let x=0;x<3;x++)M[P*4+x]=Je(h[P*3+x]);M[P*4+3]=Je(1)}e.queue.writeTexture({texture:E,mipLevel:u},M,{bytesPerRow:d*8},[d,g]);let R=d>>1,G=g>>1,A=new Float32Array(R*G*3);for(let P=0;P<G;P++)for(let x=0;x<R;x++)for(let s=0;s<3;s++)A[(P*R+x)*3+s]=(h[(2*P*d+2*x)*3+s]+h[(2*P*d+2*x+1)*3+s]+h[((2*P+1)*d+2*x)*3+s]+h[((2*P+1)*d+2*x+1)*3+s])/4;h=A,d=R,g=G}return{textura:E,sol:r,sh:f,niveles:y}}function ye(e,a,t=new Float32Array(16)){for(let o=0;o<4;o++)for(let c=0;c<4;c++)t[o*4+c]=e[c]*a[o*4]+e[4+c]*a[o*4+1]+e[8+c]*a[o*4+2]+e[12+c]*a[o*4+3];return t}function nt(e,a,t,o){let c=1/Math.tan(e/2);return new Float32Array([c/a,0,0,0,0,c,0,0,0,0,o/(t-o),-1,0,0,t*o/(t-o),0])}function _e(e,a,t){return new Float32Array([1/e,0,0,0,0,1/e,0,0,0,0,1/(a-t),0,0,0,a/(a-t),1])}var rt=e=>{let a=Math.hypot(...e)||1;return e.map(t=>t/a)},ot=(e,a)=>[e[1]*a[2]-e[2]*a[1],e[2]*a[0]-e[0]*a[2],e[0]*a[1]-e[1]*a[0]],Ie=(e,a)=>e[0]*a[0]+e[1]*a[1]+e[2]*a[2];function he(e,a,t=[0,1,0]){let o=rt([e[0]-a[0],e[1]-a[1],e[2]-a[2]]),c=rt(ot(t,o)),v=ot(o,c);return new Float32Array([c[0],v[0],o[0],0,c[1],v[1],o[1],0,c[2],v[2],o[2],0,-Ie(c,e),-Ie(v,e),-Ie(o,e),1])}function it(e){let a=new Float32Array(16),[t,o,c,v,i,l,n,r,f,m,y,E,u,d,g,h]=e,M=t*l-o*i,R=t*n-c*i,G=t*r-v*i,A=o*n-c*l,P=o*r-v*l,x=c*r-v*n,s=f*d-m*u,S=f*g-y*u,w=f*h-E*u,z=m*g-y*d,O=m*h-E*d,V=y*h-E*g,$=1/(M*V-R*O+G*z+A*w-P*S+x*s);return a.set([l*V-n*O+r*z,c*O-o*V-v*z,d*x-g*P+h*A,y*P-m*x-E*A,n*w-i*V-r*S,t*V-c*w+v*S,g*G-u*x-h*R,f*x-y*G+E*R,i*O-l*w+r*s,o*w-t*O-v*s,u*P-d*G+h*M,m*G-f*P-E*M,l*S-i*z-n*s,t*z-o*S+c*s,d*R-u*A-g*M,f*A-m*R+y*M].map(J=>J*$)),a}function Me(e){let a=i=>[e[i],e[4+i],e[8+i],e[12+i]],[t,o,c,v]=[a(0),a(1),a(2),a(3)];return[v.map((i,l)=>i+t[l]),v.map((i,l)=>i-t[l]),v.map((i,l)=>i+o[l]),v.map((i,l)=>i-o[l]),c,v.map((i,l)=>i-c[l])].map(i=>{let l=Math.hypot(i[0],i[1],i[2])||1;return i.map(n=>n/l)})}var st=(e,a,t)=>e.every(o=>o[0]*(o[0]>0?t[0]:a[0])+o[1]*(o[1]>0?t[1]:a[1])+o[2]*(o[2]>0?t[2]:a[2])+o[3]>=0);var H=8,te=192,Te=H*te,wt=8;function ct(e,{dCuadro:a,dLuz:t,dInst:o,geometria:c,cielo:v,formatoColor:i,fondo:l,muestras:n}){let r=GPUShaderStage.FRAGMENT,f=GPUShaderStage.VERTEX,m=e.createBindGroupLayout({entries:[{binding:0,visibility:f,buffer:{}},{binding:1,visibility:r,texture:{}},{binding:2,visibility:r,texture:{}},{binding:3,visibility:r,sampler:{}}]}),y=e.createSampler({magFilter:"linear",minFilter:"linear",mipmapFilter:"linear",maxAnisotropy:4}),E=x=>e.createShaderModule({code:x}),u=E(Ze),d=E(Ke),g=E(He),h=e.createRenderPipeline({layout:e.createPipelineLayout({bindGroupLayouts:[a,m,o]}),vertex:{module:u},fragment:{module:u,targets:[{format:i}]},depthStencil:{format:l,depthWriteEnabled:!0,depthCompare:"less"},multisample:{count:n,alphaToCoverageEnabled:!0}}),M=e.createRenderPipeline({layout:e.createPipelineLayout({bindGroupLayouts:[t,m,o]}),vertex:{module:d},fragment:{module:d,targets:[]},depthStencil:{format:l,depthWriteEnabled:!0,depthCompare:"less",depthBias:2,depthBiasSlopeScale:2.5}}),R=e.createBindGroupLayout({entries:[{binding:0,visibility:f,buffer:{hasDynamicOffset:!0}}]}),G=null;function A(x){return G||=e.createRenderPipeline({layout:e.createPipelineLayout({bindGroupLayouts:[R,x]}),vertex:{module:g,buffers:c},fragment:{module:g,targets:[{format:"rgba8unorm-srgb"},{format:"rgba8unorm"}]},primitive:{cullMode:"none"},depthStencil:{format:l,depthWriteEnabled:!0,depthCompare:"less"}})}function P(x,s,S,w){let z=0,O=x.alto/2;for(let C=0;C<x.vertices.length;C+=8)z=Math.max(z,Math.hypot(x.vertices[C],x.vertices[C+1]-O,x.vertices[C+2]));let V=C=>e.createTexture({size:[Te,Te],format:C,mipLevelCount:wt,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),$=V("rgba8unorm-srgb"),J=V("rgba8unorm"),ve=e.createTexture({size:[Te,Te],format:l,usage:GPUTextureUsage.RENDER_ATTACHMENT}),ze=e.createBuffer({size:256*H*H,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});for(let C=0;C<H;C++)for(let D=0;D<H;D++){let Q=D/(H-1)*2-1,Se=C/(H-1)*2-1,ce=(Q+Se)/2,ge=(Q-Se)/2,le=Math.max(0,1-Math.abs(ce)-Math.abs(ge)),xe=Math.hypot(ce,le,ge),ue=[ce/xe,le/xe,ge/xe],Ae=he([ue[0]*z*3,O+ue[1]*z*3,ue[2]*z*3],[0,O,0],ue[1]>.999?[0,0,-1]:[0,1,0]);e.queue.writeBuffer(ze,256*(C*H+D),ye(_e(z,.1,z*6),Ae))}let se=e.createCommandEncoder(),Re=C=>C.createView({baseMipLevel:0,mipLevelCount:1}),X=se.beginRenderPass({colorAttachments:[$,J].map(C=>({view:Re(C),clearValue:[0,0,0,0],loadOp:"clear",storeOp:"store"})),depthStencilAttachment:{view:ve.createView(),depthClearValue:1,depthLoadOp:"clear",depthStoreOp:"discard"}}),Be=e.createBindGroup({layout:R,entries:[{binding:0,resource:{buffer:ze,size:64}}]});X.setPipeline(A(w.disposicion)),X.setVertexBuffer(0,s),X.setIndexBuffer(S,"uint32");for(let C=0;C<H;C++)for(let D=0;D<H;D++){X.setViewport(D*te,C*te,te,te,0,1),X.setScissorRect(D*te,C*te,te,te),X.setBindGroup(0,Be,[256*(C*H+D)]);for(let Q of x.lods[0])X.setBindGroup(1,w[Q.m].grupo),X.drawIndexed(Q.n,1,Q.primero,Q.base)}X.end(),e.queue.submit([se.finish()]),w.mips($),w.mips(J),ve.destroy();let Ee=e.createBuffer({size:32,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});return e.queue.writeBuffer(Ee,0,new Float32Array([O,z,0,0,...v.sol,0])),e.createBindGroup({layout:m,entries:[{binding:0,resource:{buffer:Ee}},{binding:1,resource:$.createView()},{binding:2,resource:J.createView()},{binding:3,resource:y}]})}return{fotografia:P,superficie:h,sombra:M}}var we="rgba16float",pe="depth32float",qe=2048,Pe=4,lt=[16,75];function ut(e,a,t,o){let c=a.getContext("webgpu"),v=navigator.gpu.getPreferredCanvasFormat();c.configure({device:e,format:v,alphaMode:"opaque"});let i=(p,U)=>{let _=e.createBuffer({size:Math.ceil(p.byteLength/4)*4,usage:U|GPUBufferUsage.COPY_DST});return e.queue.writeBuffer(_,0,p),_},l=(p,U)=>e.createBuffer({size:p,usage:U|GPUBufferUsage.COPY_DST}),n=GPUShaderStage.VERTEX,r=GPUShaderStage.FRAGMENT,f=GPUShaderStage.COMPUTE,m=p=>e.createBindGroupLayout({entries:p.map(([U,_,N])=>({binding:U,visibility:_,...N}))}),y={buffer:{type:"uniform"}},E={buffer:{type:"read-only-storage"}},u={buffer:{type:"storage"}},d=m([[0,n|r,y],[1,r,{texture:{sampleType:"depth",viewDimension:"2d-array"}}],[2,r,{sampler:{type:"comparison"}}],[3,r,{texture:{}}],[4,r,{sampler:{}}]]),g=m([[0,n,y]]),h=m([[0,n|r,y],[1,r,{texture:{}}],[2,r,{texture:{}}],[3,r,{texture:{}}],[4,r,{sampler:{}}]]),M=m([[0,n,E],[1,n,E]]),R=[{arrayStride:32,attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x3"},{shaderLocation:2,offset:24,format:"float32x2"}]}],G=p=>e.createShaderModule({code:p}),A=G(De),P=G(Ne),x=G(ke),s=G(Xe),S=G(We),w=(...p)=>e.createPipelineLayout({bindGroupLayouts:p}),z=(p,U)=>e.createRenderPipeline({layout:w(d,h,M),vertex:{module:A,buffers:R},fragment:{module:A,targets:[{format:we}]},primitive:{cullMode:p},depthStencil:{format:pe,depthWriteEnabled:!0,depthCompare:"less"},multisample:{count:Pe,alphaToCoverageEnabled:U}}),O=(p,U)=>e.createRenderPipeline({layout:w(g,h,M),vertex:{module:P,buffers:R},...U?{fragment:{module:P,targets:[]}}:{},primitive:{cullMode:p},depthStencil:{format:pe,depthWriteEnabled:!0,depthCompare:"less",depthBias:2,depthBiasSlopeScale:2.5}}),V=[z("back",!1),z("none",!0)],$=[O("none",!1),O("none",!0)],J=e.createRenderPipeline({layout:w(d),vertex:{module:x},fragment:{module:x,targets:[{format:we}]},depthStencil:{format:pe,depthWriteEnabled:!1,depthCompare:"less-equal"},multisample:{count:Pe}}),ve=m([[0,r,y],[1,r,{texture:{}}],[2,r,{texture:{sampleType:"depth",multisampled:!0}}]]),ze=e.createRenderPipeline({layout:w(ve),vertex:{module:s},fragment:{module:s,targets:[{format:v}]}}),se=m([[0,f,y],[1,f,E],[2,f,u],[3,f,u],[4,f,u],[5,f,u],[6,f,u],[7,f,y]]),Re=e.createComputePipeline({layout:w(se),compute:{module:S,entryPoint:"recorta"}}),X=e.createComputePipeline({layout:w(se),compute:{module:S,entryPoint:"escribe"}}),Be=e.createSampler({magFilter:"linear",minFilter:"linear",mipmapFilter:"linear",addressModeU:"repeat",addressModeV:"repeat",maxAnisotropy:8}),Ee=e.createSampler({magFilter:"linear",minFilter:"linear",mipmapFilter:"linear",addressModeU:"repeat",addressModeV:"clamp-to-edge"}),C=l(464,GPUBufferUsage.UNIFORM),D=e.createTexture({size:[qe,qe,2],format:pe,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),Q=[0,1].map(p=>D.createView({dimension:"2d",baseArrayLayer:p,arrayLayerCount:1})),Se=e.createBindGroup({layout:d,entries:[{binding:0,resource:{buffer:C}},{binding:1,resource:D.createView({dimension:"2d-array"})},{binding:2,resource:e.createSampler({compare:"less",magFilter:"linear",minFilter:"linear"})},{binding:3,resource:t.textura.createView()},{binding:4,resource:Ee}]}),ce=[0,1].map(()=>l(64,GPUBufferUsage.UNIFORM)),ge=ce.map(p=>e.createBindGroup({layout:g,entries:[{binding:0,resource:{buffer:p}}]})),le=ct(e,{dCuadro:d,dLuz:g,dInst:M,geometria:R,cielo:t,formatoColor:we,fondo:pe,muestras:Pe});function xe({color:p,normal:U,arm:_,tinte:N=[1,1,1,1],uv:B=1,rugosidad:I=1,metal:F=0,recorte:k=0,translucido:Z=0,cristal:W=0,viento:j=0,liso:oe=0}){let Y=i(new Float32Array([...N,B,I,F,k,Z,W,j,oe]),GPUBufferUsage.UNIFORM);return{recorte:k>0?1:0,mips:p.createView(),grupo:e.createBindGroup({layout:h,entries:[{binding:0,resource:{buffer:Y}},{binding:1,resource:p.createView()},{binding:2,resource:U.createView()},{binding:3,resource:_.createView()},{binding:4,resource:Be}]})}}let ue=i(new Float32Array([0,0,0,1,1,0,.5,0]),GPUBufferUsage.STORAGE),Ae=i(new Uint32Array(1),GPUBufferUsage.STORAGE),mt=e.createBindGroup({layout:M,entries:[{binding:0,resource:{buffer:ue}},{binding:1,resource:{buffer:Ae}}]}),Le=[];function pt(p,U,_,N,B,I=!0){Le.push({vb:i(p,GPUBufferUsage.VERTEX),ib:i(U,GPUBufferUsage.INDEX),n:U.length,mat:_,min:N,max:B,sombrea:I})}let be=[];function vt(p,U,_,{distancias:N=[9,28,200],sombras:B=2,impostor:I=!1}={}){let F=_.length/8,k=i(_,GPUBufferUsage.STORAGE),Z=i(p.vertices,GPUBufferUsage.VERTEX),W=i(p.indices,GPUBufferUsage.INDEX);U.disposicion=h,U.mips=o;let j=p.lods.flatMap((T,q)=>I&&q===2?[]:T.map(ee=>({...ee,nivel:q,mat:U[ee.m]})));I&&j.push({nivel:2,n:6,primero:0,base:0,imp:le.fotografia(p,Z,W,U)});let oe=new Uint32Array(j.length*5);j.forEach((T,q)=>oe.set([T.n,0,T.primero,T.base,0],q*5));let Y=new Uint32Array(36);Y[0]=j.length,j.forEach((T,q)=>{Y[4+q]=T.nivel});let de=i(Y,GPUBufferUsage.UNIFORM),b=[0,1,2].slice(0,1+B).map(()=>{let T=l(128,GPUBufferUsage.UNIFORM),q=[0,1,2].map(()=>l(F*4,GPUBufferUsage.STORAGE)),ee=l(12,GPUBufferUsage.STORAGE),fe=i(oe,GPUBufferUsage.STORAGE|GPUBufferUsage.INDIRECT);return{uVista:T,cuenta:ee,args:fe,recorte:e.createBindGroup({layout:se,entries:[T,k,...q,ee,fe,de].map((me,L)=>({binding:L,resource:{buffer:me}}))}),inst:q.map(me=>e.createBindGroup({layout:M,entries:[{binding:0,resource:{buffer:k}},{binding:1,resource:{buffer:me}}]}))}});be.push({vb:Z,idx:W,dibujos:j,vistas:b,n:F,distancias:N,radio:p.radio})}let K=null;function gt(p,U){if(K&&K.w===p&&K.h===U)return;K?.todas.forEach(F=>F.destroy()),a.width=p,a.height=U;let _=(F,k,Z)=>e.createTexture({size:[p,U],format:F,sampleCount:k,usage:Z}),N=_(we,Pe,GPUTextureUsage.RENDER_ATTACHMENT),B=_(we,1,GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING),I=_(pe,Pe,GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING);K={w:p,h:U,todas:[N,B,I],ms:N.createView(),res:B.createView(),z:I.createView(),rev:e.createBindGroup({layout:ve,entries:[{binding:0,resource:{buffer:C}},{binding:1,resource:B.createView()},{binding:2,resource:I.createView()}]})}}let re=new Float32Array(116),xt=(p,U)=>{let _=he([t.sol[0]*120,t.sol[1]*120,t.sol[2]*120],[0,0,0]),N=U*2/qe,B=[0,1].map(F=>Math.round((_[F]*p[0]+_[4+F]*p[1]+_[8+F]*p[2])/N)*N),I=_[2]*p[0]+_[6]*p[1]+_[10]*p[2];return _[12]-=B[0],_[13]-=B[1],_[14]-=I,ye(_e(U,1,260),_)};function bt(p,U){let{w:_,h:N}=K,B=p.ojo,I=p.direccion,F=ye(nt(1.05,_/N,.1,900),he(B,[B[0]+I[0],B[1]+I[1],B[2]+I[2]])),k=lt.map(b=>xt([B[0]+I[0]*b*.7,0,B[2]+I[2]*b*.7],b));re.set(F,0),re.set(it(F),16),re.set(k[0],32),re.set(k[1],48),re.set([...B,0,...t.sol,0,5.2,4.7,3.9,0,lt[0],.9,U,t.niveles-1],64),t.sh.forEach((b,T)=>re.set([...b,0],80+T*4)),e.queue.writeBuffer(C,0,re),k.forEach((b,T)=>e.queue.writeBuffer(ce[T],0,b));let Z=[Me(F),Me(k[0]),Me(k[1])],W=e.createCommandEncoder();for(let b of be)b.vistas.forEach((T,q)=>{let ee=q===0?b.distancias:q===1?[0,14,60]:[0,0,160];e.queue.writeBuffer(T.uVista,0,new Float32Array([...Z[q].flat(),...B,0,...ee,b.radio])),W.clearBuffer(T.cuenta)});let j=W.beginComputePass();j.setPipeline(Re);for(let b of be)for(let T of b.vistas)j.setBindGroup(0,T.recorte),j.dispatchWorkgroups(Math.ceil(b.n/64));j.setPipeline(X);for(let b of be)for(let T of b.vistas)j.setBindGroup(0,T.recorte),j.dispatchWorkgroups(1);j.end();let oe=(b,T,q,ee)=>{let fe=null,me=L=>{let ne=T[L.recorte];ne!==fe&&b.setPipeline(fe=ne),b.setBindGroup(1,L.grupo)};b.setBindGroup(2,mt);for(let L of Le)q>0&&!L.sombrea||!st(ee,L.min,L.max)||(me(L.mat),b.setVertexBuffer(0,L.vb),b.setIndexBuffer(L.ib,"uint32"),b.drawIndexed(L.n));for(let L of be){let ne=L.vistas[q];ne&&(b.setVertexBuffer(0,L.vb),b.setIndexBuffer(L.idx,"uint32"),L.dibujos.forEach((Ue,Fe)=>{b.setBindGroup(2,ne.inst[Ue.nivel]),Ue.imp?(b.setPipeline(fe=q>0?le.sombra:le.superficie),b.setBindGroup(1,Ue.imp),b.drawIndirect(ne.args,Fe*20)):(me(Ue.mat),b.drawIndexedIndirect(ne.args,Fe*20))}))}};for(let b of[0,1]){let T=W.beginRenderPass({colorAttachments:[],depthStencilAttachment:{view:Q[b],depthClearValue:1,depthLoadOp:"clear",depthStoreOp:"store"}});T.setBindGroup(0,ge[b]),oe(T,$,b+1,Z[b+1]),T.end()}let Y=W.beginRenderPass({colorAttachments:[{view:K.ms,resolveTarget:K.res,loadOp:"clear",storeOp:"discard"}],depthStencilAttachment:{view:K.z,depthClearValue:1,depthLoadOp:"clear",depthStoreOp:"store"}});Y.setBindGroup(0,Se),oe(Y,V,0,Z[0]),Y.setPipeline(J),Y.draw(3),Y.end();let de=W.beginRenderPass({colorAttachments:[{view:c.getCurrentTexture().createView(),loadOp:"clear",storeOp:"store"}]});de.setPipeline(ze),de.setBindGroup(0,K.rev),de.draw(3),de.end(),e.queue.submit([W.finish()])}return{material:xe,fija:pt,modelo:vt,tamano:gt,pinta:bt}}function dt(e,a){let t={ojo:[0,1.7,0],direccion:[0,0,1],giro:a,alza:.03,quieto:99},o=[Math.sin(a),Math.cos(a)],c=new Set,v=new Map,i=0;addEventListener("keydown",n=>{c.add(n.code),t.quieto=0}),addEventListener("keyup",n=>c.delete(n.code)),addEventListener("blur",()=>c.clear()),e.addEventListener("pointerdown",n=>{e.setPointerCapture(n.pointerId),v.set(n.pointerId,{x:n.clientX,y:n.clientY,x0:n.clientX,y0:n.clientY,andar:n.pointerType!=="mouse"&&n.clientX<innerWidth*.4}),t.quieto=0}),e.addEventListener("pointermove",n=>{let r=v.get(n.pointerId);r&&(r.andar?i=Math.max(-1,Math.min(1,(r.y0-n.clientY)/60)):(t.giro-=(n.clientX-r.x)*.0042,t.alza=Math.max(-1.2,Math.min(1.2,t.alza-(n.clientY-r.y)*.0032))),r.x=n.clientX,r.y=n.clientY,t.quieto=0)});let l=n=>{v.get(n.pointerId)?.andar&&(i=0),v.delete(n.pointerId)};return e.addEventListener("pointerup",l),e.addEventListener("pointercancel",l),t.paso=n=>{let r=d=>c.has(d),f=(r("KeyW")||r("ArrowUp")?1:0)-(r("KeyS")||r("ArrowDown")?1:0)+i,m=(r("KeyD")||r("ArrowRight")?1:0)-(r("KeyA")||r("ArrowLeft")?1:0),y=(r("ShiftLeft")?9:3.2)*n,E=Math.sin(t.giro),u=Math.cos(t.giro);if(t.ojo[0]+=(E*f-u*m)*y,t.ojo[2]+=(u*f+E*m)*y,t.ojo[1]=Math.max(.5,Math.min(60,t.ojo[1]+((r("Space")?1:0)-(r("KeyC")?1:0))*y)),!v.size&&!c.size&&(t.quieto+=n),t.quieto>6){t.fase=(t.fase||0)+n;let d=Math.sin(t.fase*.045)*45;t.ojo=[o[0]*d+o[1]*1.6,1.7,o[1]*d-o[0]*1.6];let g=Math.cos(t.fase*.045)>=0?a:a+Math.PI,h=Math.atan2(Math.sin(g-t.giro),Math.cos(g-t.giro));t.giro+=h*Math.min(1,n*.8),t.alza+=(.04-t.alza)*Math.min(1,n)}t.direccion=[Math.sin(t.giro)*Math.cos(t.alza),Math.sin(t.alza),Math.cos(t.giro)*Math.cos(t.alza)]},t}var Ge=e=>document.getElementById(e),Ce="datos/",ae=e=>{Ge("aviso").textContent=e,Ge("aviso").hidden=!e},Pt={asfalto:["asphalt_02",[.75,.75,.78],3],solar:["concrete_pavement",[.62,.57,.48],4],acera:["concrete_pavement",[1.05,1,.93],2],bordillo:["concrete_pavement",[.9,.9,.88],1],hormigon:["concrete_pavement",[1.1,1.06,1],2.5],tierra:["concrete_pavement",[.3,.2,.12],1],blanco:["painted_plaster_wall",[1.18,1.17,1.13],3],crema:["painted_plaster_wall",[1.14,1.02,.8],3],arena:["painted_plaster_wall",[1,.84,.6],3],salmon:["painted_plaster_wall",[1.08,.74,.56],3],teja_muro:["painted_plaster_wall",[.86,.48,.32],3],tejado:["roof_tiles_14",[1.15,.95,.85],3],azotea:["concrete_pavement",[.8,.5,.38],1.5]},zt={pintura:{tinte:[.72,.72,.68,1],rugosidad:.6},marco:{tinte:[.16,.17,.18,1],rugosidad:.45,metal:1},metal:{tinte:[.09,.1,.11,1],rugosidad:.4,metal:1},cristal:{tinte:[.018,.026,.032,1],cristal:1},marco_blanco:{tinte:[.62,.62,.6,1],rugosidad:.5},persiana:{tinte:[.6,.58,.52,1],rugosidad:.7},persiana_verde:{tinte:[.045,.14,.09,1],rugosidad:.6},aire:{tinte:[.62,.63,.62,1],rugosidad:.5},toldo_verde:{tinte:[.025,.2,.1,1],rugosidad:.85},toldo_azul:{tinte:[.025,.12,.36,1],rugosidad:.85},toldo_naranja:{tinte:[.75,.24,.025,1],rugosidad:.85},toldo_granate:{tinte:[.3,.025,.035,1],rugosidad:.85},vidrio:{tinte:[.36,.46,.47,1],rugosidad:.12},toldo_ocre:{tinte:[.62,.3,.07,1],rugosidad:.85},toldo_claro:{tinte:[.72,.68,.55,1],rugosidad:.85},rotulo1:{tinte:[.5,.04,.03,1],rugosidad:.4},rotulo2:{tinte:[.02,.1,.34,1],rugosidad:.4},rotulo3:{tinte:[.72,.5,.03,1],rugosidad:.4},rotulo4:{tinte:[.7,.68,.62,1],rugosidad:.4}},ft={datilera:{distancias:[9,17,500],impostor:!0},canaria:{distancias:[9,17,500],impostor:!0},washingtonia:{distancias:[9,17,500],impostor:!0},pino:{distancias:[9,16,500],impostor:!0},platano:{distancias:[9,16,500],impostor:!0},olivo:{distancias:[10,18,300],impostor:!0},adelfa:{distancias:[10,20,160],impostor:!0},shrub_02:{distancias:[12,22,160],impostor:!0},shrub_03:{distancias:[14,34,70],sombras:1},grass_medium_02:{distancias:[16,36,70],sombras:0},street_lamp_02:{distancias:[12,35,300]},painted_wooden_bench:{distancias:[20,60,150]},fire_hydrant:{distancias:[10,30,90]},planter_box_01:{distancias:[12,30,120]}},Et=new Set(["datilera","canaria","washingtonia","pino","platano","olivo","adelfa","shrub_02","shrub_03","grass_medium_02"]);async function St(){let e=await navigator.gpu?.requestAdapter({powerPreference:"high-performance"});if(!e)return ae("Este navegador no tiene WebGPU. Usa Chrome o Edge recientes (o Safari 26); el juego normal sigue en la p\xE1gina principal.");let a=await e.requestDevice();a.lost.then(()=>ae("La gr\xE1fica se ha reiniciado. Recarga la p\xE1gina.")),a.addEventListener("uncapturederror",s=>{console.error(s.error.message),ae("Error de gr\xE1ficos: "+s.error.message.slice(0,300))}),ae("Cargando cielo y materiales\u2026");let t=Qe(a),o=await at(a,Ce+"cielo.hdr"),c=Ge("lienzo"),v=ut(a,c,o,t.mips),i=t.lisa(255,255,255),l=t.lisa(128,128,255),n=t.lisa(255,255,255),r=await(await fetch(Ce+"calle.json")).json(),f=new Promise((s,S)=>{let w=new Worker("mundo.js");w.onmessage=z=>{s(z.data),w.terminate()},w.onerror=z=>S(new Error(z.message)),w.postMessage(r)}),m={},y=new Map,E=(s,S)=>{let w=y.get(s);return w||y.set(s,w=t.carga(`${Ce}tex/${s}.webp`,S)),w};await Promise.all(Object.entries(Pt).map(async([s,[S,w,z]])=>{m[s]=v.material({color:await E(S+"_c",!0),normal:await E(S+"_n"),arm:await E(S+"_a"),tinte:[...w,1],uv:1/z})}));for(let[s,S]of Object.entries(zt))m[s]=v.material({color:i,normal:l,arm:n,liso:1,...S});ae("Cargando modelos\u2026");let u=await Promise.all(Object.keys(ft).map(async s=>{let S=await et(`${Ce}${s}.bin`),w=await Promise.all(S.materiales.map(async z=>{let O=z.recorte,V=Et.has(s),$=z.nombre.endsWith("_glass"),J=z.nombre.endsWith("_bulb");return v.material({color:z.c?await E(z.nombre+"_c",!0):i,normal:z.n?await E(z.nombre+"_n"):l,arm:z.a?await E(z.nombre+"_a"):n,liso:z.n?0:1,metal:z.a&&!V?1:0,recorte:O?.4:0,translucido:O?1:V?.001:0,viento:O?s==="grass_medium_02"?1.6:.8:0,cristal:$?1:0,tinte:$?[.25,.28,.3,1]:J?[2,1.8,1.4,1]:O?[1.15,1.2,1,1]:[1,1,1,1]})}));return[s,S,w]}));ae("Construyendo la calle\u2026");let{estaticas:d,instancias:g}=await f;for(let s of d)v.fija(s.v,s.i,m[s.mat],s.min,s.max,!["asfalto","solar","acera","pintura"].includes(s.mat));let h=0;for(let[s,S,w]of u)g[s]&&(v.modelo(S,w,g[s],ft[s]),h+=g[s].length/8);ae("");let M=dt(c,r.rumbo),R=performance.now(),G=0,A=R,P=Math.min(devicePixelRatio,matchMedia("(pointer: coarse)").matches?1.25:1.5),x=s=>{let S=Math.min(.05,(s-R)/1e3);if(R=s,M.paso(S),v.tamano(Math.max(1,Math.round(innerWidth*P)),Math.max(1,Math.round(innerHeight*P))),v.pinta(M,s/1e3),G++,s-A>1e3){let w=G*1e3/(s-A);Ge("datos").textContent=`${r.nombre} \xB7 ${Math.round(w)} fps \xB7 ${h.toLocaleString("es")} objetos`,w<40&&P>.7?P=Math.max(.7,P*.88):w>58&&P<devicePixelRatio&&(P=Math.min(devicePixelRatio,P*1.05)),G=0,A=s}requestAnimationFrame(x)};window.__motor={camara:M,instancias:g,estaticas:d.length},requestAnimationFrame(x)}St().catch(e=>{console.error(e),ae("No se pudo cargar: "+e.message)});})();
