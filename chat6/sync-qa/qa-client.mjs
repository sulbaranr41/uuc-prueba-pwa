// QA only; derived from the existing Firebase authentication module.
// Firebase SDK instance and session kept in memory, never shared across clients.
const ORIGIN='https://uuc-sync-qa.sulbaranr41.workers.dev';
const PROJECT='uuc-registro-pruebas';
const EMAILS=new Set(['qa-estandar@example.com','qa-no-autorizado@example.com']);
const PATH='/qa/sync/favorite/';
const validRevision=v=>Number.isSafeInteger(v)&&v>=0&&v<=1000000;
export function decodeFavorite(status,data){
  if(data?.entorno!=='QA_FICTICIO'||data.accesoPrivado!==false)throw Error('RESPUESTA_NO_VALIDA');
  if((status===200&&data.ok===true)||(status===409&&data.ok===false&&data.error==='REVISION_CONFLICTIVA')){
    if(typeof data.favorite!=='boolean'||!validRevision(data.revision))throw Error('RESPUESTA_NO_VALIDA');
    return {favorite:data.favorite,revision:data.revision,conflict:status===409};
  }
  throw Error(status===401||status===403?'SESION_O_MEMBRESIA_DENEGADA':'SIN_CONFIRMACION');
}
export function operationId(){
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
}
export function createQaClient({enabled=false,locationOrigin=globalThis.location?.origin,loadSdk=defaultSdk,request=globalThis.fetch}={}){
  let auth=null,sdk=null,app=null,generation=0,closed=false,working=false;
  const aborter=new AbortController();
  const requireEnabled=()=>{if(!enabled||locationOrigin!==ORIGIN||closed)throw Error('QA_DESHABILITADA');};
  async function close(){
    generation++;closed=true;aborter.abort();
    const a=auth,s=sdk,p=app;
    auth=sdk=app=null;
    if(a&&s)try{await s.signOut(a);}catch{}
    if(p&&s)try{await s.deleteApp(p);}catch{}
  }
  async function signIn(email,password,apiKey){
    requireEnabled();
    if(auth||working||!EMAILS.has(email)||typeof password!=='string'||!password||typeof apiKey!=='string'||!/^AIza[A-Za-z0-9_-]{35}$/.test(apiKey))throw Error('CREDENCIALES_QA_REQUERIDAS');
    working=true;const g=generation;
    let nextApp,nextAuth,modules;
    try{
      const config=await request(ORIGIN+'/qa/sync/config',{method:'GET',cache:'no-store',redirect:'error',credentials:'omit',
        referrerPolicy:'no-referrer',signal:AbortSignal.any([aborter.signal,AbortSignal.timeout(8000)])});
      const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(apiKey))),x=>x.toString(16).padStart(2,'0')).join('');
      const expected=await config.json();
      if(!config.ok||expected?.ok!==true||expected.project!==PROJECT||expected.entorno!=='QA_FICTICIO'||expected.accesoPrivado!==false||
         expected.fingerprint!==actual||g!==generation||closed)throw Error('CONFIGURACION_QA_NO_VALIDADA');
      modules=await loadSdk();
      if(g!==generation||closed)throw Error('SESION_CERRADA');
      nextApp=modules.initializeApp({apiKey,projectId:PROJECT,authDomain:PROJECT+'.firebaseapp.com'},'uuc-sync-qa-'+operationId());
      nextAuth=modules.initializeAuth(nextApp,{persistence:modules.inMemoryPersistence});
      await modules.signInWithEmailAndPassword(nextAuth,email,password);
      if(g!==generation||closed)throw Error('SESION_CERRADA');
      app=nextApp;auth=nextAuth;sdk=modules;
      nextApp=nextAuth=null;
      // The first authenticated read validates membership on the actual Worker.
      return await read();
    }catch{
      if(nextAuth&&modules)try{await modules.signOut(nextAuth);}catch{}
      if(nextApp&&modules)try{await modules.deleteApp(nextApp);}catch{}
      await close();throw Error('INICIO_QA_NO_VALIDADO');
    }finally{working=false;}
  }
  async function call(action,payload){
    requireEnabled();
    const user=auth?.currentUser,g=generation;
    if(!user)throw Error('SIN_SESION');
    const token=await user.getIdToken();
    if(g!==generation||auth?.currentUser!==user||closed)throw Error('SESION_CERRADA');
    const response=await request(ORIGIN+PATH+action,{method:'POST',cache:'no-store',redirect:'error',
      credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.any([aborter.signal,AbortSignal.timeout(16000)]),
      headers:{Authorization:'Bearer '+token,...(payload?{'Content-Type':'application/json'}:{})},
      ...(payload?{body:JSON.stringify(payload)}:{})});
    if(g!==generation||auth?.currentUser!==user||closed)throw Error('SESION_CERRADA');
    const data=await response.json();
    if(g!==generation||auth?.currentUser!==user||closed)throw Error('SESION_CERRADA');
    return decodeFavorite(response.status,data);
  }
  const read=()=>call('read');
  const write=(favorite,expectedRevision,id)=>{
    if(typeof favorite!=='boolean'||!validRevision(expectedRevision)||typeof id!=='string'||!(/^[a-f0-9]{32}$/.test(id)))throw Error('SOLICITUD_NO_VALIDA');
    return call('write',{favorite,expectedRevision,operationId:id});
  };
  return Object.freeze({signIn,read,write,close});
}
async function defaultSdk(){
  const a=await import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js');
  const b=await import('https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js');
  return {...a,...b};
}
