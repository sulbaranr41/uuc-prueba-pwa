import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createHmac,createHash,randomBytes,generateKeyPairSync,sign} from 'node:crypto';
import worker from './worker-membership-matrix-v204.mjs';
const origin='https://uuc-puente-qa.sulbaranr41.workers.dev',project='uuc-registro-pruebas';
const endpoint='https://script.google.com/macros/s/QA_TEST_MOCK/exec',redirect='https://script.googleusercontent.com/macros/echo?test=mock';
const uid={std:'FictitiousStandard',premium:'FictitiousPremium',admin:'FictitiousAdmin',unlinked:'FictitiousUnlinked',revoked:'FictitiousRevoked',outside:'FictitiousOutside'};
const secret=randomBytes(32).toString('base64url'),kid='qa-chat6-v1';
const env={UUC_QA_ALLOWED_UID:uid.std,UUC_QA_ALLOWED_UIDS:JSON.stringify([uid.premium,uid.admin,uid.unlinked,uid.revoked]),UUC_QA_FIREBASE_API_KEY:'AIzaFictitiousTestKey0000000000000000',UUC_QA_MEMBERSHIP_ENABLED:'true',UUC_QA_S2S_KEY:secret,UUC_QA_S2S_KID:kid,UUC_QA_APPS_SCRIPT_URL:endpoint};
const qaKey=(id,p=project)=>'qa-'+createHash('sha256').update(JSON.stringify(['UUC_QA_UID_V1',p,id])).digest('hex');
const now=()=>Math.floor(Date.now()/1000);
const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...publicKey.export({format:'jwk'}),kid:'qa-test',alg:'RS256',use:'sig'};
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
function jwt(id=uid.std,extra={}){
  const n=now(),p=encode({alg:'RS256',kid:jwk.kid})+'.'+encode({aud:project,iss:'https://securetoken.google.com/'+project,sub:id,exp:n+1800,iat:n,auth_time:n,firebase:{sign_in_provider:'password'},...extra});
  return p+'.'+sign('RSA-SHA256',Buffer.from(p),privateKey).toString('base64url');
}
const gas=readFileSync(new URL('../qa/membership.gs',import.meta.url),'utf8');
const realFetch=globalThis.fetch,realNow=Date.now;
let state;
test.beforeEach(()=>{
  const n=now();
  const sheets={
    QA_META:[['TIPO'],['SOLO_DATOS_FICTICIOS_V1']],
    QA_UID_LINKS:[['UID','MIEMBRO_ID','ESTADO'],[qaKey(uid.std),'QA-STD','ACTIVO'],[qaKey(uid.premium),'QA-PREMIUM','ACTIVO'],[qaKey(uid.admin),'QA-ADMIN','ACTIVO'],[qaKey(uid.revoked),'QA-REVOKED','REVOCADO']],
    QA_MIEMBROS:[['ID','ESTADO','ROL','ADMINISTRADOR'],['QA-STD','APROBADO','MIEMBRO','NO'],['QA-PREMIUM','APROBADO','PREMIUM','NO'],['QA-ADMIN','APROBADO','ADMIN','SI'],['QA-REVOKED','APROBADO','MIEMBRO','NO']],
    QA_PREMIUM:[['MIEMBRO_ID','ESTADO','HASTA_EPOCH','FUENTE'],['QA-PREMIUM','ACTIVO',n+3600,'QA_FICTICIA']]
  };
  const properties=new Map([['UUC_QA_ENABLED','true'],['UUC_QA_SPREADSHEET_ID','QA_ONLY'],['UUC_QA_S2S_KEY',secret],['UUC_QA_S2S_KID',kid]]);
  const accounts=Object.fromEntries(Object.values(uid).map(id=>[id,{localId:id,validSince:String(n-10)}]));
  const context=vm.createContext({
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>properties.get(k)??null,setProperty:(k,v)=>properties.set(k,v)})},
    LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock:()=>{}})},
    Utilities:{Charset:{UTF_8:'UTF-8'},computeHmacSha256Signature:(value,key)=>[...createHmac('sha256',key).update(value).digest()],base64EncodeWebSafe:bytes=>Buffer.from(bytes).toString('base64url')},
    ContentService:{MimeType:{JSON:'JSON'},createTextOutput:x=>({setMimeType:()=>({text:x})})},
    SpreadsheetApp:{openById:id=>{assert.equal(id,'QA_ONLY');return {getName:()=>state.bookName,getSheetByName:name=>{const rows=sheets[name];return rows?{getLastColumn:()=>rows[0].length,getLastRow:()=>rows.length,getRange:()=>({getValues:()=>structuredClone(rows)})}:null;}};}}
  });
  vm.runInContext(gas,context);
  state={sheets,properties,accounts,context,calls:[],envelopes:[],bookName:'UUC_QA_MEMBRESIAS_FICTICIAS_CHAT2'};
  let response;
  globalThis.fetch=async(url,opt)=>{
    url=String(url);state.calls.push(url);
    if(url.includes('/jwk/'))return Response.json({keys:[jwk]});
    if(url==='https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+env.UUC_QA_FIREBASE_API_KEY){
      const {idToken}=JSON.parse(opt.body),id=JSON.parse(Buffer.from(idToken.split('.')[1],'base64url')).sub;
      assert.equal(opt.cache,'no-store');assert.equal(opt.headers.Authorization,undefined);
      return state.lookupFail?new Response('',{status:400}):Response.json({users:[accounts[id]]});
    }
    if(url===endpoint){
      assert.equal(opt.method,'POST');assert.equal(opt.cache,'no-store');assert.equal(opt.redirect,'manual');
      state.s2sSignal=opt.signal;
      if(state.onSend)return state.onSend(opt);
      if(state.network)throw Error('offline');
      const envelope=JSON.parse(opt.body);state.envelopes.push(envelope);
      response=JSON.parse(context.doPost({postData:{type:'application/json',contents:opt.body}}).text);
      if(state.tamper)state.tamper(response);
      return new Response(null,{status:302,headers:{Location:state.redirect||redirect}});
    }
    if(url===redirect){state.getSignal=opt.signal;if(state.onGet)return state.onGet(opt);if(state.clockJump)Date.now=()=>realNow()+state.clockJump;assert.equal(opt.method,'GET');assert.equal(opt.cache,'no-store');assert.equal(opt.body,undefined);assert.equal(opt.headers,undefined);return state.large?new Response('x'.repeat(4100)):Response.json(response);}
    throw Error('unexpected '+url);
  };
});
test.afterEach(()=>{globalThis.fetch=realFetch;Date.now=realNow;});
const req=(path='/qa/membership/status',id=uid.std,e=env,opts={})=>worker.fetch(new Request(origin+path,{method:'POST',headers:{Authorization:'Bearer '+jwt(id),Origin:origin},...opts}),e);
const body=async r=>{const j=await r.json();assert.equal(j.accesoPrivado,false);assert.equal(r.headers.get('cache-control'),'no-store');return j;};
function noS2S(){assert.equal(state.envelopes.length,0)}
test('default-off denies before token or remote',async()=>{const e={...env};delete e.UUC_QA_MEMBERSHIP_ENABLED;assert.equal((await req(undefined,uid.std,e)).status,403);assert.equal(state.calls.length,0)});
test('missing token denied without network',async()=>{assert.equal((await req(undefined,uid.std,env,{headers:{Origin:origin}})).status,401);assert.equal(state.calls.length,0)});
test('production token denied',async()=>{assert.equal((await req(undefined,uid.std,env,{headers:{Authorization:'Bearer '+jwt(uid.std,{aud:'club-de-los-mil-uuc'})}})).status,401);assert.equal(state.calls.length,0)});
test('forged signature denied',async()=>{const parts=jwt().split('.');parts[2]=Buffer.alloc(256).toString('base64url');assert.equal((await req(undefined,uid.std,env,{headers:{Authorization:'Bearer '+parts.join('.')}})).status,401);noS2S()});
test('outside allowlist denied before account lookup',async()=>{assert.equal((await req(undefined,uid.outside)).status,401);assert.equal(state.calls.length,1);noS2S()});
for(const bad of ['[','["FictitiousStandard"]','[42]','["*"]','null'])test('invalid allowlist '+bad,async()=>{assert.equal((await req(undefined,uid.std,{...env,UUC_QA_ALLOWED_UIDS:bad})).status,503);noS2S()});
test('single existing UID compatible without additional list',async()=>{const e={...env};delete e.UUC_QA_ALLOWED_UIDS;assert.equal((await req(undefined,uid.std,e)).status,200)});
test('disabled account before S2S',async()=>{state.accounts[uid.std].disabled=true;assert.equal((await req()).status,401);noS2S()});
test('revoked token before S2S',async()=>{state.accounts[uid.std].validSince=String(now()+2);assert.equal((await req()).status,401);noS2S()});
test('failed Firebase lookup fails closed',async()=>{state.lookupFail=true;assert.equal((await req()).status,503);noS2S()});
test('no caller-controlled UID or role',async()=>{assert.equal((await req('/qa/membership/status?uid=other')).status,400);assert.equal((await req(undefined,uid.std,env,{body:'{"rol":"ADMINISTRADOR"}'})).status,400);assert.equal(state.calls.length,0)});
test('origin denied and private routes blocked',async()=>{assert.equal((await req(undefined,uid.std,env,{headers:{Origin:'https://example.invalid'}})).status,403);assert.equal((await req('/private')).status,403);noS2S()});
test('pseudonym stable, project-separated and raw UID absent from signed transport and response',async()=>{const a=await body(await req()),b=await body(await req());assert.equal(a.membresia.rol,'ESTANDAR');assert.deepEqual(a,b);const [e1,e2]=state.envelopes;assert.equal(e1.uid,qaKey(uid.std));assert.equal(e1.uid,e2.uid);assert.notEqual(e1.uid,qaKey(uid.std,'other'));assert.notEqual(e1.nonce,e2.nonce);assert.doesNotMatch(JSON.stringify(e1),new RegExp(uid.std));for(const value of [uid.std,e1.uid,e1.mac,secret])assert.ok(!JSON.stringify(a).includes(value))});
for(const [id,rol] of [[uid.std,'ESTANDAR'],[uid.premium,'PREMIUM'],[uid.admin,'ADMINISTRADOR']])test('role '+rol,async()=>{const r=await req(undefined,id);assert.equal(r.status,200);const j=await body(r);assert.equal(j.membresia.rol,rol);assert.equal(j.membresia.permisoQA,true)});
for(const [id,role,allowed] of [[uid.std,'ESTANDAR',[true,false,false]],[uid.premium,'PREMIUM',[true,true,false]],[uid.admin,'ADMINISTRADOR',[true,true,true]],[uid.unlinked,'SIN_VINCULO',[false,false,false]],[uid.revoked,'REVOCADO',[false,false,false]]])for(const [i,path] of ['comun','premium','admin'].entries())test('matrix '+role+' '+path,async()=>{const r=await req('/qa/resource/'+path,id);assert.equal(r.status,allowed[i]?200:403);assert.equal((await body(r)).permitidoQA,allowed[i])});
test('same bearer membership revocation checked fresh',async()=>{const token=jwt(),opts={headers:{Authorization:'Bearer '+token,Origin:origin}};assert.equal((await req('/qa/resource/comun',uid.std,env,opts)).status,200);state.sheets.QA_MIEMBROS[1][1]='REVOCADO';assert.equal((await req('/qa/resource/comun',uid.std,env,opts)).status,403);assert.equal(state.envelopes.length,2)});
test('expired Premium degrades to Standard',async()=>{state.sheets.QA_PREMIUM[1][2]=now()-1;assert.equal((await body(await req(undefined,uid.premium))).membresia.rol,'ESTANDAR');assert.equal((await req('/qa/resource/premium',uid.premium)).status,403)});
test('missing relation returns SIN_VINCULO',async()=>{assert.equal((await body(await req(undefined,uid.unlinked))).membresia.estado,'SIN_VINCULO')});
test('duplicate sheet relation denied',async()=>{state.sheets.QA_UID_LINKS.push([...state.sheets.QA_UID_LINKS[1]]);assert.equal((await req()).status,503)});
test('wrong spreadsheet marker denied',async()=>{state.sheets.QA_META[1][0]='REAL';assert.equal((await req()).status,503)});
test('disabled Apps Script denied',async()=>{state.properties.set('UUC_QA_ENABLED','false');assert.equal((await req()).status,503)});
test('network failures denied',async()=>{state.network=true;assert.equal((await req()).status,503)});
test('wrong shared secret denied',async()=>{assert.equal((await req(undefined,uid.std,{...env,UUC_QA_S2S_KEY:randomBytes(32).toString('base64url')})).status,503)});
test('signature tampering denied',async()=>{state.tamper=r=>{r.result.rol='ADMINISTRADOR'};assert.equal((await req()).status,503)});
test('replay nonce substitution denied',async()=>{state.tamper=r=>{r.nonce='0'.repeat(32)};assert.equal((await req()).status,503)});
test('untrusted endpoint or redirect denied',async()=>{assert.equal((await req(undefined,uid.std,{...env,UUC_QA_APPS_SCRIPT_URL:'https://example.invalid/exec'})).status,503);noS2S();state.redirect='https://example.invalid/macros/echo';assert.equal((await req()).status,503);assert.ok(!state.calls.some(x=>x.includes('example.invalid')))});
test('oversized response denied',async()=>{state.large=true;assert.equal((await req()).status,503)});
test('legacy auth check no membership or private access',async()=>{const j=await body(await req('/auth/check'));assert.equal(j.identidad,'verificada');assert.equal(j.membresia,'no_validada');noS2S()});
test('diagnostic UI CSP, fixed choices, no storage and syntax',async()=>{const r=await worker.fetch(new Request(origin+'/qa/membership'),env);assert.match(r.headers.get('content-security-policy'),/form-action 'none'/);assert.match(await r.text(),/qa-no-autorizado@example.com/);const code=await(await worker.fetch(new Request(origin+'/qa/membership-v204.js'),env)).text();assert.doesNotMatch(code,/localStorage|sessionStorage|console\.|innerHTML/);assert.doesNotThrow(()=>new Function(code))});

