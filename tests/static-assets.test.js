'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{createStaticAssets,acceptsGzip,matchesTag}=require('../backend/lib/static-assets');
for(const [s,expected] of [['gzip',true],['br, GZIP; q=0.4',true],['gzip;q=0, *;q=1',false],['gzip;q=0.000',false],['gzip;q=bogus',false],['br, *;q=0.5',true],['gzip;q=0, gzip;q=1',false],['br',false]])assert.equal(acceptsGzip(s),expected,s);
assert.equal(matchesTag('W/"abc", "other"','"abc"'),true);assert.equal(matchesTag('*','"abc"'),true);assert.equal(matchesTag('"ab"','"abc"'),false);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'svasa-static-'));
try{
 const front=path.join(dir,'frontend');fs.mkdirSync(front);fs.writeFileSync(path.join(front,'index.html'),'test'.repeat(1024));fs.writeFileSync(path.join(dir,'secret.html'),'private');fs.symlinkSync(path.join(dir,'secret.html'),path.join(front,'escape.html'));
 const a=createStaticAssets(front),plain=a.response('/',{},'GET'),gzip=a.response('/',{'accept-encoding':'gzip'},'GET');
 assert.equal(plain.status,200);assert.equal(gzip.headers['Content-Encoding'],'gzip');assert.notEqual(plain.headers.ETag,gzip.headers.ETag);assert.ok(gzip.body.length<plain.body.length);
 assert.equal(a.response('/',{'if-none-match':plain.headers.ETag},'GET').status,304);assert.equal(a.response('/',{'accept-encoding':'gzip','if-none-match':plain.headers.ETag},'GET').status,200);
 assert.equal(a.response('/',{},'HEAD').body,'');assert.equal(a.response('/',{},'HEAD').headers['Content-Length'],plain.headers['Content-Length']);
 assert.equal(a.response('/escape.html',{},'GET'),null);assert.equal(a.response('/%2e%2e/secret.html',{},'GET'),null);assert.equal(a.response('/%FF',{},'GET').status,400);
 fs.writeFileSync(path.join(front,'index.html'),'changed');assert.notEqual(a.response('/',{},'GET').headers.ETag,plain.headers.ETag);
}finally{fs.rmSync(dir,{recursive:true,force:true});}
console.log('Static assets: representation-specific conditional requests, HEAD, compression negotiation, invalidation and filesystem boundary passed');
