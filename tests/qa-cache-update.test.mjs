import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const code=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const old='uuc-public-shell-chat4-qa-v1';
const next='uuc-public-shell-chat7-qa-v2';
function harness(){
  const handlers={}, opened=[], deleted=[], added=[];
  let skipped=0,claimed=0;
  const self={location:{origin:'https://qa.invalid'},registration:{scope:'https://qa.invalid/'},
    addEventListener:(type,fn)=>handlers[type]=fn,skipWaiting:()=>{skipped++},clients:{claim:()=>{claimed++}}};
  const caches={open:async name=>{opened.push(name);return {addAll:async a=>added.push(...a),match:async()=>null}},
    keys:async()=>[old,next,'unrelated-cache'],delete:async name=>deleted.push(name)};
  vm.runInNewContext(code,{self,caches,URL,fetch:async()=> 'public network'});
  return {handlers,opened,deleted,added,get skipped(){return skipped},get claimed(){return claimed}};
}
test('G10 instala nueva versión y vuelve a obtener CSS público',async()=>{
 const h=harness(); let p; h.handlers.install({waitUntil:x=>p=x});await p;
 assert.deepEqual(h.opened,[next]);assert.ok(h.added.includes('./styles.css'));assert.equal(h.added.length,8);assert.equal(h.skipped,1);
});
test('G10 activa nueva versión, elimina sólo versiones UUC anteriores',async()=>{
 const h=harness();let p;h.handlers.activate({waitUntil:x=>p=x});await p;
 assert.deepEqual(h.deleted,[old]);assert.equal(h.claimed,1);
});
test('G10 no intercepta tráfico privado, queries, POST o Authorization',()=>{
 const h=harness();
 for(const [url,method,auth] of [['https://qa.invalid/api/members','GET',false],['https://qa.invalid/styles.css?token=ficticio','GET',false],['https://qa.invalid/styles.css','POST',false],['https://qa.invalid/styles.css','GET',true],['https://other.invalid/styles.css','GET',false]]){
  h.handlers.fetch({request:{url,method,headers:{has:k=>auth&&k==='Authorization'}},respondWith:()=>assert.fail('interceptó tráfico excluido')});
 }
 assert.deepEqual(h.opened,[]);
});
