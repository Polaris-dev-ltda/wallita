// Cores (do escuro para o claro) e atalhos de geometria dos modelos do site.
import { THREE, PX } from '../kit/index.js';

export const C = {
  verde: ['#17300a', '#2f5c0b', '#4c8f0d', '#6bb90e', '#a6df4b', '#e6ffc0'],
  verdeEsc: ['#0f2107', '#1c3c09', '#2f5c0b', '#44820c'],
  papel: ['#7d7860', '#b3ac90', '#dcd6bd', '#f4f1e4', '#fffdf4'],
  carvao: ['#14161b', '#20232b', '#30343f', '#454b58', '#69727f'],
  aco: ['#2a322d', '#4a564e', '#748278', '#a3b0a5', '#d2dcd2', '#f6faf3'],
  latao: ['#5e4510', '#a07a1a', '#d9ae2c', '#ffd13a', '#fff0a8'],
  caixa: ['#4a2e14', '#7a5226', '#a8763b', '#cf9d5a', '#ecc486'],
  verm: ['#4d0f12', '#8c1c1f', '#c93430', '#ef6a55', '#ffb39c'],
  osso: ['#8a8468', '#bdb596', '#e4dec6', '#f8f5e8'],
};
export const PRETO = '#0b0d0b', PAPEL = '#f4f1e4', VERDE = '#6bb90e', LIMA = '#a6df4b';
export const m = (ramp, id, o = {}) => PX.mat(ramp, { id, ...o }), flat = (hex, id, o = {}) => PX.flat(hex, { id, ...o });
export const put = (g, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, mat); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); g.add(q); return q; };
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (r0, r1, h, s = 20) => new THREE.CylinderGeometry(r0, r1, h, s);
export const cylZ = (r0, r1, h, s = 24) => cyl(r0, r1, h, s).rotateX(Math.PI / 2);
export const latheZ = (p, s = 32) => PX.lathe(p, s).rotateX(Math.PI / 2);
export const bola = (r, s = 16) => new THREE.SphereGeometry(r, s, Math.round(s * 0.7));
export const forma = (pts, d, o = {}) => { const s = new THREE.Shape(); pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]))); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 8, ...o }); g.translate(0, 0, -d / 2); return g; };
export const placa = (tex, k, mat = {}) => new THREE.Mesh(new THREE.PlaneGeometry(tex.userData.w * k, tex.userData.h * k), PX.tex(tex, { side: THREE.FrontSide, ...mat }));
export const grupo = () => new THREE.Group();
