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