test('wrong issuer and expired JWT denied before network',async()=>{
  for(const extra of [{iss:'https://securetoken.google.com/other'},{iat:now()-100,auth_time:now()-100,exp:now()-1}]){
    assert.equal((await req(undefined,uid.std,env,{headers:{Authorization:'Bearer '+jwt(uid.std,extra)}})).status,401);
  }assert.equal(state.calls.length,0);
});
test('JWT expires during remote membership lookup',async()=>{
  state.clockJump=3000;
  const t=jwt(uid.std,{exp:now()+2});
  assert.equal((await req('/qa/resource/comun',uid.std,env,{headers:{Authorization:'Bearer '+t}})).status,503);
  assert.equal(state.envelopes.length,1);
});
test('Premium expires in transit, fails closed',async()=>{
  state.sheets.QA_PREMIUM[1][2]=now()+2;state.clockJump=3000;
  assert.equal((await req('/qa/resource/premium',uid.premium)).status,503);
});
for(const status of ['PENDIENTE','RECHAZADO'])test(status+' denies all resources',async()=>{
  state.sheets.QA_MIEMBROS[1][1]=status;
  assert.equal((await body(await req())).membresia.estado,status);
  for(const path of ['comun','premium','admin'])assert.equal((await req('/qa/resource/'+path)).status,403);
});
test('response keys cannot be joined or supplemented',async()=>{
  state.tamper=r=>{r['aud|op']=r.aud;delete r.aud;delete r.op;};
  assert.equal((await req()).status,503);
});

