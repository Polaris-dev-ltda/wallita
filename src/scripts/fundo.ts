// O palco 3D: só baixa e só roda quando a pessoa escolhe "Palco 3D" no papel de parede. A foto do palco (14 KB) entra antes, o 3D troca de lugar com ela
// e descansa sozinho quando não dá para ver: aba escondida, papel de parede de foto ou janela em tela cheia no celular.
import { abertasAgora, celular } from './janelas';
import type { criarPalco as Criar } from '../three/palco';
const canvas = document.getElementById('fundo') as HTMLCanvasElement, alvo = document.getElementById('palco')!, nome = document.getElementById('nome')!, movimento = document.getElementById('movimento') as HTMLInputElement;
const musica = document.getElementById('musica') as HTMLAudioElement, tocar = document.getElementById('tocar')!, barraTempo = tocar.querySelector<HTMLElement>('.tempo')!, textos = document.querySelectorAll<HTMLElement>('[data-tocar-texto]');
type Membro = 'augusto' | 'davi' | 'raphael';
let palco: ReturnType<typeof Criar> | null = null, INICIO = 0, t = 3, antes = 0, custo = 0, mouse = { x: 0, y: 0 }, giroSolto = 0, tocandoDesde = 0;

const medidas = () => { const r = alvo.getBoundingClientRect(); palco?.tamanho(innerWidth, innerHeight, { x: r.left, y: r.top, w: r.width, h: r.height }, devicePixelRatio || 1); };
const vendo = () => !document.hidden && document.body.classList.contains('com-palco') && !(celular.matches && abertasAgora().length);

async function comeca() {
  try {
    const m = await import('../three/palco'); INICIO = m.MUSICA.inicio; palco = m.criarPalco(canvas); medidas(); palco.desenha(t); document.body.classList.add('com-3d');
    canvas.addEventListener('webglcontextlost', () => { document.body.classList.remove('com-3d'); palco = null; }); requestAnimationFrame(passo); setTimeout(dica, 3500);
    if (!musica.paused) { palco.mus.t0 = t - Math.max(0, musica.currentTime - INICIO); palco.mus.t1 = 1e9; }
    let espera = 0; const refaz = () => { cancelAnimationFrame(espera); espera = requestAnimationFrame(() => { medidas(); if (vendo()) palco?.desenha(t); }); }; new ResizeObserver(refaz).observe(alvo); addEventListener('resize', refaz);
  } catch (e) { console.warn('Sem 3D neste aparelho: fica a foto do palco.', e); }
}

function passo(agora: number) {
  if (!palco) return; requestAnimationFrame(passo);
  const cheio = !musica.paused || arrastando || agora - ultimoToque < 2600, parado = !movimento.checked && !cheio;
  // com música vai liso; parado, 24 quadros por segundo bastam. Se o aparelho sofrer, desce mais
  const quadro = cheio ? (custo > 18 ? 42 : 16) : custo > 18 ? 83 : 41, dt = agora - antes; if (dt < quadro - 4 || !vendo()) { if (!vendo()) antes = agora; return; }
  antes = agora; if (parado) { if (agora - ultimoMouse > 400) return; } else t += Math.min(dt, 120) / 1000;
  if (!musica.paused && musica.currentTime > 0) { const erro = musica.currentTime - INICIO - (t - palco.mus.t0); if (Math.abs(erro) > 0.03) palco.mus.t0 -= erro; }
  const o = palco.olhar, k = 1 - Math.exp(-dt / 160); o.x += (mouse.x - o.x) * k; o.y += (mouse.y - o.y) * k; o.ay = o.y;
  if (!arrastando) { palco.cam.alvo += giroSolto * dt; giroSolto *= Math.exp(-dt / 260); palco.cam.alvo += (Math.round(palco.cam.alvo / 360) * 360 + mouse.x * 7 - palco.cam.alvo) * (agora - ultimoToque > 3500 ? 1 - Math.exp(-dt / 900) : 0); }
  palco.cam.giro += (palco.cam.alvo - palco.cam.giro) * (1 - Math.exp(-dt / 90));
  const a = performance.now(); palco.desenha(t); custo += (performance.now() - a - custo) * 0.08; if (!nome.hidden) poeNome();
}

