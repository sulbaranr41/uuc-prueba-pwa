"""Build a separate Apps Script V166 synthetic clone from the owner's exact archive.
The original app and deployment are not touched. The archive itself is not published.
Authentication occurs entirely within an isolated QA Worker iframe.
"""
from pathlib import Path
from zipfile import ZipFile
from hashlib import sha256
import sys
archive,out=map(Path,sys.argv[1:])
assert sha256(archive.read_bytes()).hexdigest()=='3d10f49279799cec2eb36b6e85849ddce4b46fe60a38b2831843c126046278b2'
with ZipFile(archive) as z:
    source=z.read('qa_full/Codigo_QA.gs')
    assert sha256(source).hexdigest()=='cc4907729e8b74a97cc7f62241fda7d88464ac92985768bcc0acc0df11e792a5'
    manifest=z.read('qa_full/appsscript.json')
    assert b'"oauthScopes":[]' in manifest
src=source.decode('utf-8')
guard="if(PropertiesService.getScriptProperties().getProperty('UUC_QA_SYNC_WEB_CLONE_MARKER')!=='V166_SYNC_QA_SEPARADA_V1')"
assert src.count('function doGet(){')==1
src=src.replace('function doGet(){','function doGet(){\n '+guard+"return HtmlService.createHtmlOutput('Variante QA no configurada.');",1)
assert src.count('function qaRpc_(name,args){')==1
src=src.replace('function qaRpc_(name,args){','function qaRpc_(name,args){\n '+guard+"throw Error('QA_CLON_NO_CONFIGURADO');",1)

needle="return HtmlService.createHtmlOutput(qaHtml_()).setTitle('UUC QA PRIVADO - V166 Área completa').addMetaTag('viewport','width=device-width, initial-scale=1');"
assert src.count(needle)==1
replacement="""var html=qaHtml_();
 // Default disabled; only this new QA project may enable the iframe. No credentials enter the host.
 if(p.getProperty('UUC_QA_SYNC_WEB_PANEL')==='true'){
   var panel='<section aria-label="Sincronización ficticia QA" style="max-width:900px;margin:20px auto"><iframe title="Favorito ficticio del Club QA" src="https://uuc-sync-qa.sulbaranr41.workers.dev/qa/sync/ui/web-frame/index.html" sandbox="allow-scripts allow-same-origin" referrerpolicy="no-referrer" style="width:100%;height:620px;border:0"></iframe></section>';
   if(html.indexOf('</body>')===-1)throw Error('QA_HTML_INCOMPATIBLE');
   html=html.replace('</body>',panel+'</body>');
 }
 return HtmlService.createHtmlOutput(html).setTitle('UUC QA SYNC - V166 VARIANTE SEPARADA').addMetaTag('viewport','width=device-width, initial-scale=1');"""
out.mkdir(parents=True,exist_ok=True)
(out/'Codigo_QA.gs').write_text(src.replace(needle,replacement,1))
(out/'appsscript.json').write_bytes(manifest)