test('empty body represented as stream is accepted and still authenticated',async()=>{
  const stream=new ReadableStream({start(c){c.close()}});
  const r=await req(undefined,uid.std,env,{body:stream,duplex:'half'});
  assert.equal(r.status,200);assert.equal((await body(r)).membresia.rol,'ESTANDAR');assert.equal(state.envelopes.length,1);
});
test('zero-length explicit body accepted, nonempty forged length 0 rejected',async()=>{
  const headers={Authorization:'Bearer '+jwt(),Origin:origin,'Content-Length':'0'};
  assert.equal((await req(undefined,uid.std,env,{body:'',headers})).status,200);
  state.calls.length=0;
  assert.equal((await req(undefined,uid.std,env,{body:'{"role":"ADMIN"}',headers})).status,400);
  assert.equal(state.calls.length,0);
});
test('nonzero or malformed Content-Length fails before network',async()=>{
  for(const length of ['1','00','garbage']){
    const r=await req(undefined,uid.std,env,{headers:{Authorization:'Bearer '+jwt(),Origin:origin,'Content-Length':length}});
    assert.equal(r.status,400);assert.equal((await body(r)).error,'SOLICITUD_NO_VALIDA');
  }
  assert.equal(state.calls.length,0);
});
test('stream containing nonempty chunk rejects prior to JWT or S2S',async()=>{
  const stream=new ReadableStream({start(c){c.enqueue(new Uint8Array([1]));c.close()}});
  assert.equal((await req(undefined,uid.std,env,{body:stream,duplex:'half'})).status,400);assert.equal(state.calls.length,0);
});
test('stalled stream is bounded and rejected',async()=>{
  let canceled=false;
  const stream=new ReadableStream({pull(){return new Promise(()=>{});},cancel(){canceled=true;}});
  const r=await req(undefined,uid.std,env,{body:stream,duplex:'half'});
  assert.equal(r.status,400);assert.equal(state.calls.length,0);assert.equal(canceled,true);
});

