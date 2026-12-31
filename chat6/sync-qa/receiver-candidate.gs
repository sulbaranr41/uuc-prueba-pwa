// UUC CHAT 2: proyecto Apps Script QA separado. No instalar en el script web existente.
// Sólo miembros ficticios. Ninguna lectura de la base del Club, ningún pago.
const QA_AUD = 'UUC_CHAT2_QA_V1';
const QA_BOOK = 'UUC_QA_MEMBRESIAS_FICTICIAS_CHAT2';
const QA_UID = /^qa-[a-z0-9-]{1,100}$/;
const QA_ID = /^QA-[A-Z0-9-]{1,100}$/;
const QA_NONCE = /^[a-f0-9]{32}$/;
const QA_MAC = /^[A-Za-z0-9_-]{43}$/;
const QA_STATES = ['PENDIENTE','APROBADO','RECHAZADO','REVOCADO'];
const QA_ROLES = ['MIEMBRO','PREMIUM','ADMIN'];
function qaJson_(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
function qaMac_(secret, tuple) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(JSON.stringify(tuple),secret,Utilities.Charset.UTF_8)).replace(/=+$/,'');
}
function qaEqual_(a,b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d=0; for(let i=0;i<a.length;i++) d|=a.charCodeAt(i)^b.charCodeAt(i);
  return d===0;
}
function qaExact_(obj,keys) {
  return obj && typeof obj==='object' && !Array.isArray(obj) &&
    Object.keys(obj).sort().join('|')===keys.slice().sort().join('|');
}
function qaRows_(book,name,headers) {
  const sh=book.getSheetByName(name);
  if(!sh || sh.getLastColumn()!==headers.length || sh.getLastRow()<1 || sh.getLastRow()>501) throw Error('QA_SOURCE');
  const rows=sh.getRange(1,1,sh.getLastRow(),headers.length).getValues();
  if(JSON.stringify(rows.shift())!==JSON.stringify(headers)) throw Error('QA_SOURCE');
  return rows;
}
function qaResult_(estado,rol,vence,permiso) { return {estado:estado,rol:rol,premiumHasta:vence,permisoQA:permiso}; }
function qaResolve_(props,uid,now) {
  if(!QA_UID.test(uid)) throw Error('QA_UID');
  const id=props.getProperty('UUC_QA_SPREADSHEET_ID');
  if(!id) throw Error('QA_SOURCE');
  const book=SpreadsheetApp.openById(id);
  if(book.getName()!==QA_BOOK) throw Error('QA_SOURCE');
  const marker=qaRows_(book,'QA_META',['TIPO']);
  if(marker.length!==1 || marker[0][0]!=='SOLO_DATOS_FICTICIOS_V1') throw Error('QA_SOURCE');
  const links=qaRows_(book,'QA_UID_LINKS',['UID','MIEMBRO_ID','ESTADO']);
  const members=qaRows_(book,'QA_MIEMBROS',['ID','ESTADO','ROL','ADMINISTRADOR']);
  const premiums=qaRows_(book,'QA_PREMIUM',['MIEMBRO_ID','ESTADO','HASTA_EPOCH','FUENTE']);
  // Fail closed on inconsistent links or records; no automatic linking by email.
  const unique=(rows,col)=>new Set(rows.map(r=>r[col])).size===rows.length;
  if(!unique(links,0)||!unique(links,1)||!unique(members,0)||!unique(premiums,0)) throw Error('QA_DUPLICADO');
  if(links.some(r=>!QA_UID.test(r[0])||!QA_ID.test(r[1])||!['ACTIVO','REVOCADO'].includes(r[2])) ||
     members.some(r=>!QA_ID.test(r[0])||!QA_STATES.includes(r[1])||!QA_ROLES.includes(r[2])||!['SI','NO'].includes(r[3])) ||
     premiums.some(r=>!QA_ID.test(r[0])||!['ACTIVO','GRACIA','PAUSADO','REVOCADO'].includes(r[1])||!Number.isSafeInteger(r[2])||r[2]<=0||r[3]!=='QA_FICTICIA')) throw Error('QA_SOURCE');
  if(links.some(r=>!members.some(m=>m[0]===r[1]))||premiums.some(r=>!members.some(m=>m[0]===r[0]))) throw Error('QA_SOURCE');
  const link=links.find(r=>r[0]===uid);
  if(!link) return qaResult_('SIN_VINCULO',null,null,false);
  if(link[2]!=='ACTIVO') return qaResult_('REVOCADO',null,null,false);
  const m=members.find(r=>r[0]===link[1]);
  if(m[1]!=='APROBADO') return qaResult_(m[1],null,null,false);
  if((m[2]==='ADMIN') !== (m[3]==='SI')) throw Error('QA_ADMIN_INCONSISTENTE');
  if(m[2]==='ADMIN') return qaResult_('APROBADO','ADMINISTRADOR',null,true);
  const p=premiums.find(r=>r[0]===m[0]);
  if(m[2]==='PREMIUM' && p && ['ACTIVO','GRACIA'].includes(p[1]) && p[2]>now) return qaResult_('APROBADO','PREMIUM',p[2],true);
  return qaResult_('APROBADO','ESTANDAR',null,true);
}
function doGet() {return qaJson_({ok:false,error:'QA_SOLO_POST',accesoPrivado:false});}
function doPost(e) {
  try {
    const p=e&&e.postData;
    if(p&&typeof p.contents==='string'&&p.contents.length<=2048&&QA_SYNC_OPS.includes(JSON.parse(p.contents).op))return qaSyncPost_(e);
  } catch(_) {}

  try {
    const props=PropertiesService.getScriptProperties();
    if(props.getProperty('UUC_QA_ENABLED')!=='true') throw Error('QA_DISABLED');
    const secret=props.getProperty('UUC_QA_S2S_KEY');
    const kid=props.getProperty('UUC_QA_S2S_KID');
    if(!QA_MAC.test(secret||'')||!kid||!/^qa-[a-z0-9-]{1,40}$/.test(kid)) throw Error('QA_CONFIG');
    const post=e&&e.postData;
    if(!post||!/^application\/json(?:\s*;.*)?$/i.test(post.type||'')||typeof post.contents!=='string'||post.contents.length>2048) throw Error('QA_REQUEST');
    const r=JSON.parse(post.contents),now=Math.floor(Date.now()/1000);
    if(!qaExact_(r,['aud','op','kid','ts','nonce','uid','mac'])||r.aud!==QA_AUD||r.op!=='membership.read'||r.kid!==kid||
       typeof r.uid!=='string'||!QA_UID.test(r.uid)||typeof r.nonce!=='string'||!QA_NONCE.test(r.nonce)||
       !Number.isSafeInteger(r.ts)||r.ts<now-60||r.ts>now+5||typeof r.mac!=='string'||!QA_MAC.test(r.mac)) throw Error('QA_REQUEST');
    if(!qaEqual_(r.mac,qaMac_(secret,[QA_AUD,'request',r.op,kid,r.ts,r.nonce,r.uid]))) throw Error('QA_SIGNATURE');
    const lock=LockService.getScriptLock();
    if(!lock.tryLock(2000)) throw Error('QA_LOCK');
    let result;
    try {
      const fresh=Math.floor(Date.now()/1000);
      if(r.ts<fresh-60||r.ts>fresh+5) throw Error('QA_EXPIRED');
      const raw=props.getProperty('UUC_QA_NONCES');
      const old=raw===null?[]:JSON.parse(raw);
      if(!Array.isArray(old)||old.length>100||old.some(x=>!Array.isArray(x)||x.length!==2||!QA_NONCE.test(x[0])||!Number.isSafeInteger(x[1]))) throw Error('QA_LEDGER');
      const ledger=old.filter(x=>x[1]>=fresh);
      if(ledger.some(x=>x[0]===r.nonce)||ledger.length>=100) throw Error('QA_REPLAY_OR_CAPACITY');
      ledger.push([r.nonce,r.ts+60]);
      props.setProperty('UUC_QA_NONCES',JSON.stringify(ledger));
      result=qaResolve_(props,r.uid,fresh);
    } finally {lock.releaseLock();}
    const ts=Math.floor(Date.now()/1000);
    const signed=[QA_AUD,'response',r.op,kid,r.nonce,r.uid,ts,result.estado,result.rol,result.premiumHasta,result.permisoQA];
    return qaJson_({ok:true,aud:QA_AUD,op:r.op,kid:kid,nonce:r.nonce,ts:ts,result:result,mac:qaMac_(secret,signed)});
  } catch (_) {
    // Same response for failures; no tokens, UID, internal errors or private values are logged.
    return qaJson_({ok:false,error:'QA_DENEGADO',accesoPrivado:false});
  }
}


