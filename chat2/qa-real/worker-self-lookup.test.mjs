import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import worker from './worker-self-lookup.mjs';
const origin='https://uuc-puente-qa.sulbaranr41.workers.dev';
const project='uuc-registro-pruebas',uid='fictitiousUID';
const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...publicKey.export({format:'jwk'}),kid:'fake',alg:'RS256',use:'sig'};
const env={UUC_QA_ALLOWED_UID:uid,UUC_QA_FIREBASE_API_KEY:'AIzaFictitiousTestKey0000000000000000'};
const n=Math.floor(Date.now()/1000);
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
function token(extra={}) {
  const p=encode({alg:'RS256',kid:'fake'})+'.'+encode({aud:project,iss:'https://securetoken.google.com/'+project,sub:uid,exp:n+1800,iat:n,auth_time:n,firebase:{sign_in_provider:'password'},...extra});
  return p+'.'+sign('RSA-SHA256',Buffer.from(p),privateKey).toString('base64url');
}
const request=(path,opts={},e=env)=>worker.fetch(new Request(origin+path,opts),e);
const auth=(t=token(),e=env)=>{expectedToken=t;return request('/auth/check',{method:'POST',headers:{Authorization:'Bearer '+t,Origin:origin}},e)};
let account, hits=[], rejectLookup=false, expectedToken;
const original=globalThis.fetch;
globalThis.fetch=async (url,opts)=>{
  hits.push(String(url));
  if(url.includes('/jwk/'))return Response.json({keys:[jwk]});
  if(url==='https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+env.UUC_QA_FIREBASE_API_KEY){
    if(rejectLookup) return new Response('',{status:401});
    assert.equal(opts.headers.Authorization,undefined);
    assert.equal(opts.cache,'no-store');
    assert.equal(opts.redirect,'error');
    assert.deepEqual(JSON.parse(opts.body),{idToken:expectedToken});
    return Response.json({users:[account]});
  }
  throw Error('unexpected endpoint');
};
test.after(()=>globalThis.fetch=original);
test.beforeEach(()=>{account={localId:uid,validSince:String(n-1)};hits=[];rejectLookup=false});
test('health QA no-store, blocked private',async()=>{const r=await request('/health');assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');assert.equal((await r.json()).datosPrivados,'bloqueados')});
test('production origin rejected',async()=>assert.equal((await request('/health',{headers:{Origin:'https://sulbaranr41.github.io'}})).status,403));
test('membership inaccessible even with flag',async()=>assert.equal((await request('/qa/membership/status',{method:'POST'},{...env,UUC_QA_MEMBERSHIP_ENABLED:'true'})).status,403));
test('missing token denied',async()=>assert.equal((await request('/auth/check',{method:'POST'})).status,401));
test('production token fails before network',async()=>{assert.equal((await auth(token({aud:'club-de-los-mil-uuc'}))).status,401);assert.equal(hits.length,0)});
test('unlisted UID fails before API key',async()=>{assert.equal((await auth(token({sub:'other'}))).status,401);assert.equal(hits.length,1)});
test('no UID config fails closed',async()=>assert.equal((await auth(token(),{})).status,503));
test('no credential fails closed',async()=>assert.equal((await auth(token(),{UUC_QA_ALLOWED_UID:uid})).status,503));
test('valid fictitious identity not membership',async()=>{const r=await auth();assert.equal(r.status,200);const b=await r.json();assert.equal(b.identidad,'verificada');assert.equal(b.accesoPrivado,false);assert.equal(b.membresia,'no_validada')});
test('disabled account denied',async()=>{account.disabled=true;assert.equal((await auth()).status,401)});
test('revoked session denied',async()=>{account.validSince=String(n+1);assert.equal((await auth()).status,401)});
test('malformed state fails closed',async()=>{delete account.validSince;assert.equal((await auth()).status,503)});
test('login page CSP and no persistence',async()=>{const r=await request('/qa/login');assert.match(r.headers.get('content-security-policy'),/form-action 'none'/);assert.match(await r.text(),/qa-estandar@example.com/);const script=await (await request('/qa/login.js')).text();assert.doesNotMatch(script,/localStorage|sessionStorage|console\./);assert.doesNotThrow(()=>new Function(script))});
test('wrong signature denied',async()=>{const t=token().split('.');t[2]=Buffer.alloc(256).toString('base64url');assert.equal((await auth(t.join('.'))).status,401)});
test('malformed UTF-8 rejected before network',async()=>{const bad=Buffer.from([0x7b,0xff,0x7d]).toString('base64url');assert.equal((await auth(bad+'.'+token().split('.').slice(1).join('.'))).status,401);assert.equal(hits.length,0)});

test('rejected lookup request fails closed',async()=>{rejectLookup=true;assert.equal((await auth()).status,503)});
test('malformed API key credential fails closed',async()=>assert.equal((await auth(token(),{...env,UUC_QA_FIREBASE_API_KEY:'short'})).status,503));

test('diagnostic identifies missing API key and does not leak token',async()=>{const r=await auth(token(),{UUC_QA_ALLOWED_UID:uid});assert.equal(r.status,503);assert.deepEqual(await r.json(),{ok:false,error:'VERIFICACION_NO_DISPONIBLE',etapa:'API_KEY_CONFIG',accesoPrivado:false})});
test('diagnostic identifies rejected lookup HTTP',async()=>{rejectLookup=true;const r=await auth();assert.equal(r.status,503);assert.equal((await r.json()).etapa,'LOOKUP_HTTP_401')});
test('diagnostic identifies malformed account format',async()=>{delete account.validSince;const r=await auth();assert.equal((await r.json()).etapa,'LOOKUP_VALIDSINCE_FORMATO')});

test('wrong returned UID denied',async()=>{account.localId='other';assert.equal((await auth()).status,401)});
test('nonboolean disabled fails closed',async()=>{account.disabled='false';assert.equal((await auth()).status,503)});
test('request-supplied key and UID ignored',async()=>{const r=await request('/auth/check',{method:'POST',headers:{Authorization:'Bearer '+(expectedToken=token()),Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({role:'ADMIN',uid:'other',apiKey:'attacker'})});assert.equal(r.status,200);assert.equal((await r.json()).accesoPrivado,false)});
test('legacy OAuth does not substitute fixed API key',async()=>{const r=await auth(token(),{UUC_QA_ALLOWED_UID:uid,UUC_QA_OAUTH_ACCESS_TOKEN:'obsolete'});assert.equal(r.status,503);assert.equal((await r.json()).etapa,'API_KEY_CONFIG')});
test('result contains no account fields',async()=>{account.email='dummy@example.invalid';account.passwordHash='fake';const r=await auth();assert.deepEqual(await r.json(),{ok:true,identidad:'verificada',membresia:'no_validada',accesoPrivado:false})});