async function batchUI(replyFor,{loginOk=true,action='matriz',loginError=null,loginResponse=null,timeoutSupported=true}={}){
  const code=await(await worker.fetch(new Request(origin+'/qa/membership-v204.js'),env)).text();
  const input={value:'FICTITIOUS_PASSWORD'},api={value:env.UUC_QA_FIREBASE_API_KEY},email={value:'qa-estandar@example.com'},select={value:action};
  const status={textContent:''},button={disabled:true},controls=[input,api,email,select],calls=[];
  let handler;
  const form={querySelector:()=>button,querySelectorAll:()=>controls,addEventListener:(event,fn)=>{assert.equal(event,'submit');handler=fn}};
  const elements={member:form,status,api,password:input,email,action:select};
  const signalTimeouts=[];
  const mock=async(url,options)=>{
    calls.push({url,options});assert.ok(options.signal);assert.equal(button.disabled,true);assert.ok(controls.every(c=>c.disabled));
    assert.equal(input.value,'');assert.equal(api.value,'');
    if(String(url).startsWith('https://identitytoolkit.googleapis.com/')){
      assert.equal(JSON.parse(options.body).password,'FICTITIOUS_PASSWORD');
      if(loginError)throw loginError;
      if(loginResponse)return loginResponse;
      return loginOk?Response.json({idToken:'FAKE_QA_TOKEN',refreshToken:'UNUSED'}):Response.json({error:'LOGIN'}, {status:400});
    }
    assert.equal(options.headers.Authorization,'Bearer FAKE_QA_TOKEN');
    assert.equal(options.cache,'no-store');assert.equal(options.redirect,'error');assert.equal(options.credentials,'omit');
    return replyFor(url);
  };
  vm.runInNewContext(code,{document:{getElementById:id=>elements[id]},fetch:mock,AbortSignal:timeoutSupported?{timeout(ms){signalTimeouts.push(ms);return new AbortController().signal}}:{}});
  await handler({preventDefault(){}});
  assert.equal(button.disabled,false);assert.ok(controls.every(c=>!c.disabled));
  assert.equal(input.value,'');assert.equal(api.value,'');
  assert.doesNotMatch(status.textContent,/FAKE_QA_TOKEN|FICTITIOUS_PASSWORD|UNUSED/);
  return {calls,status:status.textContent,signalTimeouts};
}
const membershipUi=(estado='APROBADO',rol='ESTANDAR',permisoQA=true)=>Response.json({ok:true,identidad:'verificada',entorno:'QA_FICTICIO',accesoPrivado:false,membresia:{estado,rol,permisoQA}});
const qaResource=(recursoQA,permitidoQA)=>Response.json({ok:permitidoQA,recursoQA,permitidoQA,entorno:'QA_FICTICIO',accesoPrivado:false},{status:permitidoQA?200:403});
test('batch UI performs one login and four fixed requests; Standard matrix',async()=>{
  const {calls,status,signalTimeouts}=await batchUI(path=>path.endsWith('/status')?membershipUi():qaResource({'/qa/resource/comun':'COMUN','/qa/resource/premium':'PREMIUM','/qa/resource/admin':'ADMINISTRADOR'}[path],path.endsWith('/comun')));
  assert.equal(calls.length,5);assert.deepEqual(signalTimeouts,[15000,35000,35000,35000,35000]);
  assert.deepEqual(calls.slice(1).map(c=>c.url),['/qa/membership/status','/qa/resource/comun','/qa/resource/premium','/qa/resource/admin']);
  assert.match(status,/MEMBRESIA: APROBADO \/ ESTANDAR \/ SÍ \| COMUN: SÍ \| PREMIUM: NO \| ADMINISTRADOR: NO \| Acceso privado bloqueado\./);
});
test('batch UI treats invalid login as no route call',async()=>{
  const {calls,status}=await batchUI(()=>{throw Error('unexpected')},{loginOk:false});assert.equal(calls.length,1);assert.match(status,/Firebase no autorizó/);
});
test('batch UI distinguishes unexpected result from actual denied access',async()=>{
  const {status}=await batchUI(path=>path.endsWith('/status')?membershipUi():path.endsWith('/comun')?Response.json({ok:false,permitidoQA:false,recursoQA:'COMUN',entorno:'QA_FICTICIO',accesoPrivado:true},{status:403}):path.endsWith('/premium')?qaResource('COMUN',false):qaResource('ADMINISTRADOR',false));
  assert.match(status,/COMUN: INCONCLUSO \| PREMIUM: INCONCLUSO \| ADMINISTRADOR: NO \| Acceso privado: respuesta no verificable/);
});
test('batch UI distinguishes invalid identity from role denial',async()=>{
  const {status}=await batchUI(()=>Response.json({ok:false,error:'TOKEN_INVALIDO',accesoPrivado:false},{status:401}));
  assert.equal((status.match(/IDENTIDAD DENEGADA/g)||[]).length,4);
});
test('batch UI network error cannot be reported as denied or private-block verified',async()=>{
  const {status}=await batchUI(path=>path.endsWith('/status')?membershipUi():path.endsWith('/premium')?Promise.reject(Error('offline')):qaResource(path.endsWith('/admin')?'ADMINISTRADOR':'COMUN',false));
  assert.match(status,/PREMIUM: INCONCLUSO/);assert.match(status,/respuesta no verificable/);
});
test('batch UI rejects mismatched membership status and invalid action',async()=>{
  const {status}=await batchUI(path=>path.endsWith('/status')?membershipUi('REVOCADO','ESTANDAR',true):qaResource(path.endsWith('/admin')?'ADMINISTRADOR':path.endsWith('/premium')?'PREMIUM':'COMUN',false));
  assert.match(status,/MEMBRESIA: INCONCLUSO/);
  const bad=await batchUI(()=>{throw Error('unexpected')},{action:'https://example.invalid'});assert.equal(bad.calls.length,0);assert.match(bad.status,/Acción inválida/);
});

