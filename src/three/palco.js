// O plano de fundo do site: a wallita no palco, ao vivo, no estilo Pixel 3D dos vídeos.
// Sem música eles ficam de boa, olhando para o cursor; com o "tocar" ligado o palco segue a batida da atma Null.
// Quem usa é src/scripts/fundo.js, que só baixa este arquivo depois que a página já abriu.
import { THREE, K, PX, CAST } from './kit/index.js';
import { C, m, flat, put, box, cyl, grupo } from './modelos/pecas.js';
import { amplificador } from './modelos/amplificador.js';
import { LOGOS } from './modelos/logo-grande.js';

const clip = CAST.clip;
// atma Null, trecho de 1:19,5 a 1:56,8 (public/sounds/atma-null.mp3): 103 batidas por minuto, a primeira logo no começo
export const MUSICA = { batida: 0.582524, inicio: 0.012, fim: 37.1 };
const T = MUSICA.batida;
// onde a banda para junto (em batidas): ninguém se mexe nesses buracos, e a volta é um golpe só
const PARADAS = [[3.02, 3.96], [11.02, 11.5], [19.5, 19.98], [27.5, 27.98], [34.75, 34.98], [43.02, 43.96], [51.02, 51.96], [59.27, 59.98]];
const parado = (b) => { for (const [a, z] of PARADAS) if (b > a && b < z) return K.smooth(a, a + 0.12, b) * (1 - K.smooth(z - 0.16, z, b)); return 0; };
const GRITOS = [[4, 3.4], [12, 2.6], [20, 3.4], [35, 4.2], [44, 3.4], [52, 3.4]];   // [batida, quantas batidas dura]

const LUGAR = { augusto: [-2.35, 0, 1.6, 13], davi: [2.3, 0, 1.25, -15], raphael: [0, 0.34, -0.95, 0] };
// o que tem que caber na área livre da tela, em unidades da cena
export const QUADRO = { larg: 11.2, alt: 9.7, meio: [0, 3.36, 0] };
const DIST = 44, ARFAGEM = 8;

