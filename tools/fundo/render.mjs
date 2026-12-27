// Fotografa o palco 3D: npm run fundo. Gera public/img/palco.webp (o que aparece antes do 3D carregar e quando o 3D não pode rodar)
// e public/img/compartilhar.jpg (a imagem que o WhatsApp e o Instagram mostram quando alguém manda o link).
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';
const pw = createRequire(import.meta.url)('playwright');
const srv = await createServer({ root: '.', configFile: false, logLevel: 'error', server: { port: 4779 } }); await srv.listen();
const b = await pw.chromium.launch(), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERRO', e.message));
const foto = async (w, h, o) => { await p.goto('http://localhost:4779/tools/fundo/index.html'); await p.waitForFunction('window.pronto', null, { timeout: 20000 });
  const u = await p.evaluate(([w, h, o]) => { const c = document.getElementById('c'), s = criarPalco(c, { transparente: true, reduzido: true }); s.cam.giro = o.giro || 0; if (!o.vazado) s.solido(); s.tamanho(w, h, o.foco || { x: 0, y: 0, w, h }, 1); if (o.mus) { s.mus.t0 = 10; s.mus.t1 = 60; } s.desenha(o.t); return c.toDataURL('image/png'); }, [w, h, o]);
  return Buffer.from(u.split(',')[1], 'base64'); };
const U = 36, w = Math.round(11.2 * U), h = Math.round(9.7 * U);
const palco = await sharp(await foto(w, h, { t: 3, vazado: true })).webp({ lossless: true, effort: 6 }).toBuffer(); writeFileSync('public/img/palco.webp', palco); console.log('palco', w, h, Math.round(palco.length / 1024) + ' KB');
const og = await sharp(await foto(600, 315, { t: 13.2, mus: true })).resize(1200, 630, { kernel: 'nearest' }).flatten({ background: '#0b0d0b' }).jpeg({ quality: 88 }).toBuffer(); writeFileSync('public/img/compartilhar.jpg', og); console.log('compartilhar', Math.round(og.length / 1024) + ' KB');
await b.close(); await srv.close();
