// Sombreadores del puente: dibujan con WebGPU la escena del juego. Cada variante traduce un material del juego.

const COMUN = /* wgsl */`
struct Cuadro {
  vp: mat4x4f, ivp: mat4x4f, s0: mat4x4f, s1: mat4x4f,
  ojo: vec4f,      // xyz, tiempo
  sol: vec4f,      // direccion, noche
  solColor: vec4f, // color*intensidad, mojado
  cieloL: vec4f,   // hemisferica arriba, exposicion
  sueloL: vec4f,   // hemisferica abajo, radio cascada 0
  niebla: vec4f,   // color, cerca
  lejos: vec4f,    // niebla lejos, nubes, relieve, -
  zen: vec4f, hor: vec4f, solDisco: vec4f,
  farolas: vec4f,  // x0, z0, lado, noche
  mosaico: vec4f,  // x0, z0, ancho, alto
  suelo: vec4f,    // X0, Z0, celda, hayMosaico
  suelo2: vec4f,   // columnas, filas, baseFarolas, nPuntos
  puntos: array<vec4f, 8>, puntosC: array<vec4f, 8>,
};
@group(0) @binding(0) var<uniform> c: Cuadro;
`;

const LUZ = /* wgsl */`
@group(0) @binding(1) var tSombra: texture_depth_2d_array;
@group(0) @binding(2) var mSombra: sampler_comparison;
@group(0) @binding(3) var tFarolas: texture_2d<f32>;
@group(0) @binding(4) var mLineal: sampler;

fn sombraEn(m: mat4x4f, capa: i32, p: vec3f) -> f32 {
  let q = m * vec4f(p, 1.0);
  let uv = vec2f(q.x * 0.5 + 0.5, 0.5 - q.y * 0.5);
  let t = 1.0 / 2048.0;
  var s = 0.0;
  for (var j = -1; j <= 1; j++) { for (var i = -1; i <= 1; i++) {
    s += textureSampleCompareLevel(tSombra, mSombra, uv + vec2f(f32(i), f32(j)) * t, capa, q.z - 0.0004);
  } }
  return s / 9.0;
}
fn sombra(p: vec3f, n: vec3f) -> f32 {
  let d = distance(p, c.ojo.xyz);
  let r0 = c.sueloL.w;
  if (d < r0) { return sombraEn(c.s0, 0, p + n * 0.05); }
  if (d < r0 * 6.0) { return mix(sombraEn(c.s1, 1, p + n * 0.25), 1.0, smoothstep(r0 * 4.5, r0 * 6.0, d)); }
  return 1.0;
}
fn velo(color: vec3f, p: vec3f) -> vec3f {
  let d = distance(p, c.ojo.xyz);
  return mix(color, c.niebla.rgb, smoothstep(c.niebla.w, c.lejos.x, d));
}
fn reflejoCielo(r: vec3f) -> vec3f {
  let arriba = mix(c.hor.rgb, c.zen.rgb, pow(max(r.y, 0.0), 0.46));
  return select(c.sueloL.rgb * 0.35, arriba, r.y > 0.0);
}
// difusa como en el juego (Lambert), mas un brillo fisico del sol y el reflejo del cielo
fn ilumina(alb: vec3f, n: vec3f, p: vec3f, rugoso: f32, metal: f32, f0: f32, ao: f32, traslucido: f32) -> vec3f {
  let v = normalize(c.ojo.xyz - p);
  let l = c.sol.xyz;
  let ndl = max(dot(n, l), 0.0);
  let s = sombra(p, n);
  let amb = mix(c.sueloL.rgb, c.cieloL.rgb, n.y * 0.5 + 0.5);
  var difusa = alb * (1.0 - metal) * (c.solColor.rgb * ndl * s + amb * ao) * 0.31831;
  difusa += alb * c.solColor.rgb * traslucido * s * max(dot(-n, l), 0.0) * 0.16;
  let h = normalize(l + v);
  let a = max(rugoso * rugoso, 0.03);
  let nh = max(dot(n, h), 0.0);
  let den = nh * nh * (a * a - 1.0) + 1.0;
  let ks = mix(vec3f(f0), alb, metal);
  let f = ks + (vec3f(1.0) - ks) * pow(1.0 - max(dot(v, h), 0.0), 5.0);
  var color = difusa + f * min((a * a / (3.14159 * den * den)) * 0.25, 12.0) * c.solColor.rgb * ndl * s * 0.31831;
  let fv = ks + (max(vec3f(1.0 - rugoso), ks) - ks) * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  color += reflejoCielo(reflect(-v, n)) * fv * (1.0 - rugoso) * (1.0 - rugoso) * ao * 0.75;
  // farolas: mapa de luz alrededor del jugador
  if (c.farolas.w > 0.04) {
    let uv = (p.xz - c.farolas.xy) / c.farolas.z;
    if (all(uv > vec2f(0.0)) && all(uv < vec2f(1.0))) {
      let t = textureSampleLevel(tFarolas, mLineal, uv, 0.0);
      let alto = t.g * 255.0 / 4.0 + c.suelo2.z;
      color += alb * vec3f(1.0, 0.76, 0.46) * t.r * 1.1 * c.farolas.w * (1.0 - smoothstep(alto - 0.5, alto + 1.5, p.y));
    }
  }
  for (var k = 0; k < i32(c.suelo2.w); k++) {
    let d = c.puntos[k].xyz - p;
    let r = length(d);
    let cae = max(1.0 - r / max(c.puntos[k].w, 0.1), 0.0);
    color += alb * c.puntosC[k].rgb * cae * cae * max(dot(n, d / max(r, 0.01)), 0.2) * 0.31831;
  }
  return color;
}
`;

