import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluarSesionSimuladaUUC as evaluar,cerrarSesionSimuladaUUC as cerrar} from '../sesion-temporal-simulada.mjs';

const ahora=1700000000000;
const sesion=()=>({uid:'uid-ficticio',emitidaEn:ahora-20000,venceEn:ahora+20000,
 version:2,cerrada:false,revocada:false});
const contexto=(cambios={})=>({sesion:sesion(),ahoraServidor:ahora,
 conexionDisponible:true,versionActualServidor:2,...cambios});
const casos=[
 ['vigente en simulación',{},true,'VIGENCIA_SIMULADA'],
 ['expirada',{sesion:{...sesion(),venceEn:ahora}},false,'SESION_EXPIRADA'],
 ['expirada hace un segundo',{sesion:{...sesion(),venceEn:ahora-1000}},false,'SESION_EXPIRADA'],
 ['sesión cerrada',{sesion:{...sesion(),cerrada:true}},false,'SESION_CERRADA'],
 ['sesión revocada',{sesion:{...sesion(),revocada:true}},false,'SESION_REVOCADA'],
 ['versión obsoleta',{versionActualServidor:3},false,'SESION_REVOCADA'],
 ['versión arbitraria superior',{sesion:{...sesion(),version:99}},false,'SESION_REVOCADA'],
 ['sin conexión',{conexionDisponible:false},false,'SIN_VERIFICACION_EN_LINEA'],
 ['conexión desconocida',{conexionDisponible:undefined},false,'SIN_VERIFICACION_EN_LINEA'],
 ['reloj no confiable',{ahoraServidor:NaN},false,'CONTEXTO_NO_CONFIABLE'],
 ['reloj enviado como texto',{ahoraServidor:String(ahora)},false,'CONTEXTO_NO_CONFIABLE'],
 ['reloj retrocedido',{ahoraServidor:ahora-30000},false,'RELOJ_INCONSISTENTE'],
 ['fecha de vencimiento inválida',{sesion:{...sesion(),venceEn:'mañana'}},false,'SESION_INVALIDA'],
 ['duración excesiva',{sesion:{...sesion(),venceEn:ahora+3600001}},false,'DURACION_NO_PERMITIDA'],
 ['duración cero',{sesion:{...sesion(),venceEn:ahora-20000}},false,'DURACION_NO_PERMITIDA'],
 ['registro ausente',{sesion:null},false,'SESION_INVALIDA'],
 ['UID vacío',{sesion:{...sesion(),uid:''}},false,'SESION_INVALIDA'],
 ['booleano falso en texto',{sesion:{...sesion(),cerrada:'false'}},false,'SESION_INVALIDA'],
 ['versión no entera',{versionActualServidor:2.5},false,'CONTEXTO_NO_CONFIABLE'],
 ['sesión heredada',{sesion:Object.assign(Object.create({revocada:false}),{
 uid:'uid-ficticio',emitidaEn:ahora-20000,venceEn:ahora+20000,version:2,cerrada:false})},
 false,'SESION_INVALIDA']
];
for(const [nombre,cambios,esperado,codigo] of casos){
 test(nombre,()=>{
  const resultado=evaluar(contexto(cambios));
  assert.equal(resultado.vigente,esperado);
  assert.equal(resultado.codigo,codigo);
  assert.equal(resultado.accesoPrivado,false);
  assert.equal(resultado.pagosHabilitados,false);
  assert.ok(Object.isFrozen(resultado));
 });
}
test('cierre simulado invalida la siguiente consulta',()=>{
 const c=contexto();
 assert.equal(evaluar(c).vigente,true);
 const cerrada=cerrar(c.sesion);
 assert.equal(cerrada.cerrada,true);
 assert.equal(c.sesion.cerrada,false);
 assert.equal(evaluar({...c,sesion:cerrada}).vigente,false);
});
test('cerrar sesión inválida no crea sesión',()=>assert.equal(cerrar(null),null));
test('la sesión no se prolonga automáticamente al validar',()=>{
 const c=contexto();
 const anterior=c.sesion.venceEn;
 evaluar(c);evaluar(c);
 assert.equal(c.sesion.venceEn,anterior);
});
test('el cambio de versión en servidor invalida inmediatamente',()=>{
 const c=contexto();
 assert.equal(evaluar(c).vigente,true);
 assert.equal(evaluar({...c,versionActualServidor:3}).vigente,false);
});
