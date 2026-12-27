// Tira os desenhos das letras 5x7 do kit Pixel 3D (src/three/kit/pixel.js) para um JSON: node tools/fonte/exportar.mjs saida.json
import { readFileSync, writeFileSync } from 'node:fs';
const s = readFileSync('src/three/kit/pixel.js', 'utf8'), a = s.indexOf("  const FONT_HEX = "), b = s.indexOf('  // PX.measure(');
const { glyph, chars } = new Function(s.slice(a, b) + "\nreturn { glyph, chars: [...Object.keys(GLYPH), ...Object.keys(COMBO)] };")();
const out = {}; for (const w of ['thin', 'bold']) { out[w] = {}; for (const c of new Set(chars)) { const g = glyph(c, w === 'bold'); out[w][c] = { w: g.w, px: g.px }; } }
writeFileSync(process.argv[2], JSON.stringify(out)); console.log(Object.keys(out.thin).length, 'letras');
