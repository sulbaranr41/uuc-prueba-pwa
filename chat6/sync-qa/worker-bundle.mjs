// UUC — candidato de integración aislado, derivado del Worker entregado por el titular.
// Variante QA: consulta de membresía ficticia firmada; nunca entrega ni habilita datos privados de producción.
const ORIGIN = 'https://uuc-sync-qa.sulbaranr41.workers.dev';
const PROJECT = 'uuc-registro-pruebas';
const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const LOOKUP_URL = 'https://identitytoolkit.googleapis.com/v1/accounts:lookup';
const encoder = new TextEncoder();
const unavailable = (stage = 'DESCONOCIDA') => Object.assign(new Error('VERIFICACION_NO_DISPONIBLE'), {stage});
const invalid = () => new Error('TOKEN_INVALIDO');

function json(data, status = 200, origin = '') {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Vary': 'Origin'
  });
  if (origin === ORIGIN) headers.set('Access-Control-Allow-Origin', ORIGIN);
  return new Response(JSON.stringify(data), { status, headers });
}
function base64urlBytes(segment) {
  if (typeof segment !== 'string' || !/^[A-Za-z0-9_-]+$/.test(segment) || segment.length > 12000) throw invalid();
  const standard = segment.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(standard + '='.repeat((4 - standard.length % 4) % 4));
  return Uint8Array.from(bin, c => c.charCodeAt(0));
}
function decodePart(segment) {
  const value = JSON.parse(new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(base64urlBytes(segment)));
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid();
  return value;
}
async function requestJson(url, options, stage) {
  let response;
  try {
    if (typeof AbortSignal.timeout !== 'function') throw unavailable(stage+'_TIMEOUT_API');
    response = await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(6000) });
  } catch (e) {
    if (e?.message === 'VERIFICACION_NO_DISPONIBLE') throw e;
    throw unavailable(stage+'_RED');
  }
  if (!response.ok) throw unavailable(stage+'_HTTP_'+response.status);
  try { return await response.json(); } catch { throw unavailable(stage+'_JSON'); }
}
async function loadKeys(refresh = false) {
  // Respect origin cache lifetime; on unknown kid request a fresh key set once.
  return requestJson(JWKS_URL, refresh ? {cache:'no-store'} : {cf:{cacheEverything:true}}, 'JWKS');
}
function findKey(jwks, kid) {
  if (!Array.isArray(jwks?.keys)) throw unavailable('JWKS_FORMATO');
  const matches = jwks.keys.filter(k => k?.kid === kid && k.kty === 'RSA' &&
    (!k.alg || k.alg === 'RS256') && (!k.use || k.use === 'sig') &&
    typeof k.n === 'string' && typeof k.e === 'string');
  if (matches.length > 1) throw unavailable('JWKS_DUPLICADA');
  return matches[0];
}
async function verifyFirebaseIdToken(token) {
  if (typeof token !== 'string' || token.length > 10000 || token.length < 100) throw invalid();
  const parts = token.split('.');
  if (parts.length !== 3) throw invalid();
  const [headerB64,payloadB64,sigB64] = parts;
  const header = decodePart(headerB64), claims = decodePart(payloadB64);
  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid || header.kid.length > 256 || header.crit !== undefined) throw invalid();
  const now = Math.floor(Date.now()/1000);
  if (claims.aud !== PROJECT || claims.iss !== 'https://securetoken.google.com/' + PROJECT ||
      typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 128 ||
      !Number.isSafeInteger(claims.exp) || claims.exp <= now ||
      !Number.isSafeInteger(claims.iat) || claims.iat <= 0 || claims.iat > now ||
      !Number.isSafeInteger(claims.auth_time) || claims.auth_time <= 0 || claims.auth_time > claims.iat ||
      claims.iat >= claims.exp || claims.exp - claims.iat > 3600 ||
      (claims.nbf !== undefined && (!Number.isSafeInteger(claims.nbf) || claims.nbf > now)) ||
      claims.firebase?.sign_in_provider !== 'password' || claims.firebase?.tenant !== undefined) throw invalid();
  const jwk = findKey(await loadKeys(),header.kid) || findKey(await loadKeys(true),header.kid);
  if (!jwk) throw invalid();
  let publicKey;
  try {
    publicKey = await crypto.subtle.importKey('jwk',{kty:'RSA',n:jwk.n,e:jwk.e,alg:'RS256',ext:true},
      {name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  } catch { throw unavailable('JWT_IMPORTAR'); }
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',publicKey,base64urlBytes(sigB64),encoder.encode(headerB64+'.'+payloadB64))) throw invalid();
  return { uid: claims.sub, authTime: claims.auth_time, expiresAt: claims.exp };
}
function obtainQaApiKey(env) {
  // Fixed server-side Firebase web configuration, not a privileged credential.
  // Never accept a key or a target project from the caller.
  const key = env?.UUC_QA_FIREBASE_API_KEY;
  if (typeof key !== 'string' || !/^AIza[A-Za-z0-9_-]{20,80}$/.test(key)) throw unavailable('API_KEY_CONFIG');
  return key;
}
async function checkAccount(identity, idToken, env) {
  // Official end-user lookup: only the account associated with the verified ID token.
  // Do not forward administrative OAuth, request arbitrary UID, or retain returned account data.
  const key = obtainQaApiKey(env);
  const result = await requestJson(LOOKUP_URL+'?key='+encodeURIComponent(key),{method:'POST',
    headers:{'Content-Type':'application/json'},cache:'no-store',
    body:JSON.stringify({idToken})},'LOOKUP');
  if (!Array.isArray(result?.users) || result.users.length !== 1 || result.users[0]?.localId !== identity.uid) throw invalid();
  const account = result.users[0];
  if (account.disabled === true) throw invalid();
  // REST omits boolean false in some responses. Unexpected formats fail closed.
  if (account.disabled !== undefined && account.disabled !== false) throw unavailable('LOOKUP_DISABLED_FORMATO');
  if (typeof account.validSince !== 'string' || !/^\d+$/.test(account.validSince)) throw unavailable('LOOKUP_VALIDSINCE_FORMATO');
  const validSince = Number(account.validSince);
  if (!Number.isSafeInteger(validSince) || validSince <= 0) throw unavailable('LOOKUP_VALIDSINCE_VALOR');
  if (identity.authTime < validSince || identity.expiresAt <= Math.floor(Date.now()/1000)) throw invalid();
}
// QA server-to-server transport; only a fictional Apps Script endpoint may be configured.
const AUD='UUC_CHAT2_QA_V1', OP='membership.read';
const enc=new TextEncoder();
const uidPattern=/^qa-[a-z0-9-]{1,100}$/;
const macPattern=/^[A-Za-z0-9_-]{43}$/;
const states=['APROBADO','PENDIENTE','RECHAZADO','REVOCADO','SIN_VINCULO'];
const roles=['ESTANDAR','PREMIUM','ADMINISTRADOR'];
const deny=()=>new Error('QA_NO_DISPONIBLE');
function b64(bytes){return btoa(String.fromCharCode(...bytes)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');}
function unb64(s){return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));}
function exact(o,keys){return o && typeof o==='object' && !Array.isArray(o) && Object.keys(o).length===keys.length && keys.every(k=>Object.hasOwn(o,k));}
// Fixed diagnostic vocabulary for verified QA accounts only. Never forward remote messages.
const QA_PHASES=Object.freeze([
  'PREPARACION','CONFIGURACION','FIRMA_SOLICITUD','ENVIO','ENVIO_HTTP','REDIRECCION',
  'DESCARGA','DESCARGA_HTTP','LECTURA','TAMANO','JSON','GAS_DENEGADO','SOBRE',
  'VIGENCIA','RESULTADO','FIRMA_RESPUESTA','VALIDACION_FINAL','OTRA',
  'PLAZO_ENVIO','PLAZO_DESCARGA','PLAZO_LECTURA'
]);
function qaFailurePhase(trace,error){
  const timed=trace.signal?.aborted||error?.name==='TimeoutError'||error?.name==='AbortError';
  const phase=timed&&['ENVIO','DESCARGA','LECTURA'].includes(trace.phase)?'PLAZO_'+trace.phase:trace.phase;
  return QA_PHASES.includes(phase)?phase:'OTRA';
}
async function readQaResponse(response,trace){
  trace.phase='LECTURA';
  const reader=response.body?.getReader();
  if(!reader) throw deny();
  const {signal}=trace;
  const stop=()=>{try{reader.cancel().catch(()=>{});}catch{}};
  signal.addEventListener('abort',stop,{once:true});
  try{
    const decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:false});
    let raw='',size=0;
    for(let count=0;count<=4096;count++){
      if(signal.aborted) throw deny();
      const {done,value}=await reader.read();
      if(signal.aborted) throw deny();
      if(done) return raw+decoder.decode();
      size+=value.byteLength;
      if(size>4096){trace.phase='TAMANO';throw deny();}
      raw+=decoder.decode(value,{stream:true});
    }
    throw deny();
  }catch(error){stop();throw error;}
  finally{signal.removeEventListener('abort',stop);reader.releaseLock();}
}
async function queryQaMembership(identity,env,trace) {
  trace.phase='CONFIGURACION';
  if(env?.UUC_QA_MEMBERSHIP_ENABLED!=='true'||!uidPattern.test(identity?.uid||'')) throw deny();
  const secret=env.UUC_QA_S2S_KEY,kid=env.UUC_QA_S2S_KID;
  if(!macPattern.test(secret||'')||!/^qa-[a-z0-9-]{1,40}$/.test(kid||'')) throw deny();
  let endpoint;
  try{endpoint=new URL(env.UUC_QA_APPS_SCRIPT_URL);}catch{throw deny();}
  if(endpoint.origin!=='https://script.google.com'||!/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint.pathname)||endpoint.search||endpoint.hash||endpoint.username||endpoint.password) throw deny();
  trace.phase='FIRMA_SOLICITUD';
  const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
  const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
  const ts=Math.floor(Date.now()/1000);
  const mac=b64(new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(JSON.stringify([AUD,'request',OP,kid,ts,nonce,identity.uid])))));
  const envelope={aud:AUD,op:OP,kid,ts,nonce,uid:identity.uid,mac};
  // One budget across POST, the optional GET and reading the body. No retries.
  trace.phase='ENVIO';
  const signal=trace.signal=AbortSignal.timeout(12000);
  let response=await fetch(endpoint.href,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(envelope),redirect:'manual',cache:'no-store',signal});
  // Apps Script ContentService redirects once. Never forward request body, MAC or auth.
  if([301,302,303].includes(response.status)){
    trace.phase='REDIRECCION';
    let redirect;try{redirect=new URL(response.headers.get('Location'));}catch{throw deny();}
    if(redirect.origin!=='https://script.googleusercontent.com'||redirect.pathname!=='/macros/echo'||redirect.hash||redirect.username||redirect.password) throw deny();
    trace.phase='DESCARGA';
    response=await fetch(redirect.href,{method:'GET',redirect:'error',cache:'no-store',signal});
  }
  if(!response.ok){trace.phase=trace.phase==='ENVIO'?'ENVIO_HTTP':'DESCARGA_HTTP';throw deny();}
  const raw=await readQaResponse(response,trace);
  trace.phase='JSON';
  const r=JSON.parse(raw), now=Math.floor(Date.now()/1000);
  // This unsigned shape is only a diagnostic observation. It never grants any role.
  if(exact(r,['ok','error','accesoPrivado'])&&r.ok===false&&r.error==='QA_DENEGADO'&&r.accesoPrivado===false){
    trace.phase='GAS_DENEGADO';throw deny();
  }
  trace.phase='SOBRE';
  if(!exact(r,['ok','aud','op','kid','nonce','ts','result','mac'])||r.ok!==true||r.aud!==AUD||r.op!==OP||r.kid!==kid||r.nonce!==nonce||
     !Number.isSafeInteger(r.ts)||typeof r.mac!=='string'||!macPattern.test(r.mac)) throw deny();
  trace.phase='VIGENCIA';
  if(r.ts<ts-5||r.ts>now+5||now-r.ts>60||identity.expiresAt<=now) throw deny();
  trace.phase='RESULTADO';
  const v=r.result;
  if(!exact(v,['estado','rol','premiumHasta','permisoQA'])||!states.includes(v.estado)||typeof v.permisoQA!=='boolean'||
     (v.estado==='APROBADO' ? (!v.permisoQA||!roles.includes(v.rol)) : (v.permisoQA||v.rol!==null))||
     (v.rol==='PREMIUM' ? (!Number.isSafeInteger(v.premiumHasta)||v.premiumHasta<=now) : v.premiumHasta!==null)) throw deny();
  trace.phase='FIRMA_RESPUESTA';
  const payload=[AUD,'response',OP,kid,nonce,identity.uid,r.ts,v.estado,v.rol,v.premiumHasta,v.permisoQA];
  if(!await crypto.subtle.verify('HMAC',key,unb64(r.mac),enc.encode(JSON.stringify(payload)))) throw deny();
  // No UID, member ID or claims in response, and NEVER grant private production access.
  trace.phase='VALIDACION_FINAL';
  if(identity.expiresAt<=Math.floor(Date.now()/1000)) throw deny();
  return {estado:v.estado,rol:v.rol,premiumHasta:v.premiumHasta,permisoQA:v.permisoQA};
}


const qaUidShape=/^[A-Za-z0-9_-]{1,128}$/;
function allowedMembershipUid(uid,env) {
  const first=env?.UUC_QA_ALLOWED_UID;
  if(typeof first!=='string'||!qaUidShape.test(first)) throw unavailable('UID_CONFIG');
  let additional=[];
  if(env.UUC_QA_ALLOWED_UIDS!==undefined){
    if(typeof env.UUC_QA_ALLOWED_UIDS!=='string'||env.UUC_QA_ALLOWED_UIDS.length>4096) throw unavailable('UID_CONFIG');
    try{additional=JSON.parse(env.UUC_QA_ALLOWED_UIDS);}catch{throw unavailable('UID_CONFIG');}
    if(!Array.isArray(additional)||additional.length>19||additional.some(x=>typeof x!=='string'||!qaUidShape.test(x))) throw unavailable('UID_CONFIG');
  }
  const ids=[first,...additional];
  if(new Set(ids).size!==ids.length) throw unavailable('UID_CONFIG');
  return ids.includes(uid);
}
async function qaMemberKey(uid) {
  const bytes=await crypto.subtle.digest('SHA-256',encoder.encode(JSON.stringify(['UUC_QA_UID_V1',PROJECT,uid])));
  return 'qa-'+Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
}
const QA_RESOURCES=Object.freeze({'/qa/resource/comun':'COMUN','/qa/resource/premium':'PREMIUM','/qa/resource/admin':'ADMINISTRADOR'});
function permittedQA(result,resource){
  const roles={COMUN:['ESTANDAR','PREMIUM','ADMINISTRADOR'],PREMIUM:['PREMIUM','ADMINISTRADOR'],ADMINISTRADOR:['ADMINISTRADOR']};
  return result.estado==='APROBADO'&&result.permisoQA===true&&roles[resource]?.includes(result.rol)===true;
}
// A bodyless POST may be represented as null or a zero-byte stream by the runtime.
 // Reject all actual payload bytes, malformed/nonzero Content-Length and stalled input.
async function emptyMembershipBody(request) {
  const length=request.headers.get('Content-Length');
  if(length!==null && length!=='0') return false;
  if(request.body===null) return true;
  let reader,timer;
  try{
    reader=request.body.getReader();
    const timeout=new Promise(resolve=>{timer=setTimeout(()=>resolve(false),1500);});
    const inspect=(async()=>{
      for(let i=0;i<8;i++){
        const {done,value}=await reader.read();
        if(done)return true;
        if(!(value instanceof Uint8Array)||value.byteLength!==0)return false;
      }
      return false;
    })();
    return await Promise.race([inspect,timeout]);
  }catch{return false;}
  finally{
    clearTimeout(timer);
    if(reader){
      // Cancel without waiting on a peer that may be stalling the body.
      try{reader.cancel().catch(()=>{});}catch{}
      try{reader.releaseLock();}catch{}
    }
  }
}
async function membershipStatus(request,env,origin,resource=null) {
  if(env?.UUC_QA_MEMBERSHIP_ENABLED!=='true') return json({ok:false,error:'MEMBRESIA_QA_DESHABILITADA',accesoPrivado:false},403,origin);
  const match=/^Bearer ([A-Za-z0-9._-]+)$/.exec(request.headers.get('Authorization')||'');
  if(!match) return json({ok:false,error:'TOKEN_REQUERIDO',accesoPrivado:false},401,origin);
  // The route has no input parameters. In particular, client-provided roles/UIDs are not accepted.
  if(new URL(request.url).search||!await emptyMembershipBody(request)) return json({ok:false,error:'SOLICITUD_NO_VALIDA',accesoPrivado:false},400,origin);
  let identity;
  try{
    identity=await verifyFirebaseIdToken(match[1]);
    if(!allowedMembershipUid(identity.uid,env)) throw invalid();
    await checkAccount(identity,match[1],env);
  }catch(e){
    const transient=e?.message==='VERIFICACION_NO_DISPONIBLE';
    return json({ok:false,error:transient?'VERIFICACION_NO_DISPONIBLE':'TOKEN_INVALIDO',accesoPrivado:false},transient?503:401,origin);
  }
  const trace={phase:'PREPARACION',signal:null};
  try{
    const result=await queryQaMembership({uid:await qaMemberKey(identity.uid),expiresAt:identity.expiresAt},env,trace);
    const fresh=Math.floor(Date.now()/1000);
    if(identity.expiresAt<=fresh||(result.rol==='PREMIUM'&&result.premiumHasta<=fresh)) throw deny();
    if(resource){const allowed=permittedQA(result,resource);return json({ok:allowed,recursoQA:resource,permitidoQA:allowed,accesoPrivado:false,entorno:'QA_FICTICIO'},allowed?200:403,origin);}
    // Even ADMINISTRADOR here describes only a fictitious membership; no private capability or token is issued.
    return json({ok:true,identidad:'verificada',membresia:result,accesoPrivado:false,entorno:'QA_FICTICIO'},200,origin);
  }catch(error){
    return json({ok:false,error:'MEMBRESIA_QA_NO_DISPONIBLE',etapa:qaFailurePhase(trace,error),accesoPrivado:false},503,origin);
  }
}

export default {
  async fetch(request,env) {
    const url = new URL(request.url), origin = request.headers.get('Origin') || '';
    if(url.pathname.startsWith('/qa/sync/ui/')||['/qa/sync/health','/qa/sync/config'].includes(url.pathname))return syncStatic(request,env,origin);
    if(Object.hasOwn(SYNC_PATHS,url.pathname))return syncRoute(request,env,origin,SYNC_PATHS[url.pathname]);
    if (origin && origin !== ORIGIN) return json({ok:false,error:'ORIGEN_NO_PERMITIDO'},403);
    if (request.method === 'GET' && !url.search) {
      if(url.pathname==='/qa/secuencia-v205') return sequencePage();
      if(url.pathname==='/qa/secuencia-v205.css') return sequenceStyle();
      if(url.pathname==='/qa/secuencia-v205.js') return sequenceScript();
    }
    if (request.method === 'GET' && url.pathname === '/qa/login') return loginPage();
    if (request.method === 'GET' && url.pathname === '/qa/login.js') return loginScript();
    if (request.method === 'GET' && ['/qa/membership','/qa/membership-v203','/qa/membership-v204'].includes(url.pathname)) return membershipPage();
    if (request.method === 'GET' && ['/qa/membership.js','/qa/membership-v203.js','/qa/membership-v204.js'].includes(url.pathname)) return membershipScript();
    if (request.method === 'POST' && url.pathname === '/qa/membership/status') return membershipStatus(request,env,origin);
    if (request.method === 'POST' && Object.hasOwn(QA_RESOURCES,url.pathname)) return membershipStatus(request,env,origin,QA_RESOURCES[url.pathname]);
    if (request.method === 'OPTIONS') {
      if (origin !== ORIGIN || (!['/auth/check','/health','/qa/membership/status',...Object.keys(QA_RESOURCES)].includes(url.pathname))) return json({ok:false,error:'ACCESO_NO_HABILITADO'},403,origin);
      return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Max-Age':'600','Vary':'Origin','Cache-Control':'no-store'}});
    }
    if (request.method === 'GET' && url.pathname === '/integracion/diagnostico') return json({ok:false,error:'INTEGRACION_NO_HABILITADA',componente:'Diagnostico de integracion',datos:'ficticios',integracionHabilitada:false,membresias:'bloqueadas',version:'1.0.0'},403,origin);
    if (request.method === 'GET' && url.pathname === '/health') return json({ok:true,servicio:'Universo de Unos y Ceros',componente:'Puente HTTPS',estado:'operativo',autenticacion:'verificacion_preparada',datosPrivados:'bloqueados',version:'qa-membresias-2.0.5-secuencia',membresiasQA:env?.UUC_QA_MEMBERSHIP_ENABLED==='true'?'configurada':'deshabilitada'},200,origin);
    if (request.method === 'POST' && url.pathname === '/auth/check') {
      const match = /^Bearer ([A-Za-z0-9._-]+)$/.exec(request.headers.get('Authorization') || '');
      if (!match) return json({ok:false,error:'TOKEN_REQUERIDO'},401,origin);
      try {
        const identity = await verifyFirebaseIdToken(match[1]);
        if (typeof env?.UUC_QA_ALLOWED_UID !== 'string' || !env.UUC_QA_ALLOWED_UID) throw unavailable('UID_CONFIG');
        if (identity.uid !== env.UUC_QA_ALLOWED_UID) throw invalid();
        await checkAccount(identity,match[1],env);
        return json({ok:true,identidad:'verificada',membresia:'no_validada',accesoPrivado:false},200,origin);
      } catch(e) {
        const transient = e?.message === 'VERIFICACION_NO_DISPONIBLE';
        return json({ok:false,error:transient?'VERIFICACION_NO_DISPONIBLE':'TOKEN_INVALIDO',...(transient?{etapa:e.stage||'DESCONOCIDA'}:{}),accesoPrivado:false},transient?503:401,origin);
      }
    }
    return json({ok:false,error:'ACCESO_NO_HABILITADO',mensaje:'La integración privada aún no está activa.'},403,origin);
  }
};


function qaHeaders(type) {
  return {'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
    'Referrer-Policy':'no-referrer','X-Frame-Options':'DENY',
    'Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self' https://identitytoolkit.googleapis.com; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",
    'Permissions-Policy':'camera=(), microphone=(), geolocation=()'};
}
function loginPage() {
  return new Response(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>UUC QA — Identidad</title><script src="/qa/login.js" defer></script></head><body>
  <main><h1>UUC — Diagnóstico de identidad QA</h1><p>Solo cuenta ficticia QA. No usar cuentas de producción. No verifica membresías ni guarda sesión.</p>
  <form id="qa" method="post" autocomplete="off"><p><label>Clave API web Firebase QA <input id="api" required autocomplete="off"></label></p><p>Cuenta de prueba: qa-estandar@example.com</p><p><label>Contraseña de prueba <input id="password" type="password" required autocomplete="off"></label></p><button type="submit" disabled>Comprobar identidad</button></form><p id="status" role="status" aria-live="polite"></p></main></body></html>`,
    {headers:qaHeaders('text/html; charset=utf-8')});
}
function loginScript() {
  return new Response(`'use strict';
const form=document.getElementById('qa'), button=form.querySelector('button'), status=document.getElementById('status');
form.addEventListener('submit',async(event)=>{
  event.preventDefault(); button.disabled=true; status.textContent='Comprobando...';
  const api=document.getElementById('api').value.trim(), input=document.getElementById('password');
  let password=input.value; input.value='';
  try {
    if(!/^AIza[A-Za-z0-9_-]{20,80}$/.test(api)) throw new Error('Configuración web inválida');
    const reply=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(api),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'qa-estandar@example.com',password,returnSecureToken:true}),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
    password='';
    if(!reply.ok) {status.textContent='Firebase no autorizó el inicio de sesión.'; return;}
    const data=await reply.json();
    if(typeof data.idToken!=='string') throw new Error('Respuesta inválida');
    const check=await fetch('/auth/check',{method:'POST',headers:{Authorization:'Bearer '+data.idToken},cache:'no-store',credentials:'omit',redirect:'error'});
    const result=await check.json();
    if(check.ok&&result.identidad==='verificada'&&result.accesoPrivado===false) status.textContent='Identidad QA verificada. Membresía no validada. Acceso privado bloqueado.';
    else status.textContent='Firebase inició sesión; puente no validado (HTTP '+check.status+'). Etapa: '+(result.etapa||'NO_DISPONIBLE')+'. Acceso privado bloqueado.';
  } catch {status.textContent='No se pudo completar la comprobación. Acceso privado bloqueado.';}
  finally {password='';button.disabled=false;}
});
button.disabled=false;`,{headers:qaHeaders('text/javascript; charset=utf-8')});
}

function membershipPage(){
  return new Response(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>UUC QA — Membresías</title><script src="/qa/membership-v204.js" defer></script></head><body><main>
  <h1>UUC — Diagnóstico de membresías QA</h1><p>Solo datos y cuentas ficticias del proyecto QA. No concede acceso privado ni activa pagos.</p><p>Versión de diagnóstico: 2.0.4-matriz</p><p>La matriz comprueba tu membresía y tres recursos ficticios con un solo inicio de sesión. Espera el resultado de las cuatro consultas.</p>
  <form id="member" method="post" autocomplete="off"><p><label>Clave API web Firebase QA <input id="api" required autocomplete="off"></label></p>
  <p><label>Cuenta ficticia <select id="email"><option>qa-estandar@example.com</option><option>qa-premium@example.com</option><option>qa-admin@example.com</option><option>qa-sin-vinculo@example.com</option><option>qa-revocado@example.com</option><option>qa-no-autorizado@example.com</option></select></label></p>
  <p><label>Contraseña de prueba <input id="password" type="password" required autocomplete="off"></label></p><p><label>Comprobación <select id="action"><option value="matriz" selected>Matriz completa (un inicio de sesión)</option><option value="/qa/membership/status">Consultar membresía</option><option value="/qa/resource/comun">Recurso común ficticio</option><option value="/qa/resource/premium">Recurso Premium ficticio</option><option value="/qa/resource/admin">Recurso administrador ficticio</option></select></label></p><button type="submit" disabled>Comprobar QA</button></form>
  <p id="status" role="status" aria-live="polite"></p></main></body></html>`,{headers:qaHeaders('text/html; charset=utf-8')});
}
function membershipScript(){
  return new Response(`'use strict';
const form=document.getElementById('member'),button=form.querySelector('button'),status=document.getElementById('status');
const phases=${JSON.stringify(QA_PHASES)};
const cases=[['/qa/membership/status','MEMBRESIA'],['/qa/resource/comun','COMUN'],['/qa/resource/premium','PREMIUM'],['/qa/resource/admin','ADMINISTRADOR']];
function interpret(check,data,label){
  const unknown={verdict:'INCONCLUSO',detail:''};
  if(data?.accesoPrivado!==false)return unknown;
  if(check.status===503&&data.ok===false){
    if(data.error==='MEMBRESIA_QA_NO_DISPONIBLE'){
      const phase=phases.includes(data.etapa)?data.etapa:'OTRA';
      return {...unknown,detail:' (HTTP 503 / '+phase+')'};
    }
    if(data.error==='VERIFICACION_NO_DISPONIBLE')return {...unknown,detail:' (HTTP 503 / VERIFICACION)'};
    return unknown;
  }
  if(check.status===401&&data.ok===false&&data.error==='TOKEN_INVALIDO')return {verdict:'IDENTIDAD DENEGADA',detail:''};
  if(data.entorno!=='QA_FICTICIO')return unknown;
  if(label==='MEMBRESIA'){
    const m=data.membresia;
    if(check.status===200&&data.ok===true&&data.identidad==='verificada'&&m&&['APROBADO','PENDIENTE','RECHAZADO','REVOCADO','SIN_VINCULO'].includes(m.estado)&&['ESTANDAR','PREMIUM','ADMINISTRADOR',null].includes(m.rol)&&typeof m.permisoQA==='boolean'&&(m.estado==='APROBADO'?(m.rol!==null&&m.permisoQA===true):(m.rol===null&&m.permisoQA===false))){
      return {verdict:m.estado+' / '+(m.rol||'NINGUNO')+' / '+(m.permisoQA?'SÍ':'NO'),detail:''};
    }
  }else if(data.recursoQA===label&&typeof data.permitidoQA==='boolean'&&data.ok===data.permitidoQA&&check.status===(data.permitidoQA?200:403)){
    return {verdict:data.permitidoQA?'SÍ':'NO',detail:''};
  }
  return unknown;
}
form.addEventListener('submit',async event=>{
  event.preventDefault();button.disabled=true;status.textContent='Verificando identidad QA…';
  const controls=form.querySelectorAll('input, select');for(const control of controls)control.disabled=true;
  const key=document.getElementById('api'),input=document.getElementById('password'),email=document.getElementById('email').value;
  const api=key.value.trim(),action=document.getElementById('action').value;let password=input.value,token,stage='CONFIGURACION';input.value='';key.value='';
  try{
    if(!/^AIza[A-Za-z0-9_-]{20,80}$/.test(api)) {status.textContent='Configuración web QA inválida.';return;}
    stage='COMPATIBILIDAD';
    if(typeof AbortSignal==='undefined'||typeof AbortSignal.timeout!=='function'){status.textContent='Navegador sin límite de tiempo compatible. Acceso privado bloqueado.';return;}
    const batch=action==='matriz',tasks=batch?cases:cases.filter(([path])=>path===action);
    if(!tasks.length){status.textContent='Acción inválida. Acceso privado bloqueado.';return;}
    stage='LOGIN_RED';
    const reply=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(api),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true}),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(15000)});
    password='';
    if(!reply.ok){status.textContent='Firebase no autorizó el inicio de sesión.';return;}
    stage='LOGIN_RESPUESTA';
    token=(await reply.json()).idToken;
    if(typeof token!=='string'||!token)throw Error('Respuesta inválida');
    const results=[];let verifiedPrivate=true;
    for(const [path,label] of tasks){
      status.textContent='Consultando '+label+' ('+(results.length+1)+' de '+tasks.length+')…';
      let verdict='INCONCLUSO',detail='';
      try{
        stage='CONSULTA_RED';
        const check=await fetch(path,{method:'POST',headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(35000)});
        stage='CONSULTA_RESPUESTA';
        const data=await check.json();
        ({verdict,detail}=interpret(check,data,label));
        if(!batch){
          if(verdict==='INCONCLUSO'||verdict==='IDENTIDAD DENEGADA'){
            const errors=['MEMBRESIA_QA_DESHABILITADA','TOKEN_REQUERIDO','SOLICITUD_NO_VALIDA','TOKEN_INVALIDO','VERIFICACION_NO_DISPONIBLE','MEMBRESIA_QA_NO_DISPONIBLE','ORIGEN_NO_PERMITIDO'];
            const code=errors.includes(data?.error)?data.error:'NO_DISPONIBLE';
            const denied=verdict==='IDENTIDAD DENEGADA';
            status.textContent=(denied?'Identidad QA denegada':'Consulta QA inconclusa')+(detail||' (HTTP '+check.status+')')+'. Código: '+code+'. '+(denied?'Acceso privado bloqueado.':'Acceso privado: respuesta no verificable.');
          }else if(label==='MEMBRESIA'){
            const m=data.membresia;
            status.textContent='Identidad QA verificada. Membresía: '+m.estado+'. Rol: '+(m.rol||'NINGUNO')+'. Permiso ficticio: '+(m.permisoQA?'SÍ':'NO')+'. Acceso privado bloqueado.';
          }else{
            status.textContent='Recurso ficticio: '+label+'. Permiso QA: '+verdict+'. Acceso privado bloqueado.';
          }
          return;
        }
      }catch(e){
        if(!batch)throw e;
        detail=' ('+(e?.name==='TimeoutError'||e?.name==='AbortError'?'PLAZO_NAVEGADOR':stage)+')';
      }
      if(verdict==='INCONCLUSO')verifiedPrivate=false;
      results.push(label+': '+verdict+detail);
    }
    status.textContent=results.join(' | ')+(verifiedPrivate?' | Acceso privado bloqueado.':' | Acceso privado: respuesta no verificable.')+' Cada consulta es independiente. El conjunto no es una instantánea atómica.';
  }catch(e){const timedOut=e?.name==='TimeoutError'||e?.name==='AbortError';status.textContent='No se pudo completar la consulta QA. Etapa: '+stage+(timedOut?' / TIEMPO_AGOTADO':'')+'. Acceso privado: respuesta no verificable.';}
  finally{password='';token=undefined;for(const control of controls)control.disabled=false;button.disabled=false;}
});
button.disabled=false;`,{headers:qaHeaders('text/javascript; charset=utf-8')});
}

