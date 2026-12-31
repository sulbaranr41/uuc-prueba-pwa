import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createQaClient,decodeFavorite,operationId} from './qa-client.mjs';
import bundle from './worker-bundle.mjs';
const origin='https://uuc-sync-qa.sulbaranr41.workers.dev',key='AIza'+'x'.repeat(35),email='qa-estandar@example.com',fakePassword='test-only-not-real';
const v={ok:true,entorno:'QA_FICTICIO',accesoPrivado:false,favorite:false,revision:0};
const configResponse=()=>Response.json({ok:true,project:'uuc-registro-pruebas',fingerprint:createHash('sha256').update(key).digest('hex'),entorno:'QA_FICTICIO',accesoPrivado:false});
function setup(overrides={}){
  let calls=[],SDKCalls=[],auth={currentUser:null};
  const sdk={
    initializeApp:(config,name)=>{SDKCalls.push(['init',config.projectId,name]);assert.equal(config.projectId,'uuc-registro-pruebas');return {};},
    initializeAuth:(app,opts)=>{assert.equal(opts.persistence,'memory');SDKCalls.push(['memory']);return auth;},
    inMemoryPersistence:'memory',
    signInWithEmailAndPassword:async(a,e,p)=>{assert.equal(e,email);assert.equal(p,fakePassword);a.currentUser={getIdToken:async()=> 'synthetic-token'};},
    signOut:async a=>{a.currentUser=null;SDKCalls.push(['signOut']);},deleteApp:async()=>{SDKCalls.push(['deleteApp']);}
  };
  const {request=async(url,opts)=>{calls.push({url,opts});return Response.json(v);},config=configResponse,...rest}=overrides;
  const client=createQaClient({enabled:true,locationOrigin:origin,loadSdk:async()=>sdk,...rest,
    request:async(url,opts)=>url.endsWith('/config')?config():request(url,opts)});
  return {client,calls,SDKCalls,auth,sdk};
}
test('client disabled by default and wrong origin never initializes SDK',async()=>{
  for(const config of [{enabled:false},{locationOrigin:'https://example.invalid'}]){
    const t=setup(config);await assert.rejects(t.client.signIn(email,fakePassword,key),/QA_DESHABILITADA/);assert.equal(t.SDKCalls.length,0);
  }
});
test('client only permits known synthetic identities and QA-shaped web config',async()=>{
  const t=setup();await assert.rejects(t.client.signIn('real@example.com',fakePassword,key));await assert.rejects(t.client.signIn(email,fakePassword,'wrong'));assert.equal(t.SDKCalls.length,0);
});
test('client authenticates in memory and reads only own fixture',async()=>{
  const t=setup();assert.deepEqual(await t.client.signIn(email,fakePassword,key),{favorite:false,revision:0,conflict:false});
  const c=t.calls[0];assert.equal(c.url,origin+'/qa/sync/favorite/read');assert.equal(c.opts.cache,'no-store');assert.equal(c.opts.redirect,'error');assert.equal(c.opts.credentials,'omit');assert.equal(c.opts.body,undefined);
  assert.equal(c.opts.headers.Authorization,'Bearer synthetic-token');await t.client.close();assert.deepEqual(t.SDKCalls.slice(-2).map(x=>x[0]),['signOut','deleteApp']);
  await assert.rejects(t.client.read());assert.equal(t.calls.length,1);
});
test('client rejects malformed and privilege-bearing response',()=>{
  for(const x of [{...v,accesoPrivado:true},{...v,entorno:'PROD'},{...v,favorite:'NO'},{...v,revision:-1}])assert.throws(()=>decodeFavorite(200,x));
});
test('client conflict is explicit and does not retry',async()=>{
  let calls=0;const t=setup({request:async(url,opts)=>{calls++;if(url.endsWith('/read'))return Response.json(v);assert.deepEqual(JSON.parse(opts.body),{favorite:true,expectedRevision:0,operationId:'a'.repeat(32)});return Response.json({...v,ok:false,error:'REVISION_CONFLICTIVA',revision:1},{status:409});}});
  await t.client.signIn(email,fakePassword,key);const r=await t.client.write(true,0,'a'.repeat(32));assert.equal(r.conflict,true);assert.equal(calls,2);
});
test('client uncertain write never retried automatically',async()=>{
  let calls=0;const t=setup({request:async(url)=>{calls++;if(url.endsWith('/read'))return Response.json(v);throw Error('offline');}});
  await t.client.signIn(email,fakePassword,key);await assert.rejects(t.client.write(true,0,operationId()));assert.equal(calls,2);
});
test('client late response after closure is discarded',async()=>{
  let count=0,release;const t=setup({request:async()=>{if(++count===1)return Response.json(v);return new Promise(resolve=>{release=()=>resolve(Response.json({...v,favorite:true,revision:1}));});}});
  await t.client.signIn(email,fakePassword,key);
  const pending=t.client.read();while(!release)await new Promise(resolve=>setImmediate(resolve));
  await t.client.close();release();await assert.rejects(pending,/SESION_CERRADA/);
});
test('client module and panel have no persistent credential/storage/log APIs',()=>{
  for(const path of ['./qa-client.mjs','./qa-favorite-panel.mjs']){
    const s=readFileSync(new URL(path,import.meta.url),'utf8');assert.doesNotMatch(s,/\b(?:localStorage|sessionStorage|indexedDB|BroadcastChannel)\s*\.|console\.|document\.cookie|innerHTML\s*=/);
  }
});
const enabled={UUC_QA_SYNC_ENABLED:'true',UUC_QA_MEMBERSHIP_ENABLED:'true',UUC_QA_SYNC_WEB_ORIGIN:'https://qa-fixture-script.googleusercontent.com'};
test('bundle disabled by default, web frame requires exact configured ancestor',async()=>{
  const path='/qa/sync/ui/web-frame/index.html';let r=await bundle.fetch(new Request(origin+path),{});assert.equal(r.status,403);
  r=await bundle.fetch(new Request(origin+path),{...enabled,UUC_QA_SYNC_WEB_ORIGIN:'https://evil.invalid'});assert.equal(r.status,403);
  r=await bundle.fetch(new Request(origin+path),enabled);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');
  assert.match(r.headers.get('content-security-policy'),/frame-ancestors https:\/\/script\.google\.com https:\/\/qa-fixture-script\.googleusercontent\.com/);
});
test('bundle PWA real shell and exact favorites adapter, frame prohibited',async()=>{
  const r=await bundle.fetch(new Request(origin+'/qa/sync/ui/pwa/'),enabled);assert.equal(r.status,200);assert.match(await r.text(),/ACADEMIA MÓVIL · QA FICTICIO/);assert.equal(r.headers.get('x-frame-options'),'DENY');
  const a=await bundle.fetch(new Request(origin+'/qa/sync/ui/pwa/app.js'),enabled);const js=await a.text();assert.match(js,/if \(page==='favoritos'\)/);assert.match(js,/mountQaFavorite\(holder/);assert.doesNotMatch(js,/uuc-puente-seguro|club-de-los-mil-uuc|sulbaranr41\.github\.io/);
});
test('bundle service worker excludes credentials, sync routes, modules and non-GET',async()=>{
  const r=await bundle.fetch(new Request(origin+'/qa/sync/ui/pwa/sw.js'),enabled);assert.equal(r.status,200);const s=await r.text();
  assert.match(s,/req\.method !== 'GET'/);assert.match(s,/req\.headers\.has\('Authorization'\)/);assert.doesNotMatch(s,/qa-client|qa-favorite-panel|\/favorite\//);
});
test('bundle never returns archives, source or arbitrary unlisted file',async()=>{
  for(const p of ['/qa/sync/ui/pwa/firebase-auth.js','/qa/sync/ui/pwa/Codigo_QA.gs','/qa/sync/ui/pwa/unknown','/qa/sync/ui/pwa/?key=foo']){
    const r=await bundle.fetch(new Request(origin+p),enabled);assert.ok(r.status===404||r.status===400);
  }
});

test('client wrong Firebase web key fingerprint never reaches SDK',async()=>{
  const t=setup();await assert.rejects(t.client.signIn(email,fakePassword,'AIza'+'y'.repeat(35)),/INICIO_QA_NO_VALIDADO/);
  assert.equal(t.SDKCalls.length,0);assert.equal(t.calls.length,0);
});
test('client config unavailable or production project denied before SDK',async()=>{
  for(const config of [()=>Response.json({ok:false},{status:403}),()=>Response.json({ok:true,project:'prod',fingerprint:createHash('sha256').update(key).digest('hex'),entorno:'QA_FICTICIO',accesoPrivado:false})]){
    const t=setup({config});await assert.rejects(t.client.signIn(email,fakePassword,key));assert.equal(t.SDKCalls.length,0);
  }
});
test('bundle QA public config only fingerprints exact configured web key, default off',async()=>{
  let r=await bundle.fetch(new Request(origin+'/qa/sync/config'),{});assert.equal(r.status,403);
  r=await bundle.fetch(new Request(origin+'/qa/sync/config'),{...enabled,UUC_QA_FIREBASE_API_KEY:key});assert.equal(r.status,200);
  const j=await r.json();assert.equal(j.project,'uuc-registro-pruebas');assert.equal(j.fingerprint,createHash('sha256').update(key).digest('hex'));assert.ok(!JSON.stringify(j).includes(key));assert.equal(r.headers.get('cache-control'),'no-store');
});
test('web sandbox login uses button click instead of native form submission and session timeout',()=>{
  const s=readFileSync(new URL('./qa-favorite-panel.mjs',import.meta.url),'utf8');assert.match(s,/login\.type='button'/);assert.match(s,/login\.addEventListener\('click',start\)/);assert.doesNotMatch(s,/make\('form'\)|addEventListener\('submit'/);assert.match(s,/600000/);
});
test('V166 builder guards doGet and RPC before legacy properties or actions',()=>{
  const s=readFileSync(new URL('./build-web-variant.py',import.meta.url),'utf8');
  assert.match(s,/UUC_QA_SYNC_WEB_CLONE_MARKER/);assert.match(s,/function doGet\(\)\{/);assert.match(s,/function qaRpc_\(name,args\)\{/);assert.match(s,/QA_CLON_NO_CONFIGURADO/);
});
