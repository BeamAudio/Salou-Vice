// hoja de contactos de un modelo tal como lo dibuja el juego
import * as THREE from 'three';
import { lee, decodifica, junta, geometria, material } from '../../src/veh.js';
window.ver = (b64, nom, o = {}) => {
  const C = lee(Uint8Array.from(atob(b64), c => c.charCodeAt(0))), W = 1500, H = 1000, r = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); r.setScissorTest(true); r.toneMapping = THREE.ACESFilmicToneMapping;
  const s = new THREE.Scene(); s.background = new THREE.Color('#b9c6d2');
  const es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 d; void main(){ float y=normalize(d).y; vec3 c = y>0. ? mix(vec3(1.1,1.0,.86), vec3(.16,.34,.72), pow(y,.45)) : mix(vec3(.5,.42,.32), vec3(.06,.055,.05), min(1.,-y*4.)); c+=vec3(1.5)*smoothstep(.93,1.,dot(normalize(d),normalize(vec3(.4,.7,.5)))); gl_FragColor=vec4(c,1.); }' })));
  s.environment = new THREE.PMREMGenerator(r).fromScene(es, 0, .1, 100).texture;
  const sun = new THREE.DirectionalLight('#ffedd0', 2.6); sun.position.set(4, 7, 5); s.add(sun, new THREE.HemisphereLight('#c4dcff', '#a08f78', 1.1));
  const suelo = new THREE.Mesh(new THREE.CircleGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#5d6066', roughness: .9 })); suelo.position.y = -.002; s.add(suelo);
  const mats = [material({ value: 0 }), material({ value: 0 }, true)];
  const M = C[nom], R = C['r_' + nom], grupo = lod => {
    const partes = [{ d: decodifica(M.lod[lod]) }];
    if (R) { const rd = decodifica(R.lod[lod]), [zf, zr] = M.eje; for (const [z, e] of [[M.wb, zf], [-M.wb, zr]]) for (const sx of e ? [-1, 1] : [0]) partes.push({ d: rd, x: sx * e, y: M.r, z, esp: sx > 0 }); }
    if (M.helice) partes.push({ d: decodifica(C.helice.lod[lod]), x: 0, y: M.helice[1], z: M.helice[0] });
    for (const p of M.extra || []) partes.push({ d: decodifica(C[p[0]].lod[lod]), x: p[1], y: p[2], z: p[3], esp: p[4] });
    return geometria(junta(partes), o.color || '#1b5fa8', o.color2);
  };
  const g0 = grupo(o.lod || 0); if (o.noao) g0.attributes.ao.array.fill(255); const mesh = new THREE.Mesh(g0, mats); s.add(mesh);
  const bb = g0.boundingBox, c = bb.getCenter(new THREE.Vector3()), rad = bb.getSize(new THREE.Vector3()).length() / 2;
  const vistas = o.vistas || [[38, 12, 1], [-90, 2, 1], [142, 16, 1], [0, 4, .8], [180, 6, .8], [55, 55, 1]];
  const nc = o.nc || 2, nf = Math.ceil(vistas.length / nc), w = W / nc, h = H / nf;
  vistas.forEach(([az, el, k, tx, ty, tz], i) => {
    const cam = new THREE.PerspectiveCamera(o.fov || 26, w / h, .05, 300), a = az * Math.PI / 180, e = el * Math.PI / 180, dist = rad / Math.tan(13 * Math.PI / 180) * k * (o.d || .82), t = new THREE.Vector3(tx ?? c.x, ty ?? c.y, tz ?? c.z);
    cam.position.set(t.x + Math.sin(a) * Math.cos(e) * dist, t.y + Math.sin(e) * dist, t.z + Math.cos(a) * Math.cos(e) * dist); cam.lookAt(t);
    const x = (i % nc) * w, y = H - h * (Math.floor(i / nc) + 1); r.setViewport(x, y, w, h); r.setScissor(x, y, w, h); r.render(s, cam);
  });
  return Object.fromEntries(M.lod.map((l, i) => [i, l.i / 3]));
};
