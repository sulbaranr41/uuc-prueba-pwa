import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import worker from './worker-revalidation.mjs';
const base='https://uuc-puente-qa.sulbaranr41.workers.dev';
const response=await worker.fetch(new Request(base+'/qa/login.js'),{});
const source=await response.text();
function setup(){
 const elements={};for(const id of ['qa','button','status','api','password','recheck','clear'])elements[id]={value:'',disabled:false,textContent:'',events:{},addEventListener(n,cb){this.events[n]=cb;}};
 elements.qa.querySelector=()=>elements.button;
 const window={events:{},addEventListener(n,cb){this.events[n]=cb}};
 const calls=[];let reject=false,failLogin=false;
 const fetch=async(url,opts)=>{calls.push({url,opts});if(url.includes('signInWithPassword'))return {ok:!failLogin,json:async()=>({idToken:'dummy-firebase-test-token',refreshToken:'unused-refresh-token'})};return {ok:!reject,status:reject?401:200,json:async()=>reject?{error:'TOKEN_INVALIDO',accesoPrivado:false}:{identidad:'verificada',accesoPrivado:false}}};
 vm.runInNewContext(source,{document:{getElementById:id=>elements[id]},window,fetch});
 const login=async()=>{elements.api.value='AIzaFictitiousTestKey0000000000000000';elements.password.value='dummy-password';await elements.qa.events.submit({preventDefault(){}})};
 return {elements,window,calls,login,setReject:()=>reject=true,setFailLogin:()=>failLogin=true};
}
test('API key hidden in page and strict CSP',async()=>{const r=await worker.fetch(new Request(base+'/qa/login'),{});assert.match(await r.text(),/id="api" type="password"/);assert.match(r.headers.get('content-security-policy'),/form-action 'none'/);assert.equal(r.headers.get('cache-control'),'no-store')});
test('same token revalidated, no second login, rejected',async()=>{const x=setup();await x.login();assert.equal(x.elements.api.value,'');assert.equal(x.elements.password.value,'');assert.equal(x.elements.recheck.disabled,false);x.setReject();await x.elements.recheck.events.click();assert.equal(x.calls.length,3);assert.equal(x.calls[1].opts.headers.Authorization,x.calls[2].opts.headers.Authorization);assert.match(x.elements.status.textContent,/HTTP 401/);assert.doesNotMatch(x.elements.status.textContent,/dummy-firebase/)});
test('clear removes prior token and disables recheck',async()=>{const x=setup();await x.login();x.elements.clear.events.click();await x.elements.recheck.events.click();assert.equal(x.calls.length,2);assert.equal(x.elements.recheck.disabled,true)});
test('pagehide clears prior token',async()=>{const x=setup();await x.login();x.window.events.pagehide();await x.elements.recheck.events.click();assert.equal(x.calls.length,2);assert.equal(x.elements.recheck.disabled,true)});
test('failed replacement login clears previous token',async()=>{const x=setup();await x.login();x.setFailLogin();await x.login();await x.elements.recheck.events.click();assert.equal(x.calls.length,3);assert.equal(x.elements.recheck.disabled,true)});
test('no browser persistence or console logging',()=>assert.doesNotMatch(source,/localStorage|sessionStorage|indexedDB|console\.|document\.cookie/));
test('pagehide during pending login cannot recreate prior token',async()=>{const x=setup();const pending=x.login();x.window.events.pagehide();await pending;assert.equal(x.elements.recheck.disabled,true);assert.equal(x.calls.length,1)});
