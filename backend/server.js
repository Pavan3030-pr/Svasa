'use strict';
// Local / container server: serves frontend/ and the same API handlers used on Vercel.
const http = require('http'), path = require('path');
const ask = require('./routes/ask'), stations = require('./routes/stations'), health = require('./routes/health'), g = require('./lib/guard');
const FRONT = path.resolve(__dirname, '../frontend');
const assets=require('./lib/static-assets').createStaticAssets(FRONT);
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'sha256-BvFMErCkUohRRilXxZWUGJSAcT18mAhysFW8sORG4W4=' 'sha256-YvNIR06obmfiaTwEbLxtZSnSsper2FIWQMjbXUnD7MU='; style-src-attr 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self' https://*.open-meteo.com https://api.bigdatacloud.net; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'self'; object-src 'none'; frame-ancestors 'none'";
const HEAD = { 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Strict-Transport-Security': 'max-age=63072000; includeSubDomains', 'Permissions-Policy': 'geolocation=(self), camera=(), microphone=(), payment=()', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Resource-Policy': 'same-origin', 'Cache-Control': 'no-cache' };
function send(res, code, body, type, extra) {
  res.writeHead(code, Object.assign({ 'Content-Type': type || 'application/json' }, HEAD, res.getHeader('Cache-Control')?{'Cache-Control':res.getHeader('Cache-Control')}:{}, extra || {}));
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
function readBody(req) {
  return new Promise((ok, no) => {
    const chunks=[]; let n=0,over=false;
    req.on('data', d => { if (over) return; n += d.length; if (n > 4096) { over = true; chunks.length=0; no(Object.assign(new Error('big'), { code: 413 })); return; } chunks.push(d); });
    req.on('end', () => { if (!over) {try{ok(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks,n)));}catch(e){no(e);}} }); req.on('error', no);
  });
}
const server = http.createServer(async (req, res) => {
  try {
    const url = req.url.split('?')[0];
    if(url.startsWith('/api/'))res.setHeader('Cache-Control','no-store');
    res.on('finish', () => { if (res.statusCode >= 400) console.log(JSON.stringify({ t: new Date().toISOString(), m: req.method, u: ['/api/ask','/api/stations','/api/push','/api/push-dispatch','/api/health'].includes(url)?url:'other', s: res.statusCode })); });
    if (url === '/api/health' && req.method === 'GET') { const r = health(); return send(res, r.status, r.body); }
    if (url === '/api/stations') {
      const q = Object.fromEntries(new URL(req.url, 'http://x').searchParams);
      const r = await stations({ method: req.method, query: q, headers: req.headers, ip: g.ip(req) });
      return send(res, r.status, r.body);
    }
    if (url === '/api/push-dispatch') {const r=await require('./routes/push')({method:req.method,headers:req.headers,query:{dispatch:'1'}});return send(res,r.status,r.body,null,{'Cache-Control':'no-store'});}
    if ((url==='/api/ask'||url==='/api/push')&&req.method==='POST'){
      const envelope=g.requestEnvelope(req.headers);if(envelope){req.resume();return send(res,envelope,{error:envelope===413?'Request too large':'Invalid request encoding or length'});}
    }
    if (url === '/api/push') {
      let body=null;if(req.method==='POST'){try{body=JSON.parse(await readBody(req));}catch(e){return send(res,e.code===413?413:400,{error:'Invalid request'});}}
      const r=await require('./routes/push')({method:req.method,headers:req.headers,query:Object.fromEntries(new URL(req.url,'http://x').searchParams),body,ip:g.ip(req)});return send(res,r.status,r.body,null,{'Cache-Control':'no-store'});
    }
    if (url === '/api/ask') {
      let body = null;
      if (req.method === 'POST') {
        try { body = JSON.parse(await readBody(req)); } catch (e) { return send(res, e.code === 413 ? 413 : 400, { error: e.code === 413 ? 'Request too large' : 'Invalid JSON' }); }
      }
      const r = await ask({ method: req.method, headers: req.headers, body, ip: g.ip(req) });
      return send(res, r.status, r.body, null, r.headers);
    }
    if (req.method === 'GET'||req.method==='HEAD') {
      const r=assets.response(url,req.headers,req.method);
      if(r?.status===400)return send(res,400,{error:'Bad request'});
      if(r)return send(res,r.status,r.body,r.type,r.headers);
    }
    send(res, 404, { error: 'Not found' });
  } catch (e) { send(res, 500, { error: 'Server error' }); }
});
server.headersTimeout = 10000; server.requestTimeout = 15000; server.keepAliveTimeout = 5000; server.maxHeadersCount = 50;
module.exports = server;
if (require.main === module) {
  const port = process.env.PORT || 8080;
  server.listen(port, () => console.log('Svasa running on http://localhost:' + port + (process.env.GEMINI_API_KEY ? ' (AI on)' : ' (AI off: set GEMINI_API_KEY)')));
}
