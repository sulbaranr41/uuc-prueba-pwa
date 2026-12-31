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