test('batch UI inconclusive response with false accessPrivado does not attest privacy',async()=>{
  const {status}=await batchUI(path=>path.endsWith('/status')?membershipUi():path.endsWith('/premium')?qaResource('COMUN',false):qaResource(path.endsWith('/admin')?'ADMINISTRADOR':'COMUN',false));
  assert.match(status,/PREMIUM: INCONCLUSO/);
  assert.match(status,/Acceso privado: respuesta no verificable/);
  assert.match(status,/no es una instantánea atómica/);
});

test('versioned HTML and script resolve on fresh paths with no-store and consistent legacy alias',async()=>{
  for(const path of ['/qa/membership','/qa/membership-v203','/qa/membership-v204']){
    const r=await worker.fetch(new Request(origin+path),env);
    assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');
    const html=await r.text();
    assert.match(html,/src="\/qa\/membership-v204\.js"/);assert.match(html,/2\.0\.4-matriz/);
  }
  const a=await worker.fetch(new Request(origin+'/qa/membership-v204.js'),env),b=await worker.fetch(new Request(origin+'/qa/membership.js'),env);
  assert.equal(a.headers.get('cache-control'),'no-store');assert.equal(await a.text(),await b.text());
  const h=await(await worker.fetch(new Request(origin+'/health'),env)).json();assert.equal(h.version,'qa-membresias-2.0.4-matriz');assert.equal(h.datosPrivados,'bloqueados');
});
test('login network error shows fixed stage, not exception or secret',async()=>{
  const r=await batchUI(()=>{throw Error('unexpected')},{loginError:Error('SECRET_RAW_MESSAGE')});
  assert.equal(r.calls.length,1);assert.match(r.status,/Etapa: LOGIN_RED/);assert.doesNotMatch(r.status,/SECRET_RAW_MESSAGE/);
});
test('login timeout shows bounded stage',async()=>{
  const r=await batchUI(()=>{throw Error('unexpected')},{loginError:new DOMException('secret','TimeoutError')});
  assert.equal(r.calls.length,1);assert.match(r.status,/LOGIN_RED \/ TIEMPO_AGOTADO/);
});
test('malformed login response is diagnosed without route calls',async()=>{
  const r=await batchUI(()=>{throw Error('unexpected')},{loginResponse:Response.json({idToken:22})});
  assert.equal(r.calls.length,1);assert.match(r.status,/Etapa: LOGIN_RESPUESTA/);
});
test('incompatible browser fails closed before sending credentials',async()=>{
  const r=await batchUI(()=>{throw Error('unexpected')},{timeoutSupported:false});
  assert.equal(r.calls.length,0);assert.match(r.status,/Navegador sin límite de tiempo compatible/);
});

