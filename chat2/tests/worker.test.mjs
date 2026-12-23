import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,verify} from 'node:crypto';
import worker from '../worker.mjs';

const {privateKey,publicKey} = generateKeyPairSync('rsa',{modulusLength:2048});
const admin = generateKeyPairSync('rsa',{modulusLength:2048});
const jwk = {...publicKey.export({format:'jwk'}),kid:'test-key',alg:'RS256',use:'sig'};
const env = {UUC_FIREBASE_ADMIN_CLIENT_EMAIL:'qa@example.iam.gserviceaccount.com',UUC_FIREBASE_ADMIN_PRIVATE_KEY:admin.privateKey.export({type:'pkcs8',format:'pem'})};
const now = Math.floor(Date.now()/1000);
const claims = {aud:'club-de-los-mil-uuc',iss:'https://securetoken.google.com/club-de-los-mil-uuc',sub:'uid-ficticio',iat:now-5,exp:now+3595,auth_time:now-10,firebase:{sign_in_provider:'password'}};
const encode = x => Buffer.from(JSON.stringify(x)).toString('base64url');
function token(overrides={},header={},key=privateKey) {
  const body = encode({alg:'RS256',kid:'test-key',...header})+'.'+encode({...claims,...overrides});
  return body+'.'+sign('RSA-SHA256',Buffer.from(body),key).toString('base64url');
}
const originalFetch=globalThis.fetch;
function setup(t, opts={}) {
  let calls=[];
  t.after(()=>globalThis.fetch=originalFetch);
  globalThis.fetch=async (url,config)=>{
    calls.push(url);
    if (url.includes('/jwk/')) {
      if (opts.network==='keys') throw Error('network');
      if (opts.rotate && calls.filter(x=>x.includes('/jwk/')).length===1) return Response.json({keys:[]});
      return Response.json({keys:[jwk]});
    }
    if (url==='https://oauth2.googleapis.com/token') {
      if (opts.network==='oauth') return Response.json({}, {status:503});
      const assertion=config.body.get('assertion').split('.');
      assert.equal(verify('RSA-SHA256',Buffer.from(assertion.slice(0,2).join('.')),admin.publicKey,Buffer.from(assertion[2],'base64url')),true);
      const p=JSON.parse(Buffer.from(assertion[1],'base64url'));
      assert.equal(p.aud,url);
      assert.equal(p.scope,'https://www.googleapis.com/auth/identitytoolkit');
      return Response.json({access_token:'fake-oauth-token',token_type:'Bearer'});
    }
    if (url.includes('/accounts:lookup')) {
      if (opts.network==='lookup') throw Error('network');
      assert.equal(config.headers.Authorization,'Bearer fake-oauth-token');
      assert.deepEqual(JSON.parse(config.body),{localId:['uid-ficticio']});
      return Response.json(opts.result??{users:[{localId:'uid-ficticio',validSince:String(now-60),disabled:false,...opts.account}]});
    }
    throw Error('Unexpected request');
  };
  return calls;
}
async function call(value,options={}) {
  const headers={Origin:options.origin??'https://sulbaranr41.github.io'};
  if (value) headers.Authorization='Bearer '+value;
  const response=await worker.fetch(new Request('https://test.invalid'+(options.path??'/auth/check'),{method:options.method??'POST',headers}),options.env??env);
  const body=response.status===204?null:await response.json();
  assert.equal(response.headers.get('Cache-Control'),'no-store');
  if(body) {assert.equal('uid' in body,false);assert.equal('email' in body,false);assert.equal('token' in body,false);assert.notEqual(body.accesoPrivado,true);}
  return {status:response.status,body,headers:response.headers};
}
test('firma RSA y cuenta vigente; nunca autoriza membresía',async t=>{const calls=setup(t); const r=await call(token({admin:true,role:'Administrador'}));assert.equal(r.status,200);assert.deepEqual(r.body,{ok:true,identidad:'verificada',membresia:'no_validada',accesoPrivado:false});assert.equal(calls.length,3);});
for(const [name,overrides,header,key] of [
  ['expirado',{exp:now-1}],['aud incorrecta',{aud:'otro'}],['issuer incorrecto',{iss:'https://evil.invalid'}],
  ['subject vacío',{sub:''}],['iat futuro',{iat:now+5}],['auth_time posterior',{auth_time:now}],
  ['auth_time negativo',{auth_time:-1}],['duración superior a una hora',{exp:now+7200}],
  ['nbf futuro',{nbf:now+30}],['proveedor heredado',{firebase:{sign_in_provider:'custom'}}],
  ['proveedor Google',{firebase:{sign_in_provider:'google.com'}}],['tenant inesperado',{firebase:{sign_in_provider:'password',tenant:'otro'}}],
  ['alg none',{}, {alg:'none'}],['kid desconocido',{}, {kid:'fake'}],['firma alterada',{}, {},admin.privateKey]
]) test(name,async t=>{setup(t);assert.equal((await call(token(overrides,header,key))).status,401);});
test('token ausente',async t=>{const calls=setup(t);assert.equal((await call()).status,401);assert.equal(calls.length,0);});
test('token truncado',async t=>{setup(t);assert.equal((await call('abc.def.ghi')).status,401);});
test('rotación de JWKS',async t=>{const calls=setup(t,{rotate:true});assert.equal((await call(token())).status,200);assert.equal(calls.filter(x=>x.includes('/jwk/')).length,2);});
for(const [name,opts,status] of [
  ['revocado',{account:{validSince:String(now-2)}},401],
  ['deshabilitado',{account:{disabled:true}},401],
  ['cuenta ausente',{result:{}},401],
  ['UID cruzado',{account:{localId:'otro'}},401],
  ['validSince ausente',{account:{validSince:undefined}},503],
  ['validSince malformado',{account:{validSince:'nan'}},503],
  ['estado deshabilitado malformado',{account:{disabled:'false'}},503],
  ['caída JWKS',{network:'keys'},503],
  ['caída OAuth',{network:'oauth'},503],
  ['caída lookup',{network:'lookup'},503]
]) test(name,async t=>{setup(t,opts);assert.equal((await call(token())).status,status);});
test('ausencia de credenciales servidor',async t=>{setup(t);assert.equal((await call(token(),{env:{}})).status,503);});
test('reutilización tras revocación rechazada sin cache de cuenta',async t=>{const account={validSince:String(now-60)};setup(t,{account});const value=token();assert.equal((await call(value)).status,200);account.validSince=String(now-1);assert.equal((await call(value)).status,401);});
test('origen ajeno',async t=>{setup(t);const r=await call(token(),{origin:'https://evil.invalid'});assert.equal(r.status,403);assert.equal(r.headers.get('Access-Control-Allow-Origin'),null);});
test('preflight autorizado',async t=>{setup(t);assert.equal((await call(null,{method:'OPTIONS'})).status,204);});
test('preflight de ruta privada denegado',async t=>{setup(t);assert.equal((await call(null,{method:'OPTIONS',path:'/members'})).status,403);});
test('ruta privada denegada aunque token válido',async t=>{const calls=setup(t);assert.equal((await call(token(),{path:'/members'})).status,403);assert.equal(calls.length,0);});
test('diagnóstico de integración bloqueado',async t=>{setup(t);assert.equal((await call(null,{method:'GET',path:'/integracion/diagnostico'})).status,403);});
test('health público sin servir información privada',async t=>{const calls=setup(t);assert.equal((await call(null,{method:'GET',path:'/health'})).status,200);assert.equal(calls.length,0);});