const VERTICE = /* wgsl */`
struct Inst { m: mat4x4f, c: vec4f };
@group(2) @binding(0) var<storage, read> inst: array<Inst>;
struct Entra {
  @location(0) pos: vec3f, @location(1) nor: vec3f, @location(2) uv: vec2f,
  @location(3) col: vec3f, @location(4) e: vec4f, @location(5) f: vec4f,
};
struct Sale {
  @builtin(position) p: vec4f,
  @location(0) mundo: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f,
  @location(3) col: vec3f, @location(4) tinte: vec3f, @location(5) e: vec4f, @location(6) f: vec4f,
  @location(7) obj: vec3f,
};
fn coloca(v: Entra, i: u32, pos: vec3f, nor: vec3f) -> Sale {
  let o = inst[i];
  var s: Sale;
  let w = o.m * vec4f(pos, 1.0);
  s.mundo = w.xyz;
  s.n = mat3x3f(o.m[0].xyz, o.m[1].xyz, o.m[2].xyz) * nor;
  s.uv = v.uv; s.col = v.col; s.tinte = o.c.rgb; s.e = v.e; s.f = v.f; s.obj = v.pos;
  s.p = c.vp * w;
  return s;
}
`;

const MATERIAL = /* wgsl */`
struct Material { color: vec4f, emis: vec4f, uvT: vec4f, p: vec4f, q: vec4f };
@group(1) @binding(0) var<uniform> mat: Material;
@group(1) @binding(1) var m0: sampler;
fn uvDe(uv: vec2f) -> vec2f { return uv * mat.uvT.xy + mat.uvT.zw; }
`;

// material corriente: p = (hayMapa, colorPorVertice, traslucido, sinLuz); q = (rugosidad, metal, edificioLejano, niebla)
const STD = /* wgsl */`
@group(1) @binding(2) var tMapa: texture_2d<f32>;
@group(1) @binding(3) var tMosaico: texture_2d<f32>;
@vertex fn vs(v: Entra, @builtin(instance_index) i: u32) -> Sale { return coloca(v, i, v.pos, v.nor); }
fn albedo(s: Sale) -> vec4f {
  var k = vec4f(mat.color.rgb * s.tinte, mat.color.a);
  if (mat.p.y > 0.5) { k = vec4f(k.rgb * s.col, k.a); }
  let t = textureSample(tMapa, m0, uvDe(s.uv));
  if (mat.p.x > 0.5) { k *= t; }
  return k;
}
@fragment fn fsSombra(s: Sale) { if (albedo(s).a < mat.emis.w) { discard; } }
@fragment fn fs(s: Sale, @builtin(front_facing) cara: bool) -> @location(0) vec4f {
  var k = albedo(s);
  var n = normalize(s.n + vec3f(0.0, 1e-5, 0.0));
  if (!cara && mat.p.z < 0.5) { n = -n; }
  let mos = textureSample(tMosaico, mLineal, (s.mundo.xz - c.mosaico.xy) / c.mosaico.zw).rgb;
  if (mat.q.z > 0.5) {
    if (abs(n.y) < 0.5) {
      let u = s.obj.x * n.z - s.obj.z * n.x;
      let v = step(0.42, fract(s.obj.y / 3.0)) * step(0.35, fract(u / 2.7));
      k = vec4f(k.rgb * (1.0 - v * 0.42), k.a);
    } else if (c.suelo.w > 0.5) { k = vec4f(mos * 0.82, k.a); }
  }
  if (k.a < mat.emis.w) { discard; }
  var color = k.rgb;
  let conMapa = textureSample(tMapa, m0, uvDe(s.uv)).rgb;
  if (mat.p.w < 0.5 || mat.p.w > 1.5) { color = ilumina(k.rgb, n, s.mundo, mat.q.x, mat.q.y, 0.035, 1.0, mat.p.z) + mat.emis.rgb * select(vec3f(1.0), conMapa, mat.p.w > 1.5); }
  if (mat.q.w > 0.5) { color = velo(color, s.mundo); }
  return vec4f(color, k.a);
}
`;