// Optional one-account QA view. The existing form and POST handlers remain unchanged.
function sequencePage(){
  const headers=qaHeaders('text/html; charset=utf-8');
  headers['Content-Security-Policy']+="; style-src 'self'; object-src 'none'";
  return new Response(`<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>UUC QA · Permisos de prueba</title><link rel="stylesheet" href="/qa/secuencia-v205.css">
<script defer src="/qa/secuencia-v205.js"></script></head>
<body><main>
<header><strong>UUC <span>·</span> LABORATORIO</strong><small>QA &nbsp; / &nbsp; 2.0.5</small></header>
<h1>Permisos de prueba</h1>
<p>Comprueba cómo cambian los permisos de una misma cuenta. Solo se consultan datos ficticios. No se activa ninguna compra.</p>
<div class="columns">
<section><h2>Cuenta de prueba</h2><p class="mail">qa-estandar@example.com</p>
<form id="qa" method="post" autocomplete="off">
<label for="api">Clave API web de Firebase QA</label>
<input id="api" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="84" required>
<label for="pwd">Contraseña de prueba</label>
<input id="pwd" type="password" autocomplete="off" required>
<button id="start" disabled>Verificar y comenzar</button></form>
<button type="button" id="again" disabled hidden>Repetir consulta</button>
<button type="button" class="outline" id="finish" disabled hidden>Finalizar y borrar</button>
<button type="button" class="outline" id="guest" disabled>Probar sin sesión</button>
<small id="clock"></small>
<p class="fine">La sesión de prueba dura hasta diez minutos en esta pestaña. Se borra al finalizar o salir. La contraseña se envía solo a Firebase.</p></section>
<section><h2>Resultados</h2>
<dl><div><dt>Membresía</dt><dd id="member">—</dd></div><div><dt>Común</dt><dd id="common">—</dd></div><div><dt>Premium</dt><dd id="premium">—</dd></div><div><dt>Administrador</dt><dd id="admin">—</dd></div></dl>
<p id="status" role="status" aria-live="polite" aria-atomic="true">Sin consultas todavía.</p>
<p class="fine">Cada consulta se verifica por separado. Espera a que terminen las cuatro antes de modificar la hoja de prueba.</p>
</section></div>
<noscript>Activa JavaScript para realizar la prueba.</noscript>
</main></body></html>`,{headers});
}
function sequenceStyle(){
  return new Response(`
*{box-sizing:border-box}body{margin:0;background:#f2f6f7;color:#122f38;font:16px/1.5 system-ui,sans-serif}
main{max-width:920px;margin:auto;padding:32px 20px}header{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #c6d7dc;padding-bottom:16px;letter-spacing:.1em;font-size:.82rem}
header span,.mail{color:#00675f}h1{font-size:clamp(1.8rem,5vw,2.65rem);line-height:1.1;letter-spacing:-.035em;margin:28px 0 10px}h2{margin:0;font-size:1.18rem}
p{color:#3c575e;max-width:70ch;margin:6px 0 22px}.columns{display:grid;grid-template-columns:1fr 1.22fr;gap:20px}
section{min-width:0;overflow-wrap:anywhere;background:#fff;padding:clamp(16px,3vw,26px);border:1px solid #cedeDF;border-radius:18px}
label{font-weight:600;font-size:.9rem}input,button{width:100%;min-height:46px;border-radius:9px;font:inherit;padding:10px 12px}
input{margin:6px 0 14px;border:1px solid #8a9fa6}button{font-weight:650;border:1px solid #00675f;background:#00675f;color:white;cursor:pointer;margin:6px 0}
.outline{background:white;color:#00675f}button:disabled{opacity:.62;cursor:default}button:enabled:hover{background:#123b42;color:white}:focus-visible{outline:3px solid #005dce;outline-offset:3px}
dl{margin:14px 0}dl div{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:16px 0;border-bottom:1px solid #dbe5e7}
dd{font-weight:650;text-align:right;margin:0;font-size:.92rem}dd[data-answer=yes]{color:#00675f}dd[data-answer=no]{color:#903900}
#status{background:#eff5f6;color:#213f4b;border-radius:10px;padding:14px;margin:18px 0}#status[data-error=yes]{background:#fff1df;color:#7c3607}
#clock{display:block;font-weight:600;margin-top:12px;font-variant-numeric:tabular-nums}.fine{font-size:.875rem;margin:14px 0 0;color:#47616a}
@media(max-width:700px){main{padding:18px 14px}.columns{grid-template-columns:1fr;gap:14px}header{letter-spacing:.05em}dl div{padding:11px 0}}
`,{headers:qaHeaders('text/css; charset=utf-8')});
}
function sequenceScript(){
  return new Response(`'use strict';
(()=>{
  const $=id=>document.getElementById(id);
  const checks=[
    ['/qa/membership/status','member','Membresía'],
    ['/qa/resource/comun','common','COMUN'],
    ['/qa/resource/premium','premium','PREMIUM'],
    ['/qa/resource/admin','admin','ADMINISTRADOR']
  ];
  const phases=${JSON.stringify(QA_PHASES)};
  const account='qa-estandar@example.com';
  const fields=(obj,names)=>obj!==null && typeof obj==='object' && !Array.isArray(obj) &&
    Object.keys(obj).length===names.length && names.every(name=>Object.hasOwn(obj,name));
  const show=(text,error=false)=>{ $('status').textContent=text; $('status').dataset.error=error?'yes':'no'; };
  function clearRows(){
    for(const [,id] of checks){$(id).textContent='—';$(id).dataset.answer='';}
  }
  function wipeInputs(){ $('pwd').value=''; $('api').value=''; }
  let current=null,guestReport=false;
  function controls(){
    const live=!!current;
    $('qa').hidden=live;
    for(const id of ['api','pwd','start','guest']) $(id).disabled=live;
    $('guest').hidden=live;
    $('again').hidden=!live||current.guest;
    $('again').disabled=!live||current.busy||!current.token;
    $('finish').textContent=guestReport?'Borrar resultados':'Finalizar y borrar';
    $('finish').hidden=$('finish').disabled=!live&&!guestReport;
  }
  function closeSession(message,error=false){
    const old=current;current=null;guestReport=false;
    if(old){
      old.token=undefined;
      clearInterval(old.timer);
      old.pending?.abort();
    }
    clearRows();wipeInputs();controls();$('clock').textContent='';show(message,error);
  }
  function alive(s){
    if(s!==current)return false;
    const elapsed=Math.max(Date.now()-s.created,performance.now()-s.origin);
    const left=s.duration-elapsed;
    if(left<=0){
      closeSession('Tiempo agotado. Se borró la sesión de prueba.',true);
      return false;
    }
    if(!s.guest){
      const sec=Math.ceil(left/1000);
      $('clock').textContent='Tiempo restante · '+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
    }
    return true;
  }
  async function send(s,url,init,ms){
    if(!alive(s))throw Error();
    const ctrl=new AbortController();s.pending=ctrl;
    const time=setTimeout(()=>ctrl.abort(),ms);
    try{
      const res=await fetch(url,{...init,method:'POST',credentials:'omit',cache:'no-store',
        redirect:'error',referrerPolicy:'no-referrer',signal:ctrl.signal});
      if(!alive(s)||ctrl.signal.aborted)throw Error();
      const data=await res.json();
      if(!alive(s)||ctrl.signal.aborted)throw Error();
      return {code:res.status,data};
    }finally{clearTimeout(time);if(s.pending===ctrl)s.pending=null;}
  }
  async function login(s){
    const key=$('api').value.trim();
    if(!/^AIza[A-Za-z0-9_-]{20,80}$/.test(key)||!$('pwd').value){
      closeSession('Revisa la clave web QA y la contraseña de prueba.',true);return;
    }
    const pending=send(s,'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(key),
      {headers:{'Content-Type':'application/json'},body:JSON.stringify({email:account,password:$('pwd').value,returnSecureToken:true})},15000);
    wipeInputs();
    const {code,data}=await pending;
    if(!alive(s))return;
    if(code!==200){closeSession('Firebase no confirmó el ingreso de prueba.',true);return;}
    if(data?.email!==account||typeof data.idToken!=='string'||data.idToken.length<100||data.idToken.length>10000||
       !/^[A-Za-z0-9_-]+[.][A-Za-z0-9_-]+[.][A-Za-z0-9_-]+$/.test(data.idToken)||
       typeof data.expiresIn!=='string'||!/^[0-9]{1,6}$/.test(data.expiresIn))throw Error();
    s.duration=Math.min(s.duration,Number(data.expiresIn)*1000-2000);
    if(alive(s))s.token=data.idToken;
  }
  function interpret(s,code,d,label){
    if(d?.accesoPrivado!==false)return null;
    if(s.guest)return code===401 && fields(d,['ok','error','accesoPrivado']) && d.ok===false &&
      d.error==='TOKEN_REQUERIDO'?['401 · Sin sesión','no']:null;
    if(d.entorno!=='QA_FICTICIO')return null;
    if(label==='Membresía'){
      if(code!==200||!fields(d,['ok','identidad','membresia','accesoPrivado','entorno'])||
         d.ok!==true||d.identidad!=='verificada')return null;
      const m=d.membresia;
      if(!fields(m,['estado','rol','premiumHasta','permisoQA']))return null;
      if(m.estado==='APROBADO'&&['ESTANDAR','PREMIUM','ADMINISTRADOR'].includes(m.rol)&&m.permisoQA===true){
        if(m.rol==='PREMIUM'){
          if(!Number.isSafeInteger(m.premiumHasta)||m.premiumHasta<=Math.floor(Date.now()/1000))return null;
        }else if(m.premiumHasta!==null)return null;
        return ['APROBADO / '+m.rol+' / SÍ','yes',m.rol,m.premiumHasta];
      }
      if(['REVOCADO','RECHAZADO','PENDIENTE','SIN_VINCULO'].includes(m.estado)&&
        m.permisoQA===false&&m.rol===null&&m.premiumHasta===null)return [m.estado+' / NINGUNO / NO','no',null,null];
      return null;
    }
    if(!fields(d,['ok','recursoQA','permitidoQA','accesoPrivado','entorno'])||
      d.recursoQA!==label||typeof d.permitidoQA!=='boolean'||d.ok!==d.permitidoQA||
      code!==(d.ok?200:403))return null;
    return d.ok?['SÍ','yes']:['NO','no'];
  }
  async function run(s,first){
    if(s.busy||!alive(s))return;
    s.busy=true;controls();clearRows();
    let stage='Ingreso';
    try{
      if(first&&!s.guest){
        show('Verificando la cuenta de prueba…');
        await login(s);if(!alive(s)||!s.token)return;
      }
      const results=[];
      for(const [path,id,label] of checks){
        if(!alive(s))return;
        stage=label;
        show('Consulta '+(results.length+1)+' de 4 · '+label);
        const {code,data}=await send(s,path,s.guest?{}:{headers:{Authorization:'Bearer '+s.token}},35000);
        if(!alive(s))return;
        const result=interpret(s,code,data,label);
        if(!result){
          if(!s.guest&&code===401&&data?.accesoPrivado===false&&data.ok===false&&data.error==='TOKEN_INVALIDO'){
            closeSession('Identidad denegada en '+stage+'. Sesión de prueba borrada.',true);return;
          }
          const phase=code===503&&data?.error==='MEMBRESIA_QA_NO_DISPONIBLE'&&phases.includes(data.etapa)?' / '+data.etapa:'';
          closeSession('Resultado inconcluso en '+stage+' (HTTP '+code+phase+'). Sesión borrada.',true);return;
        }
        results.push([id,result]);
      }
      if(!alive(s))return;
      if(!s.guest){
        // Consistency check only. The server makes every decision independently.
        const [,,role,until]=results[0][1];
        const expected=role===null?'000':{ESTANDAR:'100',PREMIUM:'110',ADMINISTRADOR:'111'}[role];
        const actual=results.slice(1).map(([,row])=>row[1]==='yes'?'1':'0').join('');
        if(expected!==actual||(until!==null&&until<=Math.floor(Date.now()/1000))){
          closeSession('Resultado inconcluso. Los permisos no coinciden con la membresía o su vigencia. Sesión borrada.',true);
          return;
        }
      }
      for(const [id,[label,tone]] of results){$(id).textContent=label;$(id).dataset.answer=tone;}
      s.round++;
      show((s.guest?'Sin sesión · 4 de 4 rechazadas por falta de identidad.':'Consulta '+s.round+' · 4 respuestas verificadas.')+
        ' Acceso privado bloqueado. Las lecturas son independientes.');
      if(s.guest){clearInterval(s.timer);current=null;guestReport=true;}
    }catch{
      if(alive(s))closeSession('Resultado inconcluso en '+stage+'. Se borró la sesión de prueba.',true);
    }finally{
      if(current===s)s.busy=false;controls();
    }
  }
  function begin(guest){
    if(current)return;
    guestReport=false;if(guest)wipeInputs();
    const s={guest,busy:false,round:0,created:Date.now(),origin:performance.now(),duration:guest?150000:600000};
    current=s;s.timer=setInterval(()=>alive(s),1000);
    return run(s,true);
  }
  $('qa').addEventListener('submit',event=>{event.preventDefault();return begin(false);});
  $('guest').addEventListener('click',()=>begin(true));
  $('again').addEventListener('click',()=>{if(current?.token&&!current.busy)return run(current,false);});
  const finish=()=>closeSession('Sesión de prueba borrada. No quedan resultados en esta página.');
  $('finish').addEventListener('click',finish);
  window.addEventListener('pagehide',finish);
  window.addEventListener('pageshow',event=>{if(event.persisted)finish();});
  document.addEventListener('visibilitychange',()=>{if(current)alive(current);});
  controls();
})();`,{headers:qaHeaders('text/javascript; charset=utf-8')});
}

// Concatenated with the exact audited Worker 2.0.5 source; default remains disabled.
// No tokens are issued, stored or forwarded to Apps Script.
const SYNC_MAX_REV=1000000;
const SYNC_AUD='UUC_CHAT6_SYNC_QA_V1';
const SYNC_PATHS=Object.freeze({'/qa/sync/favorite/read':'favorite.read','/qa/sync/favorite/write':'favorite.write'});
function syncOrigin(origin,env){
  if(origin===ORIGIN)return true;
  const candidate=env?.UUC_QA_SYNC_WEB_ORIGIN;
  // Apps Script HTML sandbox origin must be confirmed individually, never a wildcard.
  return typeof candidate==='string'&&/^https:\/\/[a-z0-9-]+-script\.googleusercontent\.com$/.test(candidate)&&origin===candidate;
}
function syncJson(data,status,origin,env){
  const headers=new Headers({'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Vary':'Origin'});
  if(syncOrigin(origin,env))headers.set('Access-Control-Allow-Origin',origin);
  return new Response(JSON.stringify(data),{status,headers});
}
async function syncInput(request,op){
  if(new URL(request.url).search)throw deny();
  if(op==='favorite.read'){
    if(!await emptyMembershipBody(request))throw deny();
    return {favorite:null,expectedRevision:null,operationId:null};
  }
  if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get('Content-Type')||''))throw deny();
  const length=request.headers.get('Content-Length');
  if(length!==null&&(!/^[0-9]{1,3}$/.test(length)||+length>512))throw deny();
  const reader=request.body?.getReader();
  if(!reader)throw deny();
  let timer;
  try{
    const bytes=await Promise.race([(async()=>{
      const parts=[];let size=0;
      for(let i=0;i<64;i++){
        const {done,value}=await reader.read();
        if(done){const all=new Uint8Array(size);let offset=0;for(const p of parts){all.set(p,offset);offset+=p.byteLength;}return all;}
        size+=value.byteLength;if(size>512)throw deny();parts.push(value);
      }
      throw deny();
    })(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(deny()),1500);})]);
    if(length!==null&&bytes.byteLength!==+length)throw deny();
    const obj=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    if(!exact(obj,['favorite','expectedRevision','operationId'])||typeof obj.favorite!=='boolean'||
       !Number.isSafeInteger(obj.expectedRevision)||obj.expectedRevision<0||obj.expectedRevision>SYNC_MAX_REV||
       typeof obj.operationId!=='string'||!(/^[a-f0-9]{32}$/.test(obj.operationId)))throw deny();
    return obj;
  }finally{clearTimeout(timer);try{reader.cancel().catch(()=>{});}catch{}try{reader.releaseLock();}catch{}}
}
async function syncBackend(identity,env,op,input) {
  const secret=env.UUC_QA_SYNC_S2S_KEY,kid=env.UUC_QA_SYNC_S2S_KID;
  if(!macPattern.test(secret||'')||!/^qa-[a-z0-9-]{1,40}$/.test(kid||'')||secret===env.UUC_QA_S2S_KEY||kid===env.UUC_QA_S2S_KID)throw deny();
  let endpoint;try{endpoint=new URL(env.UUC_QA_SYNC_APPS_SCRIPT_URL);}catch{throw deny();}
  if(endpoint.origin!=='https://script.google.com'||!/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint.pathname)||endpoint.search||endpoint.hash||endpoint.username||endpoint.password)throw deny();
  let legacy;try{legacy=new URL(env.UUC_QA_APPS_SCRIPT_URL);}catch{throw deny();}
  if(endpoint.href===legacy.href)throw deny(); // distinct QA version URL
  const uid=await qaMemberKey(identity.uid);
  const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
  const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
  const ts=Math.floor(Date.now()/1000);
  const notAfter=Math.min(identity.expiresAt,ts+12);
  if(!Number.isSafeInteger(notAfter)||notAfter<=ts)throw deny();
  const {favorite,expectedRevision,operationId}=input;
  const tuple=[SYNC_AUD,'request',op,kid,ts,notAfter,nonce,uid,favorite,expectedRevision,operationId];
  const mac=b64(new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(JSON.stringify(tuple)))));
  if(Math.floor(Date.now()/1000)>=notAfter)throw deny();
  const signal=AbortSignal.timeout(Math.max(1,Math.min(12000,notAfter*1000-Date.now())));
  let response=await fetch(endpoint.href,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({aud:SYNC_AUD,op,kid,ts,notAfter,nonce,uid,favorite,expectedRevision,operationId,mac}),redirect:'manual',cache:'no-store',signal});
  if([301,302,303].includes(response.status)){
    let redirect;try{redirect=new URL(response.headers.get('Location'));}catch{throw deny();}
    if(redirect.origin!=='https://script.googleusercontent.com'||redirect.pathname!=='/macros/echo'||redirect.hash||redirect.username||redirect.password)throw deny();
    response=await fetch(redirect.href,{method:'GET',redirect:'error',cache:'no-store',signal});
  }
  if(!response.ok)throw deny();
  const r=JSON.parse(await readQaResponse(response,{signal,phase:'LECTURA'}));
  const now=Math.floor(Date.now()/1000);
  if(!exact(r,['ok','aud','op','kid','nonce','ts','result','mac'])||r.ok!==true||r.aud!==SYNC_AUD||r.op!==op||
    r.kid!==kid||r.nonce!==nonce||!Number.isSafeInteger(r.ts)||r.ts<ts-5||r.ts>now+5||r.ts>=notAfter||now-r.ts>60||
    typeof r.mac!=='string'||!macPattern.test(r.mac)||identity.expiresAt<=now)throw deny();
  const v=r.result;
  if(!exact(v,['code','estado','rol','permisoQA','favorite','revision'])||!states.includes(v.estado)||
    !['OK','CONFLICTO','DENEGADO'].includes(v.code)||typeof v.permisoQA!=='boolean')throw deny();
  if(v.code==='DENEGADO'){
    if(v.estado==='APROBADO'||v.permisoQA||v.rol!==null||v.favorite!==null||v.revision!==null)throw deny();
  }else if(v.estado!=='APROBADO'||!v.permisoQA||!roles.includes(v.rol)||typeof v.favorite!=='boolean'||
    !Number.isSafeInteger(v.revision)||v.revision<0||v.revision>SYNC_MAX_REV||(op==='favorite.read'&&v.code!=='OK'))throw deny();
  if(v.code==='OK'&&op==='favorite.write'&&(v.favorite!==favorite||v.revision!==expectedRevision+1))throw deny();
  const signed=[SYNC_AUD,'response',op,kid,nonce,uid,r.ts,notAfter,v.code,v.estado,v.rol,v.permisoQA,v.favorite,v.revision];
  if(!await crypto.subtle.verify('HMAC',key,unb64(r.mac),enc.encode(JSON.stringify(signed)))||
     identity.expiresAt<=Math.floor(Date.now()/1000)||Math.floor(Date.now()/1000)>=notAfter)throw deny();
  return v;
}
async function syncRoute(request,env,origin,op){
  const reply=(body,status)=>syncJson({...body,accesoPrivado:false,entorno:'QA_FICTICIO'},status,origin,env);
  if(!syncOrigin(origin,env))return reply({ok:false,error:'ORIGEN_NO_PERMITIDO'},403);
  if(env?.UUC_QA_SYNC_ENABLED!=='true'||env?.UUC_QA_MEMBERSHIP_ENABLED!=='true')return reply({ok:false,error:'SYNC_QA_DESHABILITADA'},403);
  if(request.method==='OPTIONS'){
    if(new URL(request.url).search||request.headers.get('Access-Control-Request-Method')!=='POST')return reply({ok:false,error:'SOLICITUD_NO_VALIDA'},400);
    return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS',
      'Access-Control-Allow-Headers':'Authorization, Content-Type','Vary':'Origin','Cache-Control':'no-store'}});
  }
  if(request.method!=='POST')return reply({ok:false,error:'METODO_NO_PERMITIDO'},405);
  const match=/^Bearer ([A-Za-z0-9._-]+)$/.exec(request.headers.get('Authorization')||'');
  if(!match||match[1].length>8192)return reply({ok:false,error:'TOKEN_REQUERIDO'},401);
  let input;try{input=await syncInput(request,op);}catch{return reply({ok:false,error:'SOLICITUD_NO_VALIDA'},400);}
  let identity;
  try{
    identity=await verifyFirebaseIdToken(match[1]);
    if(!allowedMembershipUid(identity.uid,env))throw invalid();
    await checkAccount(identity,match[1],env);
  }catch(e){
    const transient=e?.message==='VERIFICACION_NO_DISPONIBLE';
    return reply({ok:false,error:transient?'VERIFICACION_NO_DISPONIBLE':'TOKEN_INVALIDO'},transient?503:401);
  }
  try{
    const v=await syncBackend(identity,env,op,input);
    // No success is returned when membership is revoked; never disclose stored state.
    if(v.code==='DENEGADO')return reply({ok:false,error:'MEMBRESIA_DENEGADA'},403);
    return reply({ok:v.code==='OK',...(v.code==='CONFLICTO'?{error:'REVISION_CONFLICTIVA'}:{}),
      favorite:v.favorite,revision:v.revision},v.code==='OK'?200:409);
  }catch{return reply({ok:false,error:'SYNC_QA_NO_DISPONIBLE'},503);}
}

// Static assets are embedded by build-bundle.py; no production URLs or remote asset fallback.
async function syncStatic(request,env,origin){
  const url=new URL(request.url);
  const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
  if(request.method!=='GET'||url.search)return syncJson({ok:false,error:'SOLICITUD_NO_VALIDA',accesoPrivado:false},400,origin,env);
  if(url.pathname==='/qa/sync/health'){
    return syncJson({ok:true,version:'qa-sync-0.1-candidato',enabled:env?.UUC_QA_SYNC_ENABLED==='true'&&env?.UUC_QA_MEMBERSHIP_ENABLED==='true',
      entorno:'QA_FICTICIO',accesoPrivado:false},200,origin,env);
  }
  if(env?.UUC_QA_SYNC_ENABLED!=='true'||env?.UUC_QA_MEMBERSHIP_ENABLED!=='true')return new Response('QA deshabilitado',{status:403,headers});
  if(url.pathname==='/qa/sync/config'){
    // Only a fingerprint of the preconfigured public Firebase QA web key, not the key.
    // The owner must provision the correct QA-project key; the client rejects mismatches before login.
    if(origin&&origin!==ORIGIN)return syncJson({ok:false,error:'ORIGEN_NO_PERMITIDO',accesoPrivado:false},403,origin,env);
    try{
      const key=obtainQaApiKey(env);
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(key))),x=>x.toString(16).padStart(2,'0')).join('');
      return syncJson({ok:true,project:PROJECT,fingerprint:hash,entorno:'QA_FICTICIO',accesoPrivado:false},200,origin,env);
    }catch{return syncJson({ok:false,error:'QA_CONFIG_NO_DISPONIBLE',accesoPrivado:false},503,origin,env);}
  }
  const asset=SYNC_ASSETS[url.pathname];
  if(!asset)return new Response('No disponible',{status:404,headers});
  const [type,encoded]=asset;
  headers['Content-Type']=type;
  const web=env?.UUC_QA_SYNC_WEB_ORIGIN;
  const isWeb=url.pathname==='/qa/sync/ui/web-frame/index.html';
  if(isWeb&&(!web||!syncOrigin(web,env)||web===ORIGIN))return new Response('Origen web QA no configurado',{status:403,headers});
  headers['Content-Security-Policy']="default-src 'none'; script-src 'self' https://www.gstatic.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com; manifest-src 'self'; worker-src 'self'; base-uri 'none'; object-src 'none'; form-action 'none'; frame-ancestors "+(isWeb?'https://script.google.com '+web:"'none'");
  if(!isWeb)headers['X-Frame-Options']='DENY';
  // Assets contain only public UI shell plus QA code, never runtime secrets or token material.
  return new Response(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)),{status:200,headers});
}

