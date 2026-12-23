// UUC — candidato de integración aislado, derivado del Worker entregado por el titular.
// Variante QA de identidad exclusivamente; nunca autoriza membresías ni entrega datos privados.
const ORIGIN = 'https://uuc-puente-qa.sulbaranr41.workers.dev';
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
export default {
  async fetch(request,env) {
    const url = new URL(request.url), origin = request.headers.get('Origin') || '';
    if (origin && origin !== ORIGIN) return json({ok:false,error:'ORIGEN_NO_PERMITIDO'},403);
    if (request.method === 'GET' && url.pathname === '/qa/login') return loginPage();
    if (request.method === 'GET' && url.pathname === '/qa/login.js') return loginScript();
    if (request.method === 'OPTIONS') {
      if (origin !== ORIGIN || (!['/auth/check','/health'].includes(url.pathname))) return json({ok:false,error:'ACCESO_NO_HABILITADO'},403,origin);
      return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Max-Age':'600','Vary':'Origin','Cache-Control':'no-store'}});
    }
    if (request.method === 'GET' && url.pathname === '/integracion/diagnostico') return json({ok:false,error:'INTEGRACION_NO_HABILITADA',componente:'Diagnostico de integracion',datos:'ficticios',integracionHabilitada:false,membresias:'bloqueadas',version:'1.0.0'},403,origin);
    if (request.method === 'GET' && url.pathname === '/health') return json({ok:true,servicio:'Universo de Unos y Ceros',componente:'Puente HTTPS',estado:'operativo',autenticacion:'verificacion_preparada',datosPrivados:'bloqueados',version:'qa-identidad-1.5.0-revocacion'},200,origin);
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
  <main><h1>UUC — Diagnóstico de identidad QA</h1><p>Solo cuenta ficticia QA. No usar cuentas de producción. No verifica membresías. Mantiene el token únicamente en memoria de esta página para revalidación QA, sin guardarlo ni mostrarlo.</p>
  <form id="qa" method="post" autocomplete="off"><p><label>Clave API web Firebase QA <input id="api" type="password" required autocomplete="off"></label></p><p>Cuenta de prueba: qa-estandar@example.com</p><p><label>Contraseña de prueba <input id="password" type="password" required autocomplete="off"></label></p><button type="submit" disabled>Comprobar identidad</button></form><p><button id="recheck" type="button" disabled>Revalidar identidad anterior</button> <button id="clear" type="button" disabled>Borrar identidad de prueba</button></p><fieldset id="rotation" disabled><legend>Revocación QA mediante cambio de contraseña</legend><p>Solo cuenta ficticia previamente verificada. La nueva contraseña reemplaza la anterior.</p><p><label>Clave API web Firebase QA <input id="rotationApi" type="password" autocomplete="off"></label></p><p><label>Nueva contraseña QA <input id="newPassword" type="password" autocomplete="new-password"></label></p><p><label>Confirmar nueva contraseña QA <input id="confirmPassword" type="password" autocomplete="new-password"></label></p><button id="rotate" type="button">Cambiar contraseña QA</button></fieldset><p id="status" role="status" aria-live="polite"></p></main></body></html>`,
    {headers:qaHeaders('text/html; charset=utf-8')});
}
function loginScript() {
  return new Response(`'use strict';
const form=document.getElementById('qa'), button=form.querySelector('button'), status=document.getElementById('status');
const recheck=document.getElementById('recheck'), clear=document.getElementById('clear');
const rotation=document.getElementById('rotation'),rotate=document.getElementById('rotate');
let priorToken='', priorVerified=false, busy=false, generation=0;
function controls(){button.disabled=busy;recheck.disabled=busy||!priorToken;clear.disabled=busy||!priorToken;rotation.disabled=busy||!priorToken||!priorVerified;}
function discard(){generation++;priorToken='';priorVerified=false;controls();}
async function check(token){
  const response=await fetch('/auth/check',{method:'POST',headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error'});
  const result=await response.json();
  const valid=response.ok&&result.identidad==='verificada'&&result.accesoPrivado===false;
  if(valid)
    status.textContent='Identidad QA verificada. Membresía no validada. Acceso privado bloqueado.';
  else status.textContent='Puente no validado (HTTP '+response.status+'). Etapa: '+(result.etapa||'NO_DISPONIBLE')+'. Acceso privado bloqueado.';
  return valid;
}
form.addEventListener('submit',async(event)=>{
  event.preventDefault(); if(busy)return; discard();const attempt=generation;busy=true;controls();status.textContent='Comprobando...';
  const apiInput=document.getElementById('api'),input=document.getElementById('password');
  const api=apiInput.value.trim(); let password=input.value;input.value='';apiInput.value='';
  try {
    if(!/^AIza[A-Za-z0-9_-]{20,80}$/.test(api)) throw new Error('Configuración web inválida');
    const reply=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(api),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'qa-estandar@example.com',password,returnSecureToken:true}),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
    password='';
    if(!reply.ok) {status.textContent='Firebase no autorizó el inicio de sesión.'; return;}
    const data=await reply.json();
    if(typeof data.idToken!=='string')throw new Error('Respuesta inválida');
    if(attempt!==generation)return;
    priorToken=data.idToken;
    const valid=await check(priorToken);if(attempt===generation)priorVerified=valid;
  }catch{status.textContent='No se pudo completar la comprobación. Acceso privado bloqueado.';}
  finally{password='';busy=false;controls();}
});
recheck.addEventListener('click',async()=>{
  if(busy||!priorToken)return;busy=true;controls();status.textContent='Revalidando el mismo token QA...';
  try{priorVerified=await check(priorToken);}catch{status.textContent='No se pudo revalidar. Acceso privado bloqueado.';}
  finally{busy=false;controls();}
});
rotate.addEventListener('click',async()=>{
  if(busy||!priorToken||!priorVerified)return;
  const apiInput=document.getElementById('rotationApi'),newInput=document.getElementById('newPassword'),confirmInput=document.getElementById('confirmPassword');
  const api=apiInput.value.trim();let password=newInput.value,confirmation=confirmInput.value;
  apiInput.value='';newInput.value='';confirmInput.value='';
  if(!/^AIza[A-Za-z0-9_-]{20,80}$/.test(api)||password.length<12||password!==confirmation){password='';confirmation='';status.textContent='Configuración inválida o contraseñas no coinciden. Usa al menos 12 caracteres.';return;}
  confirmation='';busy=true;priorVerified=false;controls();status.textContent='Cambiando contraseña de cuenta ficticia QA...';
  try{
    const reply=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:update?key='+encodeURIComponent(api),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:priorToken,password,returnSecureToken:true}),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
    password='';
    if(!reply.ok){status.textContent='Firebase no confirmó el cambio (HTTP '+reply.status+'). Acceso privado bloqueado.';return;}
    if(reply.body)await reply.body.cancel().catch(()=>{});
    status.textContent='Contraseña QA cambiada. Revalida la identidad anterior sin iniciar sesión.';
  }catch{status.textContent='No se pudo confirmar el cambio. No repitas automáticamente. Acceso privado bloqueado.';}
  finally{password='';confirmation='';busy=false;controls();}
});
clear.addEventListener('click',()=>{if(!busy){discard();status.textContent='Identidad de prueba eliminada de memoria. Acceso privado bloqueado.';}});
window.addEventListener('pagehide',discard);
controls();`,{headers:qaHeaders('text/javascript; charset=utf-8')});
}
