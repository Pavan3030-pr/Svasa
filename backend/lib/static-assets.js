'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),{createHash}=require('node:crypto');
const MIME=Object.freeze({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'});
const tag=bytes=>'"'+createHash('sha256').update(bytes).digest('base64url')+'"';
// Honor explicit gzip exclusions, including q=0, before a wildcard.
function acceptsGzip(header){
 if(typeof header!=='string'||header.length>4096)return false;
 let explicit=null,wildcard=null;
 for(const entry of header.split(',')){
  const [name,...params]=entry.trim().toLowerCase().split(';'),coding=name.trim();
  if(coding!=='gzip'&&coding!=='*')continue;
  let quality=1;
  for(const p of params){const match=/^\s*q\s*=\s*(0(?:\.\d{0,3})?|1(?:\.0{0,3})?)\s*$/.exec(p);if(/^\s*q\s*=/.test(p))quality=match?Number(match[1]):0;}
  if(coding==='gzip')explicit=explicit===null?quality:Math.min(explicit,quality);else wildcard=wildcard===null?quality:Math.min(wildcard,quality);
 }
 return (explicit??wildcard??0)>0;
}
function matchesTag(header,etag){return typeof header==='string'&&header.length<=8192&&header.split(',').some(s=>{const x=s.trim();return x==='*'||x.replace(/^W\//,'')===etag;});}
function createStaticAssets(root){
 const cache=new Map(),front=fs.realpathSync(root);
 function resolve(url){
  let file;try{file=path.resolve(front,'.'+decodeURIComponent(url==='/'?'/index.html':url));}catch(_){return {status:400};}
  if(!file.startsWith(front+path.sep)||!Object.hasOwn(MIME,path.extname(file)))return null;
  try{
   const real=fs.realpathSync(file);if(!real.startsWith(front+path.sep))return null;
   const stat=fs.statSync(real);if(!stat.isFile()||stat.size>10*1024*1024)return null;
   let asset=cache.get(real);
   if(!asset||asset.mtime!==stat.mtimeMs||asset.size!==stat.size){
    const raw=fs.readFileSync(real),type=MIME[path.extname(file)],gzip=/^(text\/|application\/json|image\/svg\+xml)/.test(type)&&raw.length>=1024?zlib.gzipSync(raw):null;
    asset={mtime:stat.mtimeMs,size:stat.size,type,raw,gzip,rawTag:tag(raw),gzipTag:gzip?tag(gzip):null};
    if(cache.size>=128&&!cache.has(real))cache.delete(cache.keys().next().value);
    cache.set(real,asset);
   }
   return {asset};
  }catch(e){if(['ENOENT','ENOTDIR','EACCES','EINVAL'].includes(e.code))return null;throw e;}
 }
 function response(url,headers,method){
  const found=resolve(url);if(!found||found.status)return found;
  const a=found.asset,compressed=!!a.gzip&&acceptsGzip(headers['accept-encoding']),bytes=compressed?a.gzip:a.raw,etag=compressed?a.gzipTag:a.rawTag;
  const extra={Vary:'Accept-Encoding',ETag:etag,...(compressed?{'Content-Encoding':'gzip'}:{})};
  if(matchesTag(headers['if-none-match'],etag))return {status:304,body:'',type:a.type,headers:extra};
  return {status:200,body:method==='HEAD'?'':bytes,type:a.type,headers:{...extra,'Content-Length':String(bytes.length)}};
 }
 return {response};
}
module.exports={createStaticAssets,acceptsGzip,matchesTag};