// 2.0.4 — synthetic transport failures after a valid, allowlisted identity.
async function unavailable(response,phase){
  assert.equal(response.status,503);
  const data=await body(response);
  assert.deepEqual(data,{ok:false,error:'MEMBRESIA_QA_NO_DISPONIBLE',etapa:phase,accesoPrivado:false});
  assert.equal(state.calls.filter(url=>url===endpoint).length<=1,true);
  assert.equal(state.calls.filter(url=>url===redirect).length<=1,true);
}
const privateText='RAW-NEVER-SHOW';
for(const [label,setup,phase] of [
  ['timeout POST',()=>{state.onSend=()=>{throw new DOMException(privateText,'TimeoutError')}},'PLAZO_ENVIO'],
  ['network POST',()=>{state.onSend=()=>{throw Object.assign(new Error(privateText),{stage:secret})}},'ENVIO'],
  ['HTTP POST',()=>{state.onSend=()=>new Response(privateText,{status:500})},'ENVIO_HTTP'],
  ['wrong redirect',()=>{state.redirect='https://example.invalid/macros/echo'},'REDIRECCION'],
  ['missing redirect',()=>{state.onSend=()=>new Response(null,{status:302})},'REDIRECCION'],
  ['network GET',()=>{state.onGet=()=>{throw Error(privateText)}},'DESCARGA'],
  ['timeout GET',()=>{state.onGet=()=>{throw new DOMException(privateText,'AbortError')}},'PLAZO_DESCARGA'],
  ['HTTP GET',()=>{state.onGet=()=>new Response(privateText,{status:403})},'DESCARGA_HTTP'],
  ['no body',()=>{state.onGet=()=>new Response(null,{status:204})},'LECTURA'],
  ['invalid UTF-8',()=>{state.onGet=()=>new Response(new Uint8Array([255]))},'LECTURA'],
  ['oversized',()=>{state.large=true},'TAMANO'],
  ['not JSON',()=>{state.onGet=()=>new Response('<html>'+privateText+'</html>')},'JSON'],
  ['invalid response shape',()=>{state.onGet=()=>Response.json({ok:true,etapa:secret})},'SOBRE'],
  ['partial unsigned denial',()=>{state.onGet=()=>Response.json({ok:false,error:'QA_DENEGADO'})},'SOBRE'],
  ['inconsistent data in script',()=>{state.sheets.QA_UID_LINKS.push([...state.sheets.QA_UID_LINKS[1]])},'GAS_DENEGADO'],
  ['disabled script',()=>{state.properties.set('UUC_QA_ENABLED','false')},'GAS_DENEGADO'],
  ['script lock unavailable',()=>{state.context.LockService.getScriptLock=()=>({tryLock:()=>false})},'GAS_DENEGADO'],
  ['unmatched nonce',()=>{state.tamper=x=>{x.nonce='other'}},'SOBRE'],
  ['expired response',()=>{state.clockJump=65000},'VIGENCIA'],
  ['invalid role',()=>{state.tamper=x=>{x.result.rol=privateText}},'RESULTADO'],
  ['unexpected receipt type',()=>{state.tamper=x=>{x.mac=[x.mac]}},'SOBRE'],
  ['changed role in signed reply',()=>{state.tamper=x=>{x.result.rol='ADMINISTRADOR'}},'FIRMA_RESPUESTA']
])test('fixed stage only / '+label,async()=>{setup();await unavailable(await req('/qa/resource/comun'),phase)});
test('endpoint configuration errors stay after authentication, no request leaves for unknown hosts',async()=>{
  await unavailable(await req(undefined,uid.std,{...env,UUC_QA_APPS_SCRIPT_URL:'https://example.invalid/'+secret}),'CONFIGURACION');
  assert.equal(state.calls.length,2);noS2S();
});
test('account verification outage has no S2S stage',async()=>{
  state.lookupFail=true;
  const response=await req();assert.equal(response.status,503);
  assert.deepEqual(await body(response),{ok:false,error:'VERIFICACION_NO_DISPONIBLE',accesoPrivado:false});noS2S();
});
test('single shared 12 second budget on POST and GET with unchanged identity limits',async t=>{
  const original=AbortSignal.timeout;
  const timer=t.mock.method(AbortSignal,'timeout',ms=>original(ms));
  const r=await req();assert.equal(r.status,200);
  assert.deepEqual(timer.mock.calls.map(x=>x.arguments[0]),[6000,6000,12000]);
  assert.ok(state.s2sSignal);assert.equal(state.s2sSignal,state.getSignal);
});
test('stalled response body is cancelled by the shared deadline without waiting for remote close',{timeout:2000},async t=>{
  const original=AbortSignal.timeout,ctrl=new AbortController();
  t.mock.method(AbortSignal,'timeout',ms=>ms===12000?ctrl.signal:original(ms));
  let stopped=false;
  state.onGet=()=>new Response(new ReadableStream({
    pull(){setTimeout(()=>ctrl.abort(),5);return new Promise(()=>{});},
    cancel(){stopped=true;return new Promise(()=>{});}
  }));
  await unavailable(await req(),'PLAZO_LECTURA');assert.equal(stopped,true);
});
test('oversized response is capped without waiting on cancellation',{timeout:2000},async()=>{
  state.onGet=()=>new Response(new ReadableStream({
    start(ctrl){ctrl.enqueue(new Uint8Array(4097))},cancel(){return new Promise(()=>{})}
  }));
  await unavailable(await req(),'TAMANO');
});
test('parallel requests do not share stage state',async()=>{
  let done;
  const latch=new Promise(resolve=>{done=resolve});
  state.onSend=async opt=>{
    if(JSON.parse(opt.body).uid===qaKey(uid.std)){await latch;return new Response(null,{status:502});}
    done();return new Response('invalid');
  };
  const result=await Promise.all([req(),req(undefined,uid.admin)]);
  assert.deepEqual(await Promise.all(result.map(async r=>(await body(r)).etapa)),['ENVIO_HTTP','JSON']);
});
test('matrix selected on load, old script alias still works',async()=>{
  const r=await worker.fetch(new Request(origin+'/qa/membership-v204'),env),html=await r.text();
  assert.match(html,/<select id="action"><option value="matriz" selected>/);
  const scripts=await Promise.all(['v203','v204'].map(async version=>(await worker.fetch(new Request(origin+'/qa/membership-'+version+'.js'),env)).text()));
  assert.equal(scripts[0],scripts[1]);
});
const outage=(etapa,extra={})=>Response.json({ok:false,error:'MEMBRESIA_QA_NO_DISPONIBLE',accesoPrivado:false,etapa,...extra},{status:503});
test('matrix UI retains per-case stages and valid outcomes across partial failure',async()=>{
  const {status,calls}=await batchUI(path=>path.endsWith('/status')?outage('PLAZO_ENVIO'):path.endsWith('/comun')?qaResource('COMUN',true):path.endsWith('/admin')?qaResource('ADMINISTRADOR',false):outage('GAS_DENEGADO'));
  assert.equal(calls.length,5);assert.match(status,/MEMBRESIA: INCONCLUSO \(HTTP 503 \/ PLAZO_ENVIO\) \| COMUN: SÍ \| PREMIUM: INCONCLUSO \(HTTP 503 \/ GAS_DENEGADO\) \| ADMINISTRADOR: NO/);
  assert.match(status,/respuesta no verificable/);
});
test('single check displays only the closed label and no automatic retry',async()=>{
  const {status,calls,signalTimeouts}=await batchUI(()=>outage('FIRMA_RESPUESTA'),{action:'/qa/membership/status'});
  assert.equal(calls.length,2);assert.deepEqual(signalTimeouts,[15000,35000]);assert.match(status,/HTTP 503 \/ FIRMA_RESPUESTA/);assert.match(status,/MEMBRESIA_QA_NO_DISPONIBLE/);
});
test('unknown stage and raw detail are never copied into either UI',async()=>{
  for(const action of ['matriz','/qa/resource/admin']){
    const {status}=await batchUI(()=>outage(privateText,{debug:secret}),{action});
    assert.match(status,/503 \/ OTRA/);assert.ok(!status.includes(privateText)&&!status.includes(secret));
  }
});
test('single resource rejects mismatches, login blocked without timeout support',async()=>{
  const action='/qa/resource/admin';
  const {status}=await batchUI(()=>qaResource('COMUN',true),{action});
  assert.doesNotMatch(status,/Permiso QA: SÍ/);assert.match(status,/no verificable/);
  const noTimeout=await batchUI(()=>{throw Error('unexpected')},{action,timeoutSupported:false});
  assert.equal(noTimeout.calls.length,0);
});
test('browser deadline inconclusive, never leaks exception',async()=>{
  const {status}=await batchUI(()=>{throw new DOMException(privateText,'TimeoutError')});
  assert.equal((status.match(/PLAZO_NAVEGADOR/g)||[]).length,4);assert.ok(!status.includes(privateText));
});
test('single action keeps preexisting successful message',async()=>{
  const {status}=await batchUI(()=>membershipUi(),{action:'/qa/membership/status'});
  assert.equal(status,'Identidad QA verificada. Membresía: APROBADO. Rol: ESTANDAR. Permiso ficticio: SÍ. Acceso privado bloqueado.');
});
test('inconclusive single results cannot certify private access or disclose raw body',async()=>{
  const action='/qa/membership/status';
  for(const reply of [
    ()=>Response.json({ok:false,accesoPrivado:false,error:privateText}),
    ()=>outage('ENVIO_HTTP'),()=>new Response(privateText),
    ()=>{throw Error(privateText)}
  ]){
    const {status}=await batchUI(reply,{action});
    assert.match(status,/Acceso privado: respuesta no verificable/);
    assert.doesNotMatch(status,/Acceso privado bloqueado|RAW-NEVER-SHOW/);
  }
});
test('explicit identity rejection is not a technical outage in single action',async()=>{
  const {status}=await batchUI(()=>Response.json({ok:false,accesoPrivado:false,error:'TOKEN_INVALIDO'},{status:401}),{action:'/qa/resource/comun'});
  assert.match(status,/Identidad QA denegada/);
  assert.match(status,/Acceso privado bloqueado/);
});
