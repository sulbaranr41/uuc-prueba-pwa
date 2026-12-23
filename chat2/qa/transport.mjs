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
function exact(o,keys){return o && typeof o==='object' && !Array.isArray(o) && Object.keys(o).sort().join('|')===keys.slice().sort().join('|');}
export async function queryQaMembership(identity,env) {
  if(env?.UUC_QA_MEMBERSHIP_ENABLED!=='true'||!uidPattern.test(identity?.uid||'')) throw deny();
  const secret=env.UUC_QA_S2S_KEY,kid=env.UUC_QA_S2S_KID;
  if(!macPattern.test(secret||'')||!/^qa-[a-z0-9-]{1,40}$/.test(kid||'')) throw deny();
  let endpoint;
  try{endpoint=new URL(env.UUC_QA_APPS_SCRIPT_URL);}catch{throw deny();}
  if(endpoint.origin!=='https://script.google.com'||!/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint.pathname)||endpoint.search||endpoint.hash||endpoint.username||endpoint.password) throw deny();
  const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
  const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
  const ts=Math.floor(Date.now()/1000);
  const mac=b64(new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(JSON.stringify([AUD,'request',OP,kid,ts,nonce,identity.uid])))));
  const envelope={aud:AUD,op:OP,kid,ts,nonce,uid:identity.uid,mac};
  const signal=AbortSignal.timeout(6000);
  let response=await fetch(endpoint.href,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(envelope),redirect:'manual',signal});
  // Apps Script ContentService redirects once. Never forward request body, MAC or auth.
  if([301,302,303].includes(response.status)){
    let redirect;try{redirect=new URL(response.headers.get('Location'));}catch{throw deny();}
    if(redirect.origin!=='https://script.googleusercontent.com'||redirect.pathname!=='/macros/echo'||redirect.hash||redirect.username||redirect.password) throw deny();
    response=await fetch(redirect.href,{method:'GET',redirect:'error',signal});
  }
  if(!response.ok) throw deny();
  const raw=await response.text();
  if(raw.length>4096) throw deny();
  const r=JSON.parse(raw), now=Math.floor(Date.now()/1000);
  if(!exact(r,['ok','aud','op','kid','nonce','ts','result','mac'])||r.ok!==true||r.aud!==AUD||r.op!==OP||r.kid!==kid||r.nonce!==nonce||
     !Number.isSafeInteger(r.ts)||r.ts<ts-5||r.ts>now+5||now-r.ts>60||identity.expiresAt<=now||!macPattern.test(r.mac||'')) throw deny();
  const v=r.result;
  if(!exact(v,['estado','rol','premiumHasta','permisoQA'])||!states.includes(v.estado)||typeof v.permisoQA!=='boolean'||
     (v.estado==='APROBADO' ? (!v.permisoQA||!roles.includes(v.rol)) : (v.permisoQA||v.rol!==null))||
     (v.rol==='PREMIUM' ? (!Number.isSafeInteger(v.premiumHasta)||v.premiumHasta<=now) : v.premiumHasta!==null)) throw deny();
  const payload=[AUD,'response',OP,kid,nonce,identity.uid,r.ts,v.estado,v.rol,v.premiumHasta,v.permisoQA];
  if(!await crypto.subtle.verify('HMAC',key,unb64(r.mac),enc.encode(JSON.stringify(payload)))) throw deny();
  // No UID, member ID or claims in response, and NEVER grant private production access.
  return v;
}
