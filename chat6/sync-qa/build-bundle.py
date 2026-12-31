from pathlib import Path
import base64, json, mimetypes,sys
worker,ui,target=map(Path,sys.argv[1:])
assets={}
for p in sorted(ui.rglob('*')):
    if not p.is_file():continue
    rel=p.relative_to(ui).as_posix()
    typ={'.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.webmanifest':'application/manifest+json','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png'}.get(p.suffix)
    assert typ is not None,rel
    assets['/qa/sync/ui/'+rel]=[typ,base64.b64encode(p.read_bytes()).decode('ascii')]
assets['/qa/sync/ui/pwa/']=assets['/qa/sync/ui/pwa/index.html']
source=worker.read_text()
needle='const SYNC_ASSETS = Object.freeze({});'
assert source.count(needle)==1
target.write_text(source.replace(needle,'const SYNC_ASSETS=Object.freeze('+json.dumps(assets,separators=(',',':'))+');'))
