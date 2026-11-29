'use strict';
const S = require('../../frontend/js/core.js'), g = require('../lib/guard'), gemini = require('../lib/gemini');
const air = require('../lib/air-context'),intents=require('../lib/verified-intents'),guidance=require('../lib/quota-guidance'),{safeDiagnostic}=require('../lib/provider-quota');
let inflight = 0;
const R = (status, body, headers) => ({ status, body, headers });
// A single response contract keeps evidence identical across the three guidance modes.
function groundedResponse(value,ctx,source,extra={}){
 const answer=[value.recommendation,value.reason,value.limitation].join('\n');
 const evidence={aqi:ctx.aqi,pm25:ctx.pm25,observedAt:ctx.observedAt,source:ctx.source,timezone:'UTC',window:ctx.window};
 return R(200,{sections:value,answer:source==='gemini'?answer+'\n'+S.sources(ctx,ctx.lang)+' (UTC) · Open-Meteo / CAMS · '+ctx.observedAt:answer,source,...extra,evidence});
}
module.exports = async function ask(req) {
  if (req.method !== 'POST') return R(405, { error: 'POST only' }, { Allow: 'POST' });
  if (!g.sameOrigin(req.headers)) return R(403, { error: 'Forbidden origin' });
  if (!g.isJson(req.headers)) return R(415, { error: 'JSON required' });
  const envelope=g.requestEnvelope(req.headers);if(envelope)return R(envelope,{error:envelope===413?'Request too large':'Invalid request encoding or length'});
  const b = req.body;
  if (g.tooBig(b)) return R(413, { error: 'Request too large' });
  if (!b || typeof b !== 'object' || Array.isArray(b) || typeof b.q!=='string' || (b.ctx!=null&&(typeof b.ctx!=='object'||Array.isArray(b.ctx)))) return R(400, { error: 'Invalid JSON' });
  const q = S.cleanQuestion(b.q);
  const sf = S.safety(typeof b.q==='string'?b.q:'', b.ctx && b.ctx.lang); if (sf) return R(200, { answer: sf, source: 'safety' });
  try {if(await g.rateLimit('ask:'+req.ip))return R(429,{error:'Too many requests. Try again in a minute.'});}catch(_){return R(503,{error:'Rate limit service unavailable'});}
  if (!q || !air.coordinates(b.place)) return R(400, {error:'Question and valid coordinates required'});
  if (inflight >= 20) return R(503, { error: 'Busy, try again' });
  inflight++;
  try {
    let ctx;
    try { ctx=await air.verifiedContext(b.place,b.ctx&&b.ctx.profile,b.ctx&&b.ctx.lang,b.ctx&&b.ctx.hist); } catch (_) { return R(503,{error:'Verified air data unavailable'}); }
    const factual=intents.factualAnswer(q,ctx);
    if(b.mode==='verified'||factual){
      const value=factual||intents.answer(q,ctx);
      if(!value)return R(400,{error:'Choose a supported verified question'});
      return groundedResponse(value,ctx,'verified');
    }
    const r = await gemini.generate(q, ctx);
    if(r.reason){const value=guidance(ctx,q,r.reason);return groundedResponse(value,ctx,'rules',{reason:r.reason,...(r.diagnostic?{providerDiagnostic:safeDiagnostic(r.diagnostic)}:{})});}
    if (r.error) return R(r.status, { error: r.error });
    if (r.value.kind === 'offtopic') return R(200, { answer: 'I can only help with air quality, health and outdoor planning.', source: 'offtopic' });
    return groundedResponse(r.value,ctx,'gemini');
  } catch (e) { return R(502, { error: 'AI request failed' }); } finally { inflight--; }
};

module.exports=require('../lib/operational-log').observe('ask',module.exports);
