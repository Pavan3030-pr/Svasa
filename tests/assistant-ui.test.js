'use strict';
const assert=require('node:assert/strict'),S=require('../frontend/js/core'),catalog=require('../frontend/js/assistant-catalog'),create=require('../frontend/js/assistant-ui');
function element(){return {textContent:'',innerHTML:'',value:'',dataset:{},children:[],classList:{remove(){}},appendChild(x){this.children.push(x);},append(...x){this.children.push(...x);},querySelector(){return this.button??=element();}};}
(async()=>{
 const fields=new Map(),$=id=>{if(!fields.has(id))fields.set(id,element());return fields.get(id);};
 const state={profile:'general',lang:'en',hist:[],place:{lat:17,lon:78},ctx:{aqi:100,profile:'general',lang:'en'},demo:false,stale:null};
 let count=0,seq=0,resolve,online=true,mode='pending';
 const response={answer:'Verified answer',source:'verified',sections:{recommendation:'One',reason:'Two',limitation:'Three'},evidence:{aqi:100,observedAt:'2026-11-29T12:00:00Z'}};
 const request=async(url,opt)=>{if(url==='/api/health')return {ok:true,json:async()=>({ai:true})};count++;assert.equal(JSON.parse(opt.body).place.lat,17);if(mode==='pending')return new Promise(r=>resolve=r);if(mode==='error')throw Error('network');return {ok:true,json:async()=>response};};
 const ui=create({S,$,esc:s=>String(s),catalog,st:state,getLoadSequence:()=>seq,createElement:element,request,isOnline:()=>online});
 assert.equal(Object.keys(catalog).length,5);assert.equal(Object.values(catalog).flat().length,30);assert.ok(Object.isFrozen(catalog.en));
 await ui.refreshMode();assert.match($('aimode').textContent,/Gemini configured/);
 for(const [lang,questions] of Object.entries(catalog)){$('lang').onchange({target:{value:lang}});for(const q of questions)assert.ok($('qs').innerHTML.includes(q));}
 $('lang').onchange({target:{value:'en'}});
 const pending=ui.ask('What is the air like?');assert.equal(ui.isBusy(),true);await ui.ask('second request');assert.equal(count,1);
 ui.invalidate();resolve({ok:true,json:async()=>response});await pending;assert.equal($('log').children.at(-1).textContent,'Context changed. Please ask again.');assert.equal(state.hist.length,0);assert.equal(ui.isBusy(),false);
 mode='live';await ui.ask(catalog.en[0],catalog.en[0]);assert.equal($('log').children.at(-1).dataset.source,'verified');assert.equal(state.hist.length,2);assert.match($('aimode').textContent,/Verified model-data guidance/);
 mode='error';await ui.ask('Write a poem');assert.match($('log').children.at(-1).textContent,/cannot reliably answer/);assert.equal(ui.isBusy(),false);
 state.stale=1;const before=count;await ui.ask('Can I run outside?');assert.equal(count,before);assert.match($('log').children.at(-1).textContent,/live air data/);
 await ui.ask('I cannot breathe');assert.match($('log').children.at(-1).className,/urgent/);assert.equal(count,before);
 console.log('Assistant controller: 30 shared questions, context cancellation, busy guard, grounded result, offline and emergency paths passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