const SYNC_ASSETS=Object.freeze({"/qa/sync/ui/pwa/academia-publica.mjs":["text/javascript; charset=utf-8","Ly8gUHVibGljIFVJIG1ldGFkYXRhIG9ubHkuIE5vIG1lbWJlcnNoaXAsIGNhdGFsb2cgZW50cmllcywgYXNzZXNzbWVudCBhbnN3ZXJzIG9yIHByaXZhdGUgVVJMcy4KLy8gVGhlIHJ1bGVzIGJlbG93IGRlc2NyaWJlIHRoZSBhcHByb3ZlZCBhY2FkZW1pYyBzdHJ1Y3R1cmUsIG5vdCBhIHVzZXIncyBwZXJtaXNzaW9ucy4KZXhwb3J0IGNvbnN0IFJVVEEgPSBPYmplY3QuZnJlZXplKFsKICBPYmplY3QuZnJlZXplKHtpZDonbml2ZWwtMCcsIGxhYmVsOidOaXZlbCAwJywgc2hvcnQ6JzAnLCBkZXRhaWw6J0V4YW1lbiBmaW5hbCd9KSwKICBPYmplY3QuZnJlZXplKHtpZDonbml2ZWwtMScsIGxhYmVsOidOaXZlbCAxJywgc2hvcnQ6JzEnLCBkZXRhaWw6J0V2YWx1YWNpb25lcyB5IGV4YW1lbiBmaW5hbCd9KSwKICBPYmplY3QuZnJlZXplKHtpZDonbml2ZWwtMicsIGxhYmVsOidOaXZlbCAyJywgc2hvcnQ6JzInLCBkZXRhaWw6J0V2YWx1YWNpb25lcyB5IGV4YW1lbiBmaW5hbCd9KSwKICBPYmplY3QuZnJlZXplKHtpZDonbml2ZWwtMycsIGxhYmVsOidOaXZlbCAzJywgc2hvcnQ6JzMnLCBkZXRhaWw6J0V2YWx1YWNpb25lcyB5IGV4YW1lbiBmaW5hbCd9KSwKICBPYmplY3QuZnJlZXplKHtpZDonbml2ZWwtNC1tYXMnLCBsYWJlbDonTml2ZWxlcyA0IGVuIGFkZWxhbnRlJywgc2hvcnQ6JzQrJywgZGV0YWlsOidWaWRlb3MgeSByZWN1cnNvczsgc2luIGV4w6FtZW5lcyBvYmxpZ2F0b3Jpb3MnfSkKXSk7CmNvbnN0IEJBU0UgPSBbJ2luaWNpbycsJ2N1cnNvcycsJ2JpYmxpb3RlY2EnLCdjb211bmlkYWQnLCdtYXMnLCdhY2Nlc28nLCdwcm9ncmVzbycsJ2Zhdm9yaXRvcycsJ3ByZW1pdW0nLCdmb3JvcycsJ3BlcmZpbCcsJ2NsYXNpZmljYWNpb24nLCdidXNjYXInLCdub3ZlZGFkZXMnLCdjYWxlbmRhcmlvJywnYWp1c3RlcycsJ2F5dWRhJywncHJpdmFjaWRhZCddOwpleHBvcnQgZnVuY3Rpb24gcmVzb2x2ZVBhZ2UodmFsdWUpIHsKICByZXR1cm4gdHlwZW9mIHZhbHVlID09PSAnc3RyaW5nJyAmJiAoQkFTRS5pbmNsdWRlcyh2YWx1ZSkgfHwgUlVUQS5zb21lKHI9PnIuaWQ9PT12YWx1ZSkpID8gdmFsdWUgOiAnaW5pY2lvJzsKfQpleHBvcnQgZnVuY3Rpb24gcGFyZW50UGFnZSh2YWx1ZSkgewogIGNvbnN0IHBhZ2U9cmVzb2x2ZVBhZ2UodmFsdWUpOwogIGlmIChSVVRBLnNvbWUocj0+ci5pZD09PXBhZ2UpKSByZXR1cm4gJ2N1cnNvcyc7CiAgaWYgKHBhZ2U9PT0nZm9yb3MnfHxwYWdlPT09J2NsYXNpZmljYWNpb24nKSByZXR1cm4gJ2NvbXVuaWRhZCc7CiAgaWYgKFsnYnVzY2FyJywnbm92ZWRhZGVzJywnY2FsZW5kYXJpbyddLmluY2x1ZGVzKHBhZ2UpKSByZXR1cm4gJ2luaWNpbyc7CiAgaWYgKFsnYWNjZXNvJywncHJvZ3Jlc28nLCdmYXZvcml0b3MnLCdwcmVtaXVtJywncGVyZmlsJywnYWp1c3RlcycsJ2F5dWRhJywncHJpdmFjaWRhZCddLmluY2x1ZGVzKHBhZ2UpKSByZXR1cm4gJ21hcyc7CiAgcmV0dXJuIHBhZ2U7Cn0KZXhwb3J0IGZ1bmN0aW9uIGFjYWRlbWljU3RydWN0dXJlKGxldmVsKSB7CiAgaWYgKCFOdW1iZXIuaXNTYWZlSW50ZWdlcihsZXZlbCkgfHwgbGV2ZWw8MCkgcmV0dXJuIG51bGw7CiAgaWYgKGxldmVsPT09MCkgcmV0dXJuICdleGFtZW4tZmluYWwnOwogIGlmIChsZXZlbDw9MykgcmV0dXJuICdldmFsdWFjaW9uZXMteS1leGFtZW4nOwogIHJldHVybiAndmlkZW9zLXktcmVjdXJzb3MnOwp9Ci8vIE5ldmVyIGluZmVyIGF1dGhvcml6YXRpb24gZnJvbSBsb2NhbCBzdG9yYWdlLCBVUkwgcGFyYW1ldGVycywgcm9sZSBvciBRQSByZXN1bHRzLgovLyBUaGVyZSBpcyBkZWxpYmVyYXRlbHkgbm8gc3dpdGNoIHRvIGVuYWJsZSBwcml2YXRlIGNvbnRlbnQgaW4gdGhpcyBwdWJsaWMgc2hlbGwuCmV4cG9ydCBmdW5jdGlvbiBwcml2YXRlQWNjZXNzKCkgeyByZXR1cm4gZmFsc2U7IH0KCgoKLy8gQ0hBVCA0OiBwdWJsaWMgbmF2aWdhdGlvbiBvbmx5OyBubyBjYXRhbG9ndWUgb3IgcGVyc29uIHJlY29yZHMuCmV4cG9ydCBjb25zdCBQVUJMSUNfUEFHRVMgPSBPYmplY3QuZnJlZXplKFsKICBbJ2luaWNpbycsJ0luaWNpbycsJ0JpZW52ZW5pZGEnXSxbJ2N1cnNvcycsJ0N1cnNvcycsJ0FwcmVuZGl6YWplIHkgZXN0cnVjdHVyYSddLAogIFsnYmlibGlvdGVjYScsJ0JpYmxpb3RlY2EnLCdFYm9va3MgeSByZWN1cnNvcyddLFsnY29tdW5pZGFkJywnQ29tdW5pZGFkJywnUHVibGljYWNpb25lcywgY29tZW50YXJpb3MgeSBsaWtlcyddLAogIFsnZm9yb3MnLCdGb3JvcyBwb3IgY3Vyc28nLCdQYXJ0aWNpcGFjacOzbiBhY2Fkw6ltaWNhJ10sWydjbGFzaWZpY2FjaW9uJywnQ2xhc2lmaWNhY2nDs24geSBsb2dyb3MnLCdOaXZlbGVzIHkgcHVudG9zJ10sCiAgWydwZXJmaWwnLCdQZXJmaWwgZWR1Y2F0aXZvJywnQ3VlbnRhIHkgYXZhbmNlJ10sWydwcm9ncmVzbycsJ01pIHByb2dyZXNvJywnUmVzdWx0YWRvcyddLAogIFsnZmF2b3JpdG9zJywnRmF2b3JpdG9zJywnUmVjdXJzb3MgZ3VhcmRhZG9zJ10sWydwcmVtaXVtJywnUHJlbWl1bScsJ01lbWJyZXPDrWEnXSwKICBbJ2FjY2VzbycsJ0FjY2VzbycsJ0luaWNpbyBkZSBzZXNpw7NuJ10sWydub3ZlZGFkZXMnLCdOb3ZlZGFkZXMnLCdBdmlzb3MnXSwKICBbJ2NhbGVuZGFyaW8nLCdDYWxlbmRhcmlvJywnRmVjaGFzJ10sWydhanVzdGVzJywnQWp1c3RlcycsJ1RlbWEsIGFjY2VzaWJpbGlkYWQgeSBhdmlzb3MnXSwKICBbJ2F5dWRhJywnQXl1ZGEnLCdJbnN0YWxhY2nDs24geSBzb3BvcnRlJ10sWydwcml2YWNpZGFkJywnUHJpdmFjaWRhZCcsJ0RhdG9zIHkgYWNjZXNvJ10KXS5tYXAoT2JqZWN0LmZyZWV6ZSkpOwpjb25zdCBub3JtYWxpemUgPSBzID0+IHMubm9ybWFsaXplKCdORkQnKS5yZXBsYWNlKC9bXHUwMzAwLVx1MDM2Zl0vZywnJykudG9Mb3dlckNhc2UoKS50cmltKCk7CmV4cG9ydCBmdW5jdGlvbiBzZWFyY2hQdWJsaWNQYWdlcyh2YWx1ZSkgewogIGlmKHR5cGVvZiB2YWx1ZSE9PSdzdHJpbmcnfHx2YWx1ZS5sZW5ndGg+MTIwKSByZXR1cm4gW107CiAgY29uc3QgcT1ub3JtYWxpemUodmFsdWUpOwogIHJldHVybiBxID8gUFVCTElDX1BBR0VTLmZpbHRlcigoW2lkLGxhYmVsLGRlc2NdKT0+bm9ybWFsaXplKGxhYmVsKycgJytkZXNjKS5pbmNsdWRlcyhxKSkgOiBbXTsKfQpleHBvcnQgZnVuY3Rpb24gcHVibGljUmVjb21tZW5kYXRpb24ocGFnZSkgewogIGlmKHBhZ2U9PT0nY3Vyc29zJ3x8UlVUQS5zb21lKHI9PnIuaWQ9PT1wYWdlKSkgcmV0dXJuICdiaWJsaW90ZWNhJzsKICBpZihwYWdlPT09J2NvbXVuaWRhZCd8fHBhZ2U9PT0nZm9yb3MnKSByZXR1cm4gJ2F5dWRhJzsKICByZXR1cm4gJ2N1cnNvcyc7Cn0KZXhwb3J0IGZ1bmN0aW9uIHZhbGlkVGhlbWUodmFsdWUpIHtyZXR1cm4gWydsaWdodCcsJ2RhcmsnLCdhdXRvJ10uaW5jbHVkZXModmFsdWUpP3ZhbHVlOidkYXJrJzt9CmV4cG9ydCBmdW5jdGlvbiBtb250aEluZm8oeWVhcixtb250aCkgewogIGlmKCFOdW1iZXIuaXNJbnRlZ2VyKHllYXIpfHx5ZWFyPDE5MDB8fHllYXI+MjEwMHx8IU51bWJlci5pc0ludGVnZXIobW9udGgpfHxtb250aDwwfHxtb250aD4xMSkgcmV0dXJuIG51bGw7CiAgcmV0dXJuIE9iamVjdC5mcmVlemUoe3llYXIsbW9udGgsZGF5czpuZXcgRGF0ZSh5ZWFyLG1vbnRoKzEsMCkuZ2V0RGF0ZSgpLGxlYWRpbmc6KG5ldyBEYXRlKHllYXIsbW9udGgsMSkuZ2V0RGF5KCkrNiklN30pOwp9CmV4cG9ydCBjb25zdCBQVUJMSUNfU0hBUkVfVVJMPSdodHRwczovL3V1Yy1zeW5jLXFhLnN1bGJhcmFucjQxLndvcmtlcnMuZGV2L3FhL3N5bmMvdWkvcHdhLyc7Cg=="],"/qa/sync/ui/pwa/app.js":["text/javascript; charset=utf-8","aW1wb3J0IHsgUlVUQSwgcmVzb2x2ZVBhZ2UsIHBhcmVudFBhZ2UsIFBVQkxJQ19QQUdFUywgc2VhcmNoUHVibGljUGFnZXMsIHB1YmxpY1JlY29tbWVuZGF0aW9uLCB2YWxpZFRoZW1lLCBtb250aEluZm8gfSBmcm9tICcuL2FjYWRlbWlhLXB1YmxpY2EubWpzJzsKCigoKSA9PiB7CiAgJ3VzZSBzdHJpY3QnOwogIC8vIE5vIG1lbWJlciBhdXRoZW50aWNhdGlvbiwgY3JlZGVudGlhbHMsIHNjb3JlcyBvciBwcml2YXRlIGNvbnRlbnQgYXJlIHN0b3JlZCBpbiB0aGlzIHNoZWxsLgogIGNvbnN0IHZpZXcgPSBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcjdmlldycpOwogIGNvbnN0IHRpdGxlID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvcignI3NlY3Rpb24tdGl0bGUnKTsKICBjb25zdCBuYXYgPSBbLi4uZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnW2RhdGEtcGFnZV0nKV07CiAgY29uc3QgdGhlbWVCdXR0b24gPSBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcjdGhlbWUnKTsKICBjb25zdCBzdGF0ZVRleHQgPSBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcjY29ubmVjdGlvbi1zdGF0ZScpOwogIGNvbnN0IHQgPSAodGFnLCB0ZXh0LCBjbGFzc05hbWUpID0+IHsKICAgIGNvbnN0IGVsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCh0YWcpOwogICAgaWYgKHR5cGVvZiB0ZXh0ID09PSAnc3RyaW5nJykgZWwudGV4dENvbnRlbnQgPSB0ZXh0OwogICAgaWYgKGNsYXNzTmFtZSkgZWwuY2xhc3NOYW1lID0gY2xhc3NOYW1lOwogICAgcmV0dXJuIGVsOwogIH07CiAgY29uc3QgdGlsZSA9IChlbW9qaSwgaGVhZGluZywgZGVzY3JpcHRpb24sIHBhZ2UpID0+IHsKICAgIGNvbnN0IGJ1dHRvbiA9IHQoJ2J1dHRvbicsIG51bGwsICd0aWxlJyk7CiAgICBidXR0b24udHlwZSA9ICdidXR0b24nOwogICAgYnV0dG9uLmFwcGVuZCh0KCdzcGFuJywgZW1vamksICdlbW9qaScpLHQoJ3N0cm9uZycsIGhlYWRpbmcpLHQoJ3NtYWxsJywgZGVzY3JpcHRpb24pKTsKICAgIGJ1dHRvbi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHNob3cocGFnZSwgdHJ1ZSkpOwogICAgcmV0dXJuIGJ1dHRvbjsKICB9OwogIGZ1bmN0aW9uIHBhbmVsKGVtb2ppLCBoZWFkaW5nLCBkZXNjcmlwdGlvbiwgbGFiZWwgPSAnUGVuZGllbnRlIGRlIGludGVncmFjacOzbiBzZWd1cmEnKSB7CiAgICBjb25zdCBhcnRpY2xlID0gdCgnYXJ0aWNsZScsIG51bGwsICdwYW5lbCcpOwogICAgYXJ0aWNsZS5hcHBlbmQodCgnc3BhbicsIGVtb2ppLCAnaWNvbicpLHQoJ2gzJywgaGVhZGluZyksdCgncCcsIGRlc2NyaXB0aW9uKSx0KCdzcGFuJyxsYWJlbCwndGFnJykpOwogICAgcmV0dXJuIGFydGljbGU7CiAgfQogIGxldCBpbnN0YWxsUHJvbXB0RXZlbnQgPSBudWxsOwogIGxldCByZWZyZXNoSW5zdGFsbFBhbmVsID0gbnVsbDsKICBsZXQgc3dTdGF0dXMgPSAnTm8gY29tcHJvYmFkbyc7CiAgbGV0IGNhY2hlZEFzc2V0c1N0YXR1cyA9ICdObyBjb21wcm9iYWRvJzsKICAvLyBEaWFnbsOzc3RpY28gw7puaWNhbWVudGUgZGUgY2FwYWNpZGFkZXMgZGVsIGRpc3Bvc2l0aXZvLiBOdW5jYSBjb25zdWx0YSBjdWVudGFzIG8gZGF0b3MgcHJpdmFkb3MuCiAgZnVuY3Rpb24gZGV2aWNlRGlhZ25vc3RpY3MoKSB7CiAgICBjb25zdCBjYXJkID0gdCgnYXJ0aWNsZScsbnVsbCwncGFuZWwnKTsKICAgIGNhcmQuYXBwZW5kKHQoJ3NwYW4nLCfwn5OxJywnaWNvbicpLHQoJ2gzJywnRGlhZ27Ds3N0aWNvIGRlbCB0ZWzDqWZvbm8nKSk7CiAgICBjb25zdCBub3RlPXQoJ3AnLCdSZXZpc2EgbGEgY29tcGF0aWJpbGlkYWQgZGUgZXN0YSB2aXN0YS4gTm8gc2UgZW52w61hbiBkYXRvcyBhIG5pbmfDum4gc2Vydmlkb3IuJyk7CiAgICBjb25zdCByZXN1bHQ9dCgndWwnLG51bGwsJ2RpYWdub3N0aWMtbGlzdCcpOwogICAgY29uc3QgcmVwb3J0PSgpID0+IHsKICAgICAgY29uc3QgdWE9bmF2aWdhdG9yLnVzZXJBZ2VudCB8fCAnJzsKICAgICAgY29uc3QgaW5mbz17CiAgICAgICAgdmVyc2lvbjonY2hhdDQtcWEnLAogICAgICAgIHBhbnRhbGxhOmAke2lubmVyV2lkdGh9IMOXICR7aW5uZXJIZWlnaHR9YCwKICAgICAgICBvcmllbnRhY2lvbjppbm5lcldpZHRoPmlubmVySGVpZ2h0Pydob3Jpem9udGFsJzondmVydGljYWwnLAogICAgICAgIHRpcG9EaXNwb3NpdGl2bzovQW5kcm9pZC9pLnRlc3QodWEpPydBbmRyb2lkJzovaVBob25lfGlQYWQvaS50ZXN0KHVhKT8naU9TL2lQYWRPUyc6J090cm8nLAogICAgICAgIGNvbmV4aW9uOm5hdmlnYXRvci5vbkxpbmU/J0NvbiBjb25leGnDs24gcmVwb3J0YWRhJzonU2luIGNvbmV4acOzbiByZXBvcnRhZGEnLAogICAgICAgIGNvbnRleHRvU2VndXJvOiEhaXNTZWN1cmVDb250ZXh0LAogICAgICAgIHNlcnZpY2VXb3JrZXI6J3NlcnZpY2VXb3JrZXInIGluIG5hdmlnYXRvciwKICAgICAgICBzd0FjdGl2bzohIW5hdmlnYXRvci5zZXJ2aWNlV29ya2VyPy5jb250cm9sbGVyLAogICAgICAgIG1vZG9JbnN0YWxhZG86bWF0Y2hNZWRpYSgnKGRpc3BsYXktbW9kZTogc3RhbmRhbG9uZSknKS5tYXRjaGVzIHx8ICEhbmF2aWdhdG9yLnN0YW5kYWxvbmUsCiAgICAgICAgcHJvdG9jb2xvOmxvY2F0aW9uLnByb3RvY29sLnJlcGxhY2UoJzonLCcnKSwKICAgICAgICBvcmlnZW46bG9jYXRpb24ub3JpZ2luLAogICAgICAgIHJ1dGE6bG9jYXRpb24ucGF0aG5hbWUsCiAgICAgICAgaW5zdGFsYWNpb25EaXNwb25pYmxlOiEhaW5zdGFsbFByb21wdEV2ZW50LAogICAgICAgIGVzdGFkb1NXOnN3U3RhdHVzLAogICAgICAgIHJlY3Vyc29zUHVibGljb3NDYWNoZWFkb3M6Y2FjaGVkQXNzZXRzU3RhdHVzLAogICAgICAgIGhvcmE6bmV3IERhdGUoKS50b0lTT1N0cmluZygpCiAgICAgIH07CiAgICAgIHJlc3VsdC5yZXBsYWNlQ2hpbGRyZW4oKTsKICAgICAgZm9yKGNvbnN0IFtrZXksdmFsXSBvZiBPYmplY3QuZW50cmllcyhpbmZvKSkgewogICAgICAgIGNvbnN0IGxpPXQoJ2xpJyk7bGkuYXBwZW5kKHQoJ3N0cm9uZycsa2V5Kyc6ICcpLGRvY3VtZW50LmNyZWF0ZVRleHROb2RlKFN0cmluZyh2YWwpKSk7cmVzdWx0LmFwcGVuZChsaSk7CiAgICAgIH0KICAgICAgcmV0dXJuIGluZm87CiAgICB9OwogICAgY2FyZC5hcHBlbmQobm90ZSxyZXN1bHQpOwogICAgY29uc3QgY29udHJvbHM9dCgnZGl2JyxudWxsLCdkaWFnLWFjdGlvbnMnKTsKICAgIGNvbnN0IHJlZnJlc2g9dCgnYnV0dG9uJywnQWN0dWFsaXphciBkaWFnbsOzc3RpY28nLCdhY3Rpb24nKTtyZWZyZXNoLnR5cGU9J2J1dHRvbic7CiAgICByZWZyZXNoLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJyxhc3luYygpPT57YXdhaXQgaW5zcGVjdFNlcnZpY2VXb3JrZXIoKTtyZXBvcnQoKTt9KTsKICAgIGNvbnN0IGNvcHk9dCgnYnV0dG9uJywnQ29waWFyIGluZm9ybWUnLCdhY3Rpb24gYWN0aW9uLXNlY29uZGFyeScpO2NvcHkudHlwZT0nYnV0dG9uJzsKICAgIGNvbnN0IGZlZWRiYWNrPXQoJ3AnLCcnLCAnZGlhZy1mZWVkYmFjaycpO2ZlZWRiYWNrLnNldEF0dHJpYnV0ZSgncm9sZScsJ3N0YXR1cycpOwogICAgY29weS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsYXN5bmMoKT0+ewogICAgICBhd2FpdCBpbnNwZWN0U2VydmljZVdvcmtlcigpOwogICAgICBjb25zdCBpbmZvPXJlcG9ydCgpOwogICAgICBjb25zdCBvdXRwdXQ9J1VVQyBQV0EgQ0hBVCA0IFFBIOKAlCBEaWFnbsOzc3RpY28gcMO6YmxpY29cbicrT2JqZWN0LmVudHJpZXMoaW5mbykubWFwKChbayx2XSk9PmAke2t9OiAke3Z9YCkuam9pbignXG4nKTsKICAgICAgdHJ5IHthd2FpdCBuYXZpZ2F0b3IuY2xpcGJvYXJkLndyaXRlVGV4dChvdXRwdXQpO2ZlZWRiYWNrLnRleHRDb250ZW50PSdJbmZvcm1lIGNvcGlhZG8uIFB1ZWRlcyBwZWdhcmxvIGVuIGVsIGNoYXQuJzt9CiAgICAgIGNhdGNoIChfKSB7ZmVlZGJhY2sudGV4dENvbnRlbnQ9J05vIHNlIHB1ZG8gY29waWFyIGF1dG9tw6F0aWNhbWVudGUuIFB1ZWRlcyB0b21hciB1bmEgY2FwdHVyYSBkZWwgZGlhZ27Ds3N0aWNvLic7fQogICAgfSk7CiAgICBjb250cm9scy5hcHBlbmQocmVmcmVzaCxjb3B5KTtjYXJkLmFwcGVuZChjb250cm9scyxmZWVkYmFjayk7CiAgICByZXBvcnQoKTtyZXR1cm4gY2FyZDsKICB9CgogIC8vIExhIGluc3RhbGFjacOzbiBzZSBvZnJlY2Ugw7puaWNhbWVudGUgc2kgZWwgbmF2ZWdhZG9yIGluZm9ybWEgcXVlIGVzIHBvc2libGUuCiAgZnVuY3Rpb24gaW5zdGFsbFBhbmVsKCkgewogICAgY29uc3QgY2FyZD10KCdhcnRpY2xlJyxudWxsLCdwYW5lbCcpOwogICAgY2FyZC5hcHBlbmQodCgnc3BhbicsJ/Cfk7InLCdpY29uJyksdCgnaDMnLCdJbnN0YWxhY2nDs24gZGUgcHJ1ZWJhJykpOwogICAgY29uc3Qgc3RhdHVzPXQoJ3AnLCcnLCAnaW5zdGFsbC1zdGF0dXMnKTsKICAgIGNvbnN0IGNoZWNrPSgpPT57CiAgICAgIGNvbnN0IGluc3RhbGxlZD1tYXRjaE1lZGlhKCcoZGlzcGxheS1tb2RlOiBzdGFuZGFsb25lKScpLm1hdGNoZXMgfHwgISFuYXZpZ2F0b3Iuc3RhbmRhbG9uZTsKICAgICAgc3RhdHVzLnRleHRDb250ZW50PWluc3RhbGxlZD8nTGEgdmlzdGEgc2UgZXN0w6EgZWplY3V0YW5kbyBjb21vIGFwbGljYWNpw7NuIGluc3RhbGFkYS4nOmluc3RhbGxQcm9tcHRFdmVudD8nVHUgbmF2ZWdhZG9yIHBlcm1pdGUgc29saWNpdGFyIGxhIGluc3RhbGFjacOzbi4nOidTaSBubyBhcGFyZWNlIEluc3RhbGFyLCB1dGlsaXphIGVsIG1lbsO6IGRlIENocm9tZTog4ouuIOKGkiBBw7FhZGlyIGEgcGFudGFsbGEgZGUgaW5pY2lvLiBMYSBvcGNpw7NuIGRlcGVuZGUgZGVsIG5hdmVnYWRvci4nOwogICAgICBpbnN0YWxsQnRuLmhpZGRlbj1pbnN0YWxsZWQgfHwgIWluc3RhbGxQcm9tcHRFdmVudDsKICAgIH07CiAgICBjb25zdCBpbnN0YWxsQnRuPXQoJ2J1dHRvbicsJ0luc3RhbGFyIHZlcnNpw7NuIGRlIHBydWViYScsJ2FjdGlvbicpOwogICAgaW5zdGFsbEJ0bi50eXBlPSdidXR0b24nOyBpbnN0YWxsQnRuLmhpZGRlbj10cnVlOwogICAgaW5zdGFsbEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsYXN5bmMoKT0+ewogICAgICBjb25zdCBldmVudD1pbnN0YWxsUHJvbXB0RXZlbnQ7aWYoIWV2ZW50KXJldHVybjsKICAgICAgaW5zdGFsbFByb21wdEV2ZW50PW51bGw7aW5zdGFsbEJ0bi5oaWRkZW49dHJ1ZTsKICAgICAgdHJ5e2F3YWl0IGV2ZW50LnByb21wdCgpO2F3YWl0IGV2ZW50LnVzZXJDaG9pY2U7fWNhdGNoKF8pe30KICAgICAgY2hlY2soKTsKICAgIH0pOwogICAgY2FyZC5hcHBlbmQoc3RhdHVzLGluc3RhbGxCdG4pOwogICAgcmVmcmVzaEluc3RhbGxQYW5lbCA9IGNoZWNrOwogICAgY2hlY2soKTtyZXR1cm4gY2FyZDsKICB9CgogIGFzeW5jIGZ1bmN0aW9uIGluc3BlY3RQdWJsaWNDYWNoZSgpIHsKICAgIGlmICghKCdjYWNoZXMnIGluIHdpbmRvdykpIHtjYWNoZWRBc3NldHNTdGF0dXM9J0FQSSBubyBkaXNwb25pYmxlJztyZXR1cm47fQogICAgdHJ5IHsKICAgICAgY29uc3QgcmVzPWF3YWl0IGNhY2hlcy5tYXRjaChuZXcgVVJMKCcuL2luZGV4Lmh0bWwnLGxvY2F0aW9uLmhyZWYpKTsKICAgICAgY2FjaGVkQXNzZXRzU3RhdHVzPXJlcz8naW5kZXguaHRtbCBlbiBjYWNow6knOidpbmRleC5odG1sIG5vIGRpc3BvbmlibGUgZW4gY2FjaMOpJzsKICAgIH0gY2F0Y2ggKF8pIHtjYWNoZWRBc3NldHNTdGF0dXM9J05vIHNlIHB1ZG8gY29uc3VsdGFyJzt9CiAgfQoKICBhc3luYyBmdW5jdGlvbiBpbnNwZWN0U2VydmljZVdvcmtlcigpIHsKICAgIGlmKCEoJ3NlcnZpY2VXb3JrZXInIGluIG5hdmlnYXRvcikpIHtzd1N0YXR1cz0nTm8gY29tcGF0aWJsZSc7cmV0dXJuO30KICAgIHRyeSB7CiAgICAgIGNvbnN0IHJlZ2lzdHJhdGlvbj1hd2FpdCBuYXZpZ2F0b3Iuc2VydmljZVdvcmtlci5nZXRSZWdpc3RyYXRpb24oJy4vJyk7CiAgICAgIHN3U3RhdHVzPXJlZ2lzdHJhdGlvbj8uYWN0aXZlPydSZWdpc3RyYWRvIHkgYWN0aXZvJzpyZWdpc3RyYXRpb24/Lmluc3RhbGxpbmc/J0luc3RhbMOhbmRvc2UnOnJlZ2lzdHJhdGlvbj8ud2FpdGluZz8nRXNwZXJhbmRvIGFjdGl2YWNpw7NuJzonU2luIHJlZ2lzdHJvIGFjdGl2byc7CiAgICAgIGF3YWl0IGluc3BlY3RQdWJsaWNDYWNoZSgpOwogICAgfSBjYXRjaCAoXykge3N3U3RhdHVzPSdFcnJvciBkZSBpbnNwZWNjacOzbic7fQogIH0KCiAgZnVuY3Rpb24gcm91dGVCdXR0b24ocm91dGUpIHsKICAgIGNvbnN0IGI9dCgnYnV0dG9uJyxudWxsLCdyb3V0ZS1idXR0b24nKTsKICAgIGIudHlwZT0nYnV0dG9uJzsKICAgIGNvbnN0IGNvcHk9dCgnc3BhbicsbnVsbCwncm91dGUtY29weScpOwogICAgY29weS5hcHBlbmQodCgnc3Ryb25nJyxyb3V0ZS5sYWJlbCksdCgnc21hbGwnLHJvdXRlLmRldGFpbCkpOwogICAgY29uc3QgbnVtYmVyPXQoJ3NwYW4nLHJvdXRlLnNob3J0LCdyb3V0ZS1udW1iZXInKTtudW1iZXIuc2V0QXR0cmlidXRlKCdhcmlhLWhpZGRlbicsJ3RydWUnKTsKICAgIGNvbnN0IGFycm93PXQoJ3NwYW4nLCfigLonLCdyb3V0ZS1jaGV2cm9uJyk7YXJyb3cuc2V0QXR0cmlidXRlKCdhcmlhLWhpZGRlbicsJ3RydWUnKTsKICAgIGIuYXBwZW5kKG51bWJlcixjb3B5LGFycm93KTsKICAgIGIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCgpPT5zaG93KHJvdXRlLmlkLHRydWUpKTsKICAgIHJldHVybiBiOwogIH0KICBmdW5jdGlvbiBhY3Rpb24oaGVhZGluZyxwYWdlKSB7CiAgICBjb25zdCBiPXQoJ2J1dHRvbicsaGVhZGluZywnYWN0aW9uJyk7Yi50eXBlPSdidXR0b24nOwogICAgYi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsKCk9PnNob3cocGFnZSx0cnVlKSk7cmV0dXJuIGI7CiAgfQogIGZ1bmN0aW9uIGRpc2FibGVkQWN0aW9uKGhlYWRpbmcpIHsKICAgIGNvbnN0IGI9dCgnYnV0dG9uJyxoZWFkaW5nLCdhY3Rpb24nKTtiLnR5cGU9J2J1dHRvbic7Yi5kaXNhYmxlZD10cnVlO3JldHVybiBiOwogIH0KICBsZXQgdW5tb3VudFFhPW51bGwscWFOYXZpZ2F0aW9uPTA7CiAgYWRkRXZlbnRMaXN0ZW5lcigicGFnZWhpZGUiLCgpPT57cWFOYXZpZ2F0aW9uKys7aWYodW5tb3VudFFhKXt2b2lkIHVubW91bnRRYSgpO3VubW91bnRRYT1udWxsO319KTsKICBmdW5jdGlvbiBzaG93KHBhZ2UsIHVwZGF0ZUhhc2ggPSBmYWxzZSwgbW92ZUZvY3VzID0gdXBkYXRlSGFzaCkgewogICAgcGFnZT1yZXNvbHZlUGFnZShwYWdlKTsKICAgIGNvbnN0IHJvdXRlPVJVVEEuZmluZChyPT5yLmlkPT09cGFnZSk7CiAgICBjb25zdCBsYWJlbHMgPSB7aW5pY2lvOidJbmljaW8nLGN1cnNvczonQ3Vyc29zJyxiaWJsaW90ZWNhOidCaWJsaW90ZWNhJyxjb211bmlkYWQ6J0NvbXVuaWRhZCcsbWFzOidNw6FzIG9wY2lvbmVzJyxhY2Nlc286J0FjY2VzbyBhIG1pIGN1ZW50YScscHJvZ3Jlc286J01pIHByb2dyZXNvJyxmYXZvcml0b3M6J0Zhdm9yaXRvcycscHJlbWl1bTonQ29udGVuaWRvIFByZW1pdW0nfTsKICAgIHRpdGxlLnRleHRDb250ZW50ID0gcm91dGU/LmxhYmVsIHx8IGxhYmVsc1twYWdlXSB8fCBQVUJMSUNfUEFHRVMuZmluZChyPT5yWzBdPT09cGFnZSk/LlsxXTsKICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJy5oZXJvJykuaGlkZGVuID0gcGFnZSAhPT0gJ2luaWNpbyc7CiAgICByZWZyZXNoSW5zdGFsbFBhbmVsPW51bGw7CiAgICBxYU5hdmlnYXRpb24rKztpZih1bm1vdW50UWEpe3ZvaWQgdW5tb3VudFFhKCk7dW5tb3VudFFhPW51bGw7fQogICAgdmlldy5yZXBsYWNlQ2hpbGRyZW4oKTsKICAgIG5hdi5mb3JFYWNoKGJ1dHRvbiA9PiB7CiAgICAgIGlmIChidXR0b24uZGF0YXNldC5wYWdlID09PSBwYXJlbnRQYWdlKHBhZ2UpKSBidXR0b24uc2V0QXR0cmlidXRlKCdhcmlhLWN1cnJlbnQnLCdwYWdlJyk7CiAgICAgIGVsc2UgYnV0dG9uLnJlbW92ZUF0dHJpYnV0ZSgnYXJpYS1jdXJyZW50Jyk7CiAgICB9KTsKICAgIGlmIChwYWdlID09PSAnaW5pY2lvJykgewogICAgICBjb25zdCBncm91cCA9IHQoJ2RpdicsbnVsbCwndGlsZXMnKTsKICAgICAgZ3JvdXAuYXBwZW5kKHRpbGUoJ/CfjpMnLCdDdXJzb3MnLCdSdXRhIGRlIG5pdmVsZXMgeSBsZWNjaW9uZXMnLCdjdXJzb3MnKSx0aWxlKCfwn5OWJywnQmlibGlvdGVjYScsJ0Vib29rcyB5IHJlY3Vyc29zJywnYmlibGlvdGVjYScpLHRpbGUoJ/CfkqwnLCdDb211bmlkYWQnLCdDbHViIGRlIGxvcyBNaWwnLCdjb211bmlkYWQnKSx0aWxlKCfwn5GkJywnTWkgZXNwYWNpbycsJ1BlcmZpbCB5IHByb2dyZXNvJywnbWFzJykpOwogICAgICB2aWV3LmFwcGVuZChncm91cCk7CiAgICAgIGNvbnN0IGFjY2Vzcz1wYW5lbCgn8J+UkCcsJ1R1IGN1ZW50YSBkZWwgQ2x1YicsJ0VsIGFjY2VzbyBjb24gY29ycmVvIHkgY29udHJhc2XDsWEgZXN0YXLDoSBkaXNwb25pYmxlIGRlc3B1w6lzIGRlIHZhbGlkYXIgbGEgaW50ZWdyYWNpw7NuIHNlZ3VyYS4nLCdBY2Nlc28gYcO6biBubyBoYWJpbGl0YWRvJyk7CiAgICAgIGFjY2Vzcy5hcHBlbmQoYWN0aW9uKCdDb25zdWx0YXIgYWNjZXNvJywnYWNjZXNvJykpOwogICAgICB2aWV3LmFwcGVuZChhY2Nlc3MpOwogICAgICBjb25zdCB0b29scz10KCdkaXYnLG51bGwsJ2FjdGlvbi1yb3cnKTsKICAgICAgdG9vbHMuYXBwZW5kKGFjdGlvbignQnVzY2FyIGVuIGxhIGFwcCcsJ2J1c2NhcicpLGFjdGlvbignTm92ZWRhZGVzJywnbm92ZWRhZGVzJyksYWN0aW9uKCdDYWxlbmRhcmlvJywnY2FsZW5kYXJpbycpKTsKICAgICAgdmlldy5hcHBlbmQodG9vbHMpOwogICAgICBpZihyZWFkUHJlZigndXVjLWRlbW8tbm90aWNlcycpPT09J29uJykgdmlldy5hcHBlbmQocGFuZWwoJ+KEue+4jycsJ0F2aXNvIGRlIGxhIGFwcCcsJ0VsIGFjY2VzbyBhbCBDbHViIGVzdMOhIGRlc2hhYmlsaXRhZG8gZW4gZXN0YSB2ZXJzacOzbi4nLCdBdmlzbyBsb2NhbCcpKTsKICAgICAgY29uc3QgcmVjPXBhbmVsKCfihpInLCdFeHBsb3JhIGxhIHJ1dGEgZWR1Y2F0aXZhJywnU3VnZXJlbmNpYSBnZW5lcmFsLCBzaW4gdXRpbGl6YXIgZGF0b3MgcGVyc29uYWxlcy4nLCdSZWNvbWVuZGFjacOzbiBwb3IgbmF2ZWdhY2nDs24nKTsKICAgICAgcmVjLmFwcGVuZChhY3Rpb24oJ1ZlciBjdXJzb3MnLHB1YmxpY1JlY29tbWVuZGF0aW9uKCdpbmljaW8nKSkpO3ZpZXcuYXBwZW5kKHJlYyk7CgogICAgfQogICAgaWYgKHBhZ2UgPT09ICdjdXJzb3MnKSB7CiAgICAgIGNvbnN0IHN1bW1hcnk9cGFuZWwoJ/CfjpMnLCdSdXRhIGRlIGFwcmVuZGl6YWplJywnRXN0YSB2aXN0YSBtdWVzdHJhIMO6bmljYW1lbnRlIGxhcyByZWdsYXMgYWNhZMOpbWljYXMgYXByb2JhZGFzLiBFbCBjYXTDoWxvZ28gcmVhbCB0b2RhdsOtYSBubyBlc3TDoSBjb25lY3RhZG8uJywnU2luIGxpc3RhZG8gZGUgY3Vyc29zIHZlcmlmaWNhZG8nKTsKICAgICAgY29uc3QgbGlzdD10KCd1bCcsbnVsbCwncm91dGUtbGlzdCcpOwogICAgICBsaXN0LnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsJ0VzdHJ1Y3R1cmEgcG9yIG5pdmVsZXMnKTsKICAgICAgZm9yIChjb25zdCBpdGVtIG9mIFJVVEEpIHtjb25zdCBsaT10KCdsaScpO2xpLmFwcGVuZChyb3V0ZUJ1dHRvbihpdGVtKSk7bGlzdC5hcHBlbmQobGkpO30KICAgICAgdmlldy5hcHBlbmQoc3VtbWFyeSxsaXN0LGFjdGlvbignRXhwbG9yYXIgYmlibGlvdGVjYScscHVibGljUmVjb21tZW5kYXRpb24oJ2N1cnNvcycpKSk7CiAgICB9CiAgICBpZiAocm91dGUpIHsKICAgICAgY29uc3QgY2FyZD1wYW5lbCgn8J+TmCcscm91dGUuZGV0YWlsLCdFbCBzZXJ2aWRvciBkZWwgQ2x1YiBkZWJlcsOhIHByb3BvcmNpb25hciBlbCBjdXJzbywgc3VzIGxlY2Npb25lcywgcmVjdXJzb3MgeSBwZXJtaXNvcy4gTm8gc2UgbXVlc3RyYW4gdMOtdHVsb3MgbyBtYXRlcmlhbGVzIHNpbiB2YWxpZGFyLicsJ0NhdMOhbG9nbyBubyBkaXNwb25pYmxlJyk7CiAgICAgIGlmIChyb3V0ZS5pZD09PSduaXZlbC0wJykgY2FyZC5hcHBlbmQoZGlzYWJsZWRBY3Rpb24oJ0V4YW1lbiBmaW5hbCBubyBkaXNwb25pYmxlJykpOwogICAgICBlbHNlIGlmIChyb3V0ZS5pZCE9PSduaXZlbC00LW1hcycpIGNhcmQuYXBwZW5kKGRpc2FibGVkQWN0aW9uKCdFdmFsdWFjaW9uZXMgbm8gZGlzcG9uaWJsZXMnKSk7CiAgICAgIGNvbnN0IGNvbnRyb2xzPXQoJ2RpdicsbnVsbCwnYWN0aW9uLXJvdycpO2NvbnRyb2xzLmFwcGVuZChhY3Rpb24oJ1ZvbHZlciBhIGN1cnNvcycsJ2N1cnNvcycpLGFjdGlvbignQ29uc3VsdGFyIGFjY2VzbycsJ2FjY2VzbycpKTsKICAgICAgdmlldy5hcHBlbmQoY2FyZCxjb250cm9scyk7CiAgICB9CiAgICBpZiAocGFnZSA9PT0gJ2JpYmxpb3RlY2EnKSB7CiAgICAgIGNvbnN0IGNhcmQ9cGFuZWwoJ/Cfk5onLCdCaWJsaW90ZWNhJywnVG9kYXbDrWEgbm8gc2UgZGlzcG9uZSBkZSB1biBsaXN0YWRvIHDDumJsaWNvIGF1dG9yaXphZG8uIExvcyBlYm9va3MgZGVsIENsdWIgc2UgY29uc3VsdGFyw6FuIMO6bmljYW1lbnRlIHRyYXMgdmFsaWRhciBsYSBtZW1icmVzw61hLicsJ1NpbiBlYm9va3MgZGlzcG9uaWJsZXMnKTsKICAgICAgY2FyZC5hcHBlbmQoYWN0aW9uKCdDb25zdWx0YXIgYWNjZXNvJywnYWNjZXNvJykpO3ZpZXcuYXBwZW5kKGNhcmQpOwogICAgfQogICAgaWYgKHBhZ2U9PT0nYWNjZXNvJykgewogICAgICBjb25zdCBjYXJkPXBhbmVsKCfwn5SQJywnSW5pY2lvIGRlIHNlc2nDs24nLCdTZSB1dGlsaXphcsOhIGVsIGNvcnJlbyB5IGNvbnRyYXNlw7FhIGRlbCBDbHViLiBObyBpbnRyb2R1emNhcyBjcmVkZW5jaWFsZXMgZW4gZXN0YSB2ZXJzacOzbjogbGEgY29uZXhpw7NuIGRlIG1lbWJyZXPDrWFzIHNpZ3VlIGJsb3F1ZWFkYS4nLCdTaW4gYXV0ZW50aWNhY2nDs24gYWN0aXZhJyk7CiAgICAgIGNvbnN0IGFjdGlvbnM9dCgnZGl2JyxudWxsLCdhY3Rpb24tcm93Jyk7YWN0aW9ucy5hcHBlbmQoZGlzYWJsZWRBY3Rpb24oJ0luaWNpYXIgc2VzacOzbicpLGRpc2FibGVkQWN0aW9uKCdSZWN1cGVyYXIgY29udHJhc2XDsWEnKSk7CiAgICAgIGNhcmQuYXBwZW5kKGFjdGlvbnMpO3ZpZXcuYXBwZW5kKGNhcmQpOwogICAgfQogICAgaWYgKHBhZ2U9PT0ncHJvZ3Jlc28nKSB7CiAgICAgIGNvbnN0IGNhcmQ9cGFuZWwoJ/Cfk4gnLCdBdmFuY2UgeSByZXN1bHRhZG9zJywnRWwgcHJvZ3Jlc28sIGludGVudG9zIHkgY2FsaWZpY2FjaW9uZXMgcHJvdmllbmVuIGRlbCBzZXJ2aWRvciBkZWwgQ2x1Yi4gTm8gaGF5IGRhdG9zIHNpbmNyb25pemFkb3Mgbmkgc2UgY2FsY3VsYXLDoW4gbm90YXMgZW4gZXN0ZSBkaXNwb3NpdGl2by4nLCdJbmZvcm1hY2nDs24gbm8gZGlzcG9uaWJsZScpOwogICAgICBjYXJkLmFwcGVuZChhY3Rpb24oJ1ZlciBjdXJzb3MnLCdjdXJzb3MnKSk7dmlldy5hcHBlbmQoY2FyZCk7CiAgICB9CiAgICBpZiAocGFnZT09PSdmYXZvcml0b3MnKSB7CiAgICAgIGNvbnN0IGNhcmQ9cGFuZWwoJ+KYhicsJ01pcyBmYXZvcml0b3MnLCdDYW5kaWRhdG8gYWlzbGFkby4gTm8gY29udGllbmUgcmVjdXJzb3MgZGUgbWllbWJyb3MgcmVhbGVzLicsJ1FBIEZJQ1RJQ0lPJyk7CiAgICAgIGNhcmQuYXBwZW5kKGFjdGlvbignVmVyIGN1cnNvcycsJ2N1cnNvcycpKTt2aWV3LmFwcGVuZChjYXJkKTsKICAgICAgY29uc3QgaG9sZGVyPXQoJ2RpdicsbnVsbCwncGFuZWwnKTt2aWV3LmFwcGVuZChob2xkZXIpOwogICAgICBjb25zdCB2aXNpdD1xYU5hdmlnYXRpb247CiAgICAgIGlmKCFuYXZpZ2F0b3Iub25MaW5lKXtob2xkZXIudGV4dENvbnRlbnQ9J1NpbiBpbnRlcm5ldDogc2luY3Jvbml6YWNpw7NuIFFBIG5vIGRpc3BvbmlibGUuJzt9CiAgICAgIGVsc2UgaW1wb3J0KCcuL3FhLWZhdm9yaXRlLXBhbmVsLm1qcycpLnRoZW4oKHttb3VudFFhRmF2b3JpdGV9KT0+ewogICAgICAgIGlmKHZpc2l0PT09cWFOYXZpZ2F0aW9uJiZob2xkZXIuaXNDb25uZWN0ZWQpdW5tb3VudFFhPW1vdW50UWFGYXZvcml0ZShob2xkZXIse2VuYWJsZWQ6bG9jYXRpb24ub3JpZ2luPT09J2h0dHBzOi8vdXVjLXN5bmMtcWEuc3VsYmFyYW5yNDEud29ya2Vycy5kZXYnfSk7CiAgICAgIH0pLmNhdGNoKCgpPT57aWYodmlzaXQ9PT1xYU5hdmlnYXRpb24mJmhvbGRlci5pc0Nvbm5lY3RlZClob2xkZXIudGV4dENvbnRlbnQ9J0NvbXBvbmVudGUgUUEgbm8gZGlzcG9uaWJsZS4nO30pOwogICAgfQogICAgaWYgKHBhZ2U9PT0ncHJlbWl1bScpIHsKICAgICAgY29uc3QgY2FyZD1wYW5lbCgn8J+UkicsJ0NvbnRlbmlkbyBQcmVtaXVtJywnTGEgZGlzcG9uaWJpbGlkYWQgZGUgcmVjdXJzb3MgZGVwZW5kZSBkZSBsYSBtZW1icmVzw61hIHZhbGlkYWRhIHBvciBlbCBzZXJ2aWRvci4gRXN0YSB2aXN0YSBubyBwZXJtaXRlIGNvbm9jZXIgbmkgbW9kaWZpY2FyIHR1IHJvbC4nLCdBY2Nlc28gcHJvdGVnaWRvJyk7CiAgICAgIGNhcmQuYXBwZW5kKGFjdGlvbignQ29uc3VsdGFyIGFjY2VzbycsJ2FjY2VzbycpKTt2aWV3LmFwcGVuZChjYXJkKTsKICAgIH0KICAgIGlmIChwYWdlID09PSAnY29tdW5pZGFkJykgewogICAgICBjb25zdCB3YWxsPXBhbmVsKCfwn5KsJywnTXVybyBkZWwgQ2x1YiBkZSBsb3MgTWlsJywnTm8gaGF5IGNvbmV4acOzbiBhdXRvcml6YWRhIGFsIG11cm8uIE5vIHNlIG11ZXN0cmFuIHB1YmxpY2FjaW9uZXMsIGF1dG9yZXMgbmkgY29tZW50YXJpb3MuJywnQ29uZXhpw7NuIHBlbmRpZW50ZScpOwogICAgICBjb25zdCBjb250cm9scz10KCdkaXYnLG51bGwsJ2FjdGlvbi1yb3cnKTsKICAgICAgY29udHJvbHMuYXBwZW5kKGRpc2FibGVkQWN0aW9uKCdQdWJsaWNhcicpLGRpc2FibGVkQWN0aW9uKCdDb21lbnRhcicpLGRpc2FibGVkQWN0aW9uKCdNZSBndXN0YScpLGFjdGlvbignQ29uc3VsdGFyIGFjY2VzbycsJ2FjY2VzbycpKTsKICAgICAgd2FsbC5hcHBlbmQoY29udHJvbHMpOwogICAgICBjb25zdCBydWxlcz1wYW5lbCgn8J+UkCcsJ1JlZ2xhcyBkZSBwYXJ0aWNpcGFjacOzbicsJ1B1YmxpY2FjacOzbiBkZSBtaWVtYnJvcyBkZXNkZSBuaXZlbCA1OyBjb21lbnRhcmlvcyB5IGxpa2VzIGRlc2RlIG5pdmVsIDAsIHN1amV0b3MgYSBhdXRvcml6YWNpw7NuIGRlbCBDbHViLiBSZWN1cnNvcyB5IGhlcnJhbWllbnRhcyB5IEFjdHVhbGlkYWQgc29uIHNlY2Npb25lcyBleGNsdXNpdmFzIGRlIGFkbWluaXN0cmFjacOzbi4nLCdQZXJtaXNvcyBkZXRlcm1pbmFkb3MgcG9yIGVsIHNlcnZpZG9yJyk7CiAgICAgIGNvbnN0IHBvaW50cz1wYW5lbCgn4piGJywnUHVudG9zJywnQ2FkYSBsaWtlIHbDoWxpZG8gYXBvcnRhIHVuIHB1bnRvIGFsIGF1dG9yLCBjb24gbMOtbWl0ZSBtZW5zdWFsIGRlIHVuIHB1bnRvIHBvciBwYXIgZW1pc29yLXJlY2VwdG9yLiBDb21lbnRhciBzaW4gbGlrZSBubyBvdG9yZ2EgcHVudG9zLiBFbCBkaXNwb3NpdGl2byBubyBjYWxjdWxhIG5pIGNvbmNlZGUgcHVudG9zLicsJ1NpbiBkYXRvcyBzaW5jcm9uaXphZG9zJyk7CiAgICAgIHZpZXcuYXBwZW5kKHdhbGwscnVsZXMscG9pbnRzLGFjdGlvbignRm9yb3MgcG9yIGN1cnNvJywnZm9yb3MnKSxhY3Rpb24oJ0NsYXNpZmljYWNpw7NuIHkgbG9ncm9zJywnY2xhc2lmaWNhY2lvbicpLGFjdGlvbignQ29uc3VsdGFyIGF5dWRhJyxwdWJsaWNSZWNvbW1lbmRhdGlvbignY29tdW5pZGFkJykpKTsKICAgIH0KICAgIGlmKHBhZ2U9PT0nZm9yb3MnKXsKICAgICAgY29uc3QgY2FyZD1wYW5lbCgn8J+SrCcsJ0Zvcm9zIHBvciBjdXJzbycsJ0xvcyBmb3JvcyBzZSB2aW5jdWxhcsOhbiBhIGxvcyBjdXJzb3MgcmVhbGVzIHkgc3VzIHBlcm1pc29zLiBObyBzZSBoYW4gY3JlYWRvIGhpbG9zIG5pIGlkZW50aWZpY2Fkb3JlcyBmaWN0aWNpb3MuJywnU2luIGN1cnNvcyBjb25lY3RhZG9zJyk7CiAgICAgIGNhcmQuYXBwZW5kKGRpc2FibGVkQWN0aW9uKCdDcmVhciBwdWJsaWNhY2nDs24nKSxkaXNhYmxlZEFjdGlvbignUmVzcG9uZGVyJyksYWN0aW9uKCdWZXIgcnV0YSBkZSBjdXJzb3MnLCdjdXJzb3MnKSk7dmlldy5hcHBlbmQoY2FyZCk7CiAgICB9CiAgICBpZihwYWdlPT09J2NsYXNpZmljYWNpb24nKXsKICAgICAgdmlldy5hcHBlbmQocGFuZWwoJ/Cfj4YnLCdOaXZlbGVzLCBsb2dyb3MgeSBjbGFzaWZpY2FjacOzbicsJ0VsIG5pdmVsLCBsb3MgcHVudG9zIHkgbG9zIGxvZ3JvcyBzZSByZWNpYmVuIGRlbCBDbHViLiBObyBoYXkgY2xhc2lmaWNhY2nDs24gbmkgZXN0YWTDrXN0aWNhcyBkaXNwb25pYmxlczsgbm8gc2UgY2FsY3VsYW4gZW4gZWwgdGVsw6lmb25vLicsJ1NpbiBkYXRvcyBzaW5jcm9uaXphZG9zJyksYWN0aW9uKCdWb2x2ZXIgYSBjb211bmlkYWQnLCdjb211bmlkYWQnKSk7CiAgICB9CiAgICBpZihwYWdlPT09J3BlcmZpbCcpewogICAgICB2aWV3LmFwcGVuZChwYW5lbCgn8J+RpCcsJ01pIHBlcmZpbCBlZHVjYXRpdm8nLCdUdSBjdWVudGEsIG1lbWJyZXPDrWEsIHJ1dGEsIGF2YW5jZSwgbG9ncm9zIHkgZmF2b3JpdG9zIHNvbG8gZXN0YXLDoW4gZGlzcG9uaWJsZXMgZGVzcHXDqXMgZGUgdmFsaWRhciBlbCBhY2Nlc28uJywnU2luIHBlcmZpbCBkaXNwb25pYmxlJyksYWN0aW9uKCdDb25zdWx0YXIgYWNjZXNvJywnYWNjZXNvJyksYWN0aW9uKCdNaSBwcm9ncmVzbycsJ3Byb2dyZXNvJyksYWN0aW9uKCdGYXZvcml0b3MnLCdmYXZvcml0b3MnKSk7CiAgICB9CiAgICBpZihwYWdlPT09J2J1c2Nhcicpdmlldy5hcHBlbmQoc2VhcmNoUGFuZWwoKSk7CiAgICBpZihwYWdlPT09J25vdmVkYWRlcycpdmlldy5hcHBlbmQocGFuZWwoJ+KEue+4jycsJ0VzdGFkbyBkZSBsYSBhcHAnLCdMYSBpbnRlZ3JhY2nDs24gZGVsIENsdWIgYcO6biBubyBlc3TDoSBoYWJpbGl0YWRhLiBMYXMgbm92ZWRhZGVzIHJlYWxlcyBzZSBjb25zdWx0YXLDoW4gY3VhbmRvIGV4aXN0YSB1bmEgZnVlbnRlIGF1dG9yaXphZGEuJywnU2luIG5vdmVkYWRlcyBkZWwgQ2x1YiBkaXNwb25pYmxlcycpKTsKICAgIGlmKHBhZ2U9PT0nY2FsZW5kYXJpbycpdmlldy5hcHBlbmQoY2FsZW5kYXJQYW5lbCgpKTsKICAgIGlmKHBhZ2U9PT0nYWp1c3Rlcycpdmlldy5hcHBlbmQoc2V0dGluZ3NQYW5lbCgpKTsKICAgIGlmKHBhZ2U9PT0nYXl1ZGEnKXsKICAgICAgY29uc3QgY2FyZD1wYW5lbCgn4p2UJywnQ2VudHJvIGRlIGF5dWRhJywnRXhwbG9yYSBlbCBjb250ZW5pZG8gcMO6YmxpY28sIGNhbWJpYSB0dXMgcHJlZmVyZW5jaWFzIG8gaW5zdGFsYSBsYSB2aXN0YSBkZSBwcnVlYmEuIE5vIGludHJvZHV6Y2FzIGNyZWRlbmNpYWxlcy4nLCdBeXVkYSBww7pibGljYScpOwogICAgICBjYXJkLmFwcGVuZChhY3Rpb24oJ0NvbnN1bHRhciBhY2Nlc28nLCdhY2Nlc28nKSxhY3Rpb24oJ1ByZWZlcmVuY2lhcycsJ2FqdXN0ZXMnKSk7dmlldy5hcHBlbmQoY2FyZCxpbnN0YWxsUGFuZWwoKSk7CiAgICAgIGNvbnN0IGZlZWRiYWNrPXBhbmVsKCfwn5KsJywnU3VnZXJlbmNpYXMgeSB2YWxvcmFjacOzbicsJ0VsIGVudsOtbyBlc3RhcsOhIGRpc3BvbmlibGUgY3VhbmRvIGV4aXN0YSB1biBjYW5hbCBhdXRvcml6YWRvLiBObyBzZSBndWFyZGFuIG1lbnNhamVzIG8gdmFsb3JhY2lvbmVzIGRlIHBydWViYS4nLCdFbnbDrW8gbm8gaGFiaWxpdGFkbycpOwogICAgICBmZWVkYmFjay5hcHBlbmQoZGlzYWJsZWRBY3Rpb24oJ0VudmlhciBzdWdlcmVuY2lhJyksZGlzYWJsZWRBY3Rpb24oJ1ZhbG9yYXInKSk7dmlldy5hcHBlbmQoZmVlZGJhY2spOwogICAgfQogICAgaWYocGFnZT09PSdwcml2YWNpZGFkJyl7CiAgICAgIHZpZXcuYXBwZW5kKHBhbmVsKCfwn5uh77iPJywnUHJpdmFjaWRhZCcsJ0xhIGNhY2jDqSBzb2xvIGNvbnRpZW5lIGFyY2hpdm9zIHDDumJsaWNvcyBkZSBsYSBpbnRlcmZhei4gTm8gYWxtYWNlbmEgY3JlZGVuY2lhbGVzLCBwdWJsaWNhY2lvbmVzLCBwdW50b3MsIHBlcmZpbCwgcmVzdWx0YWRvcyBuaSBjb250ZW5pZG8gUHJlbWl1bS4gTGFzIHByZWZlcmVuY2lhcyBsb2NhbGVzIHNvbG8gZ3VhcmRhbiBvcGNpb25lcyBkZSBpbnRlcmZhei4nLCdTaW4gYWNjZXNvIHByaXZhZG8nKSxhY3Rpb24oJ0dlc3Rpb25hciBwcmVmZXJlbmNpYXMnLCdhanVzdGVzJykpOwogICAgfQogICAgaWYgKHBhZ2UgPT09ICdtYXMnKSB7CiAgICAgIGNvbnN0IGdyb3VwPXQoJ2RpdicsbnVsbCwndGlsZXMnKTsKICAgICAgZ3JvdXAuYXBwZW5kKHRpbGUoJ/CfkaQnLCdQZXJmaWwgZWR1Y2F0aXZvJywnQ3VlbnRhIHkgcHJvZ3Jlc28nLCdwZXJmaWwnKSx0aWxlKCfwn5OIJywnTWkgcHJvZ3Jlc28nLCdSZXN1bHRhZG9zIHkgYXZhbmNlJywncHJvZ3Jlc28nKSx0aWxlKCfimIYnLCdGYXZvcml0b3MnLCdSZWN1cnNvcyBndWFyZGFkb3MnLCdmYXZvcml0b3MnKSx0aWxlKCfwn5SSJywnUHJlbWl1bScsJ0NvbnRlbmlkbyBkZSBtZW1icmVzw61hJywncHJlbWl1bScpKTsKICAgICAgdmlldy5hcHBlbmQoZ3JvdXApOwogICAgICBjb25zdCBzZXR0aW5ncz1wYW5lbCgn4pqZ77iPJywnUHJlZmVyZW5jaWFzJywnVGVtYSwgdGFtYcOxbyBkZSB0ZXh0byB5IGF2aXNvcyBsb2NhbGVzLicsJ1ByZWZlcmVuY2lhcyBubyBzZW5zaWJsZXMnKTsKICAgICAgc2V0dGluZ3MuYXBwZW5kKGFjdGlvbignQWJyaXIgYWp1c3RlcycsJ2FqdXN0ZXMnKSk7dmlldy5hcHBlbmQoc2V0dGluZ3MpOwogICAgICBjb25zdCBleHRyYXM9dCgnZGl2JyxudWxsLCdhY3Rpb24tcm93Jyk7ZXh0cmFzLmFwcGVuZChhY3Rpb24oJ0F5dWRhJywnYXl1ZGEnKSxhY3Rpb24oJ1ByaXZhY2lkYWQnLCdwcml2YWNpZGFkJykpO3ZpZXcuYXBwZW5kKGV4dHJhcyxzaGFyZVBhbmVsKCkpOwogICAgICB2aWV3LmFwcGVuZChwYW5lbCgn8J+boe+4jycsJ1ByaXZhY2lkYWQgeSBhY2Nlc28nLCdMYSBkZW1vIG5vIHJlY29nZSBjb250cmFzZcOxYXMsIG5vbWJyZXMsIGNvcnJlb3MgbmkgZGF0b3MgZGUgYXByZW5kaXphamUuIEN1YW5kbyBzZSBjb25lY3RlIGVsIHNlcnZpZG9yLCBsYXMgYXV0b3JpemFjaW9uZXMgZGViZXLDoW4gYXBsaWNhcnNlIGFsbMOtLicsJ1NvbG8gcmVjdXJzb3MgcMO6YmxpY29zJykpOwogICAgICB2aWV3LmFwcGVuZChpbnN0YWxsUGFuZWwoKSk7CiAgICAgIHZpZXcuYXBwZW5kKGRldmljZURpYWdub3N0aWNzKCkpOwogICAgfQogICAgdmlldy5hcHBlbmQodCgncCcsJ01vZG8gZGUgcHJ1ZWJhOiBsYSBpbnN0YWxhY2nDs24gUFdBIG5vIGltcGxpY2EgcXVlIGVsIGFjY2VzbyBhbCBDbHViIGVzdMOpIGNvbmVjdGFkby4nLCdmb290ZXItbm90ZScpKTsKICAgIGlmICh1cGRhdGVIYXNoICYmIGxvY2F0aW9uLmhhc2ghPT1gIyR7cGFnZX1gKSBoaXN0b3J5LnB1c2hTdGF0ZSh7cGFnZX0sJycsYCMke3BhZ2V9YCk7CiAgICBpZiAobW92ZUZvY3VzKSB7dGl0bGUuZm9jdXMoe3ByZXZlbnRTY3JvbGw6dHJ1ZX0pO3dpbmRvdy5zY3JvbGxUbygwLDApO30KICB9CiAgZnVuY3Rpb24gc3luY09ubGluZSgpIHsKICAgIHN0YXRlVGV4dC50ZXh0Q29udGVudCA9IG5hdmlnYXRvci5vbkxpbmUgPyAnTW9kbyBkZW1vc3RyYWNpw7NuOiBzaW4gY29uZXhpw7NuIGEgZGF0b3MgZGUgbWllbWJyb3MnIDogJ1NpbiBpbnRlcm5ldDogc29sbyBpbnRlcmZheiBww7pibGljYSBkaXNwb25pYmxlJzsKICB9CiAgZnVuY3Rpb24gcmVhZFByZWYoa2V5KXt0cnl7cmV0dXJuIGxvY2FsU3RvcmFnZS5nZXRJdGVtKGtleSk7fWNhdGNoKF8pe3JldHVybiBudWxsO319CiAgZnVuY3Rpb24gd3JpdGVQcmVmKGtleSx2YWx1ZSl7dHJ5e2xvY2FsU3RvcmFnZS5zZXRJdGVtKGtleSx2YWx1ZSk7fWNhdGNoKF8pe319CiAgY29uc3QgbWVkaWE9bWF0Y2hNZWRpYSgnKHByZWZlcnMtY29sb3Itc2NoZW1lOiBkYXJrKScpOwogIGxldCB0aGVtZVByZWZlcmVuY2U9dmFsaWRUaGVtZShyZWFkUHJlZigndXVjLWRlbW8tdGhlbWUnKSk7CiAgZnVuY3Rpb24gYXBwbHlUaGVtZSh0aGVtZSkgewogICAgdGhlbWVQcmVmZXJlbmNlPXZhbGlkVGhlbWUodGhlbWUpOwogICAgY29uc3QgYXBwbGllZD10aGVtZVByZWZlcmVuY2U9PT0nYXV0byc/KG1lZGlhLm1hdGNoZXM/J2RhcmsnOidsaWdodCcpOnRoZW1lUHJlZmVyZW5jZTsKICAgIGRvY3VtZW50LmRvY3VtZW50RWxlbWVudC5kYXRhc2V0LnRoZW1lID0gYXBwbGllZDsKICAgIHRoZW1lQnV0dG9uLnRleHRDb250ZW50ID0gYXBwbGllZCA9PT0gJ2xpZ2h0JyA/ICfimL4nIDogJ+KYgCc7CiAgICB0aGVtZUJ1dHRvbi5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLGFwcGxpZWQgPT09ICdsaWdodCc/J0FjdGl2YXIgbW9kbyBvc2N1cm8nOidBY3RpdmFyIG1vZG8gY2xhcm8nKTsKICB9CiAgZnVuY3Rpb24gc2V0VGhlbWUodGhlbWUpe2FwcGx5VGhlbWUodGhlbWUpO3dyaXRlUHJlZigndXVjLWRlbW8tdGhlbWUnLHRoZW1lUHJlZmVyZW5jZSk7fQogIHRoZW1lQnV0dG9uLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywoKT0+c2V0VGhlbWUoZG9jdW1lbnQuZG9jdW1lbnRFbGVtZW50LmRhdGFzZXQudGhlbWU9PT0nbGlnaHQnPydkYXJrJzonbGlnaHQnKSk7CiAgbWVkaWEuYWRkRXZlbnRMaXN0ZW5lcj8uKCdjaGFuZ2UnLCgpPT57aWYodGhlbWVQcmVmZXJlbmNlPT09J2F1dG8nKWFwcGx5VGhlbWUoJ2F1dG8nKTt9KTsKICBmdW5jdGlvbiBzZXR0aW5nc1BhbmVsKCl7CiAgICBjb25zdCBjYXJkPXBhbmVsKCfimpnvuI8nLCdBanVzdGVzJywnUHJlZmVyZW5jaWFzIGRlbCBkaXNwb3NpdGl2bywgc2luIHNpbmNyb25pemFjacOzbiBuaSBpbmZvcm1hY2nDs24gc2Vuc2libGUuJywnU29sbyBjb25maWd1cmFjacOzbiBsb2NhbCcpOwogICAgY29uc3QgdGhlbWVSb3c9dCgnZGl2JyxudWxsLCdhY3Rpb24tcm93Jyk7CiAgICBmb3IoY29uc3QgW3ZhbCxsYWJlbF0gb2YgW1snbGlnaHQnLCdDbGFybyddLFsnZGFyaycsJ09zY3VybyddLFsnYXV0bycsJ0F1dG9tw6F0aWNvJ11dKXsKICAgICAgY29uc3QgYj10KCdidXR0b24nLGxhYmVsLCdhY3Rpb24gYWN0aW9uLXNlY29uZGFyeScpO2IudHlwZT0nYnV0dG9uJztiLnNldEF0dHJpYnV0ZSgnYXJpYS1wcmVzc2VkJyxTdHJpbmcodGhlbWVQcmVmZXJlbmNlPT09dmFsKSk7CiAgICAgIGIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCgpPT57c2V0VGhlbWUodmFsKTtzaG93KCdhanVzdGVzJyxmYWxzZSx0cnVlKTt9KTt0aGVtZVJvdy5hcHBlbmQoYik7CiAgICB9CiAgICBjb25zdCBzaXplPXQoJ2J1dHRvbicsJ1RleHRvIGFtcGxpYWRvJywnYWN0aW9uIGFjdGlvbi1zZWNvbmRhcnknKTtzaXplLnR5cGU9J2J1dHRvbic7c2l6ZS5zZXRBdHRyaWJ1dGUoJ2FyaWEtcHJlc3NlZCcsU3RyaW5nKGRvY3VtZW50LmRvY3VtZW50RWxlbWVudC5kYXRhc2V0LnRleHRTaXplPT09J2xhcmdlJykpOwogICAgc2l6ZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsKCk9Pntjb25zdCB2YWx1ZT1kb2N1bWVudC5kb2N1bWVudEVsZW1lbnQuZGF0YXNldC50ZXh0U2l6ZT09PSdsYXJnZSc/J25vcm1hbCc6J2xhcmdlJztkb2N1bWVudC5kb2N1bWVudEVsZW1lbnQuZGF0YXNldC50ZXh0U2l6ZT12YWx1ZTt3cml0ZVByZWYoJ3V1Yy1kZW1vLXRleHQtc2l6ZScsdmFsdWUpO3Nob3coJ2FqdXN0ZXMnLGZhbHNlLHRydWUpO30pOwogICAgY29uc3Qgbm90aWNlcz10KCdidXR0b24nLCdBdmlzb3MgaW5mb3JtYXRpdm9zIGVuIEluaWNpbycsJ2FjdGlvbiBhY3Rpb24tc2Vjb25kYXJ5Jyk7bm90aWNlcy50eXBlPSdidXR0b24nO25vdGljZXMuc2V0QXR0cmlidXRlKCdhcmlhLXByZXNzZWQnLFN0cmluZyhyZWFkUHJlZigndXVjLWRlbW8tbm90aWNlcycpPT09J29uJykpOwogICAgbm90aWNlcy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsKCk9Pnt3cml0ZVByZWYoJ3V1Yy1kZW1vLW5vdGljZXMnLHJlYWRQcmVmKCd1dWMtZGVtby1ub3RpY2VzJyk9PT0nb24nPydvZmYnOidvbicpO3Nob3coJ2FqdXN0ZXMnLGZhbHNlLHRydWUpO30pOwogICAgY2FyZC5hcHBlbmQodGhlbWVSb3csc2l6ZSxub3RpY2VzLHQoJ3AnLCdObyBzZSBlbnbDrWFuIG5vdGlmaWNhY2lvbmVzIHB1c2ggbmkgYXZpc29zIGVuIHNlZ3VuZG8gcGxhbm8uIEVsIGVzdGFkbyBkZSBjb25leGnDs24gcGVybWFuZWNlIHZpc2libGUgZW4gSW5pY2lvLicpKTsKICAgIHJldHVybiBjYXJkOwogIH0KICBmdW5jdGlvbiBzZWFyY2hQYW5lbCgpewogICAgY29uc3QgY2FyZD1wYW5lbCgn4oyVJywnQnVzY2FyIHNlY2Npb25lcycsJ0J1c2NhIGVuIGxhIG5hdmVnYWNpw7NuIHDDumJsaWNhLCBubyBlbiBjb250ZW5pZG8gcHJpdmFkby4gTm8gc2UgZ3VhcmRhIGxhIGNvbnN1bHRhLicsJ8ONbmRpY2UgbG9jYWwnKTsKICAgIGNvbnN0IGxhYmVsPXQoJ2xhYmVsJywnQnVzY2FyIGVuIGxhIGFwcCcpO2xhYmVsLnNldEF0dHJpYnV0ZSgnZm9yJywncHVibGljLXNlYXJjaCcpOwogICAgY29uc3QgaW5wdXQ9dCgnaW5wdXQnLG51bGwsJ3B1YmxpYy1zZWFyY2gnKTtpbnB1dC5pZD0ncHVibGljLXNlYXJjaCc7aW5wdXQudHlwZT0nc2VhcmNoJztpbnB1dC5tYXhMZW5ndGg9MTIwO2lucHV0LnBsYWNlaG9sZGVyPSdFai4gYmlibGlvdGVjYSc7CiAgICBjb25zdCByZXN1bHRzPXQoJ2RpdicsbnVsbCwnc2VhcmNoLXJlc3VsdHMnKTtyZXN1bHRzLnNldEF0dHJpYnV0ZSgnYXJpYS1saXZlJywncG9saXRlJyk7CiAgICBmdW5jdGlvbiByZW5kZXIoKXsKICAgICAgcmVzdWx0cy5yZXBsYWNlQ2hpbGRyZW4oKTsKICAgICAgY29uc3QgbWF0Y2hlcz1zZWFyY2hQdWJsaWNQYWdlcyhpbnB1dC52YWx1ZSk7CiAgICAgIGlmKCFtYXRjaGVzLmxlbmd0aClyZXN1bHRzLmFwcGVuZCh0KCdwJyxpbnB1dC52YWx1ZT8nU2luIGNvaW5jaWRlbmNpYXMnOidFc2NyaWJlIHBhcmEgYnVzY2FyIHNlY2Npb25lcy4nKSk7CiAgICAgIGVsc2UgZm9yKGNvbnN0IFtpZCxuYW1lLGRlc2NdIG9mIG1hdGNoZXMpcmVzdWx0cy5hcHBlbmQodGlsZSgn4oaSJyxuYW1lLGRlc2MsaWQpKTsKICAgIH0KICAgIGlucHV0LnZhbHVlPScnO2lucHV0LmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JyxyZW5kZXIpO2NhcmQuYXBwZW5kKGxhYmVsLGlucHV0LHJlc3VsdHMpO3JlbmRlcigpO3JldHVybiBjYXJkOwogIH0KICBmdW5jdGlvbiBjYWxlbmRhclBhbmVsKCl7CiAgICBjb25zdCBub3c9bmV3IERhdGUoKTtsZXQgeWVhcj1ub3cuZ2V0RnVsbFllYXIoKSxtb250aD1ub3cuZ2V0TW9udGgoKTsKICAgIGNvbnN0IGNhcmQ9cGFuZWwoJ/Cfk4UnLCdDYWxlbmRhcmlvJywnQ2FsZW5kYXJpbyBsb2NhbCBkZWwgZGlzcG9zaXRpdm8uIE5vIGluY2x1eWUgZXZlbnRvcyBkZWwgQ2x1YiBuaSBndWFyZGEgYWN0aXZpZGFkZXMuJywnU2luIGFnZW5kYSBzaW5jcm9uaXphZGEnKTsKICAgIGNvbnN0IGNvbnRyb2xzPXQoJ2RpdicsbnVsbCwnYWN0aW9uLXJvdycpLGdyaWQ9dCgnZGl2JyxudWxsLCdjYWxlbmRhci1ncmlkJyksaGVhZGluZz10KCdoMycsJycsJ2NhbGVuZGFyLWhlYWRpbmcnKTsKICAgIGhlYWRpbmcuc2V0QXR0cmlidXRlKCdhcmlhLWxpdmUnLCdwb2xpdGUnKTsKICAgIGNvbnN0IHByZXY9dCgnYnV0dG9uJywnQW50ZXJpb3InLCdhY3Rpb24gYWN0aW9uLXNlY29uZGFyeScpLG5leHQ9dCgnYnV0dG9uJywnU2lndWllbnRlJywnYWN0aW9uIGFjdGlvbi1zZWNvbmRhcnknKTsKICAgIHByZXYudHlwZT1uZXh0LnR5cGU9J2J1dHRvbic7CiAgICBmdW5jdGlvbiByZW5kZXIoKXsKICAgICAgY29uc3QgaW5mbz1tb250aEluZm8oeWVhcixtb250aCk7aWYoIWluZm8pcmV0dXJuOwogICAgICBoZWFkaW5nLnRleHRDb250ZW50PW5ldyBJbnRsLkRhdGVUaW1lRm9ybWF0KCdlcy1DTCcse21vbnRoOidsb25nJyx5ZWFyOidudW1lcmljJ30pLmZvcm1hdChuZXcgRGF0ZSh5ZWFyLG1vbnRoLDEpKTsKICAgICAgZ3JpZC5yZXBsYWNlQ2hpbGRyZW4oKTsKICAgICAgZm9yKGNvbnN0IGQgb2YgWydMdScsJ01hJywnTWknLCdKdScsJ1ZpJywnU8OhJywnRG8nXSlncmlkLmFwcGVuZCh0KCdzdHJvbmcnLGQpKTsKICAgICAgZm9yKGxldCBpPTA7aTxpbmZvLmxlYWRpbmc7aSsrKWdyaWQuYXBwZW5kKHQoJ3NwYW4nLCcnKSk7CiAgICAgIGZvcihsZXQgaT0xO2k8PWluZm8uZGF5cztpKyspe2NvbnN0IGNlbGw9dCgnc3BhbicsU3RyaW5nKGkpLCdjYWxlbmRhci1kYXknKTtpZih5ZWFyPT09bm93LmdldEZ1bGxZZWFyKCkmJm1vbnRoPT09bm93LmdldE1vbnRoKCkmJmk9PT1ub3cuZ2V0RGF0ZSgpKWNlbGwuc2V0QXR0cmlidXRlKCdhcmlhLWN1cnJlbnQnLCdkYXRlJyk7Z3JpZC5hcHBlbmQoY2VsbCk7fQogICAgICBwcmV2LmRpc2FibGVkPXllYXI9PT0xOTAwJiZtb250aD09PTA7bmV4dC5kaXNhYmxlZD15ZWFyPT09MjEwMCYmbW9udGg9PT0xMTsKICAgIH0KICAgIGNvbnN0IG1vdmU9ZGVsdGE9Pntjb25zdCBkYXRlPW5ldyBEYXRlKHllYXIsbW9udGgrZGVsdGEsMSksIHk9ZGF0ZS5nZXRGdWxsWWVhcigpLG09ZGF0ZS5nZXRNb250aCgpO2lmKG1vbnRoSW5mbyh5LG0pKXt5ZWFyPXk7bW9udGg9bTtyZW5kZXIoKTt9fTsKICAgIHByZXYuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCgpPT5tb3ZlKC0xKSk7bmV4dC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsKCk9Pm1vdmUoMSkpO2NvbnRyb2xzLmFwcGVuZChwcmV2LG5leHQpO2NhcmQuYXBwZW5kKGhlYWRpbmcsY29udHJvbHMsZ3JpZCk7cmVuZGVyKCk7cmV0dXJuIGNhcmQ7CiAgfQogIGZ1bmN0aW9uIHNoYXJlUGFuZWwoKXsKICAgIGNvbnN0IGNhcmQ9cGFuZWwoJ+KGlycsJ0NvbXBhcnRpciBsYSBhcHAnLCdDb21wYXJ0ZSBzb2xhbWVudGUgZWwgZW5sYWNlIHDDumJsaWNvIG9maWNpYWwsIG51bmNhIGxhIHNlc2nDs24gbmkgZGF0b3MgZGVsIG1pZW1icm8uJywnRW5sYWNlIHDDumJsaWNvJyk7CiAgICBjb25zdCBidXR0b249dCgnYnV0dG9uJywnQ29tcGFydGlyIGVubGFjZSBww7pibGljbycsJ2FjdGlvbicpO2J1dHRvbi50eXBlPSdidXR0b24nOwogICAgY29uc3QgZmVlZGJhY2s9dCgncCcsJycpO2ZlZWRiYWNrLnNldEF0dHJpYnV0ZSgncm9sZScsJ3N0YXR1cycpOwogICAgYnV0dG9uLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJyxhc3luYygpPT57CiAgICAgIHRyeXtpZih0eXBlb2YgbmF2aWdhdG9yLnNoYXJlPT09J2Z1bmN0aW9uJyl7YXdhaXQgbmF2aWdhdG9yLnNoYXJlKHt0aXRsZTonVW5pdmVyc28gZGUgVW5vcyB5IENlcm9zJyx1cmw6bG9jYXRpb24ub3JpZ2luK2xvY2F0aW9uLnBhdGhuYW1lfSk7ZmVlZGJhY2sudGV4dENvbnRlbnQ9J0NvbXBhcnRpZG8uJzt9CiAgICAgIGVsc2UgaWYobmF2aWdhdG9yLmNsaXBib2FyZD8ud3JpdGVUZXh0KXthd2FpdCBuYXZpZ2F0b3IuY2xpcGJvYXJkLndyaXRlVGV4dChsb2NhdGlvbi5vcmlnaW4rbG9jYXRpb24ucGF0aG5hbWUpO2ZlZWRiYWNrLnRleHRDb250ZW50PSdFbmxhY2UgY29waWFkby4nO30KICAgICAgZWxzZSBmZWVkYmFjay50ZXh0Q29udGVudD1sb2NhdGlvbi5vcmlnaW4rbG9jYXRpb24ucGF0aG5hbWU7fQogICAgICBjYXRjaChlcnJvcil7ZmVlZGJhY2sudGV4dENvbnRlbnQ9ZXJyb3I/Lm5hbWU9PT0nQWJvcnRFcnJvcic/J1NlIGNhbmNlbMOzIGVsIGVudsOtby4nOmxvY2F0aW9uLm9yaWdpbitsb2NhdGlvbi5wYXRobmFtZTt9CiAgICB9KTtjYXJkLmFwcGVuZChidXR0b24sZmVlZGJhY2spO3JldHVybiBjYXJkOwogIH0KICBuYXYuZm9yRWFjaChidXR0b24gPT4gYnV0dG9uLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gc2hvdyhidXR0b24uZGF0YXNldC5wYWdlLCB0cnVlKSkpOwogIGFkZEV2ZW50TGlzdGVuZXIoJ2hhc2hjaGFuZ2UnLCAoKSA9PiBzaG93KGxvY2F0aW9uLmhhc2guc2xpY2UoMSksZmFsc2UsdHJ1ZSkpOwogIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJy5za2lwLWxpbmsnKS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsZXZlbnQ9PntldmVudC5wcmV2ZW50RGVmYXVsdCgpO2RvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJyNtYWluJykuZm9jdXMoKTt9KTsKICBhZGRFdmVudExpc3RlbmVyKCdvbmxpbmUnLHN5bmNPbmxpbmUpOwogIGFkZEV2ZW50TGlzdGVuZXIoJ29mZmxpbmUnLHN5bmNPbmxpbmUpOwogIGFkZEV2ZW50TGlzdGVuZXIoJ2JlZm9yZWluc3RhbGxwcm9tcHQnLGV2ZW50PT57ZXZlbnQucHJldmVudERlZmF1bHQoKTtpbnN0YWxsUHJvbXB0RXZlbnQ9ZXZlbnQ7cmVmcmVzaEluc3RhbGxQYW5lbD8uKCk7fSk7CiAgYWRkRXZlbnRMaXN0ZW5lcignYXBwaW5zdGFsbGVkJywoKT0+e2luc3RhbGxQcm9tcHRFdmVudD1udWxsO3JlZnJlc2hJbnN0YWxsUGFuZWw/LigpO30pOwogIG5hdmlnYXRvci5zZXJ2aWNlV29ya2VyPy5hZGRFdmVudExpc3RlbmVyKCdjb250cm9sbGVyY2hhbmdlJywoKT0+e2luc3BlY3RTZXJ2aWNlV29ya2VyKCk7fSk7CiAgZG9jdW1lbnQuZG9jdW1lbnRFbGVtZW50LmRhdGFzZXQudGV4dFNpemU9cmVhZFByZWYoJ3V1Yy1kZW1vLXRleHQtc2l6ZScpPT09J2xhcmdlJz8nbGFyZ2UnOidub3JtYWwnOwogIGFwcGx5VGhlbWUodGhlbWVQcmVmZXJlbmNlKTsKICBzeW5jT25saW5lKCk7CiAgc2hvdyhsb2NhdGlvbi5oYXNoLnNsaWNlKDEpKTsKICBpbnNwZWN0U2VydmljZVdvcmtlcigpOwogIGlmICgnc2VydmljZVdvcmtlcicgaW4gbmF2aWdhdG9yICYmIChsb2NhdGlvbi5wcm90b2NvbCA9PT0gJ2h0dHBzOicgfHwgWydsb2NhbGhvc3QnLCcxMjcuMC4wLjEnXS5pbmNsdWRlcyhsb2NhdGlvbi5ob3N0bmFtZSkpKSB7CiAgICBhZGRFdmVudExpc3RlbmVyKCdsb2FkJywgYXN5bmMgKCkgPT4geyB0cnkgeyBhd2FpdCBuYXZpZ2F0b3Iuc2VydmljZVdvcmtlci5yZWdpc3RlcignLi9zdy5qcycpOyBhd2FpdCBuYXZpZ2F0b3Iuc2VydmljZVdvcmtlci5yZWFkeTsgYXdhaXQgaW5zcGVjdFNlcnZpY2VXb3JrZXIoKTsgfSBjYXRjaCAoXykge3N3U3RhdHVzPSdObyBzZSBwdWRvIHJlZ2lzdHJhcic7fSB9KTsKICB9Cn0pKCk7Cgo="],"/qa/sync/ui/pwa/icons/icon-192.png":["image/png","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"],"/qa/sync/ui/pwa/icons/icon-512.png":["image/png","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"],"/qa/sync/ui/pwa/index.html":["text/html; charset=utf-8","PCFkb2N0eXBlIGh0bWw+CjxodG1sIGxhbmc9ImVzLUNMIj4KPGhlYWQ+CiAgPG1ldGEgY2hhcnNldD0idXRmLTgiPgogIDxtZXRhIG5hbWU9InZpZXdwb3J0IiBjb250ZW50PSJ3aWR0aD1kZXZpY2Utd2lkdGgsIGluaXRpYWwtc2NhbGU9MSwgdmlld3BvcnQtZml0PWNvdmVyIj4KICA8bWV0YSBuYW1lPSJ0aGVtZS1jb2xvciIgY29udGVudD0iIzA5MTcyOSI+CiAgPG1ldGEgbmFtZT0iZGVzY3JpcHRpb24iIGNvbnRlbnQ9IlVuaXZlcnNvIGRlIFVub3MgeSBDZXJvcy4gQWNhZGVtaWEgbcOzdmlsIHkgY29tdW5pZGFkIGVkdWNhdGl2YS4iPgogIDxtZXRhIG5hbWU9ImNvbG9yLXNjaGVtZSIgY29udGVudD0iZGFyayBsaWdodCI+CiAgPGxpbmsgcmVsPSJtYW5pZmVzdCIgaHJlZj0iLi9tYW5pZmVzdC53ZWJtYW5pZmVzdCI+CiAgPGxpbmsgcmVsPSJpY29uIiB0eXBlPSJpbWFnZS9wbmciIGhyZWY9Ii4vaWNvbnMvaWNvbi0xOTIucG5nIj4KICA8bGluayByZWw9ImFwcGxlLXRvdWNoLWljb24iIGhyZWY9Ii4vaWNvbnMvaWNvbi0xOTIucG5nIj4KICA8bGluayByZWw9InN0eWxlc2hlZXQiIGhyZWY9Ii4vc3R5bGVzLmNzcyI+CiAgPHRpdGxlPlVuaXZlcnNvIGRlIFVub3MgeSBDZXJvcyDCtyBBY2FkZW1pYSBtw7N2aWw8L3RpdGxlPgo8L2hlYWQ+Cjxib2R5PgogIDxhIGNsYXNzPSJza2lwLWxpbmsiIGhyZWY9IiNtYWluIj5JciBhbCBjb250ZW5pZG88L2E+CiAgPGRpdiBjbGFzcz0ic2hlbGwiPgogICAgPGhlYWRlciBjbGFzcz0idG9wYmFyIj4KICAgICAgPGRpdiBjbGFzcz0iYnJhbmQiPjxkaXYgY2xhc3M9ImJyYW5kLWljb24iIGFyaWEtaGlkZGVuPSJ0cnVlIj4wMTwvZGl2PjxkaXY+PHN0cm9uZz5Vbml2ZXJzbyBkZTxicj5Vbm9zIHkgQ2Vyb3M8L3N0cm9uZz48c3Bhbj5BY2FkZW1pYSBtw7N2aWw8L3NwYW4+PC9kaXY+PC9kaXY+CiAgICAgIDxidXR0b24gaWQ9InRoZW1lIiBjbGFzcz0iaWNvbi1idXR0b24iIHR5cGU9ImJ1dHRvbiIgYXJpYS1sYWJlbD0iQ2FtYmlhciB0ZW1hIj7imIA8L2J1dHRvbj4KICAgIDwvaGVhZGVyPgogICAgPG1haW4gaWQ9Im1haW4iIHRhYmluZGV4PSItMSI+CiAgICAgIDxzZWN0aW9uIGNsYXNzPSJoZXJvIiBhcmlhLWxhYmVsPSJFc3RhZG8gZGUgbGEgYXBwIj4KICAgICAgICA8c3BhbiBjbGFzcz0iZXllYnJvdyI+QUNBREVNSUEgTcOTVklMIMK3IFFBIEZJQ1RJQ0lPPC9zcGFuPgogICAgICAgIDxoMT5BcHJlbmRlciB0ZWNub2xvZ8OtYSwgYSB0dSByaXRtby48L2gxPgogICAgICAgIDxwPkV4cGxvcmEgbGEgZXN0cnVjdHVyYSBkZSBhcHJlbmRpemFqZS4gRWwgYWNjZXNvIGEgdHUgY3VlbnRhIHkgY29udGVuaWRvIGRlbCBDbHViIGHDum4gbm8gZXN0w6EgaGFiaWxpdGFkby48L3A+CiAgICAgICAgPGRpdiBjbGFzcz0ibm90aWNlIiByb2xlPSJzdGF0dXMiPjxzcGFuIGNsYXNzPSJub3RpY2UtZG90IiBhcmlhLWhpZGRlbj0idHJ1ZSI+PC9zcGFuPjxzcGFuIGlkPSJjb25uZWN0aW9uLXN0YXRlIj5RQSBmaWN0aWNpbzogc2luIGNvbmV4acOzbiBhIGRhdG9zIHJlYWxlczwvc3Bhbj48L2Rpdj4KICAgICAgPC9zZWN0aW9uPgogICAgICA8c2VjdGlvbiBjbGFzcz0ic2VjdGlvbi1oZWFkIj48aDIgaWQ9InNlY3Rpb24tdGl0bGUiIHRhYmluZGV4PSItMSI+SW5pY2lvPC9oMj48L3NlY3Rpb24+CiAgICAgIDxzZWN0aW9uIGlkPSJ2aWV3IiBhcmlhLWxhYmVsbGVkYnk9InNlY3Rpb24tdGl0bGUiPjwvc2VjdGlvbj4KICAgIDwvbWFpbj4KICAgIDxuYXYgY2xhc3M9ImJvdHRvbW5hdiIgYXJpYS1sYWJlbD0iTmF2ZWdhY2nDs24gcHJpbmNpcGFsIj4KICAgICAgPGJ1dHRvbiBkYXRhLXBhZ2U9ImluaWNpbyIgYXJpYS1jdXJyZW50PSJwYWdlIiB0eXBlPSJidXR0b24iPjxzcGFuIGFyaWEtaGlkZGVuPSJ0cnVlIj7ijII8L3NwYW4+SW5pY2lvPC9idXR0b24+CiAgICAgIDxidXR0b24gZGF0YS1wYWdlPSJjdXJzb3MiIHR5cGU9ImJ1dHRvbiI+PHNwYW4gYXJpYS1oaWRkZW49InRydWUiPuKWozwvc3Bhbj5DdXJzb3M8L2J1dHRvbj4KICAgICAgPGJ1dHRvbiBkYXRhLXBhZ2U9ImJpYmxpb3RlY2EiIHR5cGU9ImJ1dHRvbiI+PHNwYW4gYXJpYS1oaWRkZW49InRydWUiPuKWpDwvc3Bhbj5CaWJsaW90ZWNhPC9idXR0b24+CiAgICAgIDxidXR0b24gZGF0YS1wYWdlPSJjb211bmlkYWQiIHR5cGU9ImJ1dHRvbiI+PHNwYW4gYXJpYS1oaWRkZW49InRydWUiPuKZpzwvc3Bhbj5Db211bmlkYWQ8L2J1dHRvbj4KICAgICAgPGJ1dHRvbiBkYXRhLXBhZ2U9Im1hcyIgdHlwZT0iYnV0dG9uIj48c3BhbiBhcmlhLWhpZGRlbj0idHJ1ZSI+4pi3PC9zcGFuPk3DoXM8L2J1dHRvbj4KICAgIDwvbmF2PgogIDwvZGl2PgogIDxzY3JpcHQgdHlwZT0ibW9kdWxlIiBzcmM9Ii4vYXBwLmpzIj48L3NjcmlwdD4KPC9ib2R5Pgo8L2h0bWw+Cg=="],"/qa/sync/ui/pwa/manifest.webmanifest":["application/manifest+json","ewogICJpZCI6ICIuLyIsCiAgIm5hbWUiOiAiVW5pdmVyc28gZGUgVW5vcyB5IENlcm9zIiwKICAic2hvcnRfbmFtZSI6ICJVbml2ZXJzbyBVVUMiLAogICJkZXNjcmlwdGlvbiI6ICJWaXN0YSBwcmV2aWEgcMO6YmxpY2EgZGUgaW5zdGFsYWNpw7NuIFBXQS4gU2luIGFjY2VzbyBhIG1pZW1icm9zLiIsCiAgImxhbmciOiAiZXMtQ0wiLAogICJzdGFydF91cmwiOiAiLi9pbmRleC5odG1sI2luaWNpbyIsCiAgInNjb3BlIjogIi4vIiwKICAiZGlzcGxheSI6ICJzdGFuZGFsb25lIiwKICAiYmFja2dyb3VuZF9jb2xvciI6ICIjMDgxNjI0IiwKICAidGhlbWVfY29sb3IiOiAiIzA5MTcyOSIsCiAgIm9yaWVudGF0aW9uIjogImFueSIsCiAgImljb25zIjogWwogICAgewogICAgICAic3JjIjogIi4vaWNvbnMvaWNvbi0xOTIucG5nIiwKICAgICAgInNpemVzIjogIjE5MngxOTIiLAogICAgICAidHlwZSI6ICJpbWFnZS9wbmciLAogICAgICAicHVycG9zZSI6ICJhbnkgbWFza2FibGUiCiAgICB9LAogICAgewogICAgICAic3JjIjogIi4vaWNvbnMvaWNvbi01MTIucG5nIiwKICAgICAgInNpemVzIjogIjUxMng1MTIiLAogICAgICAidHlwZSI6ICJpbWFnZS9wbmciLAogICAgICAicHVycG9zZSI6ICJhbnkgbWFza2FibGUiCiAgICB9CiAgXQp9"],"/qa/sync/ui/pwa/qa-client.mjs":["text/javascript; charset=utf-8","Ly8gUUEgb25seTsgZGVyaXZlZCBmcm9tIHRoZSBleGlzdGluZyBGaXJlYmFzZSBhdXRoZW50aWNhdGlvbiBtb2R1bGUuCi8vIEZpcmViYXNlIFNESyBpbnN0YW5jZSBhbmQgc2Vzc2lvbiBrZXB0IGluIG1lbW9yeSwgbmV2ZXIgc2hhcmVkIGFjcm9zcyBjbGllbnRzLgpjb25zdCBPUklHSU49J2h0dHBzOi8vdXVjLXN5bmMtcWEuc3VsYmFyYW5yNDEud29ya2Vycy5kZXYnOwpjb25zdCBQUk9KRUNUPSd1dWMtcmVnaXN0cm8tcHJ1ZWJhcyc7CmNvbnN0IEVNQUlMUz1uZXcgU2V0KFsncWEtZXN0YW5kYXJAZXhhbXBsZS5jb20nLCdxYS1uby1hdXRvcml6YWRvQGV4YW1wbGUuY29tJ10pOwpjb25zdCBQQVRIPScvcWEvc3luYy9mYXZvcml0ZS8nOwpjb25zdCB2YWxpZFJldmlzaW9uPXY9Pk51bWJlci5pc1NhZmVJbnRlZ2VyKHYpJiZ2Pj0wJiZ2PD0xMDAwMDAwOwpleHBvcnQgZnVuY3Rpb24gZGVjb2RlRmF2b3JpdGUoc3RhdHVzLGRhdGEpewogIGlmKGRhdGE/LmVudG9ybm8hPT0nUUFfRklDVElDSU8nfHxkYXRhLmFjY2Vzb1ByaXZhZG8hPT1mYWxzZSl0aHJvdyBFcnJvcignUkVTUFVFU1RBX05PX1ZBTElEQScpOwogIGlmKChzdGF0dXM9PT0yMDAmJmRhdGEub2s9PT10cnVlKXx8KHN0YXR1cz09PTQwOSYmZGF0YS5vaz09PWZhbHNlJiZkYXRhLmVycm9yPT09J1JFVklTSU9OX0NPTkZMSUNUSVZBJykpewogICAgaWYodHlwZW9mIGRhdGEuZmF2b3JpdGUhPT0nYm9vbGVhbid8fCF2YWxpZFJldmlzaW9uKGRhdGEucmV2aXNpb24pKXRocm93IEVycm9yKCdSRVNQVUVTVEFfTk9fVkFMSURBJyk7CiAgICByZXR1cm4ge2Zhdm9yaXRlOmRhdGEuZmF2b3JpdGUscmV2aXNpb246ZGF0YS5yZXZpc2lvbixjb25mbGljdDpzdGF0dXM9PT00MDl9OwogIH0KICB0aHJvdyBFcnJvcihzdGF0dXM9PT00MDF8fHN0YXR1cz09PTQwMz8nU0VTSU9OX09fTUVNQlJFU0lBX0RFTkVHQURBJzonU0lOX0NPTkZJUk1BQ0lPTicpOwp9CmV4cG9ydCBmdW5jdGlvbiBvcGVyYXRpb25JZCgpewogIHJldHVybiBBcnJheS5mcm9tKGNyeXB0by5nZXRSYW5kb21WYWx1ZXMobmV3IFVpbnQ4QXJyYXkoMTYpKSx4PT54LnRvU3RyaW5nKDE2KS5wYWRTdGFydCgyLCcwJykpLmpvaW4oJycpOwp9CmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVRYUNsaWVudCh7ZW5hYmxlZD1mYWxzZSxsb2NhdGlvbk9yaWdpbj1nbG9iYWxUaGlzLmxvY2F0aW9uPy5vcmlnaW4sbG9hZFNkaz1kZWZhdWx0U2RrLHJlcXVlc3Q9Z2xvYmFsVGhpcy5mZXRjaH09e30pewogIGxldCBhdXRoPW51bGwsc2RrPW51bGwsYXBwPW51bGwsZ2VuZXJhdGlvbj0wLGNsb3NlZD1mYWxzZSx3b3JraW5nPWZhbHNlOwogIGNvbnN0IGFib3J0ZXI9bmV3IEFib3J0Q29udHJvbGxlcigpOwogIGNvbnN0IHJlcXVpcmVFbmFibGVkPSgpPT57aWYoIWVuYWJsZWR8fGxvY2F0aW9uT3JpZ2luIT09T1JJR0lOfHxjbG9zZWQpdGhyb3cgRXJyb3IoJ1FBX0RFU0hBQklMSVRBREEnKTt9OwogIGFzeW5jIGZ1bmN0aW9uIGNsb3NlKCl7CiAgICBnZW5lcmF0aW9uKys7Y2xvc2VkPXRydWU7YWJvcnRlci5hYm9ydCgpOwogICAgY29uc3QgYT1hdXRoLHM9c2RrLHA9YXBwOwogICAgYXV0aD1zZGs9YXBwPW51bGw7CiAgICBpZihhJiZzKXRyeXthd2FpdCBzLnNpZ25PdXQoYSk7fWNhdGNoe30KICAgIGlmKHAmJnMpdHJ5e2F3YWl0IHMuZGVsZXRlQXBwKHApO31jYXRjaHt9CiAgfQogIGFzeW5jIGZ1bmN0aW9uIHNpZ25JbihlbWFpbCxwYXNzd29yZCxhcGlLZXkpewogICAgcmVxdWlyZUVuYWJsZWQoKTsKICAgIGlmKGF1dGh8fHdvcmtpbmd8fCFFTUFJTFMuaGFzKGVtYWlsKXx8dHlwZW9mIHBhc3N3b3JkIT09J3N0cmluZyd8fCFwYXNzd29yZHx8dHlwZW9mIGFwaUtleSE9PSdzdHJpbmcnfHwhL15BSXphW0EtWmEtejAtOV8tXXszNX0kLy50ZXN0KGFwaUtleSkpdGhyb3cgRXJyb3IoJ0NSRURFTkNJQUxFU19RQV9SRVFVRVJJREFTJyk7CiAgICB3b3JraW5nPXRydWU7Y29uc3QgZz1nZW5lcmF0aW9uOwogICAgbGV0IG5leHRBcHAsbmV4dEF1dGgsbW9kdWxlczsKICAgIHRyeXsKICAgICAgY29uc3QgY29uZmlnPWF3YWl0IHJlcXVlc3QoT1JJR0lOKycvcWEvc3luYy9jb25maWcnLHttZXRob2Q6J0dFVCcsY2FjaGU6J25vLXN0b3JlJyxyZWRpcmVjdDonZXJyb3InLGNyZWRlbnRpYWxzOidvbWl0JywKICAgICAgICByZWZlcnJlclBvbGljeTonbm8tcmVmZXJyZXInLHNpZ25hbDpBYm9ydFNpZ25hbC5hbnkoW2Fib3J0ZXIuc2lnbmFsLEFib3J0U2lnbmFsLnRpbWVvdXQoODAwMCldKX0pOwogICAgICBjb25zdCBhY3R1YWw9QXJyYXkuZnJvbShuZXcgVWludDhBcnJheShhd2FpdCBjcnlwdG8uc3VidGxlLmRpZ2VzdCgnU0hBLTI1NicsbmV3IFRleHRFbmNvZGVyKCkuZW5jb2RlKGFwaUtleSkpKSx4PT54LnRvU3RyaW5nKDE2KS5wYWRTdGFydCgyLCcwJykpLmpvaW4oJycpOwogICAgICBjb25zdCBleHBlY3RlZD1hd2FpdCBjb25maWcuanNvbigpOwogICAgICBpZighY29uZmlnLm9rfHxleHBlY3RlZD8ub2shPT10cnVlfHxleHBlY3RlZC5wcm9qZWN0IT09UFJPSkVDVHx8ZXhwZWN0ZWQuZW50b3JubyE9PSdRQV9GSUNUSUNJTyd8fGV4cGVjdGVkLmFjY2Vzb1ByaXZhZG8hPT1mYWxzZXx8CiAgICAgICAgIGV4cGVjdGVkLmZpbmdlcnByaW50IT09YWN0dWFsfHxnIT09Z2VuZXJhdGlvbnx8Y2xvc2VkKXRocm93IEVycm9yKCdDT05GSUdVUkFDSU9OX1FBX05PX1ZBTElEQURBJyk7CiAgICAgIG1vZHVsZXM9YXdhaXQgbG9hZFNkaygpOwogICAgICBpZihnIT09Z2VuZXJhdGlvbnx8Y2xvc2VkKXRocm93IEVycm9yKCdTRVNJT05fQ0VSUkFEQScpOwogICAgICBuZXh0QXBwPW1vZHVsZXMuaW5pdGlhbGl6ZUFwcCh7YXBpS2V5LHByb2plY3RJZDpQUk9KRUNULGF1dGhEb21haW46UFJPSkVDVCsnLmZpcmViYXNlYXBwLmNvbSd9LCd1dWMtc3luYy1xYS0nK29wZXJhdGlvbklkKCkpOwogICAgICBuZXh0QXV0aD1tb2R1bGVzLmluaXRpYWxpemVBdXRoKG5leHRBcHAse3BlcnNpc3RlbmNlOm1vZHVsZXMuaW5NZW1vcnlQZXJzaXN0ZW5jZX0pOwogICAgICBhd2FpdCBtb2R1bGVzLnNpZ25JbldpdGhFbWFpbEFuZFBhc3N3b3JkKG5leHRBdXRoLGVtYWlsLHBhc3N3b3JkKTsKICAgICAgaWYoZyE9PWdlbmVyYXRpb258fGNsb3NlZCl0aHJvdyBFcnJvcignU0VTSU9OX0NFUlJBREEnKTsKICAgICAgYXBwPW5leHRBcHA7YXV0aD1uZXh0QXV0aDtzZGs9bW9kdWxlczsKICAgICAgbmV4dEFwcD1uZXh0QXV0aD1udWxsOwogICAgICAvLyBUaGUgZmlyc3QgYXV0aGVudGljYXRlZCByZWFkIHZhbGlkYXRlcyBtZW1iZXJzaGlwIG9uIHRoZSBhY3R1YWwgV29ya2VyLgogICAgICByZXR1cm4gYXdhaXQgcmVhZCgpOwogICAgfWNhdGNoewogICAgICBpZihuZXh0QXV0aCYmbW9kdWxlcyl0cnl7YXdhaXQgbW9kdWxlcy5zaWduT3V0KG5leHRBdXRoKTt9Y2F0Y2h7fQogICAgICBpZihuZXh0QXBwJiZtb2R1bGVzKXRyeXthd2FpdCBtb2R1bGVzLmRlbGV0ZUFwcChuZXh0QXBwKTt9Y2F0Y2h7fQogICAgICBhd2FpdCBjbG9zZSgpO3Rocm93IEVycm9yKCdJTklDSU9fUUFfTk9fVkFMSURBRE8nKTsKICAgIH1maW5hbGx5e3dvcmtpbmc9ZmFsc2U7fQogIH0KICBhc3luYyBmdW5jdGlvbiBjYWxsKGFjdGlvbixwYXlsb2FkKXsKICAgIHJlcXVpcmVFbmFibGVkKCk7CiAgICBjb25zdCB1c2VyPWF1dGg/LmN1cnJlbnRVc2VyLGc9Z2VuZXJhdGlvbjsKICAgIGlmKCF1c2VyKXRocm93IEVycm9yKCdTSU5fU0VTSU9OJyk7CiAgICBjb25zdCB0b2tlbj1hd2FpdCB1c2VyLmdldElkVG9rZW4oKTsKICAgIGlmKGchPT1nZW5lcmF0aW9ufHxhdXRoPy5jdXJyZW50VXNlciE9PXVzZXJ8fGNsb3NlZCl0aHJvdyBFcnJvcignU0VTSU9OX0NFUlJBREEnKTsKICAgIGNvbnN0IHJlc3BvbnNlPWF3YWl0IHJlcXVlc3QoT1JJR0lOK1BBVEgrYWN0aW9uLHttZXRob2Q6J1BPU1QnLGNhY2hlOiduby1zdG9yZScscmVkaXJlY3Q6J2Vycm9yJywKICAgICAgY3JlZGVudGlhbHM6J29taXQnLHJlZmVycmVyUG9saWN5Oiduby1yZWZlcnJlcicsc2lnbmFsOkFib3J0U2lnbmFsLmFueShbYWJvcnRlci5zaWduYWwsQWJvcnRTaWduYWwudGltZW91dCgxNjAwMCldKSwKICAgICAgaGVhZGVyczp7QXV0aG9yaXphdGlvbjonQmVhcmVyICcrdG9rZW4sLi4uKHBheWxvYWQ/eydDb250ZW50LVR5cGUnOidhcHBsaWNhdGlvbi9qc29uJ306e30pfSwKICAgICAgLi4uKHBheWxvYWQ/e2JvZHk6SlNPTi5zdHJpbmdpZnkocGF5bG9hZCl9Ont9KX0pOwogICAgaWYoZyE9PWdlbmVyYXRpb258fGF1dGg/LmN1cnJlbnRVc2VyIT09dXNlcnx8Y2xvc2VkKXRocm93IEVycm9yKCdTRVNJT05fQ0VSUkFEQScpOwogICAgY29uc3QgZGF0YT1hd2FpdCByZXNwb25zZS5qc29uKCk7CiAgICBpZihnIT09Z2VuZXJhdGlvbnx8YXV0aD8uY3VycmVudFVzZXIhPT11c2VyfHxjbG9zZWQpdGhyb3cgRXJyb3IoJ1NFU0lPTl9DRVJSQURBJyk7CiAgICByZXR1cm4gZGVjb2RlRmF2b3JpdGUocmVzcG9uc2Uuc3RhdHVzLGRhdGEpOwogIH0KICBjb25zdCByZWFkPSgpPT5jYWxsKCdyZWFkJyk7CiAgY29uc3Qgd3JpdGU9KGZhdm9yaXRlLGV4cGVjdGVkUmV2aXNpb24saWQpPT57CiAgICBpZih0eXBlb2YgZmF2b3JpdGUhPT0nYm9vbGVhbid8fCF2YWxpZFJldmlzaW9uKGV4cGVjdGVkUmV2aXNpb24pfHx0eXBlb2YgaWQhPT0nc3RyaW5nJ3x8ISgvXlthLWYwLTldezMyfSQvLnRlc3QoaWQpKSl0aHJvdyBFcnJvcignU09MSUNJVFVEX05PX1ZBTElEQScpOwogICAgcmV0dXJuIGNhbGwoJ3dyaXRlJyx7ZmF2b3JpdGUsZXhwZWN0ZWRSZXZpc2lvbixvcGVyYXRpb25JZDppZH0pOwogIH07CiAgcmV0dXJuIE9iamVjdC5mcmVlemUoe3NpZ25JbixyZWFkLHdyaXRlLGNsb3NlfSk7Cn0KYXN5bmMgZnVuY3Rpb24gZGVmYXVsdFNkaygpewogIGNvbnN0IGE9YXdhaXQgaW1wb3J0KCdodHRwczovL3d3dy5nc3RhdGljLmNvbS9maXJlYmFzZWpzLzExLjEwLjAvZmlyZWJhc2UtYXBwLmpzJyk7CiAgY29uc3QgYj1hd2FpdCBpbXBvcnQoJ2h0dHBzOi8vd3d3LmdzdGF0aWMuY29tL2ZpcmViYXNlanMvMTEuMTAuMC9maXJlYmFzZS1hdXRoLmpzJyk7CiAgcmV0dXJuIHsuLi5hLC4uLmJ9Owp9Cg=="],"/qa/sync/ui/pwa/qa-favorite-panel.mjs":["text/javascript; charset=utf-8","aW1wb3J0IHtjcmVhdGVRYUNsaWVudCxvcGVyYXRpb25JZH0gZnJvbSAnLi9xYS1jbGllbnQubWpzJzsKLy8gVUkgaXMgbW91bnRlZCBpbiB0aGUgYWN0dWFsIFBXQSBmYXZvcml0ZSBwYWdlIG9yIGFzIGEgc2FuZGJveGVkIHdlYiBRQSBjb21wb25lbnQuCi8vIE5vIHN0YXRlIGlzIHNhdmVkIHRvIGxvY2FsU3RvcmFnZSwgY2FjaGVzLCBVUkwsIG9yIHBhcmVudCB3ZWIgcGFnZS4KZXhwb3J0IGZ1bmN0aW9uIG1vdW50UWFGYXZvcml0ZShyb290LHtlbmFibGVkPWZhbHNlLG9uQXV0aGVudGljYXRlZD0oKT0+e319PXt9KXsKICBsZXQgY2xpZW50PW51bGwsZXBvY2g9MCxidXN5PWZhbHNlLGN1cnJlbnQ9bnVsbCx1bm1vdW50ZWQ9ZmFsc2UsZXhwaXJ5VGltZXI9bnVsbDsKICBjb25zdCBtYWtlPSh0YWcsdGV4dCk9Pntjb25zdCBlPWRvY3VtZW50LmNyZWF0ZUVsZW1lbnQodGFnKTtpZih0ZXh0KWUudGV4dENvbnRlbnQ9dGV4dDtyZXR1cm4gZTt9OwogIGNvbnN0IGg9bWFrZSgnaDMnLCdGYXZvcml0byBmaWN0aWNpbyDCtyBzaW5jcm9uaXphY2nDs24gUUEnKTsKICBjb25zdCB3YXJuaW5nPW1ha2UoJ3AnLCdTb2xvIGN1ZW50YXMgZmljdGljaWFzLiBObyBoYWJpbGl0YSBkYXRvcyBwcml2YWRvcyBuaSBjYW1iaWEgbWVtYnJlc8OtYXMuJyk7CiAgY29uc3Qgc3RhdHVzPW1ha2UoJ3AnLCdRQSBkZXNoYWJpbGl0YWRvLicpO3N0YXR1cy5zZXRBdHRyaWJ1dGUoJ3JvbGUnLCdzdGF0dXMnKTtzdGF0dXMuc2V0QXR0cmlidXRlKCdhcmlhLWxpdmUnLCdwb2xpdGUnKTsKICBjb25zdCBmb3JtPW1ha2UoJ2RpdicpO2Zvcm0uc2V0QXR0cmlidXRlKCdyb2xlJywnZ3JvdXAnKTtmb3JtLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsJ0NyZWRlbmNpYWxlcyBkZSBwcnVlYmEgUUEnKTsKICBjb25zdCBzZWxlY3Q9bWFrZSgnc2VsZWN0Jyk7c2VsZWN0LnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsJ0N1ZW50YSBmaWN0aWNpYSBRQScpOwogIGZvcihjb25zdCBlbWFpbCBvZiBbJ3FhLWVzdGFuZGFyQGV4YW1wbGUuY29tJywncWEtbm8tYXV0b3JpemFkb0BleGFtcGxlLmNvbSddKXtjb25zdCBvPW1ha2UoJ29wdGlvbicsZW1haWwpO28udmFsdWU9ZW1haWw7c2VsZWN0LmFwcGVuZChvKTt9CiAgY29uc3QgcGFzc3dvcmQ9bWFrZSgnaW5wdXQnKTtwYXNzd29yZC50eXBlPSdwYXNzd29yZCc7cGFzc3dvcmQuYXV0b2NvbXBsZXRlPSdvZmYnO3Bhc3N3b3JkLnJlcXVpcmVkPXRydWU7cGFzc3dvcmQuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywnQ29udHJhc2XDsWEgZGUgcHJ1ZWJhIFFBJyk7CiAgY29uc3QgYXBpPW1ha2UoJ2lucHV0Jyk7YXBpLnR5cGU9J3Bhc3N3b3JkJzthcGkucmVxdWlyZWQ9dHJ1ZTthcGkuYXV0b2NvbXBsZXRlPSdvZmYnO2FwaS5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCdDbGF2ZSB3ZWIgRmlyZWJhc2UgUUEnKTsKICBjb25zdCBsYWJlbD0odGV4dCxpbnB1dCk9PntsZXQgZT1tYWtlKCdsYWJlbCcsdGV4dCk7ZS5hcHBlbmQoaW5wdXQpO3JldHVybiBlO307CiAgY29uc3QgbG9naW49bWFrZSgnYnV0dG9uJywnSW5pY2lhciBzZXNpw7NuIFFBJyk7bG9naW4udHlwZT0nYnV0dG9uJzsKICBjb25zdCByZWZyZXNoPW1ha2UoJ2J1dHRvbicsJ0NvbnN1bHRhciBmYXZvcml0bycpO2NvbnN0IG1hcms9bWFrZSgnYnV0dG9uJywnTWFyY2FyIGZhdm9yaXRvJyk7Y29uc3QgdW5tYXJrPW1ha2UoJ2J1dHRvbicsJ1F1aXRhciBmYXZvcml0bycpO2NvbnN0IGxvZ291dD1tYWtlKCdidXR0b24nLCdDZXJyYXIgeSBib3JyYXIgc2VzacOzbicpOwogIGZvcihjb25zdCBiIG9mIFtyZWZyZXNoLG1hcmssdW5tYXJrLGxvZ291dF0pYi50eXBlPSdidXR0b24nOwogIGZvcm0uYXBwZW5kKGxhYmVsKCdDdWVudGEgUUEnLHNlbGVjdCksbGFiZWwoJ0NvbnRyYXNlw7FhIFFBJyxwYXNzd29yZCksbGFiZWwoJ0NsYXZlIHdlYiBRQScsYXBpKSxsb2dpbik7CiAgcm9vdC5hcHBlbmQoaCx3YXJuaW5nLHN0YXR1cyxmb3JtLHJlZnJlc2gsbWFyayx1bm1hcmssbG9nb3V0KTsKICBmdW5jdGlvbiByZW5kZXIoKXsKICAgIGZvcm0uaGlkZGVuPSEhY2xpZW50OwogICAgbG9naW4uZGlzYWJsZWQ9YnVzeXx8IWVuYWJsZWQ7cmVmcmVzaC5kaXNhYmxlZD1idXN5fHwhY2xpZW50fHwhZW5hYmxlZDsKICAgIG1hcmsuZGlzYWJsZWQ9YnVzeXx8IWN1cnJlbnR8fGN1cnJlbnQuZmF2b3JpdGU7dW5tYXJrLmRpc2FibGVkPWJ1c3l8fCFjdXJyZW50fHwhY3VycmVudC5mYXZvcml0ZTsKICAgIGxvZ291dC5kaXNhYmxlZD0hY2xpZW50OwogIH0KICBmdW5jdGlvbiBzaG93KHYpe2N1cnJlbnQ9djtzdGF0dXMudGV4dENvbnRlbnQ9KHYuY29uZmxpY3Q/J0NvbmZsaWN0bzsgZXN0YWRvIGFjdHVhbGl6YWRvLiAnOicnKSsnRmF2b3JpdG86ICcrKHYuZmF2b3JpdGU/J1PDjSc6J05PJykrJyDCtyByZXZpc2nDs24gJyt2LnJldmlzaW9uO29uQXV0aGVudGljYXRlZCh2KTt9CiAgZnVuY3Rpb24gd2lwZSgpe3Bhc3N3b3JkLnZhbHVlPScnO2FwaS52YWx1ZT0nJztjdXJyZW50PW51bGw7fQogIGFzeW5jIGZ1bmN0aW9uIGZpbmlzaChtZXNzYWdlPSdTZXNpw7NuIGNlcnJhZGEuJyl7CiAgICBjb25zdCBjPWNsaWVudDtlcG9jaCsrO2NsaWVudD1udWxsO2J1c3k9ZmFsc2U7Y2xlYXJUaW1lb3V0KGV4cGlyeVRpbWVyKTtleHBpcnlUaW1lcj1udWxsO3dpcGUoKTtzdGF0dXMudGV4dENvbnRlbnQ9bWVzc2FnZTtyZW5kZXIoKTsKICAgIGlmKGMpYXdhaXQgYy5jbG9zZSgpOwogIH0KICBhc3luYyBmdW5jdGlvbiBleGVjdXRlKGZuLHtsb2dpbkF0dGVtcHQ9ZmFsc2V9PXt9KXsKICAgIGlmKGJ1c3l8fHVubW91bnRlZHx8IWVuYWJsZWQpcmV0dXJuOwogICAgY29uc3QgZT1lcG9jaDtidXN5PXRydWU7cmVuZGVyKCk7CiAgICB0cnl7Y29uc3Qgdj1hd2FpdCBmbigpO2lmKGU9PT1lcG9jaCYmIXVubW91bnRlZClzaG93KHYpO30KICAgIGNhdGNoe2lmKGU9PT1lcG9jaCYmIXVubW91bnRlZCl7CiAgICAgIGlmKGxvZ2luQXR0ZW1wdClhd2FpdCBmaW5pc2goJ0luaWNpbyBRQSBubyB2YWxpZGFkby4nKTtlbHNle2N1cnJlbnQ9bnVsbDtzdGF0dXMudGV4dENvbnRlbnQ9J1NpbiBjb25maXJtYWNpw7NuLiBDb25zdWx0ZSBlbCBlc3RhZG8gbyBjaWVycmUgc2VzacOzbjsgbmluZ3VuYSBlc2NyaXR1cmEgc2UgcmVpbnRlbnRhIGF1dG9tw6F0aWNhbWVudGUuJztvbkF1dGhlbnRpY2F0ZWQobnVsbCk7fQogICAgfX0KICAgIGZpbmFsbHl7aWYoZT09PWVwb2NoJiYhdW5tb3VudGVkKXtidXN5PWZhbHNlO3JlbmRlcigpO319CiAgfQogIGZ1bmN0aW9uIHN0YXJ0KCl7aWYoIWVuYWJsZWR8fGJ1c3l8fGNsaWVudClyZXR1cm47CiAgICBjb25zdCBwPXBhc3N3b3JkLnZhbHVlLGs9YXBpLnZhbHVlO3dpcGUoKTtjbGllbnQ9Y3JlYXRlUWFDbGllbnQoe2VuYWJsZWR9KTsKICAgIGV4cGlyeVRpbWVyPXNldFRpbWVvdXQoKCk9Pnt2b2lkIGZpbmlzaCgnU2VzacOzbiBRQSBmaW5hbGl6YWRhIHBvciB0aWVtcG8gbcOheGltby4nKTt9LDYwMDAwMCk7CiAgICBleGVjdXRlKCgpPT5jbGllbnQuc2lnbkluKHNlbGVjdC52YWx1ZSxwLGspLHtsb2dpbkF0dGVtcHQ6dHJ1ZX0pOwogIH0KICBsb2dpbi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsc3RhcnQpOwogIGZvcihjb25zdCBpbnB1dCBvZiBbcGFzc3dvcmQsYXBpXSlpbnB1dC5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJyxlPT57aWYoZS5rZXk9PT0nRW50ZXInKXtlLnByZXZlbnREZWZhdWx0KCk7c3RhcnQoKTt9fSk7CiAgcmVmcmVzaC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsKCk9PmV4ZWN1dGUoKCk9PmNsaWVudC5yZWFkKCkpKTsKICBmdW5jdGlvbiB1cGRhdGUodmFsdWUpe2lmKCFjdXJyZW50fHwhY2xpZW50KXJldHVybjtjb25zdCByZXY9Y3VycmVudC5yZXZpc2lvbixpZD1vcGVyYXRpb25JZCgpO2V4ZWN1dGUoKCk9PmNsaWVudC53cml0ZSh2YWx1ZSxyZXYsaWQpKTt9CiAgbWFyay5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsKCk9PnVwZGF0ZSh0cnVlKSk7dW5tYXJrLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywoKT0+dXBkYXRlKGZhbHNlKSk7CiAgbG9nb3V0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywoKT0+ZmluaXNoKCkpOwogIGlmKGVuYWJsZWQpc3RhdHVzLnRleHRDb250ZW50PSdJbmljaWUgc2VzacOzbiBjb24gbGEgY3VlbnRhIGZpY3RpY2lhIFFBLic7CiAgcmVuZGVyKCk7CiAgcmV0dXJuIGFzeW5jKCk9Pnt1bm1vdW50ZWQ9dHJ1ZTthd2FpdCBmaW5pc2goKTtyb290LnJlcGxhY2VDaGlsZHJlbigpO307Cn0K"],"/qa/sync/ui/pwa/styles.css":["text/css; charset=utf-8","OnJvb3R7LS1iZzojMDgxNjI0Oy0tcGFuZWw6IzEwMjYzYjstLXN1cmZhY2U6IzE5MzM0OTstLWJvcmRlcjojMzA0YjYxOy0tdGV4dDojZjBmOGZmOy0tbXV0ZWQ6I2IwYzVkNTstLWFjY2VudDojNjFlMGRlOy0tYWNjZW50LWluazojMDYyMTJiOy0tc2hhZG93OjAgMTBweCAzMHB4ICMwMDAyO2NvbG9yLXNjaGVtZTpkYXJrfQo6cm9vdFtkYXRhLXRoZW1lPWxpZ2h0XXstLWJnOiNmM2Y3ZmE7LS1wYW5lbDojZmZmOy0tc3VyZmFjZTojZThmMWY2Oy0tYm9yZGVyOiNjNWQ2ZTI7LS10ZXh0OiMxMDI1M2E7LS1tdXRlZDojNDY1ZTcxOy0tYWNjZW50OiMwODc0NzY7LS1hY2NlbnQtaW5rOiNmZmY7Y29sb3Itc2NoZW1lOmxpZ2h0fQoqe2JveC1zaXppbmc6Ym9yZGVyLWJveH1ib2R5e21hcmdpbjowO2JhY2tncm91bmQ6dmFyKC0tYmcpO2NvbG9yOnZhcigtLXRleHQpO2ZvbnQ6MTZweC8xLjUgc3lzdGVtLXVpLC1hcHBsZS1zeXN0ZW0sJ1NlZ29lIFVJJyxzYW5zLXNlcmlmfWJ1dHRvbntmb250OmluaGVyaXQ7Y3Vyc29yOnBvaW50ZXJ9YnV0dG9uOmZvY3VzLXZpc2libGUsYTpmb2N1cy12aXNpYmxle291dGxpbmU6M3B4IHNvbGlkIHZhcigtLWFjY2VudCk7b3V0bGluZS1vZmZzZXQ6M3B4fS5zaGVsbHttYXgtd2lkdGg6NzIwcHg7bWFyZ2luOmF1dG87bWluLWhlaWdodDoxMDBkdmg7cGFkZGluZy1ib3R0b206Y2FsYygxMDBweCArIGVudihzYWZlLWFyZWEtaW5zZXQtYm90dG9tKSl9LnRvcGJhcntkaXNwbGF5OmZsZXg7anVzdGlmeS1jb250ZW50OnNwYWNlLWJldHdlZW47YWxpZ24taXRlbXM6Y2VudGVyO3BhZGRpbmc6MjFweCAyMnB4IDE0cHh9LmJyYW5ke2Rpc3BsYXk6ZmxleDtnYXA6MTJweDthbGlnbi1pdGVtczpjZW50ZXJ9LmJyYW5kIHN0cm9uZ3tkaXNwbGF5OmJsb2NrO2ZvbnQtc2l6ZToxN3B4O2xpbmUtaGVpZ2h0OjEuMTI7bGV0dGVyLXNwYWNpbmc6LjFweH0uYnJhbmQgc3Bhbntmb250LXNpemU6MTJweDtjb2xvcjp2YXIoLS1tdXRlZCl9LmJyYW5kLWljb257ZGlzcGxheTpncmlkO3BsYWNlLWl0ZW1zOmNlbnRlcjt3aWR0aDo0NHB4O2hlaWdodDo0NHB4O2JvcmRlci1yYWRpdXM6MTRweDtiYWNrZ3JvdW5kOnZhcigtLWFjY2VudCk7Zm9udC13ZWlnaHQ6OTAwO2ZvbnQtc2l6ZToyMXB4O2NvbG9yOnZhcigtLWFjY2VudC1pbmspfS5pY29uLWJ1dHRvbntiYWNrZ3JvdW5kOnZhcigtLXBhbmVsKTtib3JkZXI6MXB4IHNvbGlkIHZhcigtLWJvcmRlcik7Ym9yZGVyLXJhZGl1czoxM3B4O3dpZHRoOjQ0cHg7aGVpZ2h0OjQ0cHg7Y29sb3I6dmFyKC0tdGV4dCl9bWFpbntwYWRkaW5nOjAgMjBweH0uaGVyb3tib3JkZXItcmFkaXVzOjI0cHg7YmFja2dyb3VuZDpsaW5lYXItZ3JhZGllbnQoMTM1ZGVnLCMxNjM3NGYsIzBjMjYzOCA2OCUsIzE3NGI1Mik7Y29sb3I6I2Y1ZmNmZjtwYWRkaW5nOjI1cHggMjNweCAyM3B4O2JveC1zaGFkb3c6dmFyKC0tc2hhZG93KTttYXJnaW4tdG9wOjdweH0uaGVybyBoMXtmb250LXNpemU6Y2xhbXAoMjZweCw2dncsMzZweCk7bGluZS1oZWlnaHQ6MS4xMztsZXR0ZXItc3BhY2luZzotLjZweDttYXJnaW46MTJweCAwfS5oZXJvIHB7Y29sb3I6I2QwZTJlZDtmb250LXNpemU6MTRweDttYXJnaW46MCAwIDE5cHh9LmV5ZWJyb3d7Zm9udC1zaXplOjEwcHg7bGV0dGVyLXNwYWNpbmc6MS43cHg7Zm9udC13ZWlnaHQ6ODAwO2NvbG9yOnZhcigtLWFjY2VudCl9Lmhlcm8gLmV5ZWJyb3d7Y29sb3I6IzkwZjBlZH0ubm90aWNle2Rpc3BsYXk6ZmxleDthbGlnbi1pdGVtczpjZW50ZXI7Z2FwOjlweDtib3JkZXI6MXB4IHNvbGlkICM1Nzc5OGI7YmFja2dyb3VuZDojZmZmZmZmMTI7Ym9yZGVyLXJhZGl1czoxM3B4O3BhZGRpbmc6MTBweDtmb250LXNpemU6MTJweDtjb2xvcjojZWZmYmZmfS5ub3RpY2UtZG90e2Rpc3BsYXk6YmxvY2s7d2lkdGg6OHB4O2hlaWdodDo4cHg7ZmxleC1zaHJpbms6MDtiYWNrZ3JvdW5kOiNlMmIyNmE7Ym9yZGVyLXJhZGl1czo1MCV9LnNlY3Rpb24taGVhZHtkaXNwbGF5OmZsZXg7YWxpZ24taXRlbXM6Y2VudGVyO2p1c3RpZnktY29udGVudDpzcGFjZS1iZXR3ZWVuO2dhcDo4cHg7bWFyZ2luOjI4cHggMXB4IDE0cHh9LnNlY3Rpb24taGVhZCBoMntmb250LXNpemU6MjRweDttYXJnaW46MnB4IDAgMH0ucGlsbHtmb250LXNpemU6MTBweDtib3JkZXI6MXB4IHNvbGlkIHZhcigtLWJvcmRlcik7Ym9yZGVyLXJhZGl1czo5OXB4O3BhZGRpbmc6N3B4IDlweDtjb2xvcjp2YXIoLS1tdXRlZCk7d2hpdGUtc3BhY2U6bm93cmFwfS50aWxlc3tkaXNwbGF5OmdyaWQ7Z3JpZC10ZW1wbGF0ZS1jb2x1bW5zOnJlcGVhdCgyLG1pbm1heCgwLDFmcikpO2dhcDoxMnB4fS50aWxle2JhY2tncm91bmQ6dmFyKC0tcGFuZWwpO2JvcmRlcjoxcHggc29saWQgdmFyKC0tYm9yZGVyKTtib3JkZXItcmFkaXVzOjE3cHg7cGFkZGluZzoxN3B4O3RleHQtYWxpZ246bGVmdDtjb2xvcjp2YXIoLS10ZXh0KTttaW4taGVpZ2h0OjEzOHB4fS50aWxlIC5lbW9qaXtkaXNwbGF5OmJsb2NrO2ZvbnQtc2l6ZToyN3B4O21hcmdpbi1ib3R0b206MTRweH0udGlsZSBzdHJvbmd7ZGlzcGxheTpibG9jaztmb250LXNpemU6MTVweH0udGlsZSBzbWFsbHtkaXNwbGF5OmJsb2NrO2NvbG9yOnZhcigtLW11dGVkKTttYXJnaW4tdG9wOjVweDtmb250LXNpemU6MTJweH0ucGFuZWx7Ym9yZGVyOjFweCBzb2xpZCB2YXIoLS1ib3JkZXIpO2JhY2tncm91bmQ6dmFyKC0tcGFuZWwpO3BhZGRpbmc6MTlweDtib3JkZXItcmFkaXVzOjE5cHg7bWFyZ2luOjAgMCAxMnB4fS5wYW5lbCBoM3ttYXJnaW46MCAwIDhweDtmb250LXNpemU6MThweH0ucGFuZWwgcHttYXJnaW46MDtjb2xvcjp2YXIoLS1tdXRlZCk7Zm9udC1zaXplOjE0cHh9LnBhbmVsIC5pY29ue2ZvbnQtc2l6ZTozMHB4O2Rpc3BsYXk6YmxvY2s7bWFyZ2luLWJvdHRvbToxMnB4fS5wYW5lbCAudGFne2Rpc3BsYXk6aW5saW5lLWJsb2NrO2ZvbnQtd2VpZ2h0OjcwMDtmb250LXNpemU6MTFweDtwYWRkaW5nOjVweCA5cHg7Ym9yZGVyLXJhZGl1czo5OXB4O2JhY2tncm91bmQ6dmFyKC0tc3VyZmFjZSk7Y29sb3I6dmFyKC0tbXV0ZWQpO21hcmdpbi10b3A6MTRweH0ucGFuZWwgdWx7cGFkZGluZy1sZWZ0OjIwcHg7Y29sb3I6dmFyKC0tbXV0ZWQpO2ZvbnQtc2l6ZToxNHB4fS5wYW5lbCBsaStsaXttYXJnaW4tdG9wOjVweH0uYWN0aW9ue21hcmdpbi10b3A6MTZweDtib3JkZXI6MDtiYWNrZ3JvdW5kOnZhcigtLWFjY2VudCk7Y29sb3I6dmFyKC0tYWNjZW50LWluayk7Zm9udC13ZWlnaHQ6NzUwO3BhZGRpbmc6MTJweCAxNnB4O2JvcmRlci1yYWRpdXM6MTFweDttaW4taGVpZ2h0OjQ0cHh9LmFjdGlvbltkaXNhYmxlZF17b3BhY2l0eTouNTU7Y3Vyc29yOm5vdC1hbGxvd2VkfS5ib3R0b21uYXZ7cG9zaXRpb246Zml4ZWQ7Ym90dG9tOjA7bGVmdDo1MCU7dHJhbnNmb3JtOnRyYW5zbGF0ZVgoLTUwJSk7d2lkdGg6bWluKDEwMCUsNzIwcHgpO3BhZGRpbmc6MTFweCBtYXgoOHB4LGVudihzYWZlLWFyZWEtaW5zZXQtbGVmdCkpIGNhbGMoMTJweCArIGVudihzYWZlLWFyZWEtaW5zZXQtYm90dG9tKSk7ZGlzcGxheTpmbGV4O2JhY2tncm91bmQ6dmFyKC0tcGFuZWwpO2JvcmRlci10b3A6MXB4IHNvbGlkIHZhcigtLWJvcmRlcik7ei1pbmRleDoxMH0uYm90dG9tbmF2IGJ1dHRvbntmbGV4OjE7bWluLXdpZHRoOjA7YmFja2dyb3VuZDpub25lO2JvcmRlcjowO2NvbG9yOnZhcigtLW11dGVkKTtmb250LXNpemU6MTFweDtkaXNwbGF5OmZsZXg7ZmxleC1kaXJlY3Rpb246Y29sdW1uO2dhcDo0cHg7YWxpZ24taXRlbXM6Y2VudGVyO3BhZGRpbmc6NnB4IDFweH0uYm90dG9tbmF2IGJ1dHRvbiBzcGFue2ZvbnQtc2l6ZToyNHB4O2xpbmUtaGVpZ2h0OjF9LmJvdHRvbW5hdiBidXR0b25bYXJpYS1jdXJyZW50PXBhZ2Vde2NvbG9yOnZhcigtLWFjY2VudCk7Zm9udC13ZWlnaHQ6ODAwfS5mb290ZXItbm90ZXtmb250LXNpemU6MTJweDtjb2xvcjp2YXIoLS1tdXRlZCk7bWFyZ2luLXRvcDoxNnB4O2xpbmUtaGVpZ2h0OjEuNX0jb2ZmbGluZS13YXJuaW5ne21hcmdpbi10b3A6MTJweH1AbWVkaWEocHJlZmVycy1yZWR1Y2VkLW1vdGlvbjpuby1wcmVmZXJlbmNlKXsudGlsZSwuYm90dG9tbmF2IGJ1dHRvbnt0cmFuc2l0aW9uOmJhY2tncm91bmQgLjE2cyx0cmFuc2Zvcm0gLjE2c30udGlsZTpob3Zlcnt0cmFuc2Zvcm06dHJhbnNsYXRlWSgtMnB4KTtiYWNrZ3JvdW5kOnZhcigtLXN1cmZhY2UpfX1AbWVkaWEobWF4LXdpZHRoOjM2MHB4KXsudG9wYmFye3BhZGRpbmctbGVmdDoxNXB4O3BhZGRpbmctcmlnaHQ6MTVweH1tYWlue3BhZGRpbmc6MCAxNHB4fS50aWxle3BhZGRpbmc6MTNweDttaW4taGVpZ2h0OjEyNXB4fS5ib3R0b21uYXYgYnV0dG9ue2ZvbnQtc2l6ZToxMHB4fX0KCi5kaWFnbm9zdGljLWxpc3R7cGFkZGluZy1sZWZ0OjIwcHg7b3ZlcmZsb3ctd3JhcDphbnl3aGVyZTtmb250LXNpemU6MTNweH0uZGlhZ25vc3RpYy1saXN0IGxpe21hcmdpbjo3cHggMH0uZGlhZy1hY3Rpb25ze2Rpc3BsYXk6ZmxleDtmbGV4LXdyYXA6d3JhcDtnYXA6OHB4fS5hY3Rpb24tc2Vjb25kYXJ5e2JhY2tncm91bmQ6dmFyKC0tc3VyZmFjZSk7Y29sb3I6dmFyKC0tdGV4dCk7Ym9yZGVyOjFweCBzb2xpZCB2YXIoLS1ib3JkZXIpfS5kaWFnLWZlZWRiYWNre21hcmdpbi10b3A6MTBweCFpbXBvcnRhbnQ7bWluLWhlaWdodDoxZW19CgovKiBDSEFUIDM6IGFjY2Vzc2libGUgbW9iaWxlLWZpcnN0IHJlZmluZW1lbnQ7IHJldGFpbnMgdGhlIGV4aXN0aW5nIHNoZWxsIGFuZCBwYWxldHRlLiAqLwouc2tpcC1saW5re3Bvc2l0aW9uOmZpeGVkO3RvcDo4cHg7bGVmdDo4cHg7ei1pbmRleDozMDt0cmFuc2Zvcm06dHJhbnNsYXRlWSgtMTgwJSk7YmFja2dyb3VuZDp2YXIoLS1wYW5lbCk7Y29sb3I6dmFyKC0tdGV4dCk7cGFkZGluZzoxMnB4O2JvcmRlcjoycHggc29saWQgdmFyKC0tYWNjZW50KTtib3JkZXItcmFkaXVzOjhweH0KLnNraXAtbGluazpmb2N1c3t0cmFuc2Zvcm06bm9uZX0KLnNlY3Rpb24taGVhZHttYXJnaW4tdG9wOjIycHh9CiNzZWN0aW9uLXRpdGxlOmZvY3Vze291dGxpbmU6MnB4IHNvbGlkIHZhcigtLWFjY2VudCk7b3V0bGluZS1vZmZzZXQ6NHB4fQouaGVyb3twYWRkaW5nOjIwcHggMjJweH0KLmhlcm8gcHtmb250LXNpemU6MTVweH0KLnRpbGV7bWluLWhlaWdodDoxMjBweH0KLmJvdHRvbW5hdiBidXR0b257bWluLWhlaWdodDo1MnB4fQoucGFuZWwgcCwudGlsZSBzbWFsbHtsaW5lLWhlaWdodDoxLjU1fQoucGFuZWx7b3ZlcmZsb3ctd3JhcDphbnl3aGVyZX0KLnJvdXRlLWxpc3R7bGlzdC1zdHlsZTpub25lO21hcmdpbjowO3BhZGRpbmc6MDtkaXNwbGF5OmdyaWQ7Z2FwOjEwcHh9Ci5yb3V0ZS1idXR0b257d2lkdGg6MTAwJTtkaXNwbGF5OmZsZXg7YWxpZ24taXRlbXM6Y2VudGVyO2dhcDoxNHB4O3RleHQtYWxpZ246bGVmdDtib3JkZXI6MXB4IHNvbGlkIHZhcigtLWJvcmRlcik7YmFja2dyb3VuZDp2YXIoLS1wYW5lbCk7Y29sb3I6dmFyKC0tdGV4dCk7cGFkZGluZzoxNXB4O2JvcmRlci1yYWRpdXM6MTVweDttaW4taGVpZ2h0Ojc2cHh9Ci5yb3V0ZS1idXR0b24gc3Ryb25nLC5yb3V0ZS1idXR0b24gc21hbGx7ZGlzcGxheTpibG9ja30KLnJvdXRlLWJ1dHRvbiBzbWFsbHtjb2xvcjp2YXIoLS1tdXRlZCk7Zm9udC1zaXplOjEzcHh9Ci5yb3V0ZS1udW1iZXJ7ZGlzcGxheTpncmlkO3BsYWNlLWl0ZW1zOmNlbnRlcjtmbGV4OjAgMCA0OHB4O2hlaWdodDo0OHB4O2JvcmRlci1yYWRpdXM6MTJweDtiYWNrZ3JvdW5kOnZhcigtLXN1cmZhY2UpO2NvbG9yOnZhcigtLWFjY2VudCk7Zm9udC13ZWlnaHQ6ODAwfQoucm91dGUtY29weXtmbGV4OjE7bWluLXdpZHRoOjB9Ci5yb3V0ZS1jaGV2cm9ue2NvbG9yOnZhcigtLWFjY2VudCk7Zm9udC1zaXplOjIycHh9Ci5hY3Rpb24tcm93e2Rpc3BsYXk6ZmxleDtmbGV4LXdyYXA6d3JhcDtnYXA6OHB4fQouYWN0aW9uLXJvdyAuYWN0aW9ue21hcmdpbi10b3A6MTBweH0KLmFjdGlvbltkaXNhYmxlZF17b3BhY2l0eToxO2JhY2tncm91bmQ6dmFyKC0tc3VyZmFjZSk7Y29sb3I6dmFyKC0tbXV0ZWQpO2JvcmRlcjoxcHggc29saWQgdmFyKC0tYm9yZGVyKX0KQG1lZGlhKG1heC13aWR0aDozNTBweCl7Lmhlcm97cGFkZGluZzoxN3B4fS50aWxlc3tnYXA6OHB4fS50aWxle3BhZGRpbmc6MTJweH0ucm91dGUtYnV0dG9ue3BhZGRpbmc6MTFweH0uYm90dG9tbmF2IGJ1dHRvbntmb250LXNpemU6MTBweH19CkBtZWRpYShwcmVmZXJzLXJlZHVjZWQtbW90aW9uOnJlZHVjZSl7KiwqOjpiZWZvcmUsKjo6YWZ0ZXJ7c2Nyb2xsLWJlaGF2aW9yOmF1dG8haW1wb3J0YW50O3RyYW5zaXRpb246bm9uZSFpbXBvcnRhbnR9fQoKCi8qIENIQVQgNDogcHVibGljIHRvb2xzIGFuZCBhY2Nlc3NpYmlsaXR5IHByZWZlcmVuY2VzICovCi5wdWJsaWMtc2VhcmNoe2Rpc3BsYXk6YmxvY2s7d2lkdGg6MTAwJTttaW4taGVpZ2h0OjQ4cHg7bWFyZ2luOjEwcHggMDtwYWRkaW5nOjEycHg7Ym9yZGVyOjFweCBzb2xpZCB2YXIoLS1ib3JkZXIpO2JvcmRlci1yYWRpdXM6MTJweDtiYWNrZ3JvdW5kOnZhcigtLXN1cmZhY2UpO2NvbG9yOnZhcigtLXRleHQpO2ZvbnQ6aW5oZXJpdH0KLnB1YmxpYy1zZWFyY2g6Zm9jdXMtdmlzaWJsZXtvdXRsaW5lOjNweCBzb2xpZCB2YXIoLS1hY2NlbnQpO291dGxpbmUtb2Zmc2V0OjJweH0KLnNlYXJjaC1yZXN1bHRze2Rpc3BsYXk6Z3JpZDtnYXA6OHB4fS5zZWFyY2gtcmVzdWx0cyAudGlsZXttaW4taGVpZ2h0OjcwcHh9LnNlYXJjaC1yZXN1bHRzIC5lbW9qaXtkaXNwbGF5Om5vbmV9Ci5hY3Rpb25bYXJpYS1wcmVzc2VkPXRydWVde2JvcmRlcjoycHggc29saWQgdmFyKC0tYWNjZW50KTtjb2xvcjp2YXIoLS1hY2NlbnQpfQouY2FsZW5kYXItaGVhZGluZ3ttYXJnaW4tdG9wOjE4cHghaW1wb3J0YW50O3RleHQtdHJhbnNmb3JtOmNhcGl0YWxpemV9LmNhbGVuZGFyLWdyaWR7ZGlzcGxheTpncmlkO2dyaWQtdGVtcGxhdGUtY29sdW1uczpyZXBlYXQoNyxtaW5tYXgoMCwxZnIpKTtnYXA6M3B4O3RleHQtYWxpZ246Y2VudGVyO21hcmdpbi10b3A6MTRweH0KLmNhbGVuZGFyLWdyaWQ+KntwYWRkaW5nOjdweCAwO2ZvbnQtc2l6ZTpjbGFtcCgxMnB4LDMuNXZ3LDE2cHgpfS5jYWxlbmRhci1kYXlbYXJpYS1jdXJyZW50PWRhdGVde2JhY2tncm91bmQ6dmFyKC0tYWNjZW50KTtjb2xvcjp2YXIoLS1hY2NlbnQtaW5rKTtib3JkZXItcmFkaXVzOjhweDtmb250LXdlaWdodDo4MDB9Cjpyb290W2RhdGEtdGV4dC1zaXplPWxhcmdlXSAucGFuZWwgcCw6cm9vdFtkYXRhLXRleHQtc2l6ZT1sYXJnZV0gLnRpbGUgc21hbGwsOnJvb3RbZGF0YS10ZXh0LXNpemU9bGFyZ2VdIC5yb3V0ZS1idXR0b24gc21hbGwsOnJvb3RbZGF0YS10ZXh0LXNpemU9bGFyZ2VdIC5mb290ZXItbm90ZXtmb250LXNpemU6MThweH0KOnJvb3RbZGF0YS10ZXh0LXNpemU9bGFyZ2VdIC50aWxlIHN0cm9uZyw6cm9vdFtkYXRhLXRleHQtc2l6ZT1sYXJnZV0gLnBhbmVsIGgzLDpyb290W2RhdGEtdGV4dC1zaXplPWxhcmdlXSAuYWN0aW9ue2ZvbnQtc2l6ZToxOXB4fQo6cm9vdFtkYXRhLXRleHQtc2l6ZT1sYXJnZV0gLmJvdHRvbW5hdiBidXR0b257Zm9udC1zaXplOjEzcHh9Cg=="],"/qa/sync/ui/pwa/sw.js":["text/javascript; charset=utf-8","LyogT2ZmbGluZSBjYWNoZSBmb3IgcHVibGljIGFwcC1zaGVsbCBvbmx5LiBOZXZlciBpbnRlcmNlcHQgb3Igc3RvcmUgcHJpdmF0ZSBBUEkgcmVzcG9uc2VzLiAqLwpjb25zdCBWRVJTSU9OID0gJ3V1Yy1zeW5jLXB1YmxpYy1zaGVsbC12MSc7CmNvbnN0IEFTU0VUUyA9IFsnLi8nLCcuL2luZGV4Lmh0bWwnLCcuL3N0eWxlcy5jc3MnLCcuL2FwcC5qcycsJy4vYWNhZGVtaWEtcHVibGljYS5tanMnLCcuL21hbmlmZXN0LndlYm1hbmlmZXN0JywnLi9pY29ucy9pY29uLTE5Mi5wbmcnLCcuL2ljb25zL2ljb24tNTEyLnBuZyddOwpzZWxmLmFkZEV2ZW50TGlzdGVuZXIoJ2luc3RhbGwnLGV2ZW50ID0+IHsKICBldmVudC53YWl0VW50aWwoY2FjaGVzLm9wZW4oVkVSU0lPTikudGhlbihjYWNoZSA9PiBjYWNoZS5hZGRBbGwoQVNTRVRTKSkudGhlbigoKSA9PiBzZWxmLnNraXBXYWl0aW5nKCkpKTsKfSk7CnNlbGYuYWRkRXZlbnRMaXN0ZW5lcignYWN0aXZhdGUnLGV2ZW50ID0+IHsKICBldmVudC53YWl0VW50aWwoY2FjaGVzLmtleXMoKS50aGVuKGtleXMgPT4gUHJvbWlzZS5hbGwoa2V5cy5maWx0ZXIoa2V5ID0+IGtleS5zdGFydHNXaXRoKCd1dWMtc3luYy1wdWJsaWMtc2hlbGwtJykgJiYga2V5ICE9PSBWRVJTSU9OKS5tYXAoa2V5ID0+IGNhY2hlcy5kZWxldGUoa2V5KSkpKS50aGVuKCgpID0+IHNlbGYuY2xpZW50cy5jbGFpbSgpKSk7Cn0pOwpzZWxmLmFkZEV2ZW50TGlzdGVuZXIoJ2ZldGNoJyxldmVudCA9PiB7CiAgY29uc3QgcmVxID0gZXZlbnQucmVxdWVzdDsKICBpZiAocmVxLm1ldGhvZCAhPT0gJ0dFVCcgfHwgbmV3IFVSTChyZXEudXJsKS5vcmlnaW4gIT09IHNlbGYubG9jYXRpb24ub3JpZ2luKSByZXR1cm47CiAgY29uc3QgdXJsID0gbmV3IFVSTChyZXEudXJsKTsKICBpZiAodXJsLnNlYXJjaCB8fCByZXEuaGVhZGVycy5oYXMoJ0F1dGhvcml6YXRpb24nKSkgcmV0dXJuOwogIGlmICghQVNTRVRTLnNvbWUocGF0aCA9PiBuZXcgVVJMKHBhdGgsc2VsZi5yZWdpc3RyYXRpb24uc2NvcGUpLnBhdGhuYW1lID09PSB1cmwucGF0aG5hbWUpKSByZXR1cm47CiAgZXZlbnQucmVzcG9uZFdpdGgoY2FjaGVzLm9wZW4oVkVSU0lPTikudGhlbihjYWNoZT0+Y2FjaGUubWF0Y2gocmVxKSkudGhlbihjYWNoZWQgPT4gY2FjaGVkIHx8IGZldGNoKHJlcSkpKTsKfSk7Cgo="],"/qa/sync/ui/web-frame/frame.css":["text/css; charset=utf-8","Ym9keXtmb250OjE2cHggc3lzdGVtLXVpLHNhbnMtc2VyaWY7Y29sb3I6IzE3MjQzZTtiYWNrZ3JvdW5kOiNmOGZhZmM7bWFyZ2luOjA7cGFkZGluZzoxNnB4fW1haW57bWF4LXdpZHRoOjUyMHB4O21hcmdpbjphdXRvfWxhYmVse2Rpc3BsYXk6Z3JpZDtnYXA6OHB4fWxhYmVse21hcmdpbi1ib3R0b206OHB4fWlucHV0LHNlbGVjdCxidXR0b257Zm9udDppbmhlcml0O3BhZGRpbmc6OHB4O21hcmdpbjo0cHg7Ym9yZGVyOjFweCBzb2xpZCAjOWFhOGJhO2JvcmRlci1yYWRpdXM6NnB4fWJ1dHRvbntiYWNrZ3JvdW5kOiNmZmY7Y29sb3I6IzE3MjQzZX1idXR0b246ZGlzYWJsZWR7b3BhY2l0eTouNX1baGlkZGVuXXtkaXNwbGF5Om5vbmV9"],"/qa/sync/ui/web-frame/frame.mjs":["text/javascript; charset=utf-8","aW1wb3J0IHttb3VudFFhRmF2b3JpdGV9IGZyb20gJy4vcWEtZmF2b3JpdGUtcGFuZWwubWpzJzsKY29uc3QgdW5tb3VudD1tb3VudFFhRmF2b3JpdGUoZG9jdW1lbnQucXVlcnlTZWxlY3RvcignI3FhJykse2VuYWJsZWQ6bG9jYXRpb24ub3JpZ2luPT09J2h0dHBzOi8vdXVjLXN5bmMtcWEuc3VsYmFyYW5yNDEud29ya2Vycy5kZXYnfSk7CmFkZEV2ZW50TGlzdGVuZXIoJ3BhZ2VoaWRlJywoKT0+e3ZvaWQgdW5tb3VudCgpO30pOw=="],"/qa/sync/ui/web-frame/index.html":["text/html; charset=utf-8","PCFkb2N0eXBlIGh0bWw+PGh0bWwgbGFuZz0iZXMtQ0wiPjxoZWFkPjxtZXRhIGNoYXJzZXQ9InV0Zi04Ij48bWV0YSBuYW1lPSJ2aWV3cG9ydCIgY29udGVudD0id2lkdGg9ZGV2aWNlLXdpZHRoLGluaXRpYWwtc2NhbGU9MSI+PHRpdGxlPkNsdWIgZGUgbG9zIE1pbCDCtyBGYXZvcml0byBRQTwvdGl0bGU+PGxpbmsgcmVsPSJzdHlsZXNoZWV0IiBocmVmPSIuL2ZyYW1lLmNzcyI+PC9oZWFkPjxib2R5PjxtYWluIGlkPSJxYSI+PC9tYWluPjxzY3JpcHQgdHlwZT0ibW9kdWxlIiBzcmM9Ii4vZnJhbWUubWpzIj48L3NjcmlwdD48L2JvZHk+PC9odG1sPg=="],"/qa/sync/ui/web-frame/qa-client.mjs":["text/javascript; charset=utf-8","Ly8gUUEgb25seTsgZGVyaXZlZCBmcm9tIHRoZSBleGlzdGluZyBGaXJlYmFzZSBhdXRoZW50aWNhdGlvbiBtb2R1bGUuCi8vIEZpcmViYXNlIFNESyBpbnN0YW5jZSBhbmQgc2Vzc2lvbiBrZXB0IGluIG1lbW9yeSwgbmV2ZXIgc2hhcmVkIGFjcm9zcyBjbGllbnRzLgpjb25zdCBPUklHSU49J2h0dHBzOi8vdXVjLXN5bmMtcWEuc3VsYmFyYW5yNDEud29ya2Vycy5kZXYnOwpjb25zdCBQUk9KRUNUPSd1dWMtcmVnaXN0cm8tcHJ1ZWJhcyc7CmNvbnN0IEVNQUlMUz1uZXcgU2V0KFsncWEtZXN0YW5kYXJAZXhhbXBsZS5jb20nLCdxYS1uby1hdXRvcml6YWRvQGV4YW1wbGUuY29tJ10pOwpjb25zdCBQQVRIPScvcWEvc3luYy9mYXZvcml0ZS8nOwpjb25zdCB2YWxpZFJldmlzaW9uPXY9Pk51bWJlci5pc1NhZmVJbnRlZ2VyKHYpJiZ2Pj0wJiZ2PD0xMDAwMDAwOwpleHBvcnQgZnVuY3Rpb24gZGVjb2RlRmF2b3JpdGUoc3RhdHVzLGRhdGEpewogIGlmKGRhdGE/LmVudG9ybm8hPT0nUUFfRklDVElDSU8nfHxkYXRhLmFjY2Vzb1ByaXZhZG8hPT1mYWxzZSl0aHJvdyBFcnJvcignUkVTUFVFU1RBX05PX1ZBTElEQScpOwogIGlmKChzdGF0dXM9PT0yMDAmJmRhdGEub2s9PT10cnVlKXx8KHN0YXR1cz09PTQwOSYmZGF0YS5vaz09PWZhbHNlJiZkYXRhLmVycm9yPT09J1JFVklTSU9OX0NPTkZMSUNUSVZBJykpewogICAgaWYodHlwZW9mIGRhdGEuZmF2b3JpdGUhPT0nYm9vbGVhbid8fCF2YWxpZFJldmlzaW9uKGRhdGEucmV2aXNpb24pKXRocm93IEVycm9yKCdSRVNQVUVTVEFfTk9fVkFMSURBJyk7CiAgICByZXR1cm4ge2Zhdm9yaXRlOmRhdGEuZmF2b3JpdGUscmV2aXNpb246ZGF0YS5yZXZpc2lvbixjb25mbGljdDpzdGF0dXM9PT00MDl9OwogIH0KICB0aHJvdyBFcnJvcihzdGF0dXM9PT00MDF8fHN0YXR1cz09PTQwMz8nU0VTSU9OX09fTUVNQlJFU0lBX0RFTkVHQURBJzonU0lOX0NPTkZJUk1BQ0lPTicpOwp9CmV4cG9ydCBmdW5jdGlvbiBvcGVyYXRpb25JZCgpewogIHJldHVybiBBcnJheS5mcm9tKGNyeXB0by5nZXRSYW5kb21WYWx1ZXMobmV3IFVpbnQ4QXJyYXkoMTYpKSx4PT54LnRvU3RyaW5nKDE2KS5wYWRTdGFydCgyLCcwJykpLmpvaW4oJycpOwp9CmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVRYUNsaWVudCh7ZW5hYmxlZD1mYWxzZSxsb2NhdGlvbk9yaWdpbj1nbG9iYWxUaGlzLmxvY2F0aW9uPy5vcmlnaW4sbG9hZFNkaz1kZWZhdWx0U2RrLHJlcXVlc3Q9Z2xvYmFsVGhpcy5mZXRjaH09e30pewogIGxldCBhdXRoPW51bGwsc2RrPW51bGwsYXBwPW51bGwsZ2VuZXJhdGlvbj0wLGNsb3NlZD1mYWxzZSx3b3JraW5nPWZhbHNlOwogIGNvbnN0IGFib3J0ZXI9bmV3IEFib3J0Q29udHJvbGxlcigpOwogIGNvbnN0IHJlcXVpcmVFbmFibGVkPSgpPT57aWYoIWVuYWJsZWR8fGxvY2F0aW9uT3JpZ2luIT09T1JJR0lOfHxjbG9zZWQpdGhyb3cgRXJyb3IoJ1FBX0RFU0hBQklMSVRBREEnKTt9OwogIGFzeW5jIGZ1bmN0aW9uIGNsb3NlKCl7CiAgICBnZW5lcmF0aW9uKys7Y2xvc2VkPXRydWU7YWJvcnRlci5hYm9ydCgpOwogICAgY29uc3QgYT1hdXRoLHM9c2RrLHA9YXBwOwogICAgYXV0aD1zZGs9YXBwPW51bGw7CiAgICBpZihhJiZzKXRyeXthd2FpdCBzLnNpZ25PdXQoYSk7fWNhdGNoe30KICAgIGlmKHAmJnMpdHJ5e2F3YWl0IHMuZGVsZXRlQXBwKHApO31jYXRjaHt9CiAgfQogIGFzeW5jIGZ1bmN0aW9uIHNpZ25JbihlbWFpbCxwYXNzd29yZCxhcGlLZXkpewogICAgcmVxdWlyZUVuYWJsZWQoKTsKICAgIGlmKGF1dGh8fHdvcmtpbmd8fCFFTUFJTFMuaGFzKGVtYWlsKXx8dHlwZW9mIHBhc3N3b3JkIT09J3N0cmluZyd8fCFwYXNzd29yZHx8dHlwZW9mIGFwaUtleSE9PSdzdHJpbmcnfHwhL15BSXphW0EtWmEtejAtOV8tXXszNX0kLy50ZXN0KGFwaUtleSkpdGhyb3cgRXJyb3IoJ0NSRURFTkNJQUxFU19RQV9SRVFVRVJJREFTJyk7CiAgICB3b3JraW5nPXRydWU7Y29uc3QgZz1nZW5lcmF0aW9uOwogICAgbGV0IG5leHRBcHAsbmV4dEF1dGgsbW9kdWxlczsKICAgIHRyeXsKICAgICAgY29uc3QgY29uZmlnPWF3YWl0IHJlcXVlc3QoT1JJR0lOKycvcWEvc3luYy9jb25maWcnLHttZXRob2Q6J0dFVCcsY2FjaGU6J25vLXN0b3JlJyxyZWRpcmVjdDonZXJyb3InLGNyZWRlbnRpYWxzOidvbWl0JywKICAgICAgICByZWZlcnJlclBvbGljeTonbm8tcmVmZXJyZXInLHNpZ25hbDpBYm9ydFNpZ25hbC5hbnkoW2Fib3J0ZXIuc2lnbmFsLEFib3J0U2lnbmFsLnRpbWVvdXQoODAwMCldKX0pOwogICAgICBjb25zdCBhY3R1YWw9QXJyYXkuZnJvbShuZXcgVWludDhBcnJheShhd2FpdCBjcnlwdG8uc3VidGxlLmRpZ2VzdCgnU0hBLTI1NicsbmV3IFRleHRFbmNvZGVyKCkuZW5jb2RlKGFwaUtleSkpKSx4PT54LnRvU3RyaW5nKDE2KS5wYWRTdGFydCgyLCcwJykpLmpvaW4oJycpOwogICAgICBjb25zdCBleHBlY3RlZD1hd2FpdCBjb25maWcuanNvbigpOwogICAgICBpZighY29uZmlnLm9rfHxleHBlY3RlZD8ub2shPT10cnVlfHxleHBlY3RlZC5wcm9qZWN0IT09UFJPSkVDVHx8ZXhwZWN0ZWQuZW50b3JubyE9PSdRQV9GSUNUSUNJTyd8fGV4cGVjdGVkLmFjY2Vzb1ByaXZhZG8hPT1mYWxzZXx8CiAgICAgICAgIGV4cGVjdGVkLmZpbmdlcnByaW50IT09YWN0dWFsfHxnIT09Z2VuZXJhdGlvbnx8Y2xvc2VkKXRocm93IEVycm9yKCdDT05GSUdVUkFDSU9OX1FBX05PX1ZBTElEQURBJyk7CiAgICAgIG1vZHVsZXM9YXdhaXQgbG9hZFNkaygpOwogICAgICBpZihnIT09Z2VuZXJhdGlvbnx8Y2xvc2VkKXRocm93IEVycm9yKCdTRVNJT05fQ0VSUkFEQScpOwogICAgICBuZXh0QXBwPW1vZHVsZXMuaW5pdGlhbGl6ZUFwcCh7YXBpS2V5LHByb2plY3RJZDpQUk9KRUNULGF1dGhEb21haW46UFJPSkVDVCsnLmZpcmViYXNlYXBwLmNvbSd9LCd1dWMtc3luYy1xYS0nK29wZXJhdGlvbklkKCkpOwogICAgICBuZXh0QXV0aD1tb2R1bGVzLmluaXRpYWxpemVBdXRoKG5leHRBcHAse3BlcnNpc3RlbmNlOm1vZHVsZXMuaW5NZW1vcnlQZXJzaXN0ZW5jZX0pOwogICAgICBhd2FpdCBtb2R1bGVzLnNpZ25JbldpdGhFbWFpbEFuZFBhc3N3b3JkKG5leHRBdXRoLGVtYWlsLHBhc3N3b3JkKTsKICAgICAgaWYoZyE9PWdlbmVyYXRpb258fGNsb3NlZCl0aHJvdyBFcnJvcignU0VTSU9OX0NFUlJBREEnKTsKICAgICAgYXBwPW5leHRBcHA7YXV0aD1uZXh0QXV0aDtzZGs9bW9kdWxlczsKICAgICAgbmV4dEFwcD1uZXh0QXV0aD1udWxsOwogICAgICAvLyBUaGUgZmlyc3QgYXV0aGVudGljYXRlZCByZWFkIHZhbGlkYXRlcyBtZW1iZXJzaGlwIG9uIHRoZSBhY3R1YWwgV29ya2VyLgogICAgICByZXR1cm4gYXdhaXQgcmVhZCgpOwogICAgfWNhdGNoewogICAgICBpZihuZXh0QXV0aCYmbW9kdWxlcyl0cnl7YXdhaXQgbW9kdWxlcy5zaWduT3V0KG5leHRBdXRoKTt9Y2F0Y2h7fQogICAgICBpZihuZXh0QXBwJiZtb2R1bGVzKXRyeXthd2FpdCBtb2R1bGVzLmRlbGV0ZUFwcChuZXh0QXBwKTt9Y2F0Y2h7fQogICAgICBhd2FpdCBjbG9zZSgpO3Rocm93IEVycm9yKCdJTklDSU9fUUFfTk9fVkFMSURBRE8nKTsKICAgIH1maW5hbGx5e3dvcmtpbmc9ZmFsc2U7fQogIH0KICBhc3luYyBmdW5jdGlvbiBjYWxsKGFjdGlvbixwYXlsb2FkKXsKICAgIHJlcXVpcmVFbmFibGVkKCk7CiAgICBjb25zdCB1c2VyPWF1dGg/LmN1cnJlbnRVc2VyLGc9Z2VuZXJhdGlvbjsKICAgIGlmKCF1c2VyKXRocm93IEVycm9yKCdTSU5fU0VTSU9OJyk7CiAgICBjb25zdCB0b2tlbj1hd2FpdCB1c2VyLmdldElkVG9rZW4oKTsKICAgIGlmKGchPT1nZW5lcmF0aW9ufHxhdXRoPy5jdXJyZW50VXNlciE9PXVzZXJ8fGNsb3NlZCl0aHJvdyBFcnJvcignU0VTSU9OX0NFUlJBREEnKTsKICAgIGNvbnN0IHJlc3BvbnNlPWF3YWl0IHJlcXVlc3QoT1JJR0lOK1BBVEgrYWN0aW9uLHttZXRob2Q6J1BPU1QnLGNhY2hlOiduby1zdG9yZScscmVkaXJlY3Q6J2Vycm9yJywKICAgICAgY3JlZGVudGlhbHM6J29taXQnLHJlZmVycmVyUG9saWN5Oiduby1yZWZlcnJlcicsc2lnbmFsOkFib3J0U2lnbmFsLmFueShbYWJvcnRlci5zaWduYWwsQWJvcnRTaWduYWwudGltZW91dCgxNjAwMCldKSwKICAgICAgaGVhZGVyczp7QXV0aG9yaXphdGlvbjonQmVhcmVyICcrdG9rZW4sLi4uKHBheWxvYWQ/eydDb250ZW50LVR5cGUnOidhcHBsaWNhdGlvbi9qc29uJ306e30pfSwKICAgICAgLi4uKHBheWxvYWQ/e2JvZHk6SlNPTi5zdHJpbmdpZnkocGF5bG9hZCl9Ont9KX0pOwogICAgaWYoZyE9PWdlbmVyYXRpb258fGF1dGg/LmN1cnJlbnRVc2VyIT09dXNlcnx8Y2xvc2VkKXRocm93IEVycm9yKCdTRVNJT05fQ0VSUkFEQScpOwogICAgY29uc3QgZGF0YT1hd2FpdCByZXNwb25zZS5qc29uKCk7CiAgICBpZihnIT09Z2VuZXJhdGlvbnx8YXV0aD8uY3VycmVudFVzZXIhPT11c2VyfHxjbG9zZWQpdGhyb3cgRXJyb3IoJ1NFU0lPTl9DRVJSQURBJyk7CiAgICByZXR1cm4gZGVjb2RlRmF2b3JpdGUocmVzcG9uc2Uuc3RhdHVzLGRhdGEpOwogIH0KICBjb25zdCByZWFkPSgpPT5jYWxsKCdyZWFkJyk7CiAgY29uc3Qgd3JpdGU9KGZhdm9yaXRlLGV4cGVjdGVkUmV2aXNpb24saWQpPT57CiAgICBpZih0eXBlb2YgZmF2b3JpdGUhPT0nYm9vbGVhbid8fCF2YWxpZFJldmlzaW9uKGV4cGVjdGVkUmV2aXNpb24pfHx0eXBlb2YgaWQhPT0nc3RyaW5nJ3x8ISgvXlthLWYwLTldezMyfSQvLnRlc3QoaWQpKSl0aHJvdyBFcnJvcignU09MSUNJVFVEX05PX1ZBTElEQScpOwogICAgcmV0dXJuIGNhbGwoJ3dyaXRlJyx7ZmF2b3JpdGUsZXhwZWN0ZWRSZXZpc2lvbixvcGVyYXRpb25JZDppZH0pOwogIH07CiAgcmV0dXJuIE9iamVjdC5mcmVlemUoe3NpZ25JbixyZWFkLHdyaXRlLGNsb3NlfSk7Cn0KYXN5bmMgZnVuY3Rpb24gZGVmYXVsdFNkaygpewogIGNvbnN0IGE9YXdhaXQgaW1wb3J0KCdodHRwczovL3d3dy5nc3RhdGljLmNvbS9maXJlYmFzZWpzLzExLjEwLjAvZmlyZWJhc2UtYXBwLmpzJyk7CiAgY29uc3QgYj1hd2FpdCBpbXBvcnQoJ2h0dHBzOi8vd3d3LmdzdGF0aWMuY29tL2ZpcmViYXNlanMvMTEuMTAuMC9maXJlYmFzZS1hdXRoLmpzJyk7CiAgcmV0dXJuIHsuLi5hLC4uLmJ9Owp9Cg=="],"/qa/sync/ui/web-frame/qa-favorite-panel.mjs":["text/javascript; charset=utf-8","aW1wb3J0IHtjcmVhdGVRYUNsaWVudCxvcGVyYXRpb25JZH0gZnJvbSAnLi9xYS1jbGllbnQubWpzJzsKLy8gVUkgaXMgbW91bnRlZCBpbiB0aGUgYWN0dWFsIFBXQSBmYXZvcml0ZSBwYWdlIG9yIGFzIGEgc2FuZGJveGVkIHdlYiBRQSBjb21wb25lbnQuCi8vIE5vIHN0YXRlIGlzIHNhdmVkIHRvIGxvY2FsU3RvcmFnZSwgY2FjaGVzLCBVUkwsIG9yIHBhcmVudCB3ZWIgcGFnZS4KZXhwb3J0IGZ1bmN0aW9uIG1vdW50UWFGYXZvcml0ZShyb290LHtlbmFibGVkPWZhbHNlLG9uQXV0aGVudGljYXRlZD0oKT0+e319PXt9KXsKICBsZXQgY2xpZW50PW51bGwsZXBvY2g9MCxidXN5PWZhbHNlLGN1cnJlbnQ9bnVsbCx1bm1vdW50ZWQ9ZmFsc2UsZXhwaXJ5VGltZXI9bnVsbDsKICBjb25zdCBtYWtlPSh0YWcsdGV4dCk9Pntjb25zdCBlPWRvY3VtZW50LmNyZWF0ZUVsZW1lbnQodGFnKTtpZih0ZXh0KWUudGV4dENvbnRlbnQ9dGV4dDtyZXR1cm4gZTt9OwogIGNvbnN0IGg9bWFrZSgnaDMnLCdGYXZvcml0byBmaWN0aWNpbyDCtyBzaW5jcm9uaXphY2nDs24gUUEnKTsKICBjb25zdCB3YXJuaW5nPW1ha2UoJ3AnLCdTb2xvIGN1ZW50YXMgZmljdGljaWFzLiBObyBoYWJpbGl0YSBkYXRvcyBwcml2YWRvcyBuaSBjYW1iaWEgbWVtYnJlc8OtYXMuJyk7CiAgY29uc3Qgc3RhdHVzPW1ha2UoJ3AnLCdRQSBkZXNoYWJpbGl0YWRvLicpO3N0YXR1cy5zZXRBdHRyaWJ1dGUoJ3JvbGUnLCdzdGF0dXMnKTtzdGF0dXMuc2V0QXR0cmlidXRlKCdhcmlhLWxpdmUnLCdwb2xpdGUnKTsKICBjb25zdCBmb3JtPW1ha2UoJ2RpdicpO2Zvcm0uc2V0QXR0cmlidXRlKCdyb2xlJywnZ3JvdXAnKTtmb3JtLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsJ0NyZWRlbmNpYWxlcyBkZSBwcnVlYmEgUUEnKTsKICBjb25zdCBzZWxlY3Q9bWFrZSgnc2VsZWN0Jyk7c2VsZWN0LnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsJ0N1ZW50YSBmaWN0aWNpYSBRQScpOwogIGZvcihjb25zdCBlbWFpbCBvZiBbJ3FhLWVzdGFuZGFyQGV4YW1wbGUuY29tJywncWEtbm8tYXV0b3JpemFkb0BleGFtcGxlLmNvbSddKXtjb25zdCBvPW1ha2UoJ29wdGlvbicsZW1haWwpO28udmFsdWU9ZW1haWw7c2VsZWN0LmFwcGVuZChvKTt9CiAgY29uc3QgcGFzc3dvcmQ9bWFrZSgnaW5wdXQnKTtwYXNzd29yZC50eXBlPSdwYXNzd29yZCc7cGFzc3dvcmQuYXV0b2NvbXBsZXRlPSdvZmYnO3Bhc3N3b3JkLnJlcXVpcmVkPXRydWU7cGFzc3dvcmQuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywnQ29udHJhc2XDsWEgZGUgcHJ1ZWJhIFFBJyk7CiAgY29uc3QgYXBpPW1ha2UoJ2lucHV0Jyk7YXBpLnR5cGU9J3Bhc3N3b3JkJzthcGkucmVxdWlyZWQ9dHJ1ZTthcGkuYXV0b2NvbXBsZXRlPSdvZmYnO2FwaS5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCdDbGF2ZSB3ZWIgRmlyZWJhc2UgUUEnKTsKICBjb25zdCBsYWJlbD0odGV4dCxpbnB1dCk9PntsZXQgZT1tYWtlKCdsYWJlbCcsdGV4dCk7ZS5hcHBlbmQoaW5wdXQpO3JldHVybiBlO307CiAgY29uc3QgbG9naW49bWFrZSgnYnV0dG9uJywnSW5pY2lhciBzZXNpw7NuIFFBJyk7bG9naW4udHlwZT0nYnV0dG9uJzsKICBjb25zdCByZWZyZXNoPW1ha2UoJ2J1dHRvbicsJ0NvbnN1bHRhciBmYXZvcml0bycpO2NvbnN0IG1hcms9bWFrZSgnYnV0dG9uJywnTWFyY2FyIGZhdm9yaXRvJyk7Y29uc3QgdW5tYXJrPW1ha2UoJ2J1dHRvbicsJ1F1aXRhciBmYXZvcml0bycpO2NvbnN0IGxvZ291dD1tYWtlKCdidXR0b24nLCdDZXJyYXIgeSBib3JyYXIgc2VzacOzbicpOwogIGZvcihjb25zdCBiIG9mIFtyZWZyZXNoLG1hcmssdW5tYXJrLGxvZ291dF0pYi50eXBlPSdidXR0b24nOwogIGZvcm0uYXBwZW5kKGxhYmVsKCdDdWVudGEgUUEnLHNlbGVjdCksbGFiZWwoJ0NvbnRyYXNlw7FhIFFBJyxwYXNzd29yZCksbGFiZWwoJ0NsYXZlIHdlYiBRQScsYXBpKSxsb2dpbik7CiAgcm9vdC5hcHBlbmQoaCx3YXJuaW5nLHN0YXR1cyxmb3JtLHJlZnJlc2gsbWFyayx1bm1hcmssbG9nb3V0KTsKICBmdW5jdGlvbiByZW5kZXIoKXsKICAgIGZvcm0uaGlkZGVuPSEhY2xpZW50OwogICAgbG9naW4uZGlzYWJsZWQ9YnVzeXx8IWVuYWJsZWQ7cmVmcmVzaC5kaXNhYmxlZD1idXN5fHwhY2xpZW50fHwhZW5hYmxlZDsKICAgIG1hcmsuZGlzYWJsZWQ9YnVzeXx8IWN1cnJlbnR8fGN1cnJlbnQuZmF2b3JpdGU7dW5tYXJrLmRpc2FibGVkPWJ1c3l8fCFjdXJyZW50fHwhY3VycmVudC5mYXZvcml0ZTsKICAgIGxvZ291dC5kaXNhYmxlZD0hY2xpZW50OwogIH0KICBmdW5jdGlvbiBzaG93KHYpe2N1cnJlbnQ9djtzdGF0dXMudGV4dENvbnRlbnQ9KHYuY29uZmxpY3Q/J0NvbmZsaWN0bzsgZXN0YWRvIGFjdHVhbGl6YWRvLiAnOicnKSsnRmF2b3JpdG86ICcrKHYuZmF2b3JpdGU/J1PDjSc6J05PJykrJyDCtyByZXZpc2nDs24gJyt2LnJldmlzaW9uO29uQXV0aGVudGljYXRlZCh2KTt9CiAgZnVuY3Rpb24gd2lwZSgpe3Bhc3N3b3JkLnZhbHVlPScnO2FwaS52YWx1ZT0nJztjdXJyZW50PW51bGw7fQogIGFzeW5jIGZ1bmN0aW9uIGZpbmlzaChtZXNzYWdlPSdTZXNpw7NuIGNlcnJhZGEuJyl7CiAgICBjb25zdCBjPWNsaWVudDtlcG9jaCsrO2NsaWVudD1udWxsO2J1c3k9ZmFsc2U7Y2xlYXJUaW1lb3V0KGV4cGlyeVRpbWVyKTtleHBpcnlUaW1lcj1udWxsO3dpcGUoKTtzdGF0dXMudGV4dENvbnRlbnQ9bWVzc2FnZTtyZW5kZXIoKTsKICAgIGlmKGMpYXdhaXQgYy5jbG9zZSgpOwogIH0KICBhc3luYyBmdW5jdGlvbiBleGVjdXRlKGZuLHtsb2dpbkF0dGVtcHQ9ZmFsc2V9PXt9KXsKICAgIGlmKGJ1c3l8fHVubW91bnRlZHx8IWVuYWJsZWQpcmV0dXJuOwogICAgY29uc3QgZT1lcG9jaDtidXN5PXRydWU7cmVuZGVyKCk7CiAgICB0cnl7Y29uc3Qgdj1hd2FpdCBmbigpO2lmKGU9PT1lcG9jaCYmIXVubW91bnRlZClzaG93KHYpO30KICAgIGNhdGNoe2lmKGU9PT1lcG9jaCYmIXVubW91bnRlZCl7CiAgICAgIGlmKGxvZ2luQXR0ZW1wdClhd2FpdCBmaW5pc2goJ0luaWNpbyBRQSBubyB2YWxpZGFkby4nKTtlbHNle2N1cnJlbnQ9bnVsbDtzdGF0dXMudGV4dENvbnRlbnQ9J1NpbiBjb25maXJtYWNpw7NuLiBDb25zdWx0ZSBlbCBlc3RhZG8gbyBjaWVycmUgc2VzacOzbjsgbmluZ3VuYSBlc2NyaXR1cmEgc2UgcmVpbnRlbnRhIGF1dG9tw6F0aWNhbWVudGUuJztvbkF1dGhlbnRpY2F0ZWQobnVsbCk7fQogICAgfX0KICAgIGZpbmFsbHl7aWYoZT09PWVwb2NoJiYhdW5tb3VudGVkKXtidXN5PWZhbHNlO3JlbmRlcigpO319CiAgfQogIGZ1bmN0aW9uIHN0YXJ0KCl7aWYoIWVuYWJsZWR8fGJ1c3l8fGNsaWVudClyZXR1cm47CiAgICBjb25zdCBwPXBhc3N3b3JkLnZhbHVlLGs9YXBpLnZhbHVlO3dpcGUoKTtjbGllbnQ9Y3JlYXRlUWFDbGllbnQoe2VuYWJsZWR9KTsKICAgIGV4cGlyeVRpbWVyPXNldFRpbWVvdXQoKCk9Pnt2b2lkIGZpbmlzaCgnU2VzacOzbiBRQSBmaW5hbGl6YWRhIHBvciB0aWVtcG8gbcOheGltby4nKTt9LDYwMDAwMCk7CiAgICBleGVjdXRlKCgpPT5jbGllbnQuc2lnbkluKHNlbGVjdC52YWx1ZSxwLGspLHtsb2dpbkF0dGVtcHQ6dHJ1ZX0pOwogIH0KICBsb2dpbi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsc3RhcnQpOwogIGZvcihjb25zdCBpbnB1dCBvZiBbcGFzc3dvcmQsYXBpXSlpbnB1dC5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJyxlPT57aWYoZS5rZXk9PT0nRW50ZXInKXtlLnByZXZlbnREZWZhdWx0KCk7c3RhcnQoKTt9fSk7CiAgcmVmcmVzaC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsKCk9PmV4ZWN1dGUoKCk9PmNsaWVudC5yZWFkKCkpKTsKICBmdW5jdGlvbiB1cGRhdGUodmFsdWUpe2lmKCFjdXJyZW50fHwhY2xpZW50KXJldHVybjtjb25zdCByZXY9Y3VycmVudC5yZXZpc2lvbixpZD1vcGVyYXRpb25JZCgpO2V4ZWN1dGUoKCk9PmNsaWVudC53cml0ZSh2YWx1ZSxyZXYsaWQpKTt9CiAgbWFyay5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsKCk9PnVwZGF0ZSh0cnVlKSk7dW5tYXJrLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywoKT0+dXBkYXRlKGZhbHNlKSk7CiAgbG9nb3V0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywoKT0+ZmluaXNoKCkpOwogIGlmKGVuYWJsZWQpc3RhdHVzLnRleHRDb250ZW50PSdJbmljaWUgc2VzacOzbiBjb24gbGEgY3VlbnRhIGZpY3RpY2lhIFFBLic7CiAgcmVuZGVyKCk7CiAgcmV0dXJuIGFzeW5jKCk9Pnt1bm1vdW50ZWQ9dHJ1ZTthd2FpdCBmaW5pc2goKTtyb290LnJlcGxhY2VDaGlsZHJlbigpO307Cn0K"],"/qa/sync/ui/pwa/":["text/html; charset=utf-8","PCFkb2N0eXBlIGh0bWw+CjxodG1sIGxhbmc9ImVzLUNMIj4KPGhlYWQ+CiAgPG1ldGEgY2hhcnNldD0idXRmLTgiPgogIDxtZXRhIG5hbWU9InZpZXdwb3J0IiBjb250ZW50PSJ3aWR0aD1kZXZpY2Utd2lkdGgsIGluaXRpYWwtc2NhbGU9MSwgdmlld3BvcnQtZml0PWNvdmVyIj4KICA8bWV0YSBuYW1lPSJ0aGVtZS1jb2xvciIgY29udGVudD0iIzA5MTcyOSI+CiAgPG1ldGEgbmFtZT0iZGVzY3JpcHRpb24iIGNvbnRlbnQ9IlVuaXZlcnNvIGRlIFVub3MgeSBDZXJvcy4gQWNhZGVtaWEgbcOzdmlsIHkgY29tdW5pZGFkIGVkdWNhdGl2YS4iPgogIDxtZXRhIG5hbWU9ImNvbG9yLXNjaGVtZSIgY29udGVudD0iZGFyayBsaWdodCI+CiAgPGxpbmsgcmVsPSJtYW5pZmVzdCIgaHJlZj0iLi9tYW5pZmVzdC53ZWJtYW5pZmVzdCI+CiAgPGxpbmsgcmVsPSJpY29uIiB0eXBlPSJpbWFnZS9wbmciIGhyZWY9Ii4vaWNvbnMvaWNvbi0xOTIucG5nIj4KICA8bGluayByZWw9ImFwcGxlLXRvdWNoLWljb24iIGhyZWY9Ii4vaWNvbnMvaWNvbi0xOTIucG5nIj4KICA8bGluayByZWw9InN0eWxlc2hlZXQiIGhyZWY9Ii4vc3R5bGVzLmNzcyI+CiAgPHRpdGxlPlVuaXZlcnNvIGRlIFVub3MgeSBDZXJvcyDCtyBBY2FkZW1pYSBtw7N2aWw8L3RpdGxlPgo8L2hlYWQ+Cjxib2R5PgogIDxhIGNsYXNzPSJza2lwLWxpbmsiIGhyZWY9IiNtYWluIj5JciBhbCBjb250ZW5pZG88L2E+CiAgPGRpdiBjbGFzcz0ic2hlbGwiPgogICAgPGhlYWRlciBjbGFzcz0idG9wYmFyIj4KICAgICAgPGRpdiBjbGFzcz0iYnJhbmQiPjxkaXYgY2xhc3M9ImJyYW5kLWljb24iIGFyaWEtaGlkZGVuPSJ0cnVlIj4wMTwvZGl2PjxkaXY+PHN0cm9uZz5Vbml2ZXJzbyBkZTxicj5Vbm9zIHkgQ2Vyb3M8L3N0cm9uZz48c3Bhbj5BY2FkZW1pYSBtw7N2aWw8L3NwYW4+PC9kaXY+PC9kaXY+CiAgICAgIDxidXR0b24gaWQ9InRoZW1lIiBjbGFzcz0iaWNvbi1idXR0b24iIHR5cGU9ImJ1dHRvbiIgYXJpYS1sYWJlbD0iQ2FtYmlhciB0ZW1hIj7imIA8L2J1dHRvbj4KICAgIDwvaGVhZGVyPgogICAgPG1haW4gaWQ9Im1haW4iIHRhYmluZGV4PSItMSI+CiAgICAgIDxzZWN0aW9uIGNsYXNzPSJoZXJvIiBhcmlhLWxhYmVsPSJFc3RhZG8gZGUgbGEgYXBwIj4KICAgICAgICA8c3BhbiBjbGFzcz0iZXllYnJvdyI+QUNBREVNSUEgTcOTVklMIMK3IFFBIEZJQ1RJQ0lPPC9zcGFuPgogICAgICAgIDxoMT5BcHJlbmRlciB0ZWNub2xvZ8OtYSwgYSB0dSByaXRtby48L2gxPgogICAgICAgIDxwPkV4cGxvcmEgbGEgZXN0cnVjdHVyYSBkZSBhcHJlbmRpemFqZS4gRWwgYWNjZXNvIGEgdHUgY3VlbnRhIHkgY29udGVuaWRvIGRlbCBDbHViIGHDum4gbm8gZXN0w6EgaGFiaWxpdGFkby48L3A+CiAgICAgICAgPGRpdiBjbGFzcz0ibm90aWNlIiByb2xlPSJzdGF0dXMiPjxzcGFuIGNsYXNzPSJub3RpY2UtZG90IiBhcmlhLWhpZGRlbj0idHJ1ZSI+PC9zcGFuPjxzcGFuIGlkPSJjb25uZWN0aW9uLXN0YXRlIj5RQSBmaWN0aWNpbzogc2luIGNvbmV4acOzbiBhIGRhdG9zIHJlYWxlczwvc3Bhbj48L2Rpdj4KICAgICAgPC9zZWN0aW9uPgogICAgICA8c2VjdGlvbiBjbGFzcz0ic2VjdGlvbi1oZWFkIj48aDIgaWQ9InNlY3Rpb24tdGl0bGUiIHRhYmluZGV4PSItMSI+SW5pY2lvPC9oMj48L3NlY3Rpb24+CiAgICAgIDxzZWN0aW9uIGlkPSJ2aWV3IiBhcmlhLWxhYmVsbGVkYnk9InNlY3Rpb24tdGl0bGUiPjwvc2VjdGlvbj4KICAgIDwvbWFpbj4KICAgIDxuYXYgY2xhc3M9ImJvdHRvbW5hdiIgYXJpYS1sYWJlbD0iTmF2ZWdhY2nDs24gcHJpbmNpcGFsIj4KICAgICAgPGJ1dHRvbiBkYXRhLXBhZ2U9ImluaWNpbyIgYXJpYS1jdXJyZW50PSJwYWdlIiB0eXBlPSJidXR0b24iPjxzcGFuIGFyaWEtaGlkZGVuPSJ0cnVlIj7ijII8L3NwYW4+SW5pY2lvPC9idXR0b24+CiAgICAgIDxidXR0b24gZGF0YS1wYWdlPSJjdXJzb3MiIHR5cGU9ImJ1dHRvbiI+PHNwYW4gYXJpYS1oaWRkZW49InRydWUiPuKWozwvc3Bhbj5DdXJzb3M8L2J1dHRvbj4KICAgICAgPGJ1dHRvbiBkYXRhLXBhZ2U9ImJpYmxpb3RlY2EiIHR5cGU9ImJ1dHRvbiI+PHNwYW4gYXJpYS1oaWRkZW49InRydWUiPuKWpDwvc3Bhbj5CaWJsaW90ZWNhPC9idXR0b24+CiAgICAgIDxidXR0b24gZGF0YS1wYWdlPSJjb211bmlkYWQiIHR5cGU9ImJ1dHRvbiI+PHNwYW4gYXJpYS1oaWRkZW49InRydWUiPuKZpzwvc3Bhbj5Db211bmlkYWQ8L2J1dHRvbj4KICAgICAgPGJ1dHRvbiBkYXRhLXBhZ2U9Im1hcyIgdHlwZT0iYnV0dG9uIj48c3BhbiBhcmlhLWhpZGRlbj0idHJ1ZSI+4pi3PC9zcGFuPk3DoXM8L2J1dHRvbj4KICAgIDwvbmF2PgogIDwvZGl2PgogIDxzY3JpcHQgdHlwZT0ibW9kdWxlIiBzcmM9Ii4vYXBwLmpzIj48L3NjcmlwdD4KPC9ib2R5Pgo8L2h0bWw+Cg=="]});
