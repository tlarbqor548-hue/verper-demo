#!/usr/bin/env node
/* STIPPLE v1.2 — tiny local CORS proxy for the AI 3D bridge (Node 18+, zero deps)
 *
 *   node tools/cors-proxy.mjs                 → http://localhost:8787
 *   node tools/cors-proxy.mjs --port 9000
 *   node tools/cors-proxy.mjs --allow-local   (QA: allow http://127.0.0.1 targets)
 *
 * Protocol: <proxy>/?url=<url-encoded absolute upstream URL>
 * Forwards method, Authorization / Content-Type headers and body as-is.
 * Only https:// targets are allowed. API keys are never logged or stored.
 */
import http from 'node:http';

const argv = process.argv.slice(2);
const arg = (name, dflt) => { const i = argv.indexOf(name); return i >= 0 && argv[i + 1] ? argv[i + 1] : dflt; };
const PORT = parseInt(arg('--port', process.env.PORT || '8787'), 10);
const HOST = arg('--host', '127.0.0.1');
const ALLOW_LOCAL = argv.includes('--allow-local');
const FORWARD_HEADERS = ['authorization', 'content-type', 'accept', 'accept-language', 'x-requested-with'];

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type, accept, accept-language',
  'Access-Control-Max-Age': '600',
  'Access-Control-Expose-Headers': 'Retry-After, Location, Content-Type, Content-Length'
};

function sendJson(res, code, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(code, { ...CORS, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    const asked = req.headers['access-control-request-headers'];
    res.writeHead(204, { ...CORS, ...(asked ? { 'Access-Control-Allow-Headers': asked } : {}), 'Content-Length': '0' });
    res.end();
    return;
  }
  let u;
  try { u = new URL(req.url, `http://${HOST}:${PORT}`); } catch (e) { sendJson(res, 400, { error: 'Bad URL' }); return; }
  if (u.pathname !== '/' && u.pathname !== '') { sendJson(res, 404, { error: 'Use /?url=<encoded https URL>', proxy: 'stipple-cors-proxy' }); return; }
  const target = (u.searchParams.get('url') || '').trim();
  if (!target) { sendJson(res, 400, { error: 'Missing ?url=<encoded upstream URL>', proxy: 'stipple-cors-proxy' }); return; }
  let t;
  try { t = new URL(target); } catch (e) { sendJson(res, 400, { error: 'Invalid upstream URL' }); return; }
  const localOk = ALLOW_LOCAL && t.protocol === 'http:' && (t.hostname === '127.0.0.1' || t.hostname === 'localhost');
  if (t.protocol !== 'https:' && !localOk) {
    sendJson(res, 403, { error: 'Only https:// upstream URLs are allowed (use --allow-local for http://127.0.0.1 tests)', proxy: 'stipple-cors-proxy' });
    return;
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const headers = {};
  for (const h of FORWARD_HEADERS) if (req.headers[h]) headers[h] = req.headers[h];
  if (!headers['accept']) headers['accept'] = '*/*';

  try {
    const upstream = await fetch(target, { method: req.method, headers, body, redirect: 'follow' });
    const buf = Buffer.from(await upstream.arrayBuffer());
    const out = { ...CORS, 'Content-Type': upstream.headers.get('content-type') || 'application/octet-stream', 'Content-Length': buf.length };
    for (const h of ['retry-after', 'location', 'content-disposition']) {
      const v = upstream.headers.get(h);
      if (v) out[h.replace(/(^|-)([a-z])/g, (m, a, b) => a + b.toUpperCase())] = v;
    }
    res.writeHead(upstream.status, out);
    res.end(buf);
    console.log(`· ${req.method.padEnd(4)} ${t.host}${t.pathname.slice(0, 56)} → ${upstream.status} (${buf.length} bytes)`);
  } catch (err) {
    sendJson(res, 502, { error: 'Upstream request failed: ' + (err && err.message ? err.message : err), proxy: 'stipple-cors-proxy' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`STIPPLE CORS proxy v1.2  ·  http://${HOST}:${PORT}`);
  console.log('Paste that URL into STIPPLE → 01 SOURCE → AI 3D · 360° (API) → Local proxy URL');
  console.log('Press Ctrl+C to stop. Only requests carrying ?url= are forwarded; keys are never logged.');
});
