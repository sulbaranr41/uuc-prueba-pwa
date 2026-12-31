"""Build QA app-shell variant (from exact UI branch) and isolated web frame.
No production Firebase module is imported. No member-related state goes to service worker.
"""
from pathlib import Path
import shutil, sys, json, re
base, dest=map(Path,sys.argv[1:])
pwa=dest/'pwa'; frame=dest/'web-frame'
pwa.mkdir(parents=True,exist_ok=True); frame.mkdir(parents=True,exist_ok=True)
for name in ['index.html','styles.css','academia-publica.mjs','manifest.webmanifest','sw.js','icons/icon-192.png','icons/icon-512.png']:
    p=pwa/name;p.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(base/name,p)
src=(base/'app.js').read_text().replace(', PUBLIC_SHARE_URL','')
module=pwa/'academia-publica.mjs'
module.write_text(module.read_text().replace('https://sulbaranr41.github.io/uuc-prueba-pwa/','https://uuc-sync-qa.sulbaranr41.workers.dev/qa/sync/ui/pwa/'))
# Lazy import QA modules only on Favorites; other public pages still work offline.
assert src.count('    view.replaceChildren();')==1
src=src.replace('    view.replaceChildren();','    qaNavigation++;if(unmountQa){void unmountQa();unmountQa=null;}\n    view.replaceChildren();',1)
assert src.count('  function show(page,')==1
src=src.replace('  function show(page,','  let unmountQa=null,qaNavigation=0;\n  addEventListener("pagehide",()=>{qaNavigation++;if(unmountQa){void unmountQa();unmountQa=null;}});\n  function show(page,',1)
old="""      const card=panel('☆','Mis favoritos','Los favoritos se mostrarán y actualizarán desde el Club cuando el acceso sea autorizado. No se guardan listas paralelas.','Sin sincronización');
      card.append(action('Ver cursos','cursos'));view.append(card);"""
assert src.count(old)==1
src=src.replace(old,"""      const card=panel('☆','Mis favoritos','Candidato aislado. No contiene recursos de miembros reales.','QA FICTICIO');
      card.append(action('Ver cursos','cursos'));view.append(card);
      const holder=t('div',null,'panel');view.append(holder);
      const visit=qaNavigation;
      if(!navigator.onLine){holder.textContent='Sin internet: sincronización QA no disponible.';}
      else import('./qa-favorite-panel.mjs').then(({mountQaFavorite})=>{
        if(visit===qaNavigation&&holder.isConnected)unmountQa=mountQaFavorite(holder,{enabled:location.origin==='https://uuc-sync-qa.sulbaranr41.workers.dev'});
      }).catch(()=>{if(visit===qaNavigation&&holder.isConnected)holder.textContent='Componente QA no disponible.';});""")
# Same public route and navigation, but share only QA rather than production URL.
src=src.replace('url:PUBLIC_SHARE_URL','url:location.origin+location.pathname').replace('writeText(PUBLIC_SHARE_URL)','writeText(location.origin+location.pathname)').replace('feedback.textContent=PUBLIC_SHARE_URL','feedback.textContent=location.origin+location.pathname').replace("?'Se canceló el envío.':PUBLIC_SHARE_URL","?'Se canceló el envío.':location.origin+location.pathname")
(pwa/'app.js').write_text(src)
index=(pwa/'index.html').read_text().replace('Academia móvil · Vista de prueba','Academia móvil · QA FICTICIO').replace('ACADEMIA MÓVIL · VISTA DE PRUEBA','ACADEMIA MÓVIL · QA FICTICIO').replace('Modo demostración: sin conexión a datos de miembros','QA ficticio: sin conexión a datos reales')
(pwa/'index.html').write_text(index)
sw=(pwa/'sw.js').read_text().replace('uuc-public-shell-chat7-qa-v2','uuc-sync-public-shell-v1').replace("key.startsWith('uuc-public-shell-')","key.startsWith('uuc-sync-public-shell-')")
# Existing SW only allowlists public GETs. No caching QA client modules or API endpoints.
(pwa/'sw.js').write_text(sw)
for target in [pwa,frame]:
    for name in ['qa-client.mjs','qa-favorite-panel.mjs']:
        shutil.copyfile(Path(__file__).with_name(name),target/name)
(frame/'index.html').write_text("""<!doctype html><html lang="es-CL"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Club de los Mil · Favorito QA</title><link rel="stylesheet" href="./frame.css"></head><body><main id="qa"></main><script type="module" src="./frame.mjs"></script></body></html>""")
(frame/'frame.mjs').write_text("""import {mountQaFavorite} from './qa-favorite-panel.mjs';
const unmount=mountQaFavorite(document.querySelector('#qa'),{enabled:location.origin==='https://uuc-sync-qa.sulbaranr41.workers.dev'});
addEventListener('pagehide',()=>{void unmount();});""")
(frame/'frame.css').write_text("""body{font:16px system-ui,sans-serif;color:#17243e;background:#f8fafc;margin:0;padding:16px}main{max-width:520px;margin:auto}label{display:grid;gap:8px}label{margin-bottom:8px}input,select,button{font:inherit;padding:8px;margin:4px;border:1px solid #9aa8ba;border-radius:6px}button{background:#fff;color:#17243e}button:disabled{opacity:.5}[hidden]{display:none}""")
