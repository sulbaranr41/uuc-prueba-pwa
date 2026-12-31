from pathlib import Path
import sys
base, ext, target = map(Path,sys.argv[1:])
src=base.read_text().replace('https://uuc-puente-qa.sulbaranr41.workers.dev','https://uuc-sync-qa.sulbaranr41.workers.dev')
needle="    if (origin && origin !== ORIGIN) return json({ok:false,error:'ORIGEN_NO_PERMITIDO'},403);"
assert src.count(needle)==1
src=src.replace(needle,'''    if(url.pathname.startsWith('/qa/sync/ui/')||['/qa/sync/health','/qa/sync/config'].includes(url.pathname))return syncStatic(request,env,origin);
    if(Object.hasOwn(SYNC_PATHS,url.pathname))return syncRoute(request,env,origin,SYNC_PATHS[url.pathname]);
'''+needle,1)
target.write_text(src+'\n'+ext.read_text()+'\n'+Path(__file__).with_name('worker-static.mjs').read_text()+'\nconst SYNC_ASSETS = Object.freeze({});\n')
