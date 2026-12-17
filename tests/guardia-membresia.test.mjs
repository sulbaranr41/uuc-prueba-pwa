import test from 'node:test';
import assert from 'node:assert/strict';
import { simularGuardiaServidorUUC as guardia } from '../guardia-membresia-simulada.mjs';

const token = 'token-EXCLUSIVAMENTE-ficticio';
const miembro = (cambios={})=>({
  uid:'persona-simulada',estado:'APROBADO',rol:'ESTANDAR',premiumVigente:false,...cambios
});
const identidad = {verificada:true,uid:'persona-simulada'};
function armar({visibilidad='ESTANDAR',registro=miembro(),verificacion=identidad}={}) {
  const llamadas=[];
  return {
    llamadas,
    opciones:{
      token,visibilidad,
      verificarIdToken:async recibido=>{llamadas.push(['verificar',recibido]);return verificacion;},
      consultarMiembroPorUid:async uid=>{llamadas.push(['consultar',uid]);return registro;}
    }
  };
}
async function comprobar(nombre,config,esperado) {
  test(nombre,async()=>{
    const {opciones,llamadas}=armar(config);
    const resultado=await guardia(opciones);
    assert.equal(resultado.autorizado,esperado);
    assert.equal(resultado.accesoPrivado,false);
    assert.equal(resultado.pagosHabilitados,false);
    assert.ok(Object.isFrozen(resultado));
    assert.equal(llamadas[0][0],'verificar');
    if (config?.verificacion?.verificada !== false) {
      assert.equal(llamadas[1]?.[1], 'persona-simulada');
    }
  });
}
await comprobar('estándar aprobado',{},true);
await comprobar('estándar no puede ver premium',{visibilidad:'PREMIUM'},false);
await comprobar('premium vigente',{visibilidad:'PREMIUM',registro:miembro({rol:'PREMIUM',premiumVigente:true})},true);
await comprobar('premium vencido',{visibilidad:'PREMIUM',registro:miembro({rol:'PREMIUM',premiumVigente:false})},false);
await comprobar('premium nunca es admin',{visibilidad:'ADMINISTRADOR',registro:miembro({rol:'PREMIUM',premiumVigente:true})},false);
await comprobar('admin aprobado puede ver premium',{visibilidad:'PREMIUM',registro:miembro({rol:'ADMINISTRADOR'})},true);
await comprobar('admin aprobado puede administrar',{visibilidad:'ADMINISTRADOR',registro:miembro({rol:'ADMINISTRADOR'})},true);
await comprobar('miembro revocado denegado',{registro:miembro({estado:'REVOCADO',rol:'ADMINISTRADOR'})},false);
await comprobar('miembro pendiente denegado',{registro:miembro({estado:'PENDIENTE'})},false);
await comprobar('miembro rechazado denegado',{registro:miembro({estado:'RECHAZADO'})},false);
await comprobar('uid distinto denegado',{registro:miembro({uid:'otra-persona'})},false);
await comprobar('registro inexistente denegado',{registro:null},false);
await comprobar('identidad inválida denegada',{verificacion:{verificada:false,uid:'persona-simulada'}},false);

test('token ausente: no llama al servidor',async()=>{
  let llamadas=0;
  const r=await guardia({token:'',visibilidad:'ESTANDAR',
    verificarIdToken:()=>{llamadas++;},consultarMiembroPorUid:()=>{llamadas++;}});
  assert.equal(r.autorizado,false);assert.equal(llamadas,0);
});
test('visibilidad no reconocida: no consulta identidad',async()=>{
  let llamadas=0;
  const r=await guardia({token,visibilidad:'PUBLICO',
    verificarIdToken:()=>{llamadas++;},consultarMiembroPorUid:()=>{llamadas++;}});
  assert.equal(r.autorizado,false);assert.equal(llamadas,0);
});
test('error de verificación bloquea acceso sin revelar el mensaje',async()=>{
  const r=await guardia({token,visibilidad:'ESTANDAR',
    verificarIdToken:()=>{throw Error('detalle confidencial')},
    consultarMiembroPorUid:()=>miembro()});
  assert.equal(r.autorizado,false);
  assert.equal(r.codigo,'VERIFICACION_NO_DISPONIBLE');
  assert.doesNotMatch(JSON.stringify(r),/confidencial/);
});
test('error de consulta de membresía bloquea acceso',async()=>{
  const r=await guardia({token,visibilidad:'ESTANDAR',
    verificarIdToken:async()=>identidad,
    consultarMiembroPorUid:()=>{throw Error('offline')}});
  assert.equal(r.autorizado,false);
});
test('un cambio de rol se aplica en la siguiente petición',async()=>{
  let registro=miembro({rol:'PREMIUM',premiumVigente:true});
  const opciones={token,visibilidad:'PREMIUM',
    verificarIdToken:async()=>identidad,
    consultarMiembroPorUid:async()=>registro};
  assert.equal((await guardia(opciones)).autorizado,true);
  registro=miembro({rol:'ESTANDAR',premiumVigente:false});
  assert.equal((await guardia(opciones)).autorizado,false);
});
test('una revocación se aplica en la siguiente petición',async()=>{
  let registro=miembro();
  const opciones={token,visibilidad:'ESTANDAR',
    verificarIdToken:async()=>identidad,
    consultarMiembroPorUid:async()=>registro};
  assert.equal((await guardia(opciones)).autorizado,true);
  registro=miembro({estado:'REVOCADO'});
  assert.equal((await guardia(opciones)).autorizado,false);
});
test('un vencimiento premium se aplica en la siguiente petición',async()=>{
  let registro=miembro({rol:'PREMIUM',premiumVigente:true});
  const opciones={token,visibilidad:'PREMIUM',
    verificarIdToken:async()=>identidad,
    consultarMiembroPorUid:async()=>registro};
  assert.equal((await guardia(opciones)).autorizado,true);
  registro=miembro({rol:'PREMIUM',premiumVigente:false});
  assert.equal((await guardia(opciones)).autorizado,false);
});
