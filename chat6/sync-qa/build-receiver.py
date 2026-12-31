from pathlib import Path
import sys
base, ext, target = map(Path,sys.argv[1:])
src=base.read_text()
needle='function doPost(e) {'
assert src.count(needle)==1
# Dispatch only by exact operation name; all security checks remain in original and new handlers.
src=src.replace(needle,'''function doPost(e) {
  try {
    const p=e&&e.postData;
    if(p&&typeof p.contents==='string'&&p.contents.length<=2048&&QA_SYNC_OPS.includes(JSON.parse(p.contents).op))return qaSyncPost_(e);
  } catch(_) {}
''',1)
target.write_text(src+'\n'+ext.read_text())
