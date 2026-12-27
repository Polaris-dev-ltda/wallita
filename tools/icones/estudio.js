// Fotografa os ícones 3D: window.foto(nome, tamanho, quadros, giro) -> imagem PNG com os quadros lado a lado, fundo transparente.
import { THREE, PX } from '../../src/three/kit/index.js';
import { ICONES, POSE } from '../../src/three/modelos/icones.js';

const cv = document.createElement('canvas'), renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: false, preserveDrawingBuffer: true, premultipliedAlpha: false });
window.nomes = Object.keys(ICONES);
window.foto = (nome, T, quadros = 1, linhas = true) => {
  renderer.setPixelRatio(1); renderer.setSize(T, T, false);
  const px = PX.create({ W: T, H: T, renderer }, { fov: 16, near: 2, far: 40, outline: '#070a06', edge: T < 40 ? 0.12 : 0.07 });
  px.transparent = true; px.noLines = !linhas;
  const [yaw, esc] = POSE[nome], g = ICONES[nome](T), rig = new THREE.Group(); g.scale.setScalar(esc); rig.add(g); px.add(rig);
  const out = document.createElement('canvas'); out.width = T * quadros; out.height = T; const c = out.getContext('2d');
  for (let i = 0; i < quadros; i++) { rig.rotation.y = -yaw * Math.PI / 180 + i / quadros * Math.PI * 2; px.orbit(0, 15, 10.4, [0, 0, 0], 16); px.render(); c.drawImage(cv, i * T, 0); }
  px.dispose(); return out.toDataURL('image/png');
};
window.pronto = true;