const FACHADA = /* wgsl */`
@group(1) @binding(2) var tFac: texture_2d_array<f32>;
@group(1) @binding(3) var tNorm: texture_2d_array<f32>;
@group(1) @binding(4) var tRuido: texture_2d<f32>;
struct Huecos { r: array<vec4f, 72>, d: array<vec4f, 36> };
@group(1) @binding(5) var<uniform> hue: Huecos;
@vertex fn vs(v: Entra, @builtin(instance_index) i: u32) -> Sale { return coloca(v, i, v.pos, v.nor); }
@fragment fn fsSombra(s: Sale) {}
@fragment fn fs(s: Sale) -> @location(0) vec4f {
  let vF = s.e.xy; let vL = vec3f(s.e.z, s.e.w, s.f.x); let vT = s.col * s.tinte;
  let cell = floor(vF); let fu = vF - cell;
  let imp = floor(vL.z / 1000.0 + 0.0001); let lz = vL.z - imp * 1000.0;
  let mt = floor(lz / 100.0 + 0.001); let sd = lz - mt * 100.0;
  let h = fract(sin(dot(cell + vec2f(sd, sd * 1.7), vec2f(12.9898, 78.233))) * 43758.5453);
  var ly = floor(select(vL.y, vL.x, cell.y < 0.5) + 0.5);
  let hd = fract(h * 17.3);
  if (ly == 24.0 && hd > 0.72) { ly = select(25.0, 22.0, hd > 0.9); }
  else if (ly == 25.0 && hd > 0.5) { ly = 24.0; }
  else if (ly == 27.0 && hd > 0.7) { ly = select(4.0, 2.0, hd > 0.86); }
  else if (ly == 4.0 && hd > 0.75) { ly = 27.0; }
  else if (ly == 0.0 && hd > 0.86) { ly = 22.0; }
  else if (ly == 30.0 && hd > 0.16) { ly = select(12.0, 13.0, hd > 0.9); }
  let il = i32(clamp(ly, 0.0, 35.0));
  let gx = dpdx(vF); let gy = dpdy(vF);
  var fnUv = vF;
  var t = textureSampleGrad(tFac, m0, vF, il, gx, gy);
  var jam = 0.0; var som = 1.0; var jamN = vec2f(0.0);
  let vd = distance(s.mundo, c.ojo.xyz);
  let N = normalize(s.n);
  var Tg = vec3f(N.z, 0.0, -N.x);
  Tg = select(vec3f(1.0, 0.0, 0.0), normalize(Tg), length(Tg) > 1e-4);
  let V = normalize(s.mundo - c.ojo.xyz);
  // hueco hundido: la ventana y el balcon tienen fondo, con la sombra del sol
  if (vd < 72.0 && t.a < 0.76) {
    var rc = hue.r[il * 2];
    if (fu.x < rc.x || fu.x > rc.z || fu.y < rc.y || fu.y > rc.w) { rc = hue.r[il * 2 + 1]; }
    if (fu.x > rc.x && fu.x < rc.z && fu.y > rc.y && fu.y < rc.w) {
      let fd = hue.d[il].x * (1.0 - smoothstep(42.0, 72.0, vd));
      let vn = max(-dot(V, N), 0.16);
      let vt = vec2f(dot(V, Tg) / 3.2, V.y / 3.0) / vn;
      let q = fu + vt * fd;
      if (q.x > rc.x && q.x < rc.z && q.y > rc.y && q.y < rc.w) {
        let t2 = textureSampleGrad(tFac, m0, cell + q, il, gx, gy);
        if (t2.a < 0.76) { t = t2; fnUv = cell + q; } else { jam = 1.0; jamN = sign(fu - 0.5 * (rc.xy + rc.zw)) * 0.35; }
      } else {
        if (q.y >= rc.w) { jam = 0.62; jamN = vec2f(0.0, -1.0); }
        else if (q.y <= rc.y) { jam = 1.25; jamN = vec2f(0.0, 1.0); }
        else { jam = 1.0; jamN = vec2f(select(1.0, -1.0, q.x >= rc.z), 0.0); }
      }
      if (jam > 0.0) { t = vec4f(vec3f(0.86), 1.0); }
      else {
        let sn = dot(c.sol.xyz, N);
        if (sn > 0.02 && fd > 0.01) {
          let z = q + vec2f(dot(c.sol.xyz, Tg) / 3.2, c.sol.y / 3.0) / max(sn, 0.12) * fd;
          let e = min(min(z.x - rc.x, rc.z - z.x), rc.w - z.y);
          som = mix(0.46, 1.0, smoothstep(-0.004, 0.012, e));
        }
      }
    }
  }
  let tw = clamp((t.a - 0.5) * 2.0, 0.0, 1.0);
  let gl = select(clamp(1.0 - t.a * 2.6, 0.0, 1.0), 0.0, jam > 0.0);
  var fnS = textureSampleGrad(tNorm, m0, fnUv, il, gx, gy);
  var w = t.rgb;
  if (mt > 0.5 && jam == 0.0) {
    let mc = i32(select(select(33.0, 32.0, mt < 2.5), 34.0, mt < 1.5));
    w = mix(w, textureSampleGrad(tFac, m0, vF, mc, gx, gy).rgb * 1.06, tw);
    fnS = mix(fnS, textureSampleGrad(tNorm, m0, vF, mc, gx, gy), tw);
  }
  var col = w * mix(vec3f(1.0), vT, tw) * som;
  if (jam > 0.0) { col *= 0.66 * jam; }
  let gr = textureSampleGrad(tRuido, m0, vF * vec2f(2.4, 2.25), gx * 2.4, gy * 2.25).r;
  col *= 1.0 + (gr - 0.57) * 0.3 * (1.0 - smoothstep(12.0, 28.0, vd)) * (1.0 - gl);
  if (gl > 0.5 && cell.y > 0.5) { col *= 0.64 + 0.72 * fract(h * 7.0); }
  col *= 1.0 - tw * 0.05 * smoothstep(0.2, 1.0, fract(vF.y));
  col *= mix(0.68, 1.0, smoothstep(0.0, 0.38, vF.y)) * mix(0.84, 1.0, smoothstep(0.0, 0.08, fract(vF.y)));
  var n = N;
  let fn2 = fnS.xy * 2.0 - 1.0;
  let fuerza = (1.0 - gl * 0.88) * (1.0 - smoothstep(32.0, 72.0, vd));
  n = normalize(N + (Tg * (fn2.x * 1.15 + jamN.x * 0.65) + vec3f(0.0, 1.0, 0.0) * (fn2.y * 1.15 + jamN.y * 0.65)) * fuerza);
  let ay = fwidth(vF.y) + 0.002; let ax = clamp(fwidth(vF.x * 12.0), 0.0, 1.0); let ax2 = fwidth(vF.x);
  if (imp > 0.5) { // terraza fingida: forjado, barandilla y separadores
    let k = imp - 1.0; let est = k - 4.0 * floor(k / 4.0); let cada1 = floor(k / 4.0) % 2.0; let claro = floor(k / 8.0) % 2.0; let balc = floor(k / 16.0);
    let par = clamp(V.y / max(-dot(V, N), 0.25) * mix(0.36, 0.18, balc), -0.28, 0.28);
    let yr = fract(vF.y + par + 0.065); let fy = fract(vF.y);
    let ancho = mix(1.0, step(abs(fu.x - 0.5), 0.24), balc);
    let forj = (1.0 - smoothstep(0.07 - ay, 0.07 + ay, yr)) * ancho;
    let bar = smoothstep(0.07 - ay, 0.07 + ay, yr) * (1.0 - smoothstep(0.39 - ay, 0.39 + ay, yr)) * ancho;
    let crema = vec3f(0.80, 0.77, 0.69);
    let cb = select(vT, crema, mt > 0.5 && mt < 1.5);
    col *= 1.0 - (1.0 - balc) * (0.42 * smoothstep(0.45, 0.98, fy) + 0.10 * step(0.39, yr));
    let rejas = mix(step(0.72, fract(vF.x * 12.0)), 0.28, smoothstep(0.25, 0.8, ax));
    let pasa = 1.0 - smoothstep(0.35 - ay, 0.35 + ay, yr);
    let hierro = select(vec3f(0.75, 0.76, 0.73), vec3f(0.02, 0.022, 0.025), est < 0.5);
    var baranda = cb;
    if (est <= 1.5) { baranda = mix(col, hierro, max(rejas, 1.0 - pasa)); }
    else if (est <= 2.5) { baranda = mix(mix(col, vec3f(0.30, 0.44, 0.50), 0.45), vec3f(0.55, 0.58, 0.60), 1.0 - pasa); }
    col = mix(col, baranda, bar);
    col = mix(col, select(cb, crema, claro > 0.5), forj);
    let x2 = vF.x / mix(2.0, 1.0, cada1);
    let sep = 1.0 - smoothstep(0.016, 0.016 + ax2, abs(fract(x2 + 0.5) - 0.5));
    col = mix(col, cb * 0.9, sep * (1.0 - balc) * smoothstep(0.07, 0.09, yr));
    n = normalize(N + vec3f(0.0, forj * 0.9 - smoothstep(0.7, 1.0, fy) * 0.5 * (1.0 - balc), 0.0));
  }
  let noche = c.sol.w;
  let tienda = cell.y < 0.5 && ((ly > 13.5 && ly < 21.5) || ly == 31.0);
  let lit = select(step(fract(h * 13.7), 0.36), select(0.0, 1.0, tienda || ly == 5.0), cell.y < 0.5);
  let tt = mix(mix(vec3f(1.0, 0.68, 0.34), vec3f(0.72, 0.94, 1.0), step(0.68, fract(h * 19.3))), vec3f(1.0, 0.82, 0.68), smoothstep(0.25, 0.65, fract(h * 11.7)));
  let wt = select(mix(vec3f(1.0, 0.64, 0.30), vec3f(0.96, 0.84, 0.62), fract(h * 5.3)), tt, tienda);
  let dia = select(noche, 0.14 + 0.86 * noche, tienda);
  let emis = dia * gl * lit * wt * select(vec3f(0.18 + 0.55 * dot(t.rgb, t.rgb) / 3.0) * (0.55 + fract(h * 29.0)), t.rgb * t.rgb * 1.18, cell.y < 0.5);
  var color = ilumina(col, n, s.mundo, mix(clamp(1.0 - fnS.a, 0.45, 0.95), 0.08, gl), 0.0, mix(0.03, 0.12, gl), 1.0, 0.0) + emis;
  return vec4f(velo(color, s.mundo), 1.0);
}
`;

