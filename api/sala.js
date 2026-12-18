// Sala online do wallita brawl (função da Vercel + Upstash Redis grátis).
// GET  /api/sala?sala=ABCD&depois=N  -> mensagens da sala com número maior que N
// POST /api/sala {sala, de, topico, dados} -> guarda uma mensagem (some sozinha em 2 h)
// Precisa das variáveis do Upstash no projeto da Vercel: KV_REST_API_URL e KV_REST_API_TOKEN
// (ou UPSTASH_REDIS_REST_URL e UPSTASH_REDIS_REST_TOKEN). Sem elas, fora da Vercel, usa memória (só para teste).
const URL_DB = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const TOPICOS = ['oi', 'comeca', 'pronto', 'mov'];
const VIDA = 7200, MAX = 80;
const mem = new Map();

// um comando só por envio (EVAL): numera, guarda, corta as antigas e renova o prazo
const LUA_ENVIA = `local n = redis.call('INCR', KEYS[2])
redis.call('RPUSH', KEYS[1], string.format('{"n":%d,%s', n, ARGV[1]))
redis.call('LTRIM', KEYS[1], -${MAX}, -1)
redis.call('EXPIRE', KEYS[1], ${VIDA})
redis.call('EXPIRE', KEYS[2], ${VIDA})
return n`;

async function redis(cmd) {
  const r = await fetch(URL_DB, { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
  if (!r.ok) throw new Error('upstash ' + r.status);
  return (await r.json()).result;
}

async function envia(sala, resto) {
  if (URL_DB) return redis(['EVAL', LUA_ENVIA, '2', 'wb:sala:' + sala, 'wb:sala:' + sala + ':n', resto]);
  const s = mem.get(sala) || { n: 0, l: [] }; s.n++; s.l.push(`{"n":${s.n},${resto}`); s.l = s.l.slice(-MAX); mem.set(sala, s); return s.n;
}
async function le(sala) {
  if (URL_DB) return (await redis(['LRANGE', 'wb:sala:' + sala, '0', '-1'])) || [];
  return (mem.get(sala) || { l: [] }).l;
}

function responde(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}
async function corpo(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return {}; } }
  const partes = []; for await (const p of req) partes.push(p);
  try { return JSON.parse(Buffer.concat(partes).toString('utf8') || '{}'); } catch { return {}; }
}
const nomeSala = s => (typeof s === 'string' && /^[a-z0-9-]{3,24}$/.test(s) ? s : null);

export default async function handler(req, res) {
  if (!URL_DB && process.env.VERCEL) return responde(res, 503, { erro: 'sem banco' });
  try {
    if (req.method === 'GET') {
      const u = new URL(req.url, 'http://x'); const sala = nomeSala(u.searchParams.get('sala'));
      if (!sala) return responde(res, 400, { erro: 'sala' });
      const depois = Number(u.searchParams.get('depois')) || 0;
      const msgs = []; for (const t of await le(sala)) { try { const m = JSON.parse(t); if (m.n > depois) msgs.push(m); } catch {} }
      return responde(res, 200, { msgs });
    }
    if (req.method === 'POST') {
      const b = await corpo(req); const sala = nomeSala(b.sala);
      if (!sala || !TOPICOS.includes(b.topico) || typeof b.de !== 'string' || b.de.length > 20) return responde(res, 400, { erro: 'pedido' });
      const dados = JSON.stringify(b.dados === undefined ? {} : b.dados);
      if (dados.length > 4000) return responde(res, 413, { erro: 'grande' });
      const resto = JSON.stringify({ de: b.de, t: b.topico, d: JSON.parse(dados) }).slice(1);
      const n = await envia(sala, resto);
      return responde(res, 200, { n });
    }
    res.setHeader('Allow', 'GET, POST'); return responde(res, 405, { erro: 'método' });
  } catch (e) { return responde(res, 500, { erro: 'falhou' }); }
}