export function criarPalco(canvas, { reduzido = false, transparente = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: transparente, powerPreference: 'low-power', premultipliedAlpha: false, preserveDrawingBuffer: transparente });
  const px = PX.create({ W: 64, H: 64, renderer }, { fov: 17, near: 12, far: 90, outline: '#070a06', edge: 0.07 });
  px.transparent = transparente;

  // ---------------------------------------------------------------- fundo: um clarão verde pontilhado, com raios bem de leve
  const luz = px.setBackdrop(`uniform vec3 tom[6]; uniform vec2 meio; uniform float raio, giro, forca;
    void main(){ vec2 d = floor(gl_FragCoord.xy) - meio; d.y *= 1.12; float r = length(d) / raio, a = atan(d.y, d.x);
      float faixa = step(0.5, fract(a / 6.2831853 * 14.0 + giro));
      float v = (1.0 - smoothstep(0.05, 1.5, r)) * (3.3 + forca) + faixa * 0.42 * smoothstep(0.12, 0.5, r) * (1.0 - smoothstep(0.7, 1.55, r));
      float i = floor(v), f = clamp((v - i - 0.5) / 0.6 + 0.5, 0.0, 1.0); int k = int(min(i + step(pxBayer(gl_FragCoord.xy), f), 5.0));
      gl_FragColor = vec4(tom[k], 0.0); }`, {
    tom: { value: ['#0b0d0b', '#0d130c', '#111b0e', '#162510', '#1d3212', '#274513'].map((h) => new THREE.Vector3(...PX.rgb(h))) },
    meio: { value: new THREE.Vector2() }, raio: { value: 100 }, giro: { value: 0 }, forca: { value: 0 } });

  // ---------------------------------------------------------------- palco
  const cena = grupo(), chao = m(['#0b120b', '#101a10', '#172516', '#20331d', '#2d4826'], 60, { level: -0.82, pool: [0, 0, 0.5, 0.6, 5.6, 0.98] });
  put(cena, cyl(5.35, 5.35, 0.3, 56), chao, 0, -0.15, 0);
  put(cena, cyl(5.42, 5.42, 0.1, 56), flat('#6bb90e', 61), 0, -0.2, 0);
  put(cena, cyl(5.3, 5.05, 0.4, 56), m(['#0b0f0b', '#121a11', '#1b2719', '#263724'], 62), 0, -0.45, 0);
  put(cena, cyl(2.15, 2.15, 0.34, 40), m(['#101810', '#182617', '#22361f', '#2f4a29'], 63, { level: -0.1 }), 0, 0.17, -0.95);
  put(cena, cyl(2.18, 2.18, 0.07, 40), flat('#4c8f0d', 64), 0, 0.3, -0.95);

  // caixas de som verdes, uma pilha de cada lado
  for (const s of [-1, 1]) { const baixo = amplificador(), alto = amplificador(); baixo.scale.setScalar(0.92); alto.scale.setScalar(0.74); baixo.position.set(s * 3.55, 0.99, -1.75); alto.position.set(s * 3.62, 2.72, -1.78); baixo.rotation.y = -s * 0.24; alto.rotation.y = -s * 0.34; cena.add(baixo, alto); }

  // treliça com o letreiro e os refletores
  const ferro = m(['#141a15', '#222b23', '#374338', '#55645a'], 66), tubo = (x, y, z, w, h, d) => put(cena, box(w, h, d), ferro, x, y, z);
  for (const s of [-1, 1]) { tubo(s * 4.5, 2.75, -2.6, 0.13, 5.5, 0.13); tubo(s * 4.12, 2.75, -2.6, 0.13, 5.5, 0.13); for (let i = 0; i < 7; i++) { const d = tubo(s * 4.31, 0.44 + i * 0.77, -2.6, 0.08, 0.8, 0.08); d.rotation.z = (i % 2 ? 1 : -1) * 0.44; } }
  tubo(0, 5.52, -2.6, 9.2, 0.13, 0.13); tubo(0, 5.2, -2.6, 9.2, 0.13, 0.13); for (let i = 0; i < 14; i++) { const d = tubo(-3.96 + i * 0.61, 5.36, -2.6, 0.06, 0.5, 0.06); d.rotation.z = (i % 2 ? 1 : -1) * 0.95; }
  const refletores = [-3.3, -2.35, 2.35, 3.3].map((x, i) => { const g = grupo(); put(g, cyl(0.17, 0.25, 0.46, 12), m(C.carvao, 68), 0, -0.1, 0); put(g, cyl(0.21, 0.21, 0.05, 12), flat('#e6ffc0', 69), 0, -0.34, 0); g.position.set(x, 4.98, -2.35); cena.add(g);
    // o facho: um cone que apaga conforme desce
    const geo = new THREE.CylinderGeometry(0.2, 1.1, 5.8, 20, 1, true), pos = geo.attributes.position, cor = new Float32Array(pos.count * 3);
    for (let j = 0; j < pos.count; j++) { const v = pos.getY(j) > 0 ? 1 : 0; cor[j * 3] = cor[j * 3 + 1] = cor[j * 3 + 2] = v; } geo.setAttribute('color', new THREE.BufferAttribute(cor, 3)); geo.translate(0, -3.25, 0);
    const facho = new THREE.Mesh(geo, PX.fx(i % 2 ? '#a6df4b' : '#6bb90e', { alpha: 0.1, add: 1, vertexColors: true })); g.add(facho); return { g, facho, x, i }; });

  // letreiro: o logo da banda em pé sobre a treliça, com espessura (fatias escuras atrás da frente verde).
  // O desenho é trocado conforme a tela para 1 ponto do logo valer sempre 1 pixel da grade.
  const letreiro = grupo(); letreiro.position.set(0, 6.4, -2.2); cena.add(letreiro);
  const desenhoDoLogo = ({ w, h, bits }, cor, borda) => { const b = Uint8Array.from(atob(bits), (c) => c.charCodeAt(0)), tem = (x, y) => x >= 0 && y >= 0 && x < w && y < h && (b[(y * w + x) >> 3] >> (7 - ((y * w + x) & 7))) & 1;
    return K.canvasTex(w + 2, h + 2, (c) => { for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) { const eu = tem(x, y); if (!eu && !(borda && (tem(x - 1, y) || tem(x + 1, y) || tem(x, y - 1) || tem(x, y + 1)))) continue;
      c.fillStyle = !eu ? borda : cor.length > 1 && !tem(x, y - 1) ? cor[2] : cor.length > 1 && !tem(x, y + 1) ? cor[0] : cor[cor.length > 1 ? 1 : 0]; c.fillRect(x + 1, y + 1, 1, 1); } }); };
  const montaLetreiro = (tam) => { if (letreiro.userData.tam === tam) return; letreiro.userData.tam = tam; letreiro.clear(); const L = LOGOS[tam], fatia = PX.tex(desenhoDoLogo(L, ['#23420c'], '#0b1506'), { id: 88 }), frente = PX.tex(desenhoDoLogo(L, ['#4c8f0d', '#6bb90e', '#b6ea5c'], '#0b1506'), { id: 88 }), geo = new THREE.PlaneGeometry(L.w + 2, L.h + 2);
    for (let i = 5; i >= 0; i--) { const q = new THREE.Mesh(geo, i ? fatia : frente); q.position.z = -i * 1.6; letreiro.add(q); } px.relayer(letreiro); };

  // ---------------------------------------------------------------- a banda
  const A = CAST.actor(CAST.WALLITA.augusto), D = CAST.actor(CAST.WALLITA.davi), R = CAST.actor(CAST.WALLITA.raphael);
  const mic = CAST.mic(), gtr = CAST.guitar(), bat = CAST.drums({ logo: CAST.logo(36), logoScale: 0.027 });
  A.joint.handR.add(mic); D.joint.chest.add(gtr); R.joint.handL.add(CAST.stick()); R.joint.handR.add(CAST.stick());
  bat.position.fromArray(LUGAR.raphael);
  // ondas do grito e poeira no ar
  const ondas = [0, 1, 2].map(() => { const o = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 5, 36), PX.fx('#c8f27a', { alpha: 0 })); o.visible = false; cena.add(o); return o; });
  const sorte = K.rng(7), po = Array.from({ length: 46 }, () => [sorte.range(-6.4, 6.4), sorte.range(0.2, 6.6), sorte.range(-3, 3.4), sorte.range(0.04, 0.16), sorte.range(0, 6.28)]);
  const poGeo = new THREE.BufferGeometry(); poGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(po.length * 3), 3)); const poeira = new THREE.Points(poGeo, PX.fx('#8fbf4a', { size: 1, alpha: 0.75 })); poeira.frustumCulled = false; cena.add(poeira);
  px.add(cena, bat, A.group, D.group, R.group);

  // ---------------------------------------------------------------- movimentos (sempre em função do tempo t, em segundos)
  const mus = { t0: 1e9, t1: -1e9 }, golpes = { augusto: -99, davi: -99, raphael: -99 }, olhar = { x: 0, y: 0, ax: 0, ay: 0 };
  const forcaMus = (t) => (t < mus.t0 ? 0 : K.smooth(mus.t0 - 0.02, mus.t0 + 0.16, t)) * (1 - K.smooth(mus.t1, mus.t1 + 0.6, t));
  const env = (t, t0, dura, ent = 0.12, sai = 0.35) => K.smooth(t0, t0 + ent, t) * (1 - K.smooth(t0 + dura, t0 + dura + sai, t));
  const olha = (p, k) => { p.head[1] += olhar.x * 24 * k; p.head[0] += olhar.y * 11 * k; p.chest[1] += olhar.x * 6 * k; return p; };
  const LEVE = 0.92;   // segundos por batida quando ninguém pediu música

  // bateria: um padrão de 8 batidas, com os buracos das paradas tirados
  const padrao = CAST.hits(T, 0, 64, { every: 4, R: [['crash', 0], ['ride', 0.5], ['ride', 1], ['ride', 1.5], ['ride', 2], ['ride', 2.5], ['ride', 3], ['ride', 3.5]], L: [['snare', 1], ['snare', 2], ['snare', 3]], kick: [0, 0.5, 1.5, 2, 2.5, 3.5] });
  const vale = (s) => { const b = s / T + 1e-4; return !PARADAS.some(([a, z]) => b > a && b < z - 0.02); };
  const TOQUE = { L: padrao.L.filter((h) => vale(h[0])), R: padrao.R.filter((h) => vale(h[0])), kick: padrao.kick.filter(vale) };
  const CALMO = CAST.hits(LEVE, 0, 4, { every: 4, R: [['ride', 0], ['ride', 1], ['ride', 2], ['ride', 3]], L: [['snare', 2]], kick: [0] });
  const repete = (h, per, t) => { const n = Math.floor(t / per), mv = (a) => [-1, 0, 1].flatMap((k) => a.map((e) => (Array.isArray(e) ? [e[0] + (n + k) * per, e[1]] : e + (n + k) * per))); return { L: mv(h.L), R: mv(h.R), kick: mv(h.kick) }; };
  const VIRADA = (() => { const L = [], Rr = [], kick = []; for (let i = 0; i < 8; i++) (i % 2 ? L : Rr).push([0.25 + i * 0.11, i < 4 ? 'snare' : i % 2 ? 'snare' : 'ride']); Rr.push([1.25, 'crash']); L.push([1.25, 'crash']); kick.push(0.25, 0.69, 1.25); return { L, R: Rr, kick }; })();
  const soma = (h, t0) => ({ L: h.L.map((e) => [e[0] + t0, e[1]]), R: h.R.map((e) => [e[0] + t0, e[1]]), kick: h.kick.map((e) => e + t0) });

  const augusto = (t) => {
    let p = olha(clip.hold(t, { seed: 1 }), 1); const w = forcaMus(t), s = t - mus.t0, b = s / T;
    if (w > 0) { const q = clip.bang(s, { beat: T, amp: 32 * (1 - 0.8 * parado(b)) }), h = clip.hold(s); q.handR = h.handR; q.elbowR = h.elbowR; q.aimR = h.aimR; let g = q; for (const [b0, d] of GRITOS) { const u = s - b0 * T, len = d * T; if (u > -0.8 && u < len + 0.8) g = CAST.mix(q, clip.scream(u, { len }), K.smooth(-0.5, -0.2, u) * (1 - K.smooth(len + 0.1, len + 0.4, u))); } p = CAST.mix(p, g, w); }
    const u = t - golpes.augusto - 0.45; if (u > -0.5 && u < 2.4) p = CAST.mix(p, clip.scream(u, { len: 1.5 }), K.smooth(-0.45, -0.2, u) * (1 - K.smooth(1.65, 2.0, u)));
    return p; };
  const davi = (t) => {
    let p = olha(clip.strum(t, { beat: LEVE, per: 1, amp: 0.1 }), 0.8); p.head[0] += 3 * Math.sin(t * 1.7); const w = Math.max(forcaMus(t) * (1 - 0.85 * parado((t - mus.t0) / T)), env(t, golpes.davi, 2.3)), s = t - (t >= mus.t0 && forcaMus(t) > 0 ? mus.t0 : golpes.davi), bt = forcaMus(t) > 0 ? T : 0.36;
    if (w > 0) { const q = clip.strum(s, { beat: bt, per: 2 }), h = clip.bang(s, { beat: bt, amp: 37 }); q.head = h.head; q.chest = [h.chest[0], q.chest[1], 0]; q.hip = h.hip; q.hipR = h.hipR; q.brow = -0.4; q.mouth = 0.3; p = CAST.mix(p, q, w); }
    return p; };
  const toqueDe = (t) => { if (t - golpes.raphael < 1.7 && t >= golpes.raphael) return soma(VIRADA, golpes.raphael); if (forcaMus(t) > 0.5) return soma(TOQUE, mus.t0); return repete(CALMO, LEVE * 4, t); };
  let toque = CALMO;
  const raphael = (t) => { const viva = t - golpes.raphael < 1.7 && t >= golpes.raphael, w = forcaMus(t); const p = clip.drum(t - (w > 0.5 ? mus.t0 : 0), { beat: w > 0.5 ? T : LEVE, pads: bat.userData.pads, hits: desloca(toque, w > 0.5 ? mus.t0 : 0) }); if (!viva && w < 0.5) { p.mouth = 0.4; olha(p, 0.7); } return p; };
  const desloca = (h, d) => (d ? { L: h.L.map((e) => [e[0] - d, e[1]]), R: h.R.map((e) => [e[0] - d, e[1]]), kick: h.kick.map((e) => e - d) } : h);

  // ---------------------------------------------------------------- câmera: o palco fica centrado na área livre da tela
  const cam = { giro: 0, alvo: 0, w: 64, h: 64, cel: 1, foco: { x: 0, y: 0, w: 64, h: 64 }, un: 1 };
  const tamanho = (larg, alt, foco, dpr = 1) => {
    const uni = Math.min(foco.w / QUADRO.larg, foco.h / QUADRO.alt);                           // pontos de tela por unidade da cena
    const cel = Math.max(1, Math.round((uni >= 125 ? 3 : uni >= 54 ? 2 : 1) * dpr)) / dpr, w = Math.ceil(larg / cel), h = Math.ceil(alt / cel);
    Object.assign(cam, { w, h, cel, foco, un: uni / cel }); renderer.setPixelRatio(1); renderer.setSize(w, h, false); canvas.style.width = w * cel + 'px'; canvas.style.height = h * cel + 'px'; px.resize(w, h);
    const fx = (foco.x + foco.w / 2) / cel, fy = (foco.y + foco.h / 2) / cel; px.camera.setViewOffset(w, h, Math.round(w / 2 - fx), Math.round(h / 2 - fy), w, h);
    cam.fov = 2 * Math.atan(h / cam.un / 2 / DIST) * 180 / Math.PI; luz.meio.value.set(Math.round(fx), Math.round(h - fy + 0.9 * cam.un)); luz.raio.value = Math.max(6.4 * cam.un, 60);
    montaLetreiro(Object.keys(LOGOS).map(Number).filter((n) => n <= cam.un * 3.6).pop() || 64); letreiro.scale.setScalar(1 / cam.un);
  };

  const v = new THREE.Vector3(), v2 = new THREE.Vector3();
  const desenha = (t) => {
    const w = forcaMus(t), b = (t - mus.t0) / T, pulso = w * Math.exp(-(b - Math.floor(b)) * 5) * (1 - parado(b)), gesto = Math.max(env(t, golpes.augusto + 0.4, 1.4), 0);
    toque = toqueDe(t);
    A.pose(t, augusto, () => LUGAR.augusto); D.pose(t, davi, () => LUGAR.davi); CAST.wear(gtr, D.now); R.pose(t, raphael, () => LUGAR.raphael); bat.play(t, toque);
    // refletores balançam devagar; com a música, na batida
    for (const r of refletores) { r.g.rotation.z = -Math.sign(r.x) * 0.2 + 0.14 * Math.sin(t * (0.5 + 0.9 * w) + r.i * 1.7); r.g.rotation.x = -0.34 + 0.08 * Math.cos(t * 0.6 + r.i); r.facho.material.setAlpha(0.13 + 0.05 * Math.sin(t * 0.8 + r.i * 2) + 0.24 * pulso); }
    luz.giro.value = t * (0.012 + 0.02 * w); luz.forca.value = 0.15 * Math.sin(t * 0.7) + 0.9 * pulso;
    for (let i = 0; i < po.length; i++) { const q = po[i]; poGeo.attributes.position.setXYZ(i, q[0] + 0.25 * Math.sin(t * 0.4 + q[4]), 0.2 + (q[1] + t * q[3]) % 6.4, q[2]); } poGeo.attributes.position.needsUpdate = true;
    // o grito empurra o ar
    const voz = K.clamp(A.now.mouth * 1.6 - 0.5) * (w > 0.5 || gesto > 0 ? 1 : 0); A.at('mouth', v); A.at('chest', v2);
    ondas.forEach((o, i) => { const f = (t * 1.7 + i / 3) % 1, a = voz * (1 - f) * 0.6; o.visible = a > 0.02; if (!o.visible) return; o.position.copy(v).add(v2.set(0.35 * f * 1.6, 0.05, f * 2.6)); o.scale.setScalar(0.3 + 1.5 * f); o.rotation.y = LUGAR.augusto[3] * Math.PI / 180; o.material.setAlpha(a); });
    const respira = reduzido ? 0 : 2.2 * Math.sin(t * 0.21);
    px.camera.near = DIST - 16; px.camera.far = DIST + 18; px.camera.fov = cam.fov; px.orbit(cam.giro + respira, ARFAGEM + olhar.ay * -1.5, DIST, QUADRO.meio, cam.fov);
    px.render();
  };

  // ponto da tela (em pontos CSS) -> quem está ali
  const quem = (x, y) => { let melhor = null, z = 1e9; for (const [nome, at] of [['augusto', A], ['davi', D], ['raphael', R]]) { at.at('chest', v); const d = v.distanceTo(px.camera.position), p = px.project([v.x, v.y + 0.45, v.z]), dx = (x / cam.cel - p[0]) / (cam.un * 1.0), dy = (y / cam.cel - p[1]) / (cam.un * 1.9); if (dx * dx + dy * dy < 1 && d < z) { melhor = nome; z = d; } } return melhor; };
  const topo = (nome) => { const at = { augusto: A, davi: D, raphael: R }[nome]; at.at('top', v); const p = px.project([v.x, v.y, v.z]); return [p[0] * cam.cel, p[1] * cam.cel]; };

  return { tamanho, desenha, quem, topo, mus, golpes, olhar, cam, forcaMus, PAPEL: { augusto: 'AUGUSTO, VOCAL', davi: 'DAVI, GUITARRA', raphael: 'RAPHAEL, BATERIA' }, renderer, solido: () => { px.transparent = false; }, fim: () => { px.dispose(); renderer.dispose(); } };
}