// calzada escaneada, en coordenadas del mundo y con relieve
const PISO = /* wgsl */`
@group(1) @binding(2) var tColor: texture_2d<f32>;
@group(1) @binding(3) var tNorm: texture_2d<f32>;
@vertex fn vs(v: Entra, @builtin(instance_index) i: u32) -> Sale { return coloca(v, i, v.pos, v.nor); }
@fragment fn fsSombra(s: Sale) {}
@fragment fn fs(s: Sale) -> @location(0) vec4f {
  let uv = s.mundo.xz * mat.uvT.xy;
  let t = textureSample(tColor, m0, uv).rgb;
  let lejano = textureSample(tColor, m0, uv.yx * 0.137).g;
  let nt = textureSample(tNorm, m0, uv).xyz * 2.0 - 1.0;
  let n = normalize(normalize(s.n) + vec3f(nt.x, 0.0, -nt.y) * 1.1);
  let alb = t * mat.color.rgb * (0.75 + lejano * 1.6);
  return vec4f(velo(ilumina(alb, n, s.mundo, 0.72, 0.0, 0.035, 1.0, 0.0), s.mundo), 1.0);
}
`;

// suelo de manzana: vertices con color y capa de textura
const SUELO = /* wgsl */`
@group(1) @binding(2) var tSuelo: texture_2d_array<f32>;
@group(1) @binding(3) var tNorm: texture_2d_array<f32>;
@group(1) @binding(4) var tRuido: texture_2d<f32>;
@vertex fn vs(v: Entra, @builtin(instance_index) i: u32) -> Sale { return coloca(v, i, v.pos, v.nor); }
@fragment fn fsSombra(s: Sale) {}
@fragment fn fs(s: Sale) -> @location(0) vec4f {
  let capa = i32(s.e.x + 0.5);
  let e = select(2.3, 2.7, s.e.x < 1.5);
  let m1 = textureSample(tRuido, m0, s.mundo.xz / 7.7).r - 0.74;
  let m2 = textureSample(tRuido, m0, s.mundo.zx / 31.0).r - 0.74;
  let a = textureSample(tSuelo, m0, s.mundo.xz / e, capa).rgb;
  let b = textureSample(tSuelo, m0, s.mundo.zx / (e * 3.7), capa).rgb;
  var alb = s.col * s.tinte * mix(a, b, 0.35) * (1.0 + m1 * 1.0 + m2 * 1.4);
  let nt = textureSample(tNorm, m0, s.mundo.xz / e, capa).xyz * 2.0 - 1.0;
  var n = normalize(s.n);
  n = normalize(n + vec3f(nt.x, 0.0, nt.y) * (1.0 - smoothstep(20.0, 42.0, distance(s.mundo, c.ojo.xyz))) * 0.9);
  return vec4f(velo(ilumina(alb, n, s.mundo, 0.85, 0.0, 0.03, 1.0, 0.0), s.mundo), 1.0);
}
`;

