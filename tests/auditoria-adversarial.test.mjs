// Paso 186 — árbitro adversarial; todas las identidades y registros son ficticios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluarPoliticaMiembroUUC as politica } from '../politicas-autorizacion.mjs';
import { simularGuardiaServidorUUC as guardia } from '../guardia-membresia-simulada.mjs';
import { ejecutarRecorridoSimuladoUUC as recorrido } from '../recorrido-integracion-simulado.mjs';
import { comprobarRespuestaAutorizacionUUC as respuesta } from '../contrato-autorizacion.mjs';

const id=()=>({verificada:true,uid:'uid-falso'});
const miembro=(extra={})=>({uid:'uid-falso',estado:'APROBADO',rol:'ESTANDAR',premiumVigente:false,...extra});
const p=(identidad=id(),m=miembro(),visibilidad='PREMIUM')=>
  politica({identidad,miembro:m,recurso:{visibilidad}});
const adaptadores=(registro=miembro())=>({
  token:'token-falso-no-firebase', visibilidad:'PREMIUM',
  verificarIdToken:async()=>id(), consultarMiembroPorUid:async()=>registro
});

test('suplantación UID no concede acceso',()=>{
  assert.equal(p(id(),miembro({uid:'uid-otra-persona',rol:'ADMINISTRADOR'}),'ADMINISTRADOR').autorizado,false);
});
test('rol premium enviado al cliente no altera registro del servidor',async()=>{
  const r=await recorrido({...adaptadores(),tokenFicticio:'token-falso-no-firebase',rol:'ADMINISTRADOR',uid:'uid-falso'});
  assert.equal(r.verificacion.autorizado,false);
});
test('premium vencido no conserva privilegio antiguo',()=>{
  assert.equal(p(id(),miembro({rol:'PREMIUM',premiumVigente:false})).autorizado,false);
});
test('revocado incluso admin no conserva privilegio',()=>{
  assert.equal(p(id(),miembro({rol:'ADMINISTRADOR',estado:'REVOCADO'}),'ADMINISTRADOR').autorizado,false);
});
test('booleano textual premiumVigente es rechazado',()=>{
  assert.equal(p(id(),miembro({rol:'PREMIUM',premiumVigente:'true'})).autorizado,false);
});
test('rol premium heredado por prototipo no concede acceso',()=>{
  const x=Object.assign(Object.create({rol:'PREMIUM'}),{uid:'uid-falso',estado:'APROBADO',premiumVigente:true});
  assert.equal(p(id(),x).autorizado,false);
});
test('rol administrador heredado por prototipo no concede acceso',()=>{
  const x=Object.assign(Object.create({rol:'ADMINISTRADOR'}),{uid:'uid-falso',estado:'APROBADO',premiumVigente:false});
  assert.equal(p(id(),x,'ADMINISTRADOR').autorizado,false);
});
test('estado aprobado heredado es rechazado',()=>{
  const x=Object.assign(Object.create({estado:'APROBADO'}),{uid:'uid-falso',rol:'ADMINISTRADOR',premiumVigente:false});
  assert.equal(p(id(),x,'ADMINISTRADOR').autorizado,false);
});
test('identidad verificada heredada es rechazada',()=>{
  const x=Object.assign(Object.create({verificada:true}),{uid:'uid-falso'});
  assert.equal(p(x,miembro(),'ESTANDAR').autorizado,false);
});
test('visibilidad heredada es rechazada',()=>{
  const r=politica({identidad:id(),miembro:miembro({rol:'ADMINISTRADOR'}),recurso:Object.create({visibilidad:'ADMINISTRADOR'})});
  assert.equal(r.autorizado,false);
});
test('guardia rechaza identidad heredada',async()=>{
  const c=adaptadores(miembro({rol:'PREMIUM',premiumVigente:true}));
  c.verificarIdToken=async()=>Object.assign(Object.create({verificada:true}),{uid:'uid-falso'});
  assert.equal((await guardia(c)).autorizado,false);
});
test('guardia rechaza rol heredado de registro',async()=>{
  const c=adaptadores(Object.assign(Object.create({rol:'ADMINISTRADOR'}),{
    uid:'uid-falso',estado:'APROBADO',premiumVigente:false
  }));
  c.visibilidad='ADMINISTRADOR';
  assert.equal((await guardia(c)).autorizado,false);
});
test('fallo al consultar de nuevo membresía deniega',async()=>{
  const c=adaptadores(miembro({rol:'PREMIUM',premiumVigente:true}));
  assert.equal((await guardia(c)).autorizado,true);
  c.consultarMiembroPorUid=async()=>{throw Error('base de datos no disponible')};
  assert.equal((await guardia(c)).autorizado,false);
});
test('revocación entre solicitudes impide reutilización del acceso simulado',async()=>{
  let registro=miembro({rol:'PREMIUM',premiumVigente:true});
  const c=adaptadores();
  c.consultarMiembroPorUid=async()=>registro;
  assert.equal((await guardia(c)).autorizado,true);
  registro=miembro({rol:'PREMIUM',premiumVigente:true,estado:'REVOCADO'});
  assert.equal((await guardia(c)).autorizado,false);
});
test('respuesta con UID y rol inyectado se rechaza',()=>{
  const r={protocolo:'uuc-autorizacion-v1',estado:'AUTORIZADO',
    codigo:'POLITICA_SIMULADA_APROBADA',accesoPrivado:false,
    pagosHabilitados:false,uid:'uid-falso',rol:'ADMINISTRADOR'};
  assert.equal(respuesta(r).valido,false);
});
test('token u objeto anómalo no activa datos privados ni pagos',async()=>{
  const r=await recorrido({...adaptadores(),tokenFicticio:{token:'malicioso'}});
  assert.equal(r.contenidoPrivadoEntregado,false);
  assert.equal(r.pagosEjecutados,false);
  assert.equal(r.verificacion.autorizado,false);
});
