import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createHmac,randomBytes,generateKeyPairSync,sign} from 'node:crypto';
import worker from '../worker.mjs';
import {queryQaMembership} from '../qa/transport.mjs';

const fixture=JSON.parse(readFileSync(new URL('../qa/fixture.json',import.meta.url),'utf8'));
const script=readFileSync(new URL('../qa/membership.gs',import.meta.url),'utf8');
const secret=randomBytes(32).toString('base64url'),kid='qa-key1',aud='UUC_CHAT2_QA_V1',op='membership.read';
const endpoint='https://script.google.com/macros/s/QA_TEST_MOCK/exec';
const redirect='https://script.googleusercontent.com/macros/echo?qa=fixture';
const now=()=>Math.floor(Date.now()/1000);
const mac=tuple=>createHmac('sha256',secret).update(JSON.stringify(tuple)).digest('base64url');
const env={UUC_QA_MEMBERSHIP_ENABLED:'true',UUC_QA_S2S_KEY:secret,UUC_QA_S2S_KID:kid,UUC_QA_APPS_SCRIPT_URL:endpoint};
function envelope(uid='qa-standard',changes={}){
  const r={aud,op,kid,ts:now(),nonce:randomBytes(16).toString('hex'),uid,...changes};
  r.mac=mac([r.aud,'request',r.op,r.kid,r.ts,r.nonce,r.uid]);return r;
}
function setup(t,opts={}){
  const book=structuredClone(fixture),properties=new Map([['UUC_QA_ENABLED','true'],['UUC_QA_S2S_KEY',secret],['UUC_QA_S2S_KID',kid],['UUC_QA_SPREADSHEET_ID','QA_ONLY']]);
  const context=vm.createContext({
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>properties.get(k)??null,setProperty:(k,v)=>{if(opts.storageFailure)throw Error('quota');properties.set(k,v);}})},
    LockService:{getScriptLock:()=>({tryLock:()=>!opts.lockFailure,releaseLock:()=>{}})},
    Utilities:{Charset:{UTF_8:'UTF-8'},computeHmacSha256Signature:(value,key)=>[...createHmac('sha256',key).update(value).digest()],base64EncodeWebSafe:bytes=>Buffer.from(bytes).toString('base64url')},
    ContentService:{MimeType:{JSON:'JSON'},createTextOutput:x=>({setMimeType:()=>({text:x})})},
    SpreadsheetApp:{openById:id=>{assert.equal(id,'QA_ONLY');if(opts.sheetFailure)throw Error('network');return {getName:()=>book.name,getSheetByName:name=>{
      const rows=book.sheets[name];return rows?{getLastColumn:()=>rows[0].length,getLastRow:()=>rows.length,getRange:()=>({getValues:()=>structuredClone(rows)})}:null;
    }};}}
  });
  vm.runInContext(script,context);
  const direct=(data,type='application/json')=>JSON.parse(context.doPost({postData:{contents:JSON.stringify(data),type}}).text);
  let response, calls=[];
  const saved=globalThis.fetch;t.after(()=>{globalThis.fetch=saved;});
  globalThis.fetch=async(url,options)=>{
    calls.push({url,method:options.method});
    if(opts.network)throw Error('network');
    if(url===endpoint){assert.equal(options.redirect,'manual');response=direct(JSON.parse(options.body));if(opts.tamper && response.ok)opts.tamper(response);
      return opts.redirect===false?Response.json(response):new Response(null,{status:302,headers:{Location:opts.redirectHost||redirect}});}
    if(url===redirect){assert.equal(options.method,'GET');assert.equal(options.body,undefined);assert.equal(options.headers,undefined);return Response.json(response);}
    if(opts.google) return opts.google(url,options);
    throw Error('unexpected');
  };
  return {book,properties,direct,calls};
}
const identity=uid=>({uid,expiresAt:now()+120});
for (const [uid,state,role,status] of [
  ['qa-standard','APROBADO','ESTANDAR',true],['qa-premium','APROBADO','PREMIUM',true],
  ['qa-grace','APROBADO','PREMIUM',true],['qa-expired','APROBADO','ESTANDAR',true],
  ['qa-admin','APROBADO','ADMINISTRADOR',true],['qa-pending','PENDIENTE',null,false],
  ['qa-rejected','RECHAZADO',null,false],['qa-revoked','REVOCADO',null,false],
  ['qa-unlinked','REVOCADO',null,false],['qa-no-link','SIN_VINCULO',null,false],
  ['qa-premium-missing','APROBADO','ESTANDAR',true]
]) test('S2S real HMAC + receptor GAS: '+uid,async t=>{setup(t);const r=await queryQaMembership(identity(uid),env);assert.equal(r.estado,state);assert.equal(r.rol,role);assert.equal(r.permisoQA,status);assert.equal('uid'in r,false);});
test('nonce repetido rechazado',t=>{const {direct}=setup(t);const r=envelope();assert.equal(direct(r).ok,true);assert.equal(direct(r).ok,false);});
test('firma alterada',t=>{const {direct}=setup(t);const r=envelope();r.uid='qa-admin';assert.equal(direct(r).ok,false);});
test('firma inválida',t=>{const {direct}=setup(t);const r=envelope();r.mac='X'.repeat(43);assert.equal(direct(r).ok,false);});
test('timestamp expirado',t=>{const {direct}=setup(t);assert.equal(direct(envelope('qa-standard',{ts:now()-61})).ok,false);});
test('timestamp futuro',t=>{const {direct}=setup(t);assert.equal(direct(envelope('qa-standard',{ts:now()+6})).ok,false);});
test('audiencia ajena',t=>{const {direct}=setup(t);assert.equal(direct(envelope('qa-standard',{aud:'prod'})).ok,false);});
test('operación de escritura denegada',t=>{const {direct}=setup(t);assert.equal(direct(envelope('qa-standard',{op:'membership.write'})).ok,false);});
test('identificador de clave incorrecto',t=>{const {direct}=setup(t);assert.equal(direct(envelope('qa-standard',{kid:'qa-old'})).ok,false);});
test('rol inyectado en body',t=>{const {direct}=setup(t);assert.equal(direct({...envelope(),rol:'ADMIN'}).ok,false);});
test('UID real o no QA rechazado antes de consulta',async t=>{const {direct,calls}=setup(t);assert.equal(direct(envelope('real-user')).ok,false);await assert.rejects(queryQaMembership(identity('real-user'),env));assert.equal(calls.length,0);});
test('tipo MIME no JSON',t=>{const {direct}=setup(t);assert.equal(direct(envelope(),'text/plain').ok,false);});
test('deshabilitado por defecto receptor',t=>{const {direct,properties}=setup(t);properties.delete('UUC_QA_ENABLED');assert.equal(direct(envelope()).ok,false);});
test('config sin secreto receptor',t=>{const {direct,properties}=setup(t);properties.delete('UUC_QA_S2S_KEY');assert.equal(direct(envelope()).ok,false);});
test('ledger lleno',t=>{const {direct,properties}=setup(t);properties.set('UUC_QA_NONCES',JSON.stringify(Array.from({length:100},()=>[randomBytes(16).toString('hex'),now()+59])));assert.equal(direct(envelope()).ok,false);});
test('ledger corrupto',t=>{const {direct,properties}=setup(t);properties.set('UUC_QA_NONCES','bad');assert.equal(direct(envelope()).ok,false);});
test('lock no disponible',t=>{const {direct}=setup(t,{lockFailure:true});assert.equal(direct(envelope()).ok,false);});
test('fallo persistencia nonce',t=>{const {direct}=setup(t,{storageFailure:true});assert.equal(direct(envelope()).ok,false);});
test('fallo fuente',async t=>{setup(t,{sheetFailure:true});await assert.rejects(queryQaMembership(identity('qa-standard'),env));});
test('base incorrecta no consultada',async t=>{const {book}=setup(t);book.name='BASE_USUARIOS_BLOG';await assert.rejects(queryQaMembership(identity('qa-standard'),env));});
test('marcador ficticio ausente',async t=>{const {book}=setup(t);delete book.sheets.QA_META;await assert.rejects(queryQaMembership(identity('qa-standard'),env));});
test('UID duplicado',async t=>{const {book}=setup(t);book.sheets.QA_UID_LINKS.push(['qa-standard','QA-ADM','ACTIVO']);await assert.rejects(queryQaMembership(identity('qa-standard'),env));});
test('ID miembro duplicado en vínculos',async t=>{const {book}=setup(t);book.sheets.QA_UID_LINKS.push(['qa-shadow','QA-STD','ACTIVO']);await assert.rejects(queryQaMembership(identity('qa-standard'),env));});
test('miembro inexistente',async t=>{const {book}=setup(t);book.sheets.QA_UID_LINKS.push(['qa-shadow','QA-NO','ACTIVO']);await assert.rejects(queryQaMembership(identity('qa-standard'),env));});
test('ADMIN marcador inconsistente',async t=>{const {book}=setup(t);book.sheets.QA_MIEMBROS[1][2]='ADMIN';await assert.rejects(queryQaMembership(identity('qa-standard'),env));});
test('estado desconocido',async t=>{const {book}=setup(t);book.sheets.QA_MIEMBROS[1][1]='UNKNOWN';await assert.rejects(queryQaMembership(identity('qa-standard'),env));});
test('fuente Premium no ficticia',async t=>{const {book}=setup(t);book.sheets.QA_PREMIUM[1][3]='PRODUCTION';await assert.rejects(queryQaMembership(identity('qa-premium'),env));});
test('consulta fresca tras revocación',async t=>{const {book}=setup(t);const id=identity('qa-standard');assert.equal((await queryQaMembership(id,env)).permisoQA,true);book.sheets.QA_MIEMBROS[1][1]='REVOCADO';assert.equal((await queryQaMembership(id,env)).permisoQA,false);});
test('Premium pausado conserva estándar',async t=>{const {book}=setup(t);book.sheets.QA_PREMIUM[1][1]='PAUSADO';assert.equal((await queryQaMembership(identity('qa-premium'),env)).rol,'ESTANDAR');});
test('manipulación de respuesta HMAC',async t=>{setup(t,{tamper:r=>{r.result.rol='ADMINISTRADOR';}});await assert.rejects(queryQaMembership(identity('qa-standard'),env));});
test('respuesta con nonce cruzado',async t=>{setup(t,{tamper:r=>{r.nonce=randomBytes(16).toString('hex');}});await assert.rejects(queryQaMembership(identity('qa-standard'),env));});
test('redirect externo bloqueado',async t=>{const {calls}=setup(t,{redirectHost:'https://evil.invalid/macros/echo'});await assert.rejects(queryQaMembership(identity('qa-standard'),env));assert.equal(calls.length,1);});
test('endpoint externo bloqueado antes de conexión',async t=>{const {calls}=setup(t);await assert.rejects(queryQaMembership(identity('qa-standard'),{...env,UUC_QA_APPS_SCRIPT_URL:'https://evil.invalid/macros/s/QA/exec'}));assert.equal(calls.length,0);});
test('caída red S2S',async t=>{setup(t,{network:true});await assert.rejects(queryQaMembership(identity('qa-standard'),env));});
test('flag Worker QA ausente',async t=>{const {calls}=setup(t);await assert.rejects(queryQaMembership(identity('qa-standard'),{}));assert.equal(calls.length,0);});
test('JWT vencido antes de respuesta',async t=>{setup(t);await assert.rejects(queryQaMembership({uid:'qa-standard',expiresAt:now()-1},env));});
test('respuesta directa sin redirección',async t=>{setup(t,{redirect:false});assert.equal((await queryQaMembership(identity('qa-standard'),env)).rol,'ESTANDAR');});
const pair=generateKeyPairSync('rsa',{modulusLength:2048}),admin=generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...pair.publicKey.export({format:'jwk'}),kid:'qa-test',alg:'RS256',use:'sig'};
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
function jwt(uid,overrides={}){
  const n=now(),s=encode({alg:'RS256',kid:'qa-test'})+'.'+encode({aud:'club-de-los-mil-uuc',iss:'https://securetoken.google.com/club-de-los-mil-uuc',sub:uid,iat:n-1,exp:n+100,auth_time:n-2,firebase:{sign_in_provider:'password'},...overrides});
  return s+'.'+sign('RSA-SHA256',Buffer.from(s),pair.privateKey).toString('base64url');
}
const google=uid=>async (url,opt)=>{
  if(url.includes('/jwk/'))return Response.json({keys:[jwk]});
  if(url.includes('oauth2.googleapis.com'))return Response.json({access_token:'qa-token',token_type:'Bearer'});
  if(url.includes('/accounts:lookup')){assert.deepEqual(JSON.parse(opt.body),{localId:[uid]});return Response.json({users:[{localId:uid,disabled:false,validSince:String(now()-60)}]});}
  throw Error('unexpected');
};
const workerEnv={...env,UUC_FIREBASE_ADMIN_CLIENT_EMAIL:'qa@example.iam.gserviceaccount.com',UUC_FIREBASE_ADMIN_PRIVATE_KEY:admin.privateKey.export({type:'pkcs8',format:'pem'})};
async function call(value,config=workerEnv){const headers={Origin:'https://sulbaranr41.github.io'};if(value)headers.Authorization='Bearer '+value;const r=await worker.fetch(new Request('https://qa.invalid/qa/membership/status',{method:'POST',headers,body:JSON.stringify({uid:'qa-admin',rol:'ADMIN'})}),config);return {status:r.status,body:await r.json(),cache:r.headers.get('Cache-Control')};}
test('E2E Worker RSA -> Firebase lookup -> HMAC -> GAS fixture -> retorno firmado; rol inyectado ignorado',async t=>{setup(t,{google:google('qa-standard')});const r=await call(jwt('qa-standard',{role:'ADMIN',admin:true}));assert.equal(r.status,200);assert.equal(r.body.rol,'ESTANDAR');assert.equal(r.body.accesoPrivado,false);assert.equal(r.cache,'no-store');assert.equal('uid'in r.body,false);});
test('E2E estado revocado devuelve 403 y nunca privado',async t=>{setup(t,{google:google('qa-revoked')});const r=await call(jwt('qa-revoked'));assert.equal(r.status,403);assert.equal(r.body.accesoPrivado,false);});
test('E2E sin token no ejecuta Google ni Apps Script',async t=>{const {calls}=setup(t);assert.equal((await call()).status,401);assert.equal(calls.length,0);});
test('E2E flag deshabilitado no conecta',async t=>{const {calls}=setup(t);assert.equal((await call(jwt('qa-standard'),{})).status,403);assert.equal(calls.length,0);});