// terreno general: mezcla de tierra, arena, cesped, losa, bosque y grava segun el mapa; lejos, la foto aerea
const TERRENO = /* wgsl */`
@group(1) @binding(2) var tSuelo: texture_2d_array<f32>;
@group(1) @binding(3) var tNorm: texture_2d_array<f32>;
@group(1) @binding(4) var tRuido: texture_2d<f32>;
@group(1) @binding(5) var tClases: texture_2d<f32>;
@group(1) @binding(6) var tMosaico: texture_2d<f32>;
@vertex fn vs(v: Entra, @builtin(instance_index) i: u32) -> Sale { return coloca(v, i, v.pos, v.nor); }
@fragment fn fsSombra(s: Sale) {}
@fragment fn fs(s: Sale) -> @location(0) vec4f {
  let w = s.mundo;
  let n1 = textureSample(tRuido, m0, w.xz / 5.3).r;
  let n3 = textureSample(tRuido, m0, w.zx / 17.0).r;
  let n4 = textureSample(tRuido, m0, w.zx / 43.0).r;
  let n5 = textureSample(tRuido, m0, w.zx / 4.1).r;
  let dx = dpdx(w.xz); let dy = dpdy(w.xz);
  let mos = textureSample(tMosaico, mLineal, (w.xz - c.mosaico.xy) / c.mosaico.zw).rgb;
  var p = (w.xz - c.suelo.xy) / c.suelo.z - 0.5 + (vec2f(n1, n5) - 0.74) * 0.9;
  var f = fract(p); p = floor(p); f = smoothstep(vec2f(0.25), vec2f(0.75), f);
  var cw: array<f32, 6>;
  var ct = vec3f(0.0);
  for (var k = 0; k < 4; k++) {
    let o = vec2f(f32(k & 1), f32(k >> 1));
    let q = vec2i(clamp(p + o, vec2f(0.0), c.suelo2.xy - 1.0));
    let cl = i32(textureLoad(tClases, q, 0).r * 255.0 + 0.5);
    let wk = select(1.0 - f.x, f.x, (k & 1) == 1) * select(1.0 - f.y, f.y, k >= 2);
    var t = vec3f(1.0);
    if (cl == 1) { cw[1] += wk; }
    else if (cl == 2 || cl == 10 || cl == 11 || cl == 13) { cw[2] += wk; if (cl == 13 || cl == 10) { t = vec3f(1.12, 1.0, 0.86); } if (cl == 11) { t = vec3f(0.95, 1.12, 0.9); } }
    else if (cl == 3) { cw[4] += wk * 0.6; cw[2] += wk * 0.4; t = vec3f(0.82, 0.86, 0.72); }
    else if (cl == 4 || cl == 5) { cw[0] += wk; t = select(vec3f(1.0, 0.95, 0.82), vec3f(1.0, 0.86, 0.72), cl == 5); }
    else if (cl == 6 || cl == 7) { cw[3] += wk; if (cl == 6) { t = vec3f(0.82); } }
    else if (cl == 8) { cw[5] += wk; t = vec3f(0.86, 0.82, 0.76); }
    else if (cl == 12) { let g = smoothstep(0.58, 0.88, n3); cw[2] += wk * g; cw[0] += wk * (1.0 - g); t = vec3f(0.95, 0.95, 0.8); }
    else if (cl == 14) { let g = smoothstep(0.52, 0.86, n4); cw[5] += wk * g * 0.55; cw[3] += wk * (1.0 - g * 0.55); t = mix(vec3f(0.95, 0.94, 0.92), vec3f(0.80), g); }
    else if (cl == 16) { cw[3] += wk; t = vec3f(0.66, 0.66, 0.67); }
    else { let g = smoothstep(0.6, 0.9, n3); cw[2] += wk * g * 0.8; cw[0] += wk * (1.0 - g * 0.8); t = vec3f(1.0, 0.97, 0.85); }
    ct += wk * t;
  }
  let escalas = array<f32, 6>(3.1, 2.7, 2.3, 3.0, 2.6, 2.4);
  var b = vec3f(0.0);
  for (var k = 0; k < 6; k++) {
    let e = escalas[k];
    let q = textureSampleGrad(tSuelo, m0, w.xz / e, k, dx / e, dy / e).rgb;
    b += cw[k] * q;
  }
  var alb = b * ct * (0.88 + 0.24 * n4 / 0.75) * s.tinte;
  let d = distance(w, c.ojo.xyz);
  if (c.suelo.w > 0.5) { alb = mix(alb, mos * 0.84, smoothstep(160.0, 360.0, d)); }
  let n = normalize(s.n);
  return vec4f(velo(ilumina(alb, n, w, mix(0.92, 0.45, cw[1] * (1.0 - smoothstep(0.15, 0.55, w.y))), 0.0, 0.025, 1.0, 0.0), w), 1.0);
}
`;

