// Os ícones do site, modelados em 3D com o kit Pixel 3D (o mesmo dos vídeos da banda).
// Cada função devolve um grupo de uns 2,4 de altura, virado para +Z e centrado na origem.
// tools/icones/render.mjs gira cada um e grava public/img/icones-*.webp: no site eles são só imagem, sem custo de 3D.
import { THREE, K, PX, CAST } from '../kit/index.js';
import { C, PRETO, PAPEL, VERDE, LIMA, m, flat, put, box, cyl, cylZ, latheZ, bola, forma, placa, grupo } from './pecas.js';
import { amplificador } from './amplificador.js';

// o logo certo para cada tamanho de ícone: 1 ponto do desenho = 1 pixel da grade, senão as garras somem
const logoDe = (T, grande, medio) => (T >= 64 ? [[grande], 0.05] : T >= 48 ? [[medio], 0.066] : [[13], 0.1]);


export const ICONES = {
  // Lixeira: lata verde com a tampa pulando e um disco jogado dentro (a gente RECICLA)
  lixeira() {
    const g = grupo(), lata = m(C.verde, 10, { spec: 0.1 }), friso = m(C.verdeEsc, 12), tampa = m(C.verde, 14, { spec: 0.14, level: 0.06 });
    put(g, PX.lathe([[0, -1.1], [0.6, -1.1], [0.76, 0.36], [0.66, 0.36], [0.54, -0.98], [0, -0.98]], 24), lata);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + 0.3, q = put(g, box(0.09, 1.16, 0.06), friso, Math.sin(a) * 0.695, -0.38, Math.cos(a) * 0.695); q.rotation.order = 'YXZ'; q.rotation.set(0.11, a, 0); }
    put(g, new THREE.TorusGeometry(0.76, 0.07, 6, 28).rotateX(Math.PI / 2), lata, 0, 0.36, 0);
    const disco = grupo(); put(disco, cylZ(0.5, 0.5, 0.05, 26), m(C.carvao, 20, { spec: 0.1 })); put(disco, cylZ(0.2, 0.2, 0.07, 18), m(C.latao, 21)); disco.position.set(0.22, 0.52, 0.1); disco.rotation.set(-0.15, 0.25, 0.2); g.add(disco);
    const t = grupo(); put(t, PX.lathe([[0, 0.2], [0.42, 0.16], [0.82, 0.02], [0.86, -0.1], [0, -0.1]], 24), tampa); put(t, new THREE.TorusGeometry(0.2, 0.055, 6, 14, Math.PI), m(C.carvao, 16), 0, 0.17, 0);
    t.position.set(-0.22, 0.86, 0); t.rotation.z = 0.42; g.add(t); return g;
  },
  // Fotos: câmera
  fotos() {
    const g = grupo(), corpo = m(C.carvao, 30, { spec: 0.05 });
    put(g, box(2.1, 1.24, 0.66), corpo, 0, -0.16, 0); put(g, box(2.14, 0.34, 0.7), m(C.verde, 32), 0, 0.3, 0);
    put(g, box(0.78, 0.34, 0.56), corpo, 0, 0.62, 0); put(g, box(0.4, 0.17, 0.05), m(C.papel, 36, { level: 0.2 }), 0, 0.63, 0.3);
    put(g, cyl(0.15, 0.15, 0.14, 14), m(C.verm, 34, { spec: 0.1 }), 0.72, 0.53, 0); put(g, cyl(0.18, 0.18, 0.1, 14), m(C.aco, 35, { spec: 0.2 }), -0.72, 0.52, 0);
    put(g, latheZ([[0, -0.1], [0.56, -0.1], [0.56, 0.3], [0.46, 0.38], [0.4, 0.3], [0.4, 0.2], [0, 0.2]], 28), m(C.aco, 38, { spec: 0.18 }), 0, -0.18, 0.33);
    put(g, bola(0.42, 20).scale(1, 1, 0.42), m(['#07130c', '#0e2a18', '#1b5230', '#3aa35c', '#dffff0'], 40, { spec: 0.3, shine: 40 }), 0, -0.18, 0.5);
    put(g, box(0.2, 0.12, 0.04), flat(LIMA, 42), 0.78, -0.5, 0.34); return g;
  },
  // Vídeos: TV de tubo com o play na tela
  videos() {
    const g = grupo(), corpo = m(C.verde, 50, { spec: 0.05 });
    put(g, box(2.05, 1.5, 0.7), corpo, 0, -0.2, 0.12); put(g, box(1.6, 1.16, 0.6), m(C.verdeEsc, 51), 0, -0.2, -0.46);
    put(g, box(1.42, 1.2, 0.08), m(C.papel, 52), -0.22, -0.2, 0.48); put(g, box(1.22, 1.0, 0.08), flat('#0a1a10', 54), -0.22, -0.2, 0.5);
    put(g, forma([[-0.24, -0.32], [-0.24, 0.32], [0.34, 0]], 0.1), m(C.papel, 56, { level: 0.35 }), -0.22, -0.2, 0.58);
    for (const [y, r] of [[0.22, C.latao], [-0.12, C.papel]]) put(g, cylZ(0.12, 0.12, 0.12, 14), m(r, 58), 0.76, y, 0.5);
    for (let i = 0; i < 3; i++) put(g, box(0.28, 0.045, 0.04), m(C.carvao, 59), 0.76, -0.46 - i * 0.12, 0.48);
    for (const s of [-1, 1]) { put(g, cyl(0.028, 0.028, 0.72, 6), m(C.aco, 60), s * 0.27, 0.86, 0, 0, 0, -s * 0.62); put(g, bola(0.075, 8), m(C.latao, 61), s * 0.49, 1.16, 0); put(g, box(0.16, 0.2, 0.3), m(C.carvao, 62), s * 0.7, -1.04, 0.1); }
    return g;
  },
  // Áudio: o amplificador verde do vídeo do alto-falante (o mesmo que fica no palco)
  audio: () => amplificador(),
  // Agenda: calendário de mesa com o dia do show marcado
  agenda() {
    const g = grupo(), a = grupo();
    put(a, box(1.9, 1.95, 0.3), m(C.papel, 90, { level: 0.06 }), 0, -0.1, 0); put(a, box(1.94, 0.5, 0.36), m(C.verm, 92), 0, 0.66, 0);
    for (const x of [-0.52, 0.52]) { put(a, new THREE.TorusGeometry(0.17, 0.05, 6, 16).rotateY(Math.PI / 2), m(C.aco, 94, { spec: 0.2 }), x, 0.94, 0); }
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const show = r === 1 && c === 2; put(a, box(show ? 0.4 : 0.27, show ? 0.4 : 0.24, show ? 0.12 : 0.05), show ? m(C.verde, 97, { level: 0.2 }) : m(['#6e7a5c', '#8b9774'], 96), -0.63 + c * 0.42, 0.12 - r * 0.42, 0.17); }
    a.rotation.x = -0.12; g.add(a); return g;
  },
  // Downloads: pasta com a seta para baixo
  downloads() {
    const g = grupo(), fundo = m(C.latao, 100, { level: -0.16 }), frente = m(C.latao, 102);
    put(g, forma([[-1.08, -0.86], [1.08, -0.86], [1.08, 0.6], [0.08, 0.6], [-0.12, 0.84], [-1.08, 0.84]], 0.14), fundo, 0, 0, -0.2);
    put(g, box(1.8, 1.2, 0.08), m(C.papel, 101), 0.04, 0.06, -0.04, 0, 0, 0.03); put(g, box(2.2, 1.24, 0.14), frente, 0, -0.3, 0.18, 0.16, 0, 0);
    put(g, forma([[-0.17, 0.62], [0.17, 0.62], [0.17, 0.1], [0.44, 0.1], [0, -0.44], [-0.44, 0.1], [-0.17, 0.1]], 0.2), m(C.verde, 104, { level: 0.1 }), 0, -0.3, 0.42, 0.1, 0, 0); return g;
  },
  // Leia-me: folha com texto e um lápis
  leiame() {
    const g = grupo();
    put(g, forma([[-0.78, -1.1], [0.78, -1.1], [0.78, 0.66], [0.36, 1.1], [-0.78, 1.1]], 0.16), m(C.papel, 110, { level: 0.08 }), -0.1, 0, 0);
    put(g, forma([[0.36, 1.1], [0.36, 0.66], [0.78, 0.66]], 0.08), m(C.papel, 112, { level: -0.28 }), -0.1, 0, 0.08);
    [[0.72, 0.6, C.verde], [0.38, 1.1, 0], [0.12, 1.0, 0], [-0.14, 1.14, 0], [-0.4, 0.8, 0], [-0.66, 1.02, 0]].forEach(([y, w, r]) => put(g, box(w, r ? 0.16 : 0.1, 0.05), r ? m(r, 114, { level: 0.1 }) : m(['#5b7a34', '#7d9a55'], 115), -0.76 + w / 2, y - 0.06, 0.1));
    const l = grupo(); put(l, cyl(0.13, 0.13, 1.25, 6), m(C.latao, 116), 0, 0.1, 0); put(l, cyl(0.13, 0.03, 0.28, 6), m(C.caixa, 117, { level: 0.2 }), 0, -0.66, 0); put(l, cyl(0.045, 0.01, 0.1, 6), m(C.carvao, 118), 0, -0.79, 0); put(l, cyl(0.135, 0.135, 0.1, 6), m(C.aco, 119), 0, 0.77, 0); put(l, cyl(0.13, 0.13, 0.16, 6), m(C.verm, 120), 0, 0.89, 0);
    l.position.set(0.66, -0.36, 0.3); l.rotation.z = -0.42; g.add(l); return g;
  },
  // Secreto: a caveira
  secreto() {
    const g = grupo(), osso = m(C.osso, 130), furo = flat('#0a120a', 132);
    put(g, CAST.merge([bola(0.95, 22).scale(1, 0.92, 0.98).translate(0, 0.28, -0.02), box(1.06, 0.5, 0.8).translate(0, -0.42, 0.2), bola(0.36, 12).scale(1, 0.8, 0.9).translate(-0.5, -0.2, 0.5), bola(0.36, 12).scale(1, 0.8, 0.9).translate(0.5, -0.2, 0.5)]), osso);
    for (const s of [-1, 1]) { put(g, bola(0.29, 14).scale(1, 1.04, 0.5), furo, s * 0.39, 0.16, 0.78); put(g, bola(0.1, 10), flat(LIMA, 134), s * 0.37, 0.12, 0.93); }
    put(g, forma([[-0.13, -0.12], [0.13, -0.12], [0, 0.15]], 0.16), furo, 0, -0.2, 0.86);
    const j = grupo(); put(j, box(0.92, 0.3, 0.62), osso, 0, 0, 0); for (let i = 0; i < 4; i++) { put(j, box(0.17, 0.17, 0.08), m(C.papel, 136 + (i % 2), { level: 0.2 }), -0.33 + i * 0.22, 0.17, 0.31); put(g, box(0.17, 0.17, 0.08), m(C.papel, 138 + (i % 2), { level: 0.2 }), -0.33 + i * 0.22, -0.68, 0.6); }
    j.position.set(0, -1.04, 0.2); j.rotation.x = 0.1; g.add(j); return g;
  },
  // Stuff: a motosserra do "como soar igual à wallita"
  stuff() {
    const g = grupo(), a = grupo(), v = m(C.verde, 150, { spec: 0.06 }), pr = m(C.carvao, 152);
    put(a, box(1.0, 0.72, 0.62), v, -0.55, -0.1, 0); put(a, box(0.62, 0.3, 0.5), v, -0.62, 0.36, 0); put(a, cylZ(0.26, 0.26, 0.7, 18), m(C.aco, 154, { spec: 0.14 }), -0.62, -0.1, 0); put(a, cylZ(0.12, 0.12, 0.76, 12), pr, -0.62, -0.1, 0);
    const lam = new THREE.Shape(); lam.moveTo(0, -0.23); lam.lineTo(1.35, -0.23); lam.absarc(1.35, 0, 0.23, -Math.PI / 2, Math.PI / 2, false); lam.lineTo(0, 0.23); lam.closePath();
    const lg = new THREE.ExtrudeGeometry(lam, { depth: 0.1, bevelEnabled: false, curveSegments: 10 }); lg.translate(0, 0, -0.05); put(a, lg, m(C.aco, 156, { spec: 0.1, level: 0.08 }), -0.06, -0.14, 0);
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) put(a, box(0.1, 0.1, 0.16), pr, 0.04 + i * 0.18, -0.14 + s * 0.27, 0); for (let i = 0; i < 4; i++) { const t = -0.9 + i * 0.6; put(a, box(0.1, 0.1, 0.16), pr, 1.29 + Math.cos(t) * 0.27, -0.14 + Math.sin(t) * 0.27, 0, 0, 0, t); }
    put(a, new THREE.TorusGeometry(0.4, 0.075, 6, 18, Math.PI * 1.05), pr, -0.16, 0.24, 0, 0, Math.PI / 2, 0); put(a, new THREE.TorusGeometry(0.33, 0.085, 6, 16, Math.PI), pr, -1.02, -0.06, 0, 0, 0, Math.PI / 2); put(a, box(0.1, 0.16, 0.05), m(C.verm, 158), -0.3, 0.38, 0.3);
    a.position.set(-0.12, 0.06, 0); a.scale.setScalar(1.06); a.rotation.z = 0.46; g.add(a); return g;
  },
  // Tabs: a caixa "Oficial Tabs" com as partituras saindo
  tabs(T = 64) {
    const g = grupo(), lado = m(C.carvao, 170), dentro = m(C.caixa, 172);
    put(g, box(1.66, 1.2, 1.2), lado, 0, -0.5, 0); put(g, box(1.54, 0.1, 1.08), m(['#1c1108', '#2a1a0c'], 171), 0, 0.12, 0);
    for (const [x, z, rx, rz, w, d] of [[0, 0.78, 0.85, 0, 1.66, 0.5], [0, -0.78, -0.85, 0, 1.66, 0.5], [1.0, 0, 0, -0.75, 0.5, 1.2], [-1.0, 0, 0, 0.75, 0.5, 1.2]]) put(g, box(w, 0.06, d), dentro, x, 0.05 + (x ? 0.02 : -0.06), z, rx, 0, rz);
    const folha = (x, y, z, rz, ry) => { const f = grupo(); put(f, box(0.84, 1.1, 0.05), m(C.papel, 174 + Math.round(z * 4 + 2), { level: 0.1 })); for (let i = 0; i < 3; i++) { put(f, box(0.62, 0.05, 0.03), flat('#5a6352', 180), 0, 0.34 - i * 0.28, 0.035); put(f, box(0.1, 0.13, 0.04), flat(VERDE, 181), -0.18 + i * 0.17, 0.26 - i * 0.28, 0.035); } f.position.set(x, y, z); f.rotation.set(-0.1, ry, rz); g.add(f); };
    folha(0.34, 0.5, -0.28, -0.24, -0.1); folha(-0.32, 0.58, 0.06, 0.2, 0.1);
    const lg = placa(CAST.logo(...logoDe(T, 21, 17)[0]), logoDe(T, 21, 17)[1], { id: 170 }); lg.position.set(0, -0.5, 0.61); g.add(lg); return g;
  },
  // Merch: a camiseta branca com o logo
  merch(T = 64) {
    const g = grupo(), s = new THREE.Shape();
    s.moveTo(-0.62, -1.08); s.lineTo(0.62, -1.08); s.lineTo(0.64, 0.24); s.lineTo(0.94, 0.02); s.lineTo(1.26, 0.44); s.lineTo(0.66, 0.98); s.lineTo(0.32, 1.06); s.quadraticCurveTo(0, 0.68, -0.32, 1.06); s.lineTo(-0.66, 0.98); s.lineTo(-1.26, 0.44); s.lineTo(-0.94, 0.02); s.lineTo(-0.64, 0.24); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.26, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.05, bevelSegments: 2, curveSegments: 10 }); geo.translate(0, 0, -0.13); put(g, geo, m(C.papel, 190, { level: 0.1 }));
    const gola = new THREE.Shape(); gola.moveTo(-0.34, 1.1); gola.quadraticCurveTo(0, 0.68, 0.34, 1.1); gola.lineTo(0.24, 1.12); gola.quadraticCurveTo(0, 0.84, -0.24, 1.12); gola.closePath(); const gg = new THREE.ExtrudeGeometry(gola, { depth: 0.46, bevelEnabled: false, curveSegments: 8 }); gg.translate(0, 0, -0.23); put(g, gg, m(C.verde, 192));
    for (const x of [-1, 1]) put(g, box(0.56, 0.1, 0.46), m(C.verde, 193), x * 1.1, 0.23, 0, 0, 0, x * 0.92);
    const [[n], k] = logoDe(T, 21, 17), lg = placa(CAST.logo(n, { line: false, fill: '#4c8f0d' }), k, { id: 190 }); lg.position.set(0, -0.12, 0.235); g.add(lg); return g;
  },
  // wallita brawl.exe: o fliperama
  brawl() {
    const g = grupo(), perfil = [[-0.62, -1.2], [0.62, -1.2], [0.62, -0.34], [0.86, -0.12], [0.8, 0.04], [0.42, 0.1], [0.24, 0.74], [0.56, 0.86], [0.56, 1.22], [-0.62, 1.22]];
    const miolo = forma(perfil, 1.36); miolo.rotateY(-Math.PI / 2); put(g, miolo, m(C.carvao, 200));
    for (const x of [-0.74, 0.74]) { const l = forma(perfil.map(([a, b]) => [a * 1.05 + 0.02, b * 1.03]), 0.13); l.rotateY(-Math.PI / 2); put(g, l, m(C.verde, 202), x, 0, 0); }
    const tela = K.canvasTex(24, 16, (c) => { c.fillStyle = '#0d2412'; c.fillRect(0, 0, 24, 16); c.fillStyle = '#17451f'; c.fillRect(0, 12, 24, 4); const p = (x, y, w, h, k) => { c.fillStyle = k; c.fillRect(x, y, w, h); }; p(2, 1, 8, 2, LIMA); p(14, 1, 6, 2, '#ff5fa8'); p(5, 5, 3, 3, '#f3bf96'); p(5, 8, 3, 5, LIMA); p(8, 8, 3, 1, LIMA); p(16, 5, 3, 3, '#f3bf96'); p(16, 8, 3, 5, '#ff5fa8'); p(11, 6, 2, 2, PAPEL); p(10, 9, 1, 1, '#ffd13a'); p(13, 4, 1, 1, '#ffd13a'); });
    tela.userData = { w: 24, h: 16 }; const t = placa(tela, 0.054, { id: 204 }); t.position.set(0, 0.42, 0.36); t.rotation.x = -0.27; g.add(t);
    put(g, box(1.3, 0.3, 0.05), m(C.latao, 206, { level: 0.14 }), 0, 1.04, 0.58); put(g, box(0.9, 0.1, 0.03), flat(PRETO, 207), 0, 1.04, 0.62);
    put(g, cyl(0.035, 0.035, 0.24, 8), m(C.aco, 208), -0.34, 0.12, 0.62); put(g, bola(0.13, 12), m(C.verm, 209, { spec: 0.14 }), -0.34, 0.28, 0.62);
    [[0.1, C.latao], [0.34, C.verm], [0.56, C.verde]].forEach(([x, r], i) => put(g, cyl(0.09, 0.09, 0.08, 12), m(r, 210 + i, { level: 0.1 }), x, 0.1, 0.62 + (i % 2) * 0.06, 0.15));
    put(g, box(0.5, 0.36, 0.04), m(C.aco, 214), 0, -0.72, 0.63); put(g, box(0.05, 0.16, 0.03), flat(PRETO, 215), 0.1, -0.7, 0.67); put(g, box(0.05, 0.16, 0.03), flat(PRETO, 215), -0.1, -0.7, 0.67); return g;
  },
  // Vírus (botão da barra): bichinho verde bravo
  virus() {
    const g = grupo(), v = m(C.verde, 220, { spec: 0.06, soft: 0.1 });
    put(g, bola(0.9, 22), v);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, n = new THREE.Vector3(Math.cos(a), Math.sin(a), 0), q = put(g, cyl(0.15, 0.19, 0.42, 6), v, n.x * 0.98, n.y * 0.98, 0); q.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n); }
    for (const s of [-1, 1]) { put(g, box(0.36, 0.42, 0.2), flat(PAPEL, 224, { noLine: true }), s * 0.34, 0.12, 0.84); put(g, box(0.16, 0.24, 0.1), flat(PRETO, 226, { noLine: true }), s * 0.27, 0.06, 0.96); }
    put(g, box(0.62, 0.16, 0.14), flat(PRETO, 228, { noLine: true }), 0, -0.4, 0.86); return g;
  },
  // Papel de parede (botão da barra): quadro com paisagem
  parede() {
    const g = grupo(); put(g, box(2.2, 1.76, 0.24), m(C.verde, 230)); put(g, box(1.84, 1.4, 0.1), flat('#10283a', 232), 0, 0, 0.1);
    put(g, cylZ(0.24, 0.24, 0.06, 18), m(C.latao, 234, { level: 0.3 }), 0.48, 0.32, 0.17); put(g, forma([[-0.92, -0.7], [0.5, -0.7], [-0.24, 0.3]], 0.06), m(C.verde, 236, { level: 0.1 }), 0, 0, 0.18); put(g, forma([[-0.1, -0.7], [0.92, -0.7], [0.92, -0.34], [0.5, 0.02]], 0.06), m(C.verdeEsc, 238, { level: 0.25 }), 0, 0, 0.22); return g;
  },
  // Desenhar (botão da barra): lápis
  desenhar() {
    const g = grupo(), l = grupo(); put(l, cyl(0.32, 0.32, 1.5, 6), m(C.verde, 240)); put(l, cyl(0.32, 0.07, 0.56, 6), m(C.caixa, 242, { level: 0.2 }), 0, -1.03, 0); put(l, cyl(0.12, 0.01, 0.22, 6), m(C.carvao, 244), 0, -1.28, 0); put(l, cyl(0.335, 0.335, 0.2, 6), m(C.aco, 246, { spec: 0.1 }), 0, 0.84, 0); put(l, cyl(0.31, 0.31, 0.3, 6), m(C.verm, 248), 0, 1.08, 0); l.rotation.z = -0.72; l.scale.setScalar(0.94); g.add(l); return g;
  },
};
// quanto cada um vira na pose parada (graus) e o tamanho: ajuste fino para todos parecerem do mesmo peso
export const POSE = {
  lixeira: [-20, 1.0], fotos: [-28, 1.0], videos: [-28, 0.98], audio: [-28, 0.98], agenda: [-26, 1.0], downloads: [-26, 1.0], leiame: [-24, 1.0], secreto: [-26, 0.98], stuff: [-14, 1.0], tabs: [-30, 1.0], merch: [-22, 1.0], brawl: [-32, 0.95], virus: [-14, 1.0], parede: [-26, 1.0], desenhar: [0, 1.0],
};