// ---- mouse e dedo: os três olham para o cursor, arrastar gira o palco, clicar em alguém faz ele agir
let arrastando = false, ultimoToque = -9999, ultimoMouse = -9999, sobre: Membro | null = null, x0 = 0, andou = 0, xa = 0;
const poeNome = () => { if (!palco || !sobre) return; const [x, y] = palco.topo(sobre), r = alvo.getBoundingClientRect(); nome.style.transform = `translate(${Math.round(x - r.left)}px, ${Math.round(y - r.top - 4)}px)`; };
const aponta = (m: Membro | null) => { sobre = m; nome.hidden = !m; alvo.style.cursor = m ? 'pointer' : ''; if (m && palco) { nome.textContent = palco.PAPEL[m]; poeNome(); } };
addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; ultimoMouse = performance.now(); const r = alvo.getBoundingClientRect(); mouse = { x: Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (r.width * 0.75))), y: Math.max(-1, Math.min(1, (e.clientY - r.top - r.height * 0.55) / (r.height * 0.7))) }; });
alvo.addEventListener('pointermove', (e) => { if (arrastando) { const d = e.clientX - xa; xa = e.clientX; andou = Math.max(andou, Math.abs(e.clientX - x0)); if (palco && andou > 5) { palco.cam.alvo -= d * 0.45; giroSolto = -d * 0.012; ultimoToque = performance.now(); if (sobre) aponta(null); } } else if (e.pointerType === 'mouse' && palco) aponta(palco.quem(e.clientX, e.clientY) as Membro | null); });
alvo.addEventListener('pointerleave', () => { if (!arrastando) aponta(null); });
alvo.addEventListener('pointerdown', (e) => { if (!palco) return; arrastando = true; x0 = xa = e.clientX; andou = 0; giroSolto = 0; alvo.setPointerCapture(e.pointerId); });
const solta = (e: PointerEvent) => { if (!arrastando) return; arrastando = false; if (andou > 5 || !palco || e.type === 'pointercancel') return; const m = palco.quem(e.clientX, e.clientY) as Membro | null; if (!m) return; palco.golpes[m] = t; ultimoToque = performance.now(); aponta(m); if (e.pointerType !== 'mouse') setTimeout(() => { if (sobre === m) aponta(null); }, 1900); };
alvo.addEventListener('pointerup', solta); alvo.addEventListener('pointercancel', solta);

// uma dica, uma vez só: dá para mexer com eles
const dica = () => { if (!palco || sobre || ultimoToque > 0 || !musica.paused || abertasAgora().length || !vendo()) return; aponta('davi'); nome.textContent = 'ME CUTUCA'; setTimeout(() => { if (nome.textContent === 'ME CUTUCA') aponta(null); }, 4200); };

// ---- tocar: o trecho da atma Null, com a banda na batida
function estado(tocando: boolean) { tocar.setAttribute('aria-pressed', String(tocando)); for (const x of textos) x.textContent = tocando ? 'PARAR' : x.closest('#tocar') ? 'TOCAR' : 'TOCAR TRECHO'; if (!tocando) barraTempo.style.width = '0'; }
musica.addEventListener('timeupdate', () => { if (!musica.paused) barraTempo.style.width = (musica.currentTime / (musica.duration || 37)) * 100 + '%'; });
for (const b of document.querySelectorAll('[data-tocar]')) b.addEventListener('click', () => { if (musica.paused) { musica.currentTime = 0; musica.play().catch(() => estado(false)); } else musica.pause(); });
musica.addEventListener('playing', () => { estado(true); if (palco) { palco.mus.t0 = t - Math.max(0, musica.currentTime - INICIO); palco.mus.t1 = 1e9; tocandoDesde = t; } });
for (const f of ['pause', 'ended']) musica.addEventListener(f, () => { estado(false); if (palco) palco.mus.t1 = t; });
document.addEventListener('janela:abre', (e) => { if (['brawl', 'stuff', 'videos'].includes((e as CustomEvent).detail.id)) musica.pause(); });

// começa quando o palco vira o papel de parede; quem pediu para economizar dados fica com a foto dele
const economiza = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData; let chamado = false;
const liga = () => { if (!document.body.classList.contains('com-palco')) { aponta(null); return; } if (!chamado && !economiza) { chamado = true; comeca(); } };
document.addEventListener('fundo:muda', liga); liga();