// personas con esqueleto en la grafica: e = huesos, f = pesos, tinte.w de la instancia = fila en la textura de huesos
const GENTE = /* wgsl */`
@group(1) @binding(2) var tPiel: texture_2d<f32>;
@group(1) @binding(3) var tHuesos: texture_2d<f32>;
struct Cuerpo { piel: array<vec4f, 24>, cota: vec4f };
@group(1) @binding(4) var<uniform> cuerpo: Cuerpo;
@vertex fn vs(v: Entra, @builtin(instance_index) i: u32) -> Sale {
  let fila = i32(inst[i].c.w + 0.5);
  var a = vec4f(0.0); var b = vec4f(0.0); var d = vec4f(0.0);
  var piel = 0.0;
  for (var k = 0; k < 4; k++) {
    let w = v.f[k];
    let hueso = i32(v.e[k] + 0.5);
    piel += w * cuerpo.piel[hueso >> 2][hueso & 3];
    if (w < 0.01) { continue; }
    a += w * textureLoad(tHuesos, vec2i(hueso * 3, fila), 0);
    b += w * textureLoad(tHuesos, vec2i(hueso * 3 + 1, fila), 0);
    d += w * textureLoad(tHuesos, vec2i(hueso * 3 + 2, fila), 0);
  }
  let h = vec4f(v.pos, 1.0);
  let pos = vec3f(dot(a, h), dot(b, h), dot(d, h));
  let nor = vec3f(dot(a.xyz, v.nor), dot(b.xyz, v.nor), dot(d.xyz, v.nor));
  var s = coloca(v, i, pos, nor);
  s.e = vec4f(piel, 0.0, 0.0, 0.0);
  return s;
}
@fragment fn fsSombra(s: Sale) { if (textureSample(tPiel, m0, s.uv).a < 0.35) { discard; } }
@fragment fn fs(s: Sale, @builtin(front_facing) cara: bool) -> @location(0) vec4f {
  let t = textureSample(tPiel, m0, s.uv);
  if (t.a < 0.35) { discard; }
  var col = t.rgb;
  let tinte = s.tinte;
  let piel = s.e.x; let y = s.obj.y; let cota = cuerpo.cota;
  if (tinte.r > 1.5) { // uniforme pintado sobre la ropa
    let u = i32(tinte.r - 0.5); let lu = dot(col, vec3f(0.3, 0.59, 0.11)); let pecho = cota.y - 0.10;
    let franja = abs(s.obj.x) < 0.26 && y > pecho - 0.045 && y < pecho + 0.045;
    let dam = (floor(s.obj.x / 0.045) + floor((y - pecho) / 0.045) + 64.0) % 2.0;
    var k = vec3f(0.016, 0.034, 0.10);
    if (u == 1) { if (franja) { k = select(vec3f(0.02, 0.09, 0.42), vec3f(0.80, 0.80, 0.76), dam < 0.5); } }
    else if (u == 2) { k = vec3f(0.012, 0.018, 0.05); if (franja) { k = select(vec3f(0.42, 0.02, 0.03), vec3f(0.75, 0.75, 0.72), abs(y - pecho) < 0.014); } }
    else if (u == 3) { k = vec3f(0.20, 0.38, 0.62); if (franja) { k = select(vec3f(0.016, 0.05, 0.20), vec3f(0.85, 0.62, 0.04), dam < 0.5); } }
    else if (u == 4) { if (y >= pecho + 0.045) { k = vec3f(0.58, 0.72, 0.03); } if (franja) { k = select(vec3f(0.016, 0.034, 0.10), vec3f(0.80, 0.80, 0.76), dam < 0.5); } }
    else { k = vec3f(0.011, 0.013, 0.022); if (franja) { k = select(vec3f(0.38, 0.02, 0.05), vec3f(0.80, 0.80, 0.76), dam < 0.5); } }
    if (y < cota.x + 0.02) { k = vec3f(0.012, 0.016, 0.035); }
    if (y < mix(cota.w, cota.z, 0.45)) { k = vec3f(0.008); }
    col = mix(k * (0.75 + lu * 1.1), col, smoothstep(0.35, 0.65, piel));
  } else {
    let ropa = select(0.0, smoothstep(-0.035, 0.02, col.b - col.g), s.uv.x < 0.5 && s.uv.y < 0.667);
    if (mat.p.z > 0.5) { let lm = dot(col, vec3f(0.3, 0.59, 0.11)); col = mix(col, tinte * (0.35 + lm * 1.6), ropa); }
    else { col *= mix(vec3f(1.0), tinte, ropa); }
  }
  var n = normalize(s.n);
  if (!cara) { n = -n; }
  return vec4f(velo(ilumina(col, n, s.mundo, 0.62, 0.0, 0.03, 1.0, smoothstep(0.35, 0.65, piel) * 0.6), s.mundo), 1.0);
}
`;

