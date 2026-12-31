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
