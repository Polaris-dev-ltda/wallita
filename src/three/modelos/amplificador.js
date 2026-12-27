// O amplificador verde do vídeo do alto-falante: é o ícone de Áudio e também fica no palco.
import { THREE } from '../kit/index.js';
import { C, VERDE, m, flat, put, box, cylZ, latheZ, bola, grupo } from './pecas.js';

export function amplificador() {
  const g = grupo(), cab = m(C.verde, 70), W = 1.9, H = 1.95, D = 0.95;
  put(g, box(W, H, D), cab, 0, -0.1, 0); put(g, box(W - 0.22, 1.36, 0.08), m(C.carvao, 72), 0, -0.3, D / 2);
  put(g, box(W - 0.22, 0.27, 0.08), m(C.papel, 73), 0, 0.64, D / 2);
  for (let i = 0; i < 4; i++) put(g, cylZ(0.075, 0.075, 0.1, 10), m(C.carvao, 74), -0.06 + i * 0.24, 0.64, D / 2 + 0.07); put(g, box(0.36, 0.09, 0.03), flat(VERDE, 75), -0.55, 0.64, D / 2 + 0.05);
  put(g, new THREE.TorusGeometry(0.6, 0.06, 6, 30), m(C.aco, 76), 0, -0.3, D / 2 + 0.05);
  put(g, latheZ([[0.18, 0.0], [0.57, 0.13], [0.57, 0.17], [0.18, 0.05]], 30), m(C.osso, 77, { soft: 0.5 }), 0, -0.3, D / 2 - 0.02);
  put(g, bola(0.21, 14).scale(1, 1, 0.55), m(C.verde, 78, { spec: 0.12, level: 0.1 }), 0, -0.3, D / 2 + 0.08);
  for (const x of [-1, 1]) for (const y of [-1, 1]) put(g, box(0.24, 0.24, 0.24), m(C.aco, 79, { spec: 0.1 }), x * (W / 2 - 0.08), -0.1 + y * (H / 2 - 0.08), D / 2 - 0.07);
  put(g, box(0.62, 0.09, 0.2), m(C.carvao, 80), 0, 1.02, 0); for (const x of [-0.27, 0.27]) put(g, box(0.09, 0.14, 0.2), m(C.carvao, 80), x, 0.94, 0); return g;
}