// carrocerias y barcos: e = (clase de acabado, oclusion). La pintura y los asientos toman el color de la instancia.
const COCHE = /* wgsl */`
struct Acabados { a: array<vec4f, 24> };
@group(1) @binding(2) var<uniform> acab: Acabados;
@vertex fn vs(v: Entra, @builtin(instance_index) i: u32) -> Sale {
  var s = coloca(v, i, v.pos, v.nor);
  if (v.e.x > 0.5 && v.e.x < 1.5) { s.tinte = select(vec3f(1.0), inst[i].c.rgb, mat.p.y > 0.5); }
  return s;
}
@fragment fn fsSombra(s: Sale) {}
@fragment fn fs(s: Sale, @builtin(front_facing) cara: bool) -> @location(0) vec4f {
  let G = i32(s.e.x + 0.5);
  var col = s.col;
  if ((s.e.x < 0.5 || s.e.x > 1.5) && mat.p.y > 0.5) { col = s.col; } else if (mat.p.y > 0.5) { col = s.tinte; }
  col *= mat.color.rgb;
  var rugoso = acab.a[G].x; var metal = acab.a[G].y;
  var n = normalize(s.n);
  var emis = vec3f(0.0);
  if (!cara) { n = -n; col = vec3f(0.012); rugoso = 0.95; metal = 0.0; }
  let noche = c.sol.w;
  if (G == 5) { emis = vec3f(1.0, 0.94, 0.80) * (0.08 + noche * 1.75); }
  if (G == 6) { emis = vec3f(0.98, 0.03, 0.03) * (0.09 + noche * 1.25); }
  let pintura = G == 1 || G == 16;
  var color = ilumina(col, n, s.mundo, clamp(rugoso, 0.05, 1.0), metal, select(0.04, 0.09, pintura), clamp(s.e.y, 0.14, 1.0), 0.0) + emis;
  return vec4f(velo(color, s.mundo), mat.color.a);
}
`;

const MAR = /* wgsl */`
@vertex fn vs(v: Entra, @builtin(instance_index) i: u32) -> Sale { return coloca(v, i, v.pos, v.nor); }
fn onda(p: vec2f, d: vec2f, f: f32, v: f32) -> vec2f { return d * cos(dot(p, d) * f + c.ojo.w * v) * f; }
@fragment fn fs(s: Sale) -> @location(0) vec4f {
  let p = s.mundo.xz;
  let dist = distance(s.mundo, c.ojo.xyz);
  let lej = clamp(dist / 750.0, 0.0, 1.0);
  let g = onda(p, vec2f(0.82, 0.57), 0.18, 1.2) * 0.42 + onda(p, vec2f(-0.32, 0.95), 0.41, 1.85) * 0.22 + onda(p, vec2f(0.93, -0.36), 0.95, 2.5) * 0.10 + onda(p, vec2f(0.2, 0.98), 2.3, 3.4) * 0.035;
  let n = normalize(vec3f(-g.x * (1.0 - lej * 0.85), 1.0, -g.y * (1.0 - lej * 0.85)));
  let v = normalize(c.ojo.xyz - s.mundo);
  let fr = 0.03 + 0.97 * pow(clamp(1.0 - max(dot(n, v), 0.0), 0.0, 1.0), 5.0);
  let r = reflect(-v, n);
  let dia = 1.0 - c.sol.w * 0.9;
  let refl = reflejoCielo(vec3f(r.x, abs(r.y), r.z)) + c.solDisco.rgb * pow(max(dot(r, c.sol.xyz), 0.0), 220.0) * 6.0 * dia;
  let fondo = mix(vec3f(0.012, 0.16, 0.19), vec3f(0.006, 0.055, 0.12), smoothstep(30.0, 500.0, dist)) * dia;
  return vec4f(velo(mix(fondo, refl, fr), s.mundo), mix(0.93, 1.0, lej));
}
`;

const CIELO = /* wgsl */`
struct P { @builtin(position) p: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> P {
  let u = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  var s: P; s.p = vec4f(u * 2.0 - 1.0, 1.0, 1.0); s.uv = u * 2.0 - 1.0; return s;
}
fn azar(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453); }
fn ruido(p: vec2f) -> f32 {
  let i = floor(p); var f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(azar(i), azar(i + vec2f(1.0, 0.0)), f.x), mix(azar(i + vec2f(0.0, 1.0)), azar(i + vec2f(1.0, 1.0)), f.x), f.y);
}
@fragment fn fs(s: P) -> @location(0) vec4f {
  let w = c.ivp * vec4f(s.uv, 1.0, 1.0);
  let v = normalize(w.xyz / w.w - c.ojo.xyz);
  let y = max(v.y, 0.0);
  let sd = max(dot(v, c.sol.xyz), 0.0);
  let dia = 1.0 - c.sol.w;
  var col = mix(c.hor.rgb, c.zen.rgb, pow(y, 0.46));
  let mie = exp(-y * 9.0) * (0.38 + 0.62 * pow(sd, 3.0));
  col = mix(col, mix(c.hor.rgb * 1.06 + 0.01, c.solDisco.rgb * 0.9 + c.hor.rgb * 0.24, pow(sd, 2.5) * 0.78), mie * 0.68);
  col += c.solDisco.rgb * (pow(sd, 8.0) * 0.18 + pow(sd, 48.0) * 0.36) * dia;
  var nube = 0.0;
  if (v.y > 0.0) {
    var p = v.xz / (v.y + 0.12) * 1.4 + vec2f(c.ojo.w * 0.004, 0.0);
    var a = 0.5; var d = 0.0;
    for (var k = 0; k < 5; k++) { d += a * ruido(p); p = p * 2.13 + vec2f(3.1, 1.7); a *= 0.5; }
    nube = smoothstep(0.62 - c.lejos.y * 0.3, 0.86 - c.lejos.y * 0.25, d) * smoothstep(0.0, 0.14, v.y);
    let claro = (c.solDisco.rgb * 0.65 + vec3f(0.5, 0.52, 0.56)) * (1.0 - c.sol.w * 0.88) * (0.75 + 0.5 * smoothstep(0.5, 0.9, d));
    col = mix(col, claro, nube);
  }
  col += c.solDisco.rgb * (smoothstep(0.9995, 0.99975, dot(v, c.sol.xyz)) * 8.0) * (1.0 - nube) * dia;
  let sp = v.xz / (v.y + 0.4) * 230.0;
  col += vec3f(step(0.9962, azar(floor(sp))) * c.sol.w * smoothstep(0.05, 0.32, v.y) * (1.0 - nube) * 0.8);
  col = mix(col, c.niebla.rgb, (1.0 - smoothstep(0.0, 0.05, v.y)));
  return vec4f(col, 1.0);
}
`;

