// Peeyush AI - Cloudflare Worker (clean passthrough, streaming, CORS)
// Setup: Workers & Pages -> morning-union-c527 -> Edit code -> paste this -> Deploy.
// Settings -> Bindings -> Add -> Workers AI -> Variable name: AI
const ALLOWED = [
  '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  '@cf/meta/llama-3.1-8b-instruct',
  '@cf/meta/llama-3.2-11b-vision-instruct'
];
const DEFAULT_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (req.method !== 'POST') return json({ ok: true, service: 'Peeyush AI' });
    let b;
    try { b = await req.json(); } catch (e) { return json({ error: 'bad json' }, 400); }
    let messages = Array.isArray(b.messages) ? b.messages : [];
    if (!messages.length && b.message) messages = [{ role: 'user', content: String(b.message) }];
    if (!messages.length) return json({ error: 'no messages' }, 400);
    // IMPORTANT: no extra system prompt here. The website sends the full system prompt.
    messages = messages.slice(-40).map(m => ({ role: m.role, content: String(m.content || '').slice(0, 30000) }));
    const model = ALLOWED.includes(b.model) ? b.model : DEFAULT_MODEL;
    const opts = {
      messages,
      temperature: Math.min(Math.max(Number(b.temperature ?? 0.5), 0), 1.5),
      top_p: Number(b.top_p ?? 0.9),
      max_tokens: Math.min(Number(b.max_tokens || 2048), 4096),
      stream: !!b.stream
    };
    try {
      const out = await env.AI.run(model, opts);
      if (opts.stream) {
        return new Response(out, { headers: { ...CORS, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' } });
      }
      return json({ reply: out.response || '', sources: null });
    } catch (e) {
      return json({ error: String(e && e.message || e) }, 500);
    }
  }
};
