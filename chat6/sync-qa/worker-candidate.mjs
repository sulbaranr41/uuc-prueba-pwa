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

const SYNC_ASSETS = Object.freeze({});
