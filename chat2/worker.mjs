import {queryQaMembership} from './qa/transport.mjs';
// UUC — candidato de integración aislado, derivado del Worker entregado por el titular.
// No desplegar; no autoriza membresías ni entrega datos privados.
const ORIGIN = 'https://sulbaranr41.github.io';
const PROJECT = 'club-de-los-mil-uuc';
const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const OAUTH_URL = 'https://oauth2.googleapis.com/token';
const LOOKUP_URL = 'https://identitytoolkit.googleapis.com/v1/projects/' + PROJECT + '/accounts:lookup';
const encoder = new TextEncoder();
const unavailable = () => new Error('VERIFICACION_NO_DISPONIBLE');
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
function b64(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
}
function encodePart(value) { return b64(encoder.encode(JSON.stringify(value))); }
function decodePart(segment) {
  const value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(base64urlBytes(segment)));
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid();
  return value;
}
async function requestJson(url, options) {
  try {
    const response = await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw unavailable();
    return await response.json();
  } catch { throw unavailable(); }
}
async function loadKeys(refresh = false) {
  // Respect origin cache lifetime; on unknown kid request a fresh key set once.
  return requestJson(JWKS_URL, refresh ? {cache:'no-store'} : {cf:{cacheEverything:true}});
}
function findKey(jwks, kid) {
  if (!Array.isArray(jwks?.keys)) throw unavailable();
  const matches = jwks.keys.filter(k => k?.kid === kid && k.kty === 'RSA' &&
    (!k.alg || k.alg === 'RS256') && (!k.use || k.use === 'sig') &&
    typeof k.n === 'string' && typeof k.e === 'string');
  if (matches.length > 1) throw unavailable();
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
  } catch { throw unavailable(); }
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',publicKey,base64urlBytes(sigB64),encoder.encode(headerB64+'.'+payloadB64))) throw invalid();
  return { uid: claims.sub, authTime: claims.auth_time, expiresAt: claims.exp };
}
async function obtainAdminAccessToken(env) {
  const email = env?.UUC_FIREBASE_ADMIN_CLIENT_EMAIL;
  const pem = env?.UUC_FIREBASE_ADMIN_PRIVATE_KEY;
  if (typeof email !== 'string' || !email.endsWith('.iam.gserviceaccount.com') || typeof pem !== 'string') throw unavailable();
  try {
    const der = Uint8Array.from(atob(pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,'')),c=>c.charCodeAt(0));
    const key = await crypto.subtle.importKey('pkcs8',der,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
    const iat = Math.floor(Date.now()/1000);
    const jwt = encodePart({alg:'RS256',typ:'JWT'})+'.'+encodePart({iss:email,scope:'https://www.googleapis.com/auth/identitytoolkit',aud:OAUTH_URL,iat,exp:iat+300});
    const signature = b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,encoder.encode(jwt))));
    const result = await requestJson(OAUTH_URL,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:jwt+'.'+signature})});
    if (typeof result?.access_token !== 'string' || !result.access_token || result.token_type?.toLowerCase() !== 'bearer') throw unavailable();
    return result.access_token;
  } catch { throw unavailable(); }
}
async function checkAccount(identity,env) {
  const access = await obtainAdminAccessToken(env);
  const result = await requestJson(LOOKUP_URL,{method:'POST',headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},
    body:JSON.stringify({localId:[identity.uid]})});
  if (!Array.isArray(result?.users) || result.users.length !== 1 || result.users[0]?.localId !== identity.uid) throw invalid();
  const account = result.users[0];
  if (account.disabled === true) throw invalid();
  // REST omits boolean false in some responses. Unexpected formats fail closed.
  if (account.disabled !== undefined && account.disabled !== false) throw unavailable();
  if (typeof account.validSince !== 'string' || !/^\d+$/.test(account.validSince)) throw unavailable();
  const validSince = Number(account.validSince);
  if (!Number.isSafeInteger(validSince) || validSince <= 0) throw unavailable();
  if (identity.authTime < validSince || identity.expiresAt <= Math.floor(Date.now()/1000)) throw invalid();
}
export default {
  async fetch(request,env) {
    const url = new URL(request.url), origin = request.headers.get('Origin') || '';
    if (origin && origin !== ORIGIN) return json({ok:false,error:'ORIGEN_NO_PERMITIDO'},403);
    if (request.method === 'OPTIONS') {
      if (origin !== ORIGIN || (!['/auth/check','/health'].includes(url.pathname) && !(url.pathname==='/qa/membership/status' && env?.UUC_QA_MEMBERSHIP_ENABLED==='true'))) return json({ok:false,error:'ACCESO_NO_HABILITADO'},403,origin);
      return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Max-Age':'600','Vary':'Origin','Cache-Control':'no-store'}});
    }
    if (request.method === 'GET' && url.pathname === '/integracion/diagnostico') return json({ok:false,error:'INTEGRACION_NO_HABILITADA',componente:'Diagnostico de integracion',datos:'ficticios',integracionHabilitada:false,membresias:'bloqueadas',version:'1.0.0'},403,origin);
    if (request.method === 'GET' && url.pathname === '/health') return json({ok:true,servicio:'Universo de Unos y Ceros',componente:'Puente HTTPS',estado:'operativo',autenticacion:'verificacion_preparada',datosPrivados:'bloqueados',version:'1.1.0'},200,origin);
    if (request.method === 'POST' && url.pathname === '/qa/membership/status' && env?.UUC_QA_MEMBERSHIP_ENABLED === 'true') {
      const match = /^Bearer ([A-Za-z0-9._-]+)$/.exec(request.headers.get('Authorization') || '');
      if (!match) return json({ok:false,error:'TOKEN_REQUERIDO',accesoPrivado:false},401,origin);
      let identity;
      try {identity=await verifyFirebaseIdToken(match[1]);await checkAccount(identity,env);}
      catch(e){const transient=e?.message==='VERIFICACION_NO_DISPONIBLE';return json({ok:false,error:transient?'VERIFICACION_NO_DISPONIBLE':'TOKEN_INVALIDO',accesoPrivado:false},transient?503:401,origin);}
      try {
        const result=await queryQaMembership(identity,env);
        return json({ok:true,modo:'QA_FICTICIO',...result,accesoPrivado:false},result.permisoQA?200:403,origin);
      } catch {return json({ok:false,error:'QA_NO_DISPONIBLE',accesoPrivado:false},503,origin);}
    }
    if (request.method === 'POST' && url.pathname === '/auth/check') {
      const match = /^Bearer ([A-Za-z0-9._-]+)$/.exec(request.headers.get('Authorization') || '');
      if (!match) return json({ok:false,error:'TOKEN_REQUERIDO'},401,origin);
      try {
        const identity = await verifyFirebaseIdToken(match[1]);
        await checkAccount(identity,env);
        return json({ok:true,identidad:'verificada',membresia:'no_validada',accesoPrivado:false},200,origin);
      } catch(e) {
        const transient = e?.message === 'VERIFICACION_NO_DISPONIBLE';
        return json({ok:false,error:transient?'VERIFICACION_NO_DISPONIBLE':'TOKEN_INVALIDO'},transient?503:401,origin);
      }
    }
    return json({ok:false,error:'ACCESO_NO_HABILITADO',mensaje:'La integración privada aún no está activa.'},403,origin);
  }
};
