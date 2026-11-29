/* Indoor, travel and family scenario controllers. Computation remains in intelligence.js. */
(function(root,factory){'use strict';if(typeof module==='object'&&module.exports)module.exports=factory;else root.SvasaDecisionLabs={init:factory};})(typeof window==='undefined'?globalThis:window,function({$,queryAll,S,I,esc,fmtTime,forecast,getPlace,getFamily}){
'use strict';
function resetLabs(){
 $('indoorresult').textContent='Use a fresh forecast and compare scenarios.';
 $('travelresult').textContent='Enter both factors to compare travel choices.';
 $('familyfairness').textContent='Fresh forecast and family profiles required.';
}
const labNumber=id=>$(id).value.trim()===''?NaN:Number($(id).value);
let travelExample=false;
queryAll('[data-planner-jump]').forEach(b=>b.onclick=()=>{
 const id={day:'dailyworkspace',indoor:'indoorlab',travel:'travellab'}[b.dataset.plannerJump],target=$(id);
 if(!target)return;
 if(target.tagName==='DETAILS'){target.open=true;target.querySelector('summary').focus({preventScroll:true});}
 else{$('optimizeday').focus({preventScroll:true});}
 target.scrollIntoView({block:'start',behavior:'instant'});
});
$('travelexample').onclick=()=>{
 const values={travelmodea:'Car',travelkma:'5',travelmina:'20',travelfactora:'100',travelmodeb:'Bus',travelkmb:'5',travelminb:'30',travelfactorb:'40'};
 for(const [id,value] of Object.entries(values))$(id).value=value;
 travelExample=true;$('travelexamplelabel').textContent='Illustrative factors only — not verified vehicle or regional values.';
 $('travelresult').textContent='Example loaded. Compare choices to see the trade-off.';
};
function labMetric(value,unit){return value.toFixed(1)+' '+unit;}
$('indoorform').oninput=()=>$('indoorresult').textContent='Inputs changed. Compare scenarios again.';
$('travelform').oninput=()=>{$('travelresult').textContent='Inputs changed. Compare choices again.';if(travelExample)$('travelexamplelabel').textContent='Example edited: verify every factor before applying to a real trip.';};
$('indoorform').onsubmit=e=>{
 e.preventDefault();
 const input={volume:labNumber('roomvolume'),ach:labNumber('roomach'),initial:labNumber('roominitial'),sourceMg:labNumber('roomsource'),cadr:labNumber('roomcadr'),penetration:labNumber('roompenetration'),deposition:labNumber('roomdeposition')},r=I.indoor(forecast(),input,S),el=$('indoorresult');
 if(!r){el.textContent='Six consecutive fresh PM2.5 forecast hours and valid inputs are required.';return;}
 const vals=[['Without particle filter',r.baseline.mean],['With selected CADR',r.filtered.mean],['Filter + 25% outdoor PM2.5',r.stress.mean]];
 el.innerHTML='<p class="section-kicker">SIX-HOUR SCENARIO · '+esc(getPlace()?.name||'')+'</p><h3>'+esc(fmtTime(r.start))+' – '+esc(fmtTime(r.end))+'</h3><div class="lab-metrics">'+vals.map(([label,n])=>'<div><small>'+esc(label)+'</small><strong>'+labMetric(n,'µg/m³')+'</strong><small>Modelled mean indoor PM2.5</small></div>').join('')+'</div><p>Selected CADR adds '+r.equivalentACH.toFixed(2)+' equivalent particle-cleaning air changes per hour, without changing outdoor ventilation.</p><div class="lab-rows">'+r.filtered.rows.map((x,i)=>'<div><span>'+esc(x.time.slice(11,16))+'</span><span>'+labMetric(r.baseline.rows[i].mean,'µg/m³')+'</span><strong>'+labMetric(x.mean,'µg/m³')+'</strong></div>').join('')+'</div><p class="foot">Rows show hour start, no filter, selected filter. Scenario assumes constant inputs and perfect mixing. The +25% stress case is illustrative, not a confidence bound.</p>';
};
$('travelform').onsubmit=e=>{
 e.preventDefault();const opts=['a','b'].map(k=>({mode:$('travelmode'+k).value,km:labNumber('travelkm'+k),minutes:labNumber('travelmin'+k),factor:labNumber('travelfactor'+k)})),r=I.travel(forecast(),opts,S),el=$('travelresult');
 if(!r){el.textContent='Valid input factors and enough consecutive fresh forecast hours are required.';return;}
 el.innerHTML='<p class="section-kicker">TRAVEL TRADE-OFF · '+esc(getPlace()?.name||'')+'</p>'+(travelExample?'<p class="foot">Includes illustrative assumptions; verify factors before using for real decisions.</p>':'')+'<h3>Departure '+esc(fmtTime(r.start))+'</h3><div class="lab-metrics travel-metrics">'+r.rows.map((x,i)=>'<div><small>Option '+(i?'B':'A')+' · '+esc(x.mode)+'</small><strong>'+x.kg.toFixed(3)+' kg CO₂e</strong><span>'+labMetric(x.ambient,'µg·h/m³')+' ambient proxy</span><small>'+x.minutes+' min · '+x.km+' km</small></div>').join('')+'</div><p>'+ (r.dominant===null?'Trade-off: neither choice is strictly better on all three metrics.':'Option '+(r.dominant?'B':'A')+' is no worse on all three metrics and better on at least one.')+'</p><p class="foot">Based on your factors and durations. No route-specific exposure or health outcome is inferred.</p>';
};
function renderFamilyFairness(){
 const family=getFamily();
 const el=$('familyfairness'),r=I.familyFairness(forecast(),family,S,2);
 if(!r){el.textContent=family.length?'Two consecutive fresh forecast hours required for resilience planning.':'Add family profiles to compare a resilient shared window.';return;}
 el.innerHTML='<p class="section-kicker">FAMILY FAIRNESS / FORECAST RESILIENCE</p><h3>'+esc(fmtTime(r.slot.start))+' – '+esc(fmtTime(r.slot.end))+'</h3><p>Worst tested scenario: '+r.count+' of '+r.levels.length+' profiles require caution · '+labMetric(r.exposure,'µg·h/m³')+' outdoor proxy.</p><div class="lab-rows">'+r.levels.map(x=>'<div><strong>'+esc(x.name)+'</strong><span>Nominal: '+(x.nominal>=2?'Caution':'Lower caution')+'</span><span>Worst: '+(x.worst>=2?'Caution':'Lower caution')+'</span></div>').join('')+'</div><p class="foot">Prioritizes the highest profile caution level across four illustrative scenarios, then number requiring caution and pollution. Shared two-hour activity only; not separate calendars or a safety guarantee.</p>';
}


return {resetLabs,renderFamilyFairness};
});
