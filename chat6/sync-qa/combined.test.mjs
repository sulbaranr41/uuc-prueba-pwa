import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createHmac,createHash,randomBytes,generateKeyPairSync,sign} from 'node:crypto';
import worker from './worker-candidate.mjs';
const origin='https://uuc-sync-qa.sulbaranr41.workers.dev',project='uuc-registro-pruebas';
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
const gas=readFileSync(new URL('./receiver-candidate.gs',import.meta.url),'utf8');
const realFetch=globalThis.fetch,realNow=Date.now;
let state;
test.beforeEach(()=>{
  const n=now();
  const sheets={
    QA_SYNC_FAVORITO:[['UID','FAVORITO_FICTICIO','REVISION','ULTIMA_OPERACION','REVISION_ANTERIOR'],[qaKey(uid.std),'NO',0,'',-1],[qaKey(uid.premium),'NO',0,'',-1]],
    QA_META:[['TIPO'],['SOLO_DATOS_FICTICIOS_V1']],
    QA_UID_LINKS:[['UID','MIEMBRO_ID','ESTADO'],[qaKey(uid.std),'QA-STD','ACTIVO'],[qaKey(uid.premium),'QA-PREMIUM','ACTIVO'],[qaKey(uid.admin),'QA-ADMIN','ACTIVO'],[qaKey(uid.revoked),'QA-REVOKED','REVOCADO']],
    QA_MIEMBROS:[['ID','ESTADO','ROL','ADMINISTRADOR'],['QA-STD','APROBADO','MIEMBRO','NO'],['QA-PREMIUM','APROBADO','PREMIUM','NO'],['QA-ADMIN','APROBADO','ADMIN','SI'],['QA-REVOKED','APROBADO','MIEMBRO','NO']],
    QA_PREMIUM:[['MIEMBRO_ID','ESTADO','HASTA_EPOCH','FUENTE'],['QA-PREMIUM','ACTIVO',n+3600,'QA_FICTICIA']]
  };
  const properties=new Map([['UUC_QA_SYNC_ENABLED','true'],['UUC_QA_SYNC_S2S_KEY',syncSecret],['UUC_QA_SYNC_S2S_KID',syncKid],['UUC_QA_ENABLED','true'],['UUC_QA_SPREADSHEET_ID','QA_ONLY'],['UUC_QA_S2S_KEY',secret],['UUC_QA_S2S_KID',kid]]);
  const accounts=Object.fromEntries(Object.values(uid).map(id=>[id,{localId:id,validSince:String(n-10)}]));
  const context=vm.createContext({
    Date,PropertiesService:{getScriptProperties:()=>({getProperty:k=>properties.get(k)??null,setProperty:(k,v)=>properties.set(k,v)})},
    LockService:{getScriptLock:()=>({tryLock:()=>!state.lockDenied,releaseLock:()=>{}})},
    Utilities:{Charset:{UTF_8:'UTF-8'},computeHmacSha256Signature:(value,key)=>[...createHmac('sha256',key).update(value).digest()],base64EncodeWebSafe:bytes=>Buffer.from(bytes).toString('base64url')},
    ContentService:{MimeType:{JSON:'JSON'},createTextOutput:x=>({setMimeType:()=>({text:x})})},
    SpreadsheetApp:{flush:()=>{},openById:id=>{assert.equal(id,'QA_ONLY');return {getName:()=>state.bookName,getSheetByName:name=>{const rows=sheets[name];return rows?{getLastColumn:()=>rows[0].length,getLastRow:()=>rows.length,getRange:(r=1,c=1,n=rows.length,w=rows[0].length)=>({getValues:()=>{if(state.beforeSheetRead)state.beforeSheetRead(name);return structuredClone(rows.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+w)));},setValues:values=>{assert.equal(name,'QA_SYNC_FAVORITO');assert.equal(c,1);assert.equal(n,1);assert.equal(w,5);rows[r-1]=structuredClone(values[0]);}})}:null;}};}}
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
    if(url===endpoint||url===syncEndpoint){
      assert.equal(opt.method,'POST');assert.equal(opt.cache,'no-store');assert.equal(opt.redirect,'manual');
      state.s2sSignal=opt.signal;
      if(state.onSend)return state.onSend(opt);
      if(state.network)throw Error('offline');
      const envelope=JSON.parse(opt.body);state.envelopes.push(envelope);
      response=JSON.parse(context.doPost({postData:{type:'application/json',contents:opt.body}}).text);
      if(state.tamper)state.tamper(response);
      if(url===syncEndpoint&&!state.redirect){
        const dest=redirect+'&nonce='+envelope.nonce;
        (state.syncResponses??=new Map()).set(dest,response);
        return new Response(null,{status:302,headers:{Location:dest}});
      }
      return new Response(null,{status:302,headers:{Location:state.redirect||redirect}});
    }
    if(state.syncResponses?.has(url)){
      if(state.onGet)return state.onGet(opt);
      const item=state.syncResponses.get(url);state.syncResponses.delete(url);
      assert.equal(opt.method,'GET');assert.equal(opt.body,undefined);assert.equal(opt.headers,undefined);
      return Response.json(item);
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
  const h=await(await worker.fetch(new Request(origin+'/health'),env)).json();assert.equal(h.version,'qa-membresias-2.0.5-secuencia');assert.equal(h.datosPrivados,'bloqueados');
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

// 2.0.5. Execute the exact client script against the Worker and its isolated GAS fixture.
const sequencePath='/qa/secuencia-v205';
const sequenceResponse=(ext='',option={})=>worker.fetch(new Request(origin+sequencePath+ext,option),env);
const userMail='qa-estandar@example.com';
const labels=['member','common','premium','admin'];
const getValues=ui=>labels.map(key=>ui.el[key].textContent);
const emptyResults=['—','—','—','—'];
const standardAnswers=['APROBADO / ESTANDAR / SÍ','SÍ','NO','NO'];
const anonAnswers=Array(4).fill('401 · Sin sesión');
const entryKey=env.UUC_QA_FIREBASE_API_KEY;
const fakePass='Fictitious_Local_ONLY';
function latch(){let resolve;const pending=new Promise(done=>{resolve=done});return {pending,resolve};}
async function sequence(opts={}){
  const script=await (await sequenceResponse('.js')).text();
  const calls=[], logins=[], intervals=new Map(),timeouts=new Map(),handlers={},el={};
  let wall=realNow(),mono=0,count=1;
  const events=key=>({addEventListener(type,fn){handlers[key+'_'+type]=fn}});
  for(const key of ['api','pwd','start','guest','qa','again','finish','clock','status',...labels]){
    el[key]={...events(key),value:'',textContent:labels.includes(key)?'—':'',hidden:false,disabled:false,dataset:{}};
  }
  const token=jwt(opts.user||uid.std),identity={email:userMail,idToken:token,expiresIn:'3600',refreshToken:'NEVER_USE_REFRESH'};
  const mock=async(url,init)=>{
    const config={...init,headers:init.headers?{...init.headers}:{}};
    if(String(url).startsWith('https://identitytoolkit.googleapis.com/')){
      logins.push({url,config});
      if(opts.login)return opts.login(identity,init);
      return Response.json(identity);
    }
    calls.push({url,config});
    if(opts.reply)return opts.reply(url,init,calls.length);
    return worker.fetch(new Request(origin+url,{...init,headers:{...init.headers,Origin:origin}}),env);
  };
  const scope={document:{...events('document'),getElementById:key=>el[key]},window:events('window'),fetch:mock,AbortController,
    Date:{now:()=>wall},performance:{now:()=>mono},
    setInterval:(fn,ms)=>{intervals.set(++count,{fn,ms});return count},clearInterval:id=>intervals.delete(id),
    setTimeout:(fn,ms)=>{timeouts.set(++count,{fn,ms});return count},clearTimeout:id=>timeouts.delete(id)};
  vm.runInNewContext(script,scope);
  const fire=(name,event={})=>handlers[name](event);
  const fill=()=>{el.api.value=entryKey;el.pwd.value=fakePass;};
  const submit=()=>{let prevented=false;const p=fire('qa_submit',{preventDefault:()=>{prevented=true}});assert.ok(prevented);return p;};
  const login=()=>{fill();return submit()};
  const tick=(ms,process=true,real=ms)=>{wall+=real;mono+=ms;if(process)for(const t of intervals.values())t.fn()};
  const checkClean=()=>{
    assert.equal(el.api.value,'');assert.equal(el.pwd.value,'');
    const text=JSON.stringify(el);
    for(const value of [entryKey,fakePass,token,identity.refreshToken,uid.std,secret,privateText])assert.equal(text.includes(value),false);
  };
  const closed=(guestReport=false)=>{
    checkClean();assert.equal(el.qa.hidden,false);assert.equal(el.start.disabled,false);
    assert.equal(el.guest.disabled,false);assert.equal(el.again.disabled,true);assert.equal(el.finish.disabled,!guestReport);
    assert.equal(el.clock.textContent,'');assert.equal(intervals.size,0);
  };
  return {el,fire,login,fill,tick,submit,checkClean,closed,calls,logins,token,intervals,timeouts,
    again:()=>fire('again_click'),finish:()=>fire('finish_click'),anon:()=>fire('guest_click')};
}
test('new interface is an isolated, non-cacheable view without embedded credentials',async()=>{
  for(const [ext,mime] of [['','text/html'],['.css','text/css'],['.js','text/javascript']]){
    const r=await sequenceResponse(ext);assert.equal(r.status,200);
    assert.ok(r.headers.get('content-type').startsWith(mime));
    assert.equal(r.headers.get('cache-control'),'no-store');
    assert.equal(r.headers.get('referrer-policy'),'no-referrer');
    const policy=r.headers.get('content-security-policy');assert.match(policy,/frame-ancestors 'none'/);
    assert.match(policy,/form-action 'none'/);assert.doesNotMatch(policy,/unsafe-|data:/);
    const source=await r.text();
    for(const s of [secret,entryKey,uid.std,endpoint])assert.equal(source.includes(s),false);
    if(!ext){
      assert.match(policy,/style-src 'self'/);
      assert.match(source,/secuencia-v205.js/);assert.match(source,/secuencia-v205.css/);
      assert.match(source,/aria-live="polite"/);assert.match(source,/type="password"/);
      assert.doesNotMatch(source,/qa-admin@|qa-premium@|<select|input[^>]+ name=/);
      for(const key of ['api','pwd','qa','start','guest','again','finish','clock','status',...labels])assert.equal(source.split('id="'+key+'"').length,2);
    }
    if(ext==='.js')assert.doesNotMatch(source,/refreshToken|sessionStorage|localStorage|indexedDB|innerHTML|console[.]|document[.]cookie|sendBeacon|location[.]/i);
  }
  for(const [path,init] of [['?rol=admin',{}],['',{method:'POST'}],['',{headers:{Origin:'https://example.invalid'}}]]){
    assert.equal((await sequenceResponse(path,init)).status,403);
  }
  assert.equal(state.calls.length,0);
});
test('anonymous matrix sends four empty POSTs without cookies, credentials or API key',async()=>{
  const ui=await sequence();ui.fill();await ui.anon();
  assert.deepEqual(getValues(ui),anonAnswers);ui.closed(true);assert.equal(ui.el.finish.textContent,'Borrar resultados');
  assert.equal(ui.logins.length,0);assert.equal(state.calls.length,0);
  assert.deepEqual(ui.calls.map(x=>x.url),['/qa/membership/status','/qa/resource/comun','/qa/resource/premium','/qa/resource/admin']);
  for(const {config} of ui.calls){
    assert.equal(config.method,'POST');assert.equal(config.body,undefined);assert.deepEqual(config.headers,{});
    assert.equal(config.credentials,'omit');assert.equal(config.cache,'no-store');assert.equal(config.redirect,'error');
    assert.equal(config.referrerPolicy,'no-referrer');
  }
  assert.match(ui.el.status.textContent,/4 de 4/);ui.finish();assert.deepEqual(getValues(ui),emptyResults);
});
test('one login, same token, fresh server decisions across Premium, expiry, administrator, revocation and restoration',async()=>{
  const ui=await sequence(),{QA_UID_LINKS:links,QA_MIEMBROS:members,QA_PREMIUM:premium}=state.sheets;
  const initial=structuredClone(state.sheets);
  await ui.login();ui.checkClean();assert.deepEqual(getValues(ui),standardAnswers);
  assert.equal(ui.el.start.disabled,true);assert.equal(ui.el.guest.disabled,true);
  const check=async values=>{
    await ui.again();ui.checkClean();assert.deepEqual(getValues(ui),values);
    assert.match(ui.el.status.textContent,/Acceso privado bloqueado/);assert.equal(ui.el.again.disabled,false);
  };
  premium.push(['QA-STD','ACTIVO',now()+1800,'QA_FICTICIA']);
  members[1][2]='PREMIUM';
  await check(['APROBADO / PREMIUM / SÍ','SÍ','SÍ','NO']);
  premium.at(-1)[2]=now()-2;
  await check(standardAnswers);
  premium.pop();
  members[1]=['QA-STD','APROBADO','ADMIN','SI'];
  await check(['APROBADO / ADMINISTRADOR / SÍ','SÍ','SÍ','SÍ']);
  links[1][2]='REVOCADO';
  await check(['REVOCADO / NINGUNO / NO','NO','NO','NO']);
  members[1]=['QA-STD','RECHAZADO','MIEMBRO','NO'];
  links[1][2]='ACTIVO';
  await check(['RECHAZADO / NINGUNO / NO','NO','NO','NO']);
  members[1][1]='PENDIENTE';
  await check(['PENDIENTE / NINGUNO / NO','NO','NO','NO']);
  const [link]=links.splice(1,1);
  await check(['SIN_VINCULO / NINGUNO / NO','NO','NO','NO']);
  members[1][1]='APROBADO';links.splice(1,0,link);
  await check(standardAnswers);assert.deepEqual(state.sheets,initial);
  assert.equal(ui.logins.length,1);assert.equal(ui.calls.length,36);
  assert.equal(new Set(state.envelopes.map(r=>r.nonce)).size,36);
  assert.equal(state.calls.filter(x=>x.includes('accounts:lookup')).length,36);
  assert.equal(ui.logins[0].url,'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+entryKey);
  assert.deepEqual(JSON.parse(ui.logins[0].config.body),{email:userMail,password:fakePass,returnSecureToken:true});
  for(const {config} of ui.calls){
    assert.deepEqual(config.headers,{Authorization:'Bearer '+ui.token});assert.equal(config.body,undefined);
  }
  ui.finish();ui.closed();assert.deepEqual(getValues(ui),emptyResults);
  await ui.again();assert.equal(ui.calls.length,36);
});
test('disabled identity and out-of-list account cannot retain a session',async()=>{
  for(const who of [uid.std,uid.outside]){
    state.accounts[uid.std].disabled=true;
    const ui=await sequence({user:who});await ui.login();
    ui.closed();assert.deepEqual(getValues(ui),emptyResults);assert.equal(ui.calls.length,1);
    assert.match(ui.el.status.textContent,/Identidad denegada/);noS2S();
  }
});
test('request timeout clears the pending result and secret fields',async()=>{
  const waiting=latch();
  const ui=await sequence({login:(_,init)=>{init.signal.addEventListener('abort',()=>waiting.resolve(undefined));return waiting.pending;}});
  const p=ui.login();ui.checkClean();
  assert.deepEqual([...ui.timeouts.values()].map(x=>x.ms),[15000]);
  for(const t of ui.timeouts.values())t.fn();
  await p;ui.closed();assert.equal(ui.timeouts.size,0);
  assert.match(ui.el.status.textContent,/inconcluso/);assert.equal(ui.calls.length,0);
});
test('no API request for empty password or malformed web key',async()=>{
  const ui=await sequence();ui.fill();ui.el.api.value='invalid';await ui.submit();ui.closed();
  ui.fill();ui.el.pwd.value='';await ui.submit();ui.closed();assert.equal(ui.logins.length,0);
});
for(const [type,login] of [
  ['unexpected email',x=>Response.json({...x,email:'qa-admin@example.com'})],
  ['missing token',x=>Response.json({...x,idToken:null})],
  ['non-numeric duration',x=>Response.json({...x,expiresIn:'a'})],
  ['expired at arrival',x=>Response.json({...x,expiresIn:'1'})],
  ['login denied',()=>Response.json({message:privateText},{status:400})],
  ['login response broken',()=>new Response(privateText)],
  ['network error',()=>{throw Error(privateText)}]
])test('client stops at login / '+type,async()=>{
  const ui=await sequence({login});await ui.login();ui.closed();assert.deepEqual(getValues(ui),emptyResults);assert.equal(ui.calls.length,0);
});
for(const [type,ms,wall,expires] of [['wall deadline',1,600000,'3600'],['clock moved back',600000,-60000,'3600'],['short Firebase life',3100,3100,'5']]){
  test('deadline enforced without relying on timer callback / '+type,async()=>{
    const ui=await sequence({login:x=>Response.json({...x,expiresIn:expires})});
    await ui.login();assert.deepEqual(getValues(ui),standardAnswers);ui.tick(ms,false,wall);
    await ui.again();assert.equal(ui.calls.length,4);ui.closed();assert.deepEqual(getValues(ui),emptyResults);
  });
}
test('deadline does not extend on repeated query, tab return or user input',async()=>{
  const ui=await sequence();await ui.login();ui.tick(475000);await ui.again();
  ui.tick(124000);assert.match(ui.el.clock.textContent,/0:01/);
  ui.tick(1000,false);ui.fire('document_visibilitychange');ui.closed();assert.deepEqual(getValues(ui),emptyResults);
});
test('no parallel round, obsolete login cannot repopulate results or override the next session',async()=>{
  const gate=latch();let n=0,firstIdentity,firstSignal;
  const ui=await sequence({login:(identity,init)=>{
    if(n++===0){firstIdentity=identity;firstSignal=init.signal;return gate.pending;}
    return Response.json(identity);
  }});
  const p=ui.login();ui.checkClean();await ui.submit();await ui.anon();await ui.again();
  assert.equal(ui.logins.length,1);assert.equal(ui.calls.length,0);
  ui.finish();ui.closed();assert.ok(firstSignal.aborted);
  await ui.login();assert.deepEqual(getValues(ui),standardAnswers);
  const msg=ui.el.status.textContent;gate.resolve(Response.json(firstIdentity));await p;
  assert.equal(ui.el.status.textContent,msg);assert.equal(ui.calls.length,4);assert.deepEqual(getValues(ui),standardAnswers);
  ui.finish();ui.closed();
});
for(const event of ['finish','pagehide','pageshow','timer','expiry while reading']){
  test('late JSON and controls cannot revive a closed session / '+event,async()=>{
    const gate=latch(),seen=latch();
    const ui=await sequence({reply:()=>({status:200,json:()=>{seen.resolve();return gate.pending;}})});
    const work=ui.login();await seen.pending;assert.equal(ui.el.again.disabled,true);
    await ui.again();await ui.anon();assert.equal(ui.calls.length,1);
    if(event==='finish')ui.finish();
    else if(event==='pagehide')ui.fire('window_pagehide');
    else if(event==='pageshow')ui.fire('window_pageshow',{persisted:true});
    else ui.tick(600000,event==='timer');
    const previous=ui.el.status.textContent;
    gate.resolve({entorno:'QA_FICTICIO',identidad:'verificada',ok:true,accesoPrivado:false,
      membresia:{estado:'APROBADO',rol:'ESTANDAR',permisoQA:true,premiumHasta:null}});
    await work;
    if(event!=='expiry while reading')assert.equal(ui.el.status.textContent,previous);
    assert.deepEqual(getValues(ui),emptyResults);assert.equal(ui.calls.length,1);
    ui.closed();assert.equal(ui.timeouts.size,0);
  });
}
const anonymousReply=(extra={},status=401)=>Response.json({ok:false,error:'TOKEN_REQUERIDO',accesoPrivado:false,...extra},{status});
for(const [problem,invalid] of [
  ['wrong reason',()=>anonymousReply({error:'TOKEN_INVALIDO'})],
  ['wrong status',()=>anonymousReply({},403)],
  ['service failure',()=>outage('ENVIO')],
  ['extra property',()=>anonymousReply({debug:privateText})],
  ['private data flag',()=>anonymousReply({accesoPrivado:true})],
  ['response allowed',()=>qaResource('COMUN',true)],
  ['no response',()=>{throw Error(privateText)}]
])test('anonymous evidence cannot be certified with one missing response / '+problem,async()=>{
  const ui=await sequence({reply:(_,__,n)=>n===3?invalid():anonymousReply()});
  await ui.anon();ui.closed();assert.equal(ui.calls.length,3);assert.match(ui.el.status.textContent,/inconcluso/);
  assert.deepEqual(getValues(ui),emptyResults);
});
test('cross-round stale statuses cleared on unknown outage, ready for new login',async()=>{
  const ui=await sequence();await ui.login();assert.deepEqual(getValues(ui),standardAnswers);
  state.sheets.QA_UID_LINKS.push([...state.sheets.QA_UID_LINKS[1]]);
  const p=ui.again();assert.deepEqual(getValues(ui),emptyResults);await p;ui.closed();
  assert.match(ui.el.status.textContent,/HTTP 503 \/ GAS_DENEGADO/);assert.equal(ui.calls.length,5);
  state.sheets.QA_UID_LINKS.pop();await ui.login();assert.deepEqual(getValues(ui),standardAnswers);
});
test('unknown failure text and exceptions cannot reach the UI',async()=>{
  const ui=await sequence({reply:()=>outage(privateText,{debug:privateText})});
  await ui.login();ui.closed();assert.match(ui.el.status.textContent,/HTTP 503/);
  assert.equal(ui.calls.length,1);assert.deepEqual(getValues(ui),emptyResults);
});
test('do not certify a mixed matrix when the sheet changes after the first check',async()=>{
  state.onGet=undefined;
  const ui=await sequence({reply:async(url,init,n)=>{
    const r=await worker.fetch(new Request(origin+url,init),env);
    if(n===1)state.sheets.QA_MIEMBROS[1]=['QA-STD','APROBADO','ADMIN','SI'];
    return r;
  }});
  await ui.login();ui.closed();assert.equal(ui.calls.length,4);
  assert.match(ui.el.status.textContent,/inconcluso.+no coinciden/);assert.deepEqual(getValues(ui),emptyResults);
});
test('no retained grant on rechecking a revoked identity',async()=>{
  const ui=await sequence();await ui.login();assert.deepEqual(getValues(ui),standardAnswers);
  state.accounts[uid.std].validSince=String(now()+2);await ui.again();ui.closed();
  assert.equal(ui.calls.length,5);assert.equal(state.envelopes.length,4);
  assert.match(ui.el.status.textContent,/denegada/);assert.deepEqual(getValues(ui),emptyResults);
});
for(const [name,data] of [
  ['premium missing expiry',{estado:'APROBADO',rol:'PREMIUM',permisoQA:true,premiumHasta:null}],
  ['unknown role',{estado:'APROBADO',rol:privateText,permisoQA:true,premiumHasta:null}],
  ['privileged revoked state',{estado:'REVOCADO',rol:'ADMINISTRADOR',permisoQA:true,premiumHasta:null}],
  ['extra property',{estado:'APROBADO',rol:'ESTANDAR',permisoQA:true,premiumHasta:null,debug:privateText}]
])test('unusable membership / '+name,async()=>{
  const ui=await sequence({reply:()=>Response.json({ok:true,identidad:'verificada',entorno:'QA_FICTICIO',accesoPrivado:false,membresia:data})});
  await ui.login();ui.closed();assert.equal(ui.calls.length,1);assert.match(ui.el.status.textContent,/inconcluso/);
});

const syncSecret=randomBytes(32).toString('base64url'),syncKid='qa-sync-test';
const syncEndpoint='https://script.google.com/macros/s/QA_SYNC_TEST_MOCK/exec';
const webOrigin='https://qa-fixture-script.googleusercontent.com';
const syncEnv={...env,UUC_QA_SYNC_ENABLED:'true',UUC_QA_SYNC_S2S_KEY:syncSecret,UUC_QA_SYNC_S2S_KID:syncKid,UUC_QA_SYNC_APPS_SCRIPT_URL:syncEndpoint,UUC_QA_SYNC_WEB_ORIGIN:webOrigin};
const readPath='/qa/sync/favorite/read',writePath='/qa/sync/favorite/write';
const operation=()=>randomBytes(16).toString('hex');
const sync=(path=readPath,id=uid.std,e=syncEnv,client=origin,input,opts={})=>worker.fetch(new Request(origin+path,{method:'POST',
  headers:{Authorization:'Bearer '+jwt(id),Origin:client,...(input?{'Content-Type':'application/json'}:{})},
  ...(input?{body:JSON.stringify(input)}:{}),...opts}),e);
const write=(favorite,expectedRevision,operationId=operation(),id=uid.std,client=origin,e=syncEnv)=>sync(writePath,id,e,client,{favorite,expectedRevision,operationId});
const row=()=>state.sheets.QA_SYNC_FAVORITO[1];
const result=async(r,status,val,rev)=>{assert.equal(r.status,status);const j=await body(r);if(val!==undefined){assert.equal(j.favorite,val);assert.equal(j.revision,rev);}return j;};
test('sync disabled by default, no remote',async()=>{await result(await sync(readPath,uid.std,{...syncEnv,UUC_QA_SYNC_ENABLED:'false'}),403);assert.equal(state.calls.length,0)});
test('sync read on two distinct origins and web to PWA, then PWA to web',async()=>{
  await result(await sync(),200,false,0);
  await result(await sync(readPath,uid.std,syncEnv,webOrigin),200,false,0);
  await result(await write(true,0,operation(),uid.std,webOrigin),200,true,1);
  await result(await sync(),200,true,1);
  await result(await write(false,1),200,false,2);
  await result(await sync(readPath,uid.std,syncEnv,webOrigin),200,false,2);
  assert.equal(row()[2],2);
});
test('sync stale CAS returns 409 without changing state',async()=>{await result(await write(true,0),200,true,1);await result(await write(false,0),409,true,1);assert.equal(row()[2],1)});
test('sync same operation exact retry does not increment',async()=>{let id=operation();await result(await write(true,0,id),200,true,1);await result(await write(true,0,id),200,true,1);assert.equal(row()[2],1)});
test('sync same operation with altered value conflicts',async()=>{let id=operation();await result(await write(true,0,id),200,true,1);await result(await write(false,0,id),409,true,1)});
test('sync retry after later committed write conflicts; no reapply',async()=>{let id=operation();await result(await write(true,0,id),200,true,1);await result(await write(false,1),200,false,2);await result(await write(true,0,id),409,false,2)});
test('sync separate authorized account owns separate row',async()=>{await result(await write(true,0),200,true,1);await result(await sync(readPath,uid.premium),200,false,0);await result(await write(true,0,operation(),uid.premium),200,true,1);assert.notEqual(state.sheets.QA_SYNC_FAVORITO[1][0],state.sheets.QA_SYNC_FAVORITO[2][0])});
test('sync unapproved identity denied before backend',async()=>{await result(await sync(readPath,uid.outside),401);noS2S()});
test('sync approved identity without membership denied no favorite state',async()=>{const j=await result(await sync(readPath,uid.unlinked),403);assert.equal(Object.hasOwn(j,'favorite'),false)});
test('sync revoked membership same token fails without mutation',async()=>{
  const token=jwt(),opts={headers:{Authorization:'Bearer '+token,Origin:origin,'Content-Type':'application/json'}};
  await result(await sync(readPath,uid.std,syncEnv,origin,null,opts),200,false,0);
  state.sheets.QA_UID_LINKS[1][2]='REVOCADO';
  const j=await result(await sync(writePath,uid.std,syncEnv,origin,{favorite:true,expectedRevision:0,operationId:operation()},opts),403);
  assert.equal(Object.hasOwn(j,'favorite'),false);assert.equal(row()[2],0);
});
test('sync anonymous and missing exact origin rejected',async()=>{await result(await sync(readPath,uid.std,syncEnv,origin,null,{headers:{Origin:origin}}),401);await result(await sync(readPath,uid.std,syncEnv,origin,null,{headers:{Authorization:'Bearer '+jwt()}}),403);noS2S()});
test('sync cross origin not in explicit list blocked',async()=>{for(const o of ['https://evil.invalid','https://other-script.googleusercontent.com','null'])await result(await sync(readPath,uid.std,syncEnv,o),403);noS2S()});
test('sync exact CORS preflight',async()=>{const r=await sync(readPath,uid.std,syncEnv,webOrigin,null,{method:'OPTIONS',headers:{Origin:webOrigin,'Access-Control-Request-Method':'POST'}});assert.equal(r.status,204);assert.equal(r.headers.get('Access-Control-Allow-Origin'),webOrigin);noS2S()});
test('sync invalid client input never contacts backend',async()=>{for(const obj of [{favorite:true,expectedRevision:0,operationId:operation(),uid:'victim'},{favorite:true,expectedRevision:-1,operationId:operation()},{favorite:'true',expectedRevision:0,operationId:operation()},{favorite:true,expectedRevision:0,operationId:'x'},{favorite:true,expectedRevision:1.5,operationId:operation()},{favorite:true,expectedRevision:0,operationId:operation(),rol:'ADMINISTRADOR'}])await result(await sync(writePath,uid.std,syncEnv,origin,obj),400);noS2S()});
test('sync read body and query parameters rejected',async()=>{await result(await sync(readPath+'?uid=other'),400);await result(await sync(readPath,uid.std,syncEnv,origin,{favorite:true}),400);noS2S()});
test('sync receiver feature flag independently disabled',async()=>{state.properties.set('UUC_QA_SYNC_ENABLED','false');await result(await write(true,0),503);assert.equal(row()[2],0)});
test('sync wrong book, marker or malformed fixture fail closed',async()=>{state.bookName='OTHER';await result(await write(true,0),503);state.bookName='UUC_QA_MEMBRESIAS_FICTICIAS_CHAT2';state.sheets.QA_META[1][0]='REAL';await result(await write(true,0),503);state.sheets.QA_META[1][0]='SOLO_DATOS_FICTICIOS_V1';row()[2]=-1;await result(await write(true,0),503)});
test('sync missing own row or duplicate row fails closed',async()=>{state.sheets.QA_SYNC_FAVORITO.splice(1,1);await result(await write(true,0),503);state.sheets.QA_SYNC_FAVORITO.push([...state.sheets.QA_SYNC_FAVORITO[1]]);await result(await sync(readPath,uid.premium),503)});
test('sync tampered response fails closed',async()=>{state.tamper=r=>{r.result.favorite=true};await result(await sync(),503)});
test('sync network failure ambiguous, reread required',async()=>{state.network=true;await result(await write(true,0),503);assert.equal(row()[2],0)});
test('sync lost response after committed write, exact retry is safe',async()=>{
  const id=operation();state.onGet=()=>{throw Error('lost response')};await result(await write(true,0,id),503);assert.equal(row()[2],1);delete state.onGet;await result(await write(true,0,id),200,true,1);assert.equal(row()[2],1);
});
test('sync signed S2S replay nonce denied in receiver',async()=>{await result(await write(true,0),200,true,1);const e=state.envelopes[0];let r=JSON.parse(state.context.doPost({postData:{type:'application/json',contents:JSON.stringify(e)}}).text);assert.equal(r.error,'QA_DENEGADO');assert.equal(row()[2],1)});
test('sync endpoint cannot be the legacy membership deployment or arbitrary host',async()=>{for(const u of [endpoint,'https://evil.invalid/exec'])await result(await sync(readPath,uid.std,{...syncEnv,UUC_QA_SYNC_APPS_SCRIPT_URL:u}),503);noS2S()});
test('sync response contains no uid, op id, signing material or role',async()=>{const id=operation();const j=await result(await write(true,0,id),200,true,1);for(const v of [uid.std,qaKey(uid.std),id,secret,syncSecret,'ESTANDAR'])assert.ok(!JSON.stringify(j).includes(v))});

test('sync expiry while reading sheet prevents commit',async()=>{
  const token=jwt(uid.std,{exp:now()+4});
  state.beforeSheetRead=name=>{if(name==='QA_SYNC_FAVORITO')Date.now=()=>realNow()+5000};
  await result(await sync(writePath,uid.std,syncEnv,origin,{favorite:true,expectedRevision:0,operationId:operation()},{headers:{Authorization:'Bearer '+token,Origin:origin,'Content-Type':'application/json'}}),503);
  assert.equal(row()[2],0);
});
test('sync distinct signing key required; legacy key rejected',async()=>{
  await result(await sync(writePath,uid.std,{...syncEnv,UUC_QA_SYNC_S2S_KEY:secret},origin,{favorite:true,expectedRevision:0,operationId:operation()}),503);
  assert.equal(row()[2],0);
});
test('sync lock unavailable fails closed',async()=>{state.lockDenied=true;await result(await write(true,0),503);assert.equal(row()[2],0)});
test('sync competing stale revisions never both commit in serialized mock',async()=>{
  const a=write(true,0),b=write(false,0);
  const responses=await Promise.all([a,b]);assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);assert.equal(row()[2],1);
});
test('sync prior operation ID with new revision is a new operation by explicit contract',async()=>{
  const id=operation();await result(await write(true,0,id),200,true,1);await result(await write(false,1),200,false,2);
  await result(await write(true,2,id),200,true,3);assert.equal(row()[2],3);
});
test('sync expired invalid wrong-project and disabled/revoked token denied before S2S',async()=>{
  for(const token of [jwt(uid.std,{exp:now()-1}),jwt(uid.std,{aud:'club-de-los-mil-uuc'}),jwt().slice(0,-10)+'invalid000']){
    const r=await sync(readPath,uid.std,syncEnv,origin,null,{headers:{Authorization:'Bearer '+token,Origin:origin}});await result(r,401);
  }
  state.accounts[uid.std].disabled=true;await result(await sync(),401);
  state.accounts[uid.std].disabled=false;state.accounts[uid.std].validSince=String(now()+2);await result(await sync(),401);
  assert.ok(!state.calls.includes(syncEndpoint));noS2S();
});
test('sync health distinct candidate version and inactive default',async()=>{
  const r=await worker.fetch(new Request(origin+'/qa/sync/health'),env);const j=await body(r);assert.equal(j.version,'qa-sync-0.1-candidato');assert.equal(j.enabled,false);
});

test('sync role revoked between initial membership check and commit is denied',async()=>{
  state.beforeSheetRead=name=>{if(name==='QA_SYNC_FAVORITO')state.sheets.QA_UID_LINKS[1][2]='REVOCADO'};
  await result(await write(true,0),403);assert.equal(row()[2],0);
});
test('sync shared key or same key identifier is forbidden on receiver',async()=>{
  state.properties.set('UUC_QA_SYNC_S2S_KEY',secret);await result(await write(true,0),503);
  state.properties.set('UUC_QA_SYNC_S2S_KEY',syncSecret);state.properties.set('UUC_QA_SYNC_S2S_KID',kid);
  await result(await write(true,0),503);assert.equal(row()[2],0);
});
