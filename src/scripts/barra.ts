// Menu, relógio, papel de parede e desenhar na tela
import { calmo } from './janelas';
import { criaPincel } from './pincel';
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const guarda = { le: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, poe: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* navegador sem memória: segue sem guardar */ } }, tira: (k: string) => { try { localStorage.removeItem(k); } catch { /* idem */ } } };

/** Sons curtos do site: um de cada vez. */
const efeito = $<HTMLAudioElement>('efeito');
export function som(nome: 'inicio' | 'merch' | 'fogos', repete = false) { efeito.src = efeito.dataset[nome]!; efeito.loop = repete; efeito.volume = 0.7; efeito.play().catch(() => {}); }
export const calaSom = () => efeito.pause();

// ---- menu e painel do papel de parede: abrem em cima da barra e fecham com clique fora ou ESC
const folhas: [HTMLElement, HTMLElement][] = [[$('inicio'), $('menu')], [document.querySelector<HTMLElement>('[data-barra="parede"]')!, $('painelParede')]];
const abreFolha = (n: number, sim: boolean) => { const [b, f] = folhas[n]; f.hidden = !sim; b.setAttribute('aria-expanded', String(sim)); };
folhas.forEach(([b, f], n) => { b.addEventListener('click', () => { const abrir = f.hidden; folhas.forEach((_, m) => abreFolha(m, m === n && abrir)); if (n === 0 && abrir) som('inicio'); if (n === 1 && abrir) embaralha(); }); });
document.addEventListener('pointerdown', (e) => folhas.forEach(([b, f], n) => { if (!f.hidden && !f.contains(e.target as Node) && !b.contains(e.target as Node)) abreFolha(n, false); }));
document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (!$('desenho').hidden) { e.preventDefault(); fechaDesenho(); return; } folhas.forEach(([b, f], n) => { if (!f.hidden) { e.preventDefault(); abreFolha(n, false); b.focus(); } }); }, true);
$('menu').addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('a')) abreFolha(0, false); });
document.querySelector('[data-fecha-folha]')!.addEventListener('click', () => abreFolha(1, false));

// ---- relógio
const relogio = $('relogio'), hora = () => { relogio.textContent = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }; hora(); setInterval(hora, 5000);

// ---- papel de parede: a imagem inteira estica até a borda, de propósito
const foto = $('fotoFundo'), paredes = $('paredes');
function parede(url: string, marca = url, salva = true) {
  const palco = url === 'palco'; if (palco) url = ''; document.body.classList.toggle('com-palco', palco); $('chavePalco').hidden = !palco;
  foto.hidden = !url; foto.style.backgroundImage = url ? `url("${(window as Window & { ARQ?: Record<string, string> }).ARQ?.[url] ?? url}")` : ''; document.body.classList.toggle('com-foto', !!url);
  for (const b of paredes.querySelectorAll<HTMLElement>('[data-parede]')) b.setAttribute('aria-pressed', String(b.dataset.parede === marca));
  if (salva) { if (marca) guarda.poe('wallita-parede', marca); else guarda.tira('wallita-parede'); } document.dispatchEvent(new Event('fundo:muda'));
}
const embaralha = () => { const f = [...paredes.querySelectorAll('.mistura')]; for (let i = f.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [f[i], f[j]] = [f[j], f[i]]; } paredes.append(...f); };
paredes.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return; if (b.id === 'mandarFoto') $('arquivoFoto').click(); else parede(b.dataset.parede!); });
let ultima = ''; const daPessoa = (f?: File | null) => { if (!f || !f.type.startsWith('image/')) return; if (ultima) URL.revokeObjectURL(ultima); ultima = URL.createObjectURL(f); parede(ultima, 'sua', false); };
$<HTMLInputElement>('arquivoFoto').addEventListener('change', (e) => { const i = e.target as HTMLInputElement; daPessoa(i.files?.[0]); i.value = ''; });
let dentro = 0; const temArquivo = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
addEventListener('dragenter', (e) => { if (temArquivo(e)) { dentro++; $('solte').hidden = false; } }); addEventListener('dragleave', (e) => { if (temArquivo(e) && --dentro <= 0) { dentro = 0; $('solte').hidden = true; } });
addEventListener('dragover', (e) => { if (temArquivo(e)) e.preventDefault(); }); addEventListener('drop', (e) => { if (!temArquivo(e)) return; e.preventDefault(); dentro = 0; $('solte').hidden = true; daPessoa(e.dataTransfer!.files[0]); });
const guardada = guarda.le('wallita-parede'); if (guardada && paredes.querySelector(`[data-parede="${CSS.escape(guardada)}"]`)) parede(guardada);

const chave = $<HTMLInputElement>('movimento'); chave.checked = guarda.le('wallita-movimento') !== 'nao' && !calmo.matches;
chave.addEventListener('change', () => { guarda.poe('wallita-movimento', chave.checked ? 'sim' : 'nao'); document.dispatchEvent(new Event('fundo:muda')); });

// ---- desenhar por cima de tudo
const quadro = $('desenho'), tela = $('telaDesenho') as unknown as HTMLCanvasElement, pincel = criaPincel(tela); let cor = '#ff0000';
document.querySelector('[data-barra="desenhar"]')!.addEventListener('click', () => { folhas.forEach((_, n) => abreFolha(n, false)); quadro.hidden = false; pincel.ajusta(); pincel.liga(); $('fechaDesenho').focus({ preventScroll: true }); });
function fechaDesenho() { quadro.hidden = true; pincel.desliga(); }
$('fechaDesenho').addEventListener('click', fechaDesenho); $('limparDesenho').addEventListener('click', () => pincel.limpa());
for (const b of quadro.querySelectorAll<HTMLElement>('[data-cor]')) b.addEventListener('click', () => { cor = b.dataset.cor!; for (const o of quadro.querySelectorAll('[data-cor]')) o.setAttribute('aria-pressed', String(o === b)); });
const riscos = new Map<number, [number, number]>(), ponto = (e: PointerEvent): [number, number] => [e.clientX, e.clientY];
const risca = (e: PointerEvent) => { const de = riscos.get(e.pointerId); if (!de) return; const ate = ponto(e); pincel.risca(de, ate, cor); riscos.set(e.pointerId, ate); };
tela.addEventListener('pointerdown', (e) => { tela.setPointerCapture(e.pointerId); riscos.set(e.pointerId, ponto(e)); risca(e); }); tela.addEventListener('pointermove', (e) => { for (const x of e.getCoalescedEvents?.() ?? [e]) risca(x); });
for (const f of ['pointerup', 'pointercancel'] as const) tela.addEventListener(f, (e) => riscos.delete(e.pointerId)); addEventListener('resize', () => { if (!quadro.hidden) pincel.ajusta(); });
