// Gera as folhas de ícones do site: npm run icones  (ou: node tools/icones/render.mjs --previa pasta)
// Cada linha é um ícone (ordem de ORDEM), cada coluna um quadro do giro. Saída em public/img/ (WebP sem perda).
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import sharp from 'sharp';
const pw = createRequire(import.meta.url)('playwright');
const DESK = ['audio', 'videos', 'agenda', 'merch', 'tabs', 'brawl', 'fotos', 'leiame', 'stuff', 'downloads', 'secreto', 'lixeira'], BARRA = ['virus', 'parede', 'desenhar'];
const QUADROS = 24, args = process.argv.slice(2), previa = args[args.indexOf('--previa') + 1];
const srv = await createServer({ root: '.', configFile: false, logLevel: 'error', server: { port: 4777 } }); await srv.listen();
const b = await pw.chromium.launch(), p = await b.newPage();
p.on('console', (m) => { if (m.type() === 'error') console.log(m.text()); }); p.on('pageerror', (e) => console.log('ERRO', e.message));
await p.goto('http://localhost:4777/tools/icones/index.html'); await p.waitForFunction('window.pronto', null, { timeout: 20000 });
const folha = async (nomes, T, q) => { const linhas = []; for (const n of nomes) { const u = await p.evaluate(([n, T, q]) => window.foto(n, T, q), [n, T, q]); linhas.push(Buffer.from(u.split(',')[1], 'base64')); }
  return sharp({ create: { width: T * q, height: T * nomes.length, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(linhas.map((input, i) => ({ input, left: 0, top: i * T }))).png().toBuffer(); };
if (args.includes('--previa')) { mkdirSync(previa, { recursive: true }); writeFileSync(previa + '/todos.png', await folha([...DESK, ...BARRA], 64, 6)); }
else { mkdirSync('public/img', { recursive: true });
  for (const [nome, lista, T, q] of [['icones-80', DESK, 80, QUADROS], ['icones-64', DESK, 64, QUADROS], ['icones-48', DESK, 48, QUADROS], ['icones-32', [...DESK, ...BARRA], 32, 1]]) { const png = await folha(lista, T, q); const w = await sharp(png).webp({ lossless: true, effort: 6 }).toBuffer(); writeFileSync(`public/img/${nome}.webp`, w); console.log(nome, Math.round(w.length / 1024) + ' KB'); } }
await b.close(); await srv.close();
