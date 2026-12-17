// PASO 179: simulaciones, sin tráfico real ni credenciales.
import test from 'node:test';
import assert from 'node:assert/strict';
import { comprobarSaludPublicaUUC as check } from '../salud-publica.mjs';

const base='https://example.org';
const datos={ok:true,datosPrivados:'bloqueados',estado:'preparado',autenticacion:'bloqueada'};
function respuesta({status=200,body=JSON.stringify(datos),type='basic',redirected=false,contentType='application/json'}={}) {
  return {
    status,type,redirected,
    headers:{get:n=>n.toLowerCase()==='content-type'?contentType:null},
    text:async()=>body
  };
}
const comprobar=(fetchFn,otros={})=>check(base,{fetchFn,...otros});
const rechaza=async(fn)=>assert.rejects(fn,/No se pudo verificar de forma segura/);

test('permite salud pública y nunca concede acceso privado',async()=>{
  let url,opts;
  const r=await comprobar(async(u,o)=>{url=u;opts=o;return respuesta()});
  assert.equal(url,base+'/health');
  assert.equal(opts.credentials,'omit');
  assert.equal(opts.redirect,'manual');
  assert.equal(opts.cache,'no-store');
  assert.equal(r.conectado,true);
  assert.equal(r.accesoPrivado,false);
  assert.equal(r.pagos,false);
  assert.equal(r.autenticacion,'No habilitada por esta comprobación');
});
test('rechaza HTTP no seguro',()=>rechaza(()=>check('http://example.org',{fetchFn:async()=>respuesta()})));
test('rechaza credenciales en URL',()=>rechaza(()=>check('https://x:y@example.org',{fetchFn:async()=>respuesta()})));
test('rechaza rutas base inesperadas',()=>rechaza(()=>check('https://example.org/extra',{fetchFn:async()=>respuesta()})));
test('rechaza error de red',()=>rechaza(()=>comprobar(async()=>{throw new Error('detalle de red confidencial')})));
test('rechaza HTTP 500',()=>rechaza(()=>comprobar(async()=>respuesta({status:500}))));
test('rechaza HTTP 401',()=>rechaza(()=>comprobar(async()=>respuesta({status:401}))));
test('rechaza redirección',()=>rechaza(()=>comprobar(async()=>respuesta({status:302,redirected:true}))));
test('rechaza respuesta opaque redirect',()=>rechaza(()=>comprobar(async()=>respuesta({type:'opaqueredirect'}))));
test('rechaza contenido no JSON',()=>rechaza(()=>comprobar(async()=>respuesta({contentType:'text/html'}))));
test('rechaza JSON corrupto',()=>rechaza(()=>comprobar(async()=>respuesta({body:'{no valido'}))));
test('rechaza respuesta vacía',()=>rechaza(()=>comprobar(async()=>respuesta({body:''}))));
test('rechaza datos privados no bloqueados',()=>rechaza(()=>comprobar(async()=>respuesta({body:JSON.stringify({...datos,datosPrivados:'habilitados'})}))));
test('rechaza ok falso',()=>rechaza(()=>comprobar(async()=>respuesta({body:JSON.stringify({...datos,ok:false})}))));
test('rechaza JSON enorme',()=>rechaza(()=>comprobar(async()=>respuesta({body:JSON.stringify({...datos,relleno:'a'.repeat(3000)})}))));
test('rechaza límite de tiempo agotado',()=>rechaza(()=>comprobar((_url,opts)=>new Promise((_resolve,reject)=>{
  opts.signal.addEventListener('abort',()=>reject(new Error('abortado')),{once:true});
}),{timeoutMs:10})));
test('rechaza un timeout inválido',()=>rechaza(()=>comprobar(async()=>respuesta(),{timeoutMs:50001})));
