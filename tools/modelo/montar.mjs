// Monta o modelo de demonstração (npm run modelo) em dist-modelo/: o mesmo site, com endereços relativos para abrir em qualquer
// pasta e com links no lugar dos players do YouTube e do Spotify, que não rodam dentro da página de demonstração.
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
const ARQUIVO = process.argv[2] === 'arquivo', SAIDA = ARQUIVO ? 'dist-arquivo' : 'dist-modelo', MARCA = '/__BASE__/';
rmSync(SAIDA, { recursive: true, force: true });
execSync(`npx astro build --outDir ${SAIDA}`, { stdio: 'inherit', env: { ...process.env, PASTA_BASE: '/__BASE__', PUBLIC_DEMO: ARQUIVO ? '' : '1' } });
for (const x of ['images', 'favicon.svg', 'img/compartilhar.jpg']) rmSync(join(SAIDA, x), { recursive: true, force: true });   // originais pesados e o que só serve no endereço oficial
const arquivos = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? arquivos(p) : [p]; });
let total = 0; for (const p of arquivos(SAIDA)) { const tipo = extname(p); if (!p.includes('brawl') && ['.html', '.js', '.css'].includes(tipo)) { const t = readFileSync(p, 'utf8'), n = t.replaceAll(MARCA, tipo === '.css' ? '../' : '').replaceAll('/__BASE__', ''); writeFileSync(p, n); } total += statSync(p).size; }
console.log(arquivos(SAIDA).length + ' arquivos, ' + (total / 1048576).toFixed(1) + ' MB em ' + SAIDA);
