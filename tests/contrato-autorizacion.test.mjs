import test from 'node:test';
import assert from 'node:assert/strict';
import {
  crearSolicitudAutorizacionUUC as solicitud,
  comprobarRespuestaAutorizacionUUC as comprobar,
  construirRespuestaSimuladaUUC as construir
} from '../contrato-autorizacion.mjs';

const aprobada = () => ({
  protocolo:'uuc-autorizacion-v1', estado:'AUTORIZADO',
  codigo:'POLITICA_SIMULADA_APROBADA', accesoPrivado:false, pagosHabilitados:false
});
const denegada = () => ({
  protocolo:'uuc-autorizacion-v1',estado:'DENEGADO',
  codigo:'ACCESO_RESTRINGIDO', accesoPrivado:false,pagosHabilitados:false
});
const casos = [
  ['respuesta autorizada simulada',aprobada(),true],
  ['respuesta denegada',denegada(),false],
  ['payload nulo',null,false],
  ['payload array',[],false],
  ['payload string','hola',false],
  ['protocolo incorrecto',{...aprobada(),protocolo:'v2'},false],
  ['estado desconocido',{...aprobada(),estado:'ACTIVO'},false],
  ['código de permiso arbitrario',{...aprobada(),codigo:'ADMINISTRADOR'},false],
  ['denegación con código desconocido',{...denegada(),codigo:'ERROR_INTERNO'},false],
  ['permiso privado true',{...aprobada(),accesoPrivado:true},false],
  ['pagos true',{...aprobada(),pagosHabilitados:true},false],
  ['respuesta con correo personal',{...aprobada(),correo:'ejemplo@invalid.test'},false],
  ['respuesta con token',{...aprobada(),token:'token-ficticio'},false],
  ['respuesta con rol',{...aprobada(),rol:'ADMINISTRADOR'},false],
  ['respuesta con campo uid',{...denegada(),uid:'ficticio'},false],
  ['respuesta sin código',(()=>{const r=aprobada();delete r.codigo;return r})(),false],
  ['respuesta sin pagos',(()=>{const r=aprobada();delete r.pagosHabilitados;return r})(),false],
  ['denegada con código autorizado',{...denegada(),codigo:'POLITICA_SIMULADA_APROBADA'},false],
  ['autorizada con código denegado',{...aprobada(),codigo:'ACCESO_RESTRINGIDO'},false],
  ['respuesta con contraseña',{...aprobada(),password:'secreto-ficticio'},false]
];
for (const [nombre,payload,esperado] of casos) {
  test(nombre,()=>{
    const resultado=comprobar(payload);
    assert.equal(resultado.valido,esperado || nombre==='respuesta denegada');
    assert.equal(resultado.autorizado,nombre==='respuesta autorizada simulada');
    assert.equal(resultado.accesoPrivado,false);
    assert.equal(resultado.pagosHabilitados,false);
    assert.ok(Object.isFrozen(resultado));
  });
}
test('solicitud contiene solo protocolo y recurso',()=>{
  const r=solicitud('PREMIUM');
  assert.deepEqual(r,{protocolo:'uuc-autorizacion-v1',recurso:{visibilidad:'PREMIUM'}});
  assert.ok(Object.isFrozen(r)); assert.ok(Object.isFrozen(r.recurso));
});
test('solicitud rechaza recursos no reconocidos',()=>{
  assert.throws(()=>solicitud('PAGOS'),/RECURSO_NO_RECONOCIDO/);
});
test('serializer no filtra atributos arbitrarios ni datos privados',()=>{
  const r=construir({autorizado:true,codigo:'POLITICA_SIMULADA_APROBADA',
    uid:'ficticio',email:'correo@invalid.test',token:'ficticio',rol:'ADMINISTRADOR'});
  assert.deepEqual(r,aprobada());
  assert.equal(comprobar(r).valido,true);
});
test('serializer desconocido falla cerrado',()=>{
  const r=construir({autorizado:true,codigo:'OTRO'});
  assert.equal(r.estado,'DENEGADO');
  assert.equal(r.codigo,'SOLICITUD_INVALIDA');
  assert.equal(comprobar(r).autorizado,false);
});