// contacto (oclusion en pantalla) y revelado con el tono neutro que usa el juego
export const REVELADO = COMUN + /* wgsl */`
@group(0) @binding(1) var tColor: texture_2d<f32>;
@group(0) @binding(2) var tFondo: texture_depth_multisampled_2d;
struct P { @builtin(position) p: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> P {
  let u = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  var s: P; s.p = vec4f(u * 2.0 - 1.0, 0.0, 1.0); s.uv = vec2f(u.x, 1.0 - u.y); return s;
}
fn punto(px: vec2i, tam: vec2f) -> vec3f {
  let q = clamp(px, vec2i(0), vec2i(tam) - 1);
  let z = textureLoad(tFondo, q, 0);
  let uv = (vec2f(q) + 0.5) / tam;
  let w = c.ivp * vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, z, 1.0);
  return w.xyz / w.w;
}
fn neutro(color: vec3f) -> vec3f {
  var k = color;
  let x = min(k.r, min(k.g, k.b));
  let quita = select(0.04, x - 6.25 * x * x, x < 0.08);
  k -= quita;
  let pico = max(k.r, max(k.g, k.b));
  if (pico < 0.76) { return k; }
  let d = 1.0 - 0.76;
  let nuevo = 1.0 - d * d / (pico + d - 0.76);
  k *= nuevo / pico;
  return mix(k, vec3f(nuevo), 1.0 - 1.0 / (0.15 * (pico - nuevo) + 1.0));
}
@fragment fn fs(s: P) -> @location(0) vec4f {
  let tam = vec2f(textureDimensions(tColor));
  let px = vec2i(s.p.xy);
  var color = textureLoad(tColor, px, 0).rgb;
  let p = punto(px, tam);
  let d = distance(p, c.ojo.xyz);
  if (d < 60.0) {
    let a0 = punto(px + vec2i(1, 0), tam) - p; let a1 = p - punto(px - vec2i(1, 0), tam);
    let b0 = punto(px + vec2i(0, 1), tam) - p; let b1 = p - punto(px - vec2i(0, 1), tam);
    let ex = select(a1, a0, dot(a0, a0) < dot(a1, a1));
    let ey = select(b1, b0, dot(b0, b0) < dot(b1, b1));
    var n = normalize(cross(ey, ex));
    if (dot(n, c.ojo.xyz - p) < 0.0) { n = -n; }
    let radio = clamp(tam.y * 0.45 / d, 4.0, 60.0);
    let giro = fract(52.9829 * fract(dot(s.p.xy, vec2f(0.0671106, 0.0058372)))) * 6.2832;
    var oc = 0.0;
    for (var k = 0; k < 10; k++) {
      let t = (f32(k) + 0.5) / 10.0; let a = giro + f32(k) * 2.39996;
      let q = punto(px + vec2i(vec2f(cos(a), sin(a)) * radio * sqrt(t)), tam) - p;
      let l = length(q);
      oc += max(dot(n, q) / (l + 1e-4) - 0.08, 0.0) * (1.0 - smoothstep(0.35, 1.1, l));
    }
    color *= 1.0 - clamp(oc / 10.0 * 1.8, 0.0, 0.65) * (1.0 - smoothstep(40.0, 60.0, d));
  }
  color = neutro(color * c.cieloL.w);
  let srgb = select(1.055 * pow(max(color, vec3f(0.0)), vec3f(0.41667)) - 0.055, color * 12.92, color <= vec3f(0.0031308));
  let q = s.uv - 0.5;
  return vec4f(srgb * (1.0 - dot(q, q) * 0.16), 1.0);
}
`;

const cabeza = COMUN + LUZ + VERTICE + MATERIAL;
export const VARIANTES = { std: cabeza + STD, fachada: cabeza + FACHADA, suelo: cabeza + SUELO, terreno: cabeza + TERRENO, gente: cabeza + GENTE, piso: cabeza + PISO, coche: cabeza + COCHE, mar: cabeza + MAR };
export const SOMBRA_CIELO = COMUN + LUZ + CIELO;

export const MIPS = /* wgsl */`
@group(0) @binding(0) var t: texture_2d<f32>;
@group(0) @binding(1) var m: sampler;
struct P { @builtin(position) p: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> P {
  let u = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  var s: P; s.p = vec4f(u * 2.0 - 1.0, 0.0, 1.0); s.uv = vec2f(u.x, 1.0 - u.y); return s;
}
@fragment fn fs(s: P) -> @location(0) vec4f { return textureSample(t, m, s.uv); }
`;
