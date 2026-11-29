/* Assistant presentation and request lifecycle. Server owns grounding and safety validation. */
(function(root,factory){'use strict';if(typeof module==='object'&&module.exports)module.exports=factory;else root.SvasaAssistantUI={init:factory};})(typeof window==='undefined'?globalThis:window,function(deps){
'use strict';
const {S,$,esc,catalog,st,getLoadSequence,createElement,request,isOnline}=deps;
const labels={
 en:{ph:'Can I run outside today?',send:'Send'},
 hi:{ph:'आज क्या मैं बाहर दौड़ सकता हूँ?',send:'भेजें'},
 te:{ph:'ఈ రోజు బయట పరిగెత్తవచ్చా?',send:'పంపండి'},
 ta:{ph:'இன்று வெளியே ஓடலாமா?',send:'அனுப்பு'},
 bn:{ph:'আজ কি বাইরে দৌড়াতে পারি?',send:'পাঠান'}
};
const unavailable='The assistant server is unavailable. I cannot reliably answer this question offline. Use the current dashboard and planner for forecast-based guidance, or try again when the server is available.';
let busy=false,capabilities=null,contextVersion=0;
function setLanguage(lang){
 const key=Object.hasOwn(labels,lang)?lang:'en',u=labels[key];
 $('aq').placeholder=u.ph;$('af').querySelector('button').textContent=u.send;
 $('qs').innerHTML=catalog[key].map((q,i)=>'<button type="button" class="chip" data-en="'+esc(catalog.en[i])+'">'+esc(q)+'</button>').join('');
}
function scrollLog(){const log=$('log');log.scrollTop=log.scrollHeight;}
function pushMessage(role,text,cls){
 const m=createElement('div');m.className='msg '+role+(cls?' '+cls:'');m.textContent=text;$('log').appendChild(m);scrollLog();return m;
}
function snapshot(){return {seq:getLoadSequence(),version:contextVersion,profile:st.profile,lang:st.lang};}
function unchanged(s){return s.seq===getLoadSequence()&&s.version===contextVersion&&s.profile===st.profile&&s.lang===st.lang;}
async function viaServer(q,verified){
 const r=await request('/api/ask',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(22000),body:JSON.stringify({q,...(verified?{mode:'verified'}:{}),place:{lat:st.place.lat,lon:st.place.lon},ctx:{profile:st.profile,lang:st.lang,hist:st.hist}})});
 if(!r.ok)throw Error('server '+r.status);return r.json();
}
function modeText(result,answer,fallback){
 if(!answer)return fallback?'Local rule-based · server unavailable':'Assistant unavailable · no verified answer';
 switch(result?.source){
 case 'rules':return result.reason==='provider_rate_limit'?'Rule-based · provider busy':'Rule-based · AI unavailable';
 case 'gemini':return 'Gemini response';
 case 'verified':return 'Verified model-data guidance · fixed rules';
 case 'offtopic':return 'Outside assistant scope';
 default:return 'Assistant response';
 }
}
function renderResult(message,result,text){
 message.textContent=text;
 const fields=[['Recommendation','recommendation'],['Why','reason'],['Limitations','limitation']];
 if(!result?.sections||!result.evidence||!fields.every(([,key])=>typeof result.sections[key]==='string')||!Number.isFinite(result.evidence.aqi)||!Number.isFinite(Date.parse(result.evidence.observedAt)))return;
 message.textContent='';
 for(const [label,key] of fields){
  const row=createElement('div'),heading=createElement('strong'),body=createElement('p');
  heading.textContent=label;body.textContent=result.sections[key];row.append(heading,body);message.append(row);
 }
 const evidence=createElement('small');evidence.textContent='Open-Meteo / CAMS · US AQI '+Math.round(result.evidence.aqi)+' · '+result.evidence.observedAt+' (UTC)';message.append(evidence);
}
async function ask(q,en){
 q=S.cleanQuestion(q);if(!q||busy)return;
 pushMessage('u',q);
 const safety=S.safety(q,st.lang);if(safety){pushMessage('a',safety,'urgent');return;}
 if(!st.ctx||st.demo||st.stale){pushMessage('a','Search a city first and I will answer from its live air data.');return;}
 const context=snapshot(),prompt=String(en||q).trim().toLowerCase(),known=catalog.en.find(x=>x.toLowerCase()===prompt),fallback=known?S.answer(known,st.ctx):null;
 const message=pushMessage('a','Thinking…','typing');busy=true;
 try{
  let result=null;
  if(isOnline())try{result=await viaServer(q,!!en);}catch(_){}
  if(!unchanged(context)){message.textContent='Context changed. Please ask again.';return;}
  const answer=typeof result?.answer==='string'&&result.answer.trim()?result.answer:null;
  const text=answer||(fallback?'Local rule-based fallback (English; model data): '+fallback:unavailable);
  renderResult(message,answer?result:null,text);
  message.dataset.source=answer?(result.source||'local'):'local';
  $('aimode').dataset.answerMode='true';$('aimode').textContent=modeText(result,answer,fallback);
  st.hist=st.hist.concat([{r:'u',t:q},{r:'a',t:text}]).slice(-8);scrollLog();
 }finally{message.classList.remove('typing');busy=false;}
}
function getCapabilities(){
 if(!capabilities)capabilities=request('/api/health',{signal:AbortSignal.timeout(5000)}).then(r=>{if(!r.ok)throw Error('Health unavailable');return r.json();}).catch(()=>{capabilities=null;return null;});
 return capabilities;
}
function refreshMode(){
 const el=$('aimode');return getCapabilities().then(j=>{st.serverAI=!!j?.ai;if(el.dataset.answerMode==='true')return;el.textContent=!j?'Service status unknown':st.serverAI?'Gemini configured · availability checked on request':'Rule-based answers';});
}
function invalidate(){contextVersion++;}
$('lang').innerHTML=Object.entries(S.LANGS).map(([k,v])=>'<option value="'+esc(k)+'">'+esc(v)+'</option>').join('');
$('lang').onchange=e=>{if(!Object.hasOwn(labels,e.target.value))return;if(st.lang!==e.target.value){st.hist=[];invalidate();}st.lang=e.target.value;setLanguage(st.lang);};
setLanguage(st.lang);
$('qs').onclick=e=>{const b=e.target.closest('button');if(b)return ask(b.textContent,b.dataset.en);};
$('af').onsubmit=e=>{e.preventDefault();const v=$('aq').value;$('aq').value='';return ask(v);};
pushMessage('a','Hi, I am Svasa. Ask me about the air in your city, when to go out, or whether you need a mask.');
return {ask,refreshMode,getCapabilities,invalidate,isBusy:()=>busy};
});
