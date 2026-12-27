// Segurar e arrastar os ícones da mesa. O lugar escolhido fica guardado no navegador da pessoa, separado para cada um dos
// quatro jeitos da tela (deitada ou em pé, com ou sem o palco 3D), porque cada jeito tem os seus próprios lugares (LUGARES em data/site.ts).
const GUARDA = 'wallita-icones', emPe = matchMedia('(orientation: portrait)'), caixa = document.querySelector<HTMLElement>('.icones')!, mesa = document.getElementById('mesa')!;
const icones = [...document.querySelectorAll<HTMLElement>('.icone')], jeito = () => (emPe.matches ? 2 : 0) + (document.body.classList.contains('com-palco') ? 1 : 0);
type Lugares = Record<string, [number, number]>; let lugares: Lugares = {}, topo = 1, arrastou = false;
try { const g = JSON.parse(localStorage.getItem(GUARDA) || '{}'); if (g && typeof g === 'object') lugares = g; } catch { /* navegador sem memória: arrasta igual, só não guarda */ }

/** Põe o ícone em left/top (px dentro da área dos ícones), sem deixar sair da mesa, e devolve o lugar em fração, que vale para qualquer tamanho de tela. */
function poe(i: HTMLElement, left: number, top: number, n = jeito()): [number, number] {
  const c = caixa.getBoundingClientRect(), m = mesa.getBoundingClientRect(), livreX = c.width - i.offsetWidth, livreY = c.height - i.offsetHeight, prende = (v: number, a: number, b: number) => Math.min(Math.max(v, a), Math.max(a, b));
  const x = prende(left, 0, livreX), y = prende(top, m.top - c.top, livreY), regua = +getComputedStyle(i).top.replace('px', ''), yAgora = +getComputedStyle(i).getPropertyValue('--y');
  // o top do CSS é --y vezes uma altura que muda com o tamanho da tela: descobre essa altura pelo próprio ícone
  const altura = yAgora ? regua / yAgora : (() => { i.style.setProperty('--y' + n, '1'); return +getComputedStyle(i).top.replace('px', ''); })();
  const lugar: [number, number] = [x / livreX, y / altura]; i.style.setProperty('--x' + n, String(lugar[0])); i.style.setProperty('--y' + n, String(lugar[1])); return lugar;
}
function arruma() {
  const n = jeito(); for (const i of icones) { const l = lugares[n + i.dataset.abre!]; if (!Array.isArray(l) || !l.every(Number.isFinite)) continue; i.style.setProperty('--x' + n, String(l[0])); i.style.setProperty('--y' + n, String(l[1])); poe(i, i.offsetLeft, i.offsetTop, n); }
}
arruma(); addEventListener('resize', () => requestAnimationFrame(arruma)); new MutationObserver(arruma).observe(document.body, { attributes: true, attributeFilter: ['class'] });

for (const i of icones) {
  i.draggable = false; i.addEventListener('dragstart', (e) => e.preventDefault());
  let toque = false; i.addEventListener('contextmenu', (e) => { if (toque) e.preventDefault(); });          // no celular, segurar é para arrastar, não para abrir o menu do link
  i.addEventListener('pointerdown', (e) => { toque = e.pointerType !== 'mouse'; arrastou = false; if (e.button || !e.isPrimary) return;
    const dx = e.clientX - i.offsetLeft, dy = e.clientY - i.offsetTop, x0 = e.clientX, y0 = e.clientY; let lugar: [number, number] | null = null;
    const move = (m: PointerEvent) => { if (m.pointerId !== e.pointerId) return; if (!lugar) { if (Math.hypot(m.clientX - x0, m.clientY - y0) < (toque ? 9 : 5)) return; arrastou = true; i.setPointerCapture(e.pointerId); i.classList.add('segurando'); i.style.zIndex = String(++topo); } lugar = poe(i, m.clientX - dx, m.clientY - dy); };
    const solta = (s: PointerEvent) => { if (s.pointerId !== e.pointerId) return; removeEventListener('pointermove', move); removeEventListener('pointerup', solta); removeEventListener('pointercancel', solta); i.classList.remove('segurando'); if (!lugar) return; lugares[jeito() + i.dataset.abre!] = lugar; try { localStorage.setItem(GUARDA, JSON.stringify(lugares)); } catch { /* sem memória */ } };
    addEventListener('pointermove', move); addEventListener('pointerup', solta); addEventListener('pointercancel', solta); });
}
// soltar o ícone depois de arrastar não é clique: não abre a janela
addEventListener('click', (e) => { if (!arrastou || !e.detail || !(e.target as HTMLElement).closest('.icone')) return; arrastou = false; e.preventDefault(); e.stopImmediatePropagation(); }, true);