// Extension only for the isolated synthetic membership receiver. Same QA book.
// Deploy as a new QA version; existing membership endpoint remains unchanged.
const QA_SYNC_AUD = 'UUC_CHAT6_SYNC_QA_V1';
const QA_SYNC_OPS = ['favorite.read','favorite.write'];
const QA_SYNC_ID = /^[a-f0-9]{32}$/;
const QA_SYNC_MAX_REV = 1000000;
function qaSyncResult_(code, membership, row) {
  return {code:code,estado:membership.estado,rol:membership.rol,permisoQA:membership.permisoQA,
    favorite:row?row[1]==='SI':null,revision:row?row[2]:null};
}
function qaSyncRows_(props) {
  const id=props.getProperty('UUC_QA_SPREADSHEET_ID');
  if(!id)throw Error('QA_SOURCE');
  const book=SpreadsheetApp.openById(id);
  if(book.getName()!==QA_BOOK)throw Error('QA_SOURCE');
  const marker=qaRows_(book,'QA_META',['TIPO']);
  if(marker.length!==1||marker[0][0]!=='SOLO_DATOS_FICTICIOS_V1')throw Error('QA_SOURCE');
  const rows=qaRows_(book,'QA_SYNC_FAVORITO',['UID','FAVORITO_FICTICIO','REVISION','ULTIMA_OPERACION','REVISION_ANTERIOR']);
  if(new Set(rows.map(x=>x[0])).size!==rows.length ||
     rows.some(x=>!QA_UID.test(x[0])||!['SI','NO'].includes(x[1])||
       !Number.isSafeInteger(x[2])||x[2]<0||x[2]>QA_SYNC_MAX_REV||
       (x[2]===0?(x[3]!==''||x[4]!==-1):(!QA_SYNC_ID.test(x[3])||x[4]!==x[2]-1))))throw Error('QA_SOURCE');
  return {rows:rows,sheet:book.getSheetByName('QA_SYNC_FAVORITO')};
}
function qaSyncOperation_(props,r,now) {
  // Only server-resolved member identity; no client-supplied uid, role or resource identifier.
  const membership=qaResolve_(props,r.uid,now);
  if(Math.floor(Date.now()/1000)>=r.notAfter)throw Error('QA_EXPIRED');
  if(!membership.permisoQA||membership.estado!=='APROBADO')return qaSyncResult_('DENEGADO',membership,null);
  const data=qaSyncRows_(props);
  const i=data.rows.findIndex(x=>x[0]===r.uid);
  if(i===-1)throw Error('QA_SYNC_UNPROVISIONED');
  const row=data.rows[i];
  if(r.op==='favorite.read')return qaSyncResult_('OK',membership,row);
  if(row[3]===r.operationId){
    // Only latest exact operation may be acknowledged again, never re-applied.
    return qaSyncResult_(row[4]===r.expectedRevision&&(row[1]==='SI')===r.favorite?'OK':'CONFLICTO',membership,row);
  }
  if(row[2]!==r.expectedRevision||row[2]===QA_SYNC_MAX_REV)return qaSyncResult_('CONFLICTO',membership,row);
  const next=[r.uid,r.favorite?'SI':'NO',row[2]+1,r.operationId,row[2]];
  // Single range update, same Apps Script lock that protects the nonce ledger.
  // The sheet must never be edited by another script or a person during a sync test.
  const target=data.sheet.getRange(i+2,1,1,5);
  const finalMembership=qaResolve_(props,r.uid,Math.floor(Date.now()/1000));
  if(!finalMembership.permisoQA||finalMembership.estado!=='APROBADO')return qaSyncResult_('DENEGADO',finalMembership,null);
  if(Math.floor(Date.now()/1000)>=r.notAfter)throw Error('QA_EXPIRED');
  target.setValues([next]);
  SpreadsheetApp.flush();
  return qaSyncResult_('OK',finalMembership,next);
}
function qaSyncPost_(e) {
  try {
    const props=PropertiesService.getScriptProperties();
    if(props.getProperty('UUC_QA_ENABLED')!=='true'||props.getProperty('UUC_QA_SYNC_ENABLED')!=='true')throw Error('QA_DISABLED');
    const secret=props.getProperty('UUC_QA_SYNC_S2S_KEY'),kid=props.getProperty('UUC_QA_SYNC_S2S_KID');
    if(!QA_MAC.test(secret||'')||!/^qa-[a-z0-9-]{1,40}$/.test(kid||'')||secret===props.getProperty('UUC_QA_S2S_KEY')||kid===props.getProperty('UUC_QA_S2S_KID'))throw Error('QA_CONFIG');
    const post=e&&e.postData;
    if(!post||!/^application\/json(?:\s*;.*)?$/i.test(post.type||'')||typeof post.contents!=='string'||post.contents.length>2048)throw Error('QA_REQUEST');
    const r=JSON.parse(post.contents),now=Math.floor(Date.now()/1000);
    if(!qaExact_(r,['aud','op','kid','ts','notAfter','nonce','uid','favorite','expectedRevision','operationId','mac'])||
       r.aud!==QA_SYNC_AUD||!QA_SYNC_OPS.includes(r.op)||r.kid!==kid||typeof r.uid!=='string'||!QA_UID.test(r.uid)||
       typeof r.nonce!=='string'||!QA_NONCE.test(r.nonce)||!Number.isSafeInteger(r.ts)||r.ts<now-12||r.ts>now+5||!Number.isSafeInteger(r.notAfter)||r.notAfter<=r.ts||r.notAfter>r.ts+12||now>=r.notAfter||
       typeof r.mac!=='string'||!QA_MAC.test(r.mac))throw Error('QA_REQUEST');
    if(r.op==='favorite.read'?(r.favorite!==null||r.expectedRevision!==null||r.operationId!==null):
       (typeof r.favorite!=='boolean'||!Number.isSafeInteger(r.expectedRevision)||r.expectedRevision<0||r.expectedRevision>QA_SYNC_MAX_REV||
        typeof r.operationId!=='string'||!QA_SYNC_ID.test(r.operationId)))throw Error('QA_REQUEST');
    const tuple=[QA_SYNC_AUD,'request',r.op,kid,r.ts,r.notAfter,r.nonce,r.uid,r.favorite,r.expectedRevision,r.operationId];
    if(!qaEqual_(r.mac,qaMac_(secret,tuple)))throw Error('QA_SIGNATURE');
    const lock=LockService.getScriptLock();
    if(!lock.tryLock(2000))throw Error('QA_LOCK');
    let result;
    try{
      const fresh=Math.floor(Date.now()/1000);
      if(r.ts<fresh-12||r.ts>fresh+5||fresh>=r.notAfter)throw Error('QA_EXPIRED');
      // Shared existing replay ledger; never start a separate ledger or allow nonce reuse across operations.
      const raw=props.getProperty('UUC_QA_NONCES'),old=raw===null?[]:JSON.parse(raw);
      if(!Array.isArray(old)||old.length>100||old.some(x=>!Array.isArray(x)||x.length!==2||!QA_NONCE.test(x[0])||!Number.isSafeInteger(x[1])))throw Error('QA_LEDGER');
      const ledger=old.filter(x=>x[1]>=fresh);
      if(ledger.some(x=>x[0]===r.nonce)||ledger.length>=100)throw Error('QA_REPLAY_OR_CAPACITY');
      ledger.push([r.nonce,r.ts+60]);props.setProperty('UUC_QA_NONCES',JSON.stringify(ledger));
      result=qaSyncOperation_(props,r,fresh);
    }finally{lock.releaseLock();}
    const ts=Math.floor(Date.now()/1000);
    const signed=[QA_SYNC_AUD,'response',r.op,kid,r.nonce,r.uid,ts,r.notAfter,result.code,result.estado,result.rol,result.permisoQA,result.favorite,result.revision];
    return qaJson_({ok:true,aud:QA_SYNC_AUD,op:r.op,kid:kid,nonce:r.nonce,ts:ts,result:result,mac:qaMac_(secret,signed)});
  }catch(_){return qaJson_({ok:false,error:'QA_DENEGADO',accesoPrivado:false});}
}
