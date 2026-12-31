from pathlib import Path
import sys
src=Path(sys.argv[1]).read_text().replace('https://uuc-puente-qa.sulbaranr41.workers.dev','https://uuc-sync-qa.sulbaranr41.workers.dev')
def replace(old,new):
    global src
    assert src.count(old)==1,(old,src.count(old))
    src=src.replace(old,new)
replace("import worker from './worker-membership-matrix-v205.mjs';","import worker from './worker-candidate.mjs';")
replace("new URL('../qa/membership.gs',import.meta.url)","new URL('./receiver-candidate.gs',import.meta.url)")
replace("    QA_META:[","    QA_SYNC_FAVORITO:[['UID','FAVORITO_FICTICIO','REVISION','ULTIMA_OPERACION','REVISION_ANTERIOR'],[qaKey(uid.std),'NO',0,'',-1],[qaKey(uid.premium),'NO',0,'',-1]],\n    QA_META:[")
replace("const properties=new Map([","const properties=new Map([['UUC_QA_SYNC_ENABLED','true'],['UUC_QA_SYNC_S2S_KEY',syncSecret],['UUC_QA_SYNC_S2S_KID',syncKid],")
replace("    PropertiesService:{getScriptProperties:", "    Date,PropertiesService:{getScriptProperties:")
replace("tryLock:()=>true","tryLock:()=>!state.lockDenied")
replace("SpreadsheetApp:{openById:","SpreadsheetApp:{flush:()=>{},openById:")
replace("getRange:()=>({getValues:()=>structuredClone(rows)})","getRange:(r=1,c=1,n=rows.length,w=rows[0].length)=>({getValues:()=>{if(state.beforeSheetRead)state.beforeSheetRead(name);return structuredClone(rows.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+w)));},setValues:values=>{assert.equal(name,'QA_SYNC_FAVORITO');assert.equal(c,1);assert.equal(n,1);assert.equal(w,5);rows[r-1]=structuredClone(values[0]);}})")
replace("if(url===endpoint){","if(url===endpoint||url===syncEndpoint){")
replace("if(state.tamper)state.tamper(response);", """if(state.tamper)state.tamper(response);
      if(url===syncEndpoint&&!state.redirect){
        const dest=redirect+'&nonce='+envelope.nonce;
        (state.syncResponses??=new Map()).set(dest,response);
        return new Response(null,{status:302,headers:{Location:dest}});
      }""")
replace("if(url===redirect){", """if(state.syncResponses?.has(url)){
      if(state.onGet)return state.onGet(opt);
      const item=state.syncResponses.get(url);state.syncResponses.delete(url);
      assert.equal(opt.method,'GET');assert.equal(opt.body,undefined);assert.equal(opt.headers,undefined);
      return Response.json(item);
    }
    if(url===redirect){""")
Path(sys.argv[3]).write_text(src+'\n'+Path(sys.argv[2]).read_text())
