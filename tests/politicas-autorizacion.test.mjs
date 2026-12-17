import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluarPoliticaMiembroUUC as evaluar } from '../politicas-autorizacion.mjs';

const crear = (rol='ESTANDAR', visibilidad='ESTANDAR') => ({
  identidad: { verificada: true, uid: 'uid-ficticio' },
  miembro: { uid: 'uid-ficticio', estado: 'APROBADO', rol, premiumVigente: rol === 'PREMIUM' },
  recurso: { visibilidad }
});

const casos = [
  ['recurso público sin identidad', {recurso:{visibilidad:'PUBLICO'}}, true],
  ['estándar accede a estándar', crear(), true],
  ['estándar no accede a premium', crear('ESTANDAR','PREMIUM'), false],
  ['estándar no accede a administración', crear('ESTANDAR','ADMINISTRADOR'), false],
  ['premium accede a estándar', crear('PREMIUM','ESTANDAR'), true],
  ['premium vigente accede a premium', crear('PREMIUM','PREMIUM'), true],
  ['premium no accede a administración', crear('PREMIUM','ADMINISTRADOR'), false],
  ['administrador accede a estándar', crear('ADMINISTRADOR','ESTANDAR'), true],
  ['administrador accede a premium', crear('ADMINISTRADOR','PREMIUM'), true],
  ['administrador accede a administración', crear('ADMINISTRADOR','ADMINISTRADOR'), true],
  ['premium no vigente denegado', (()=>{const c=crear('PREMIUM','PREMIUM');c.miembro.premiumVigente=false;return c})(), false],
  ['identidad falsa denegada', (()=>{const c=crear();c.identidad.verificada=false;return c})(),false],
  ['identidad sin UID denegada', (()=>{const c=crear();c.identidad.uid='';return c})(),false],
  ['UID no coincide denegado', (()=>{const c=crear();c.miembro.uid='otro-uid';return c})(),false],
  ['revocado denegado', (()=>{const c=crear('ADMINISTRADOR','PREMIUM');c.miembro.estado='REVOCADO';return c})(),false],
  ['pendiente denegado', (()=>{const c=crear();c.miembro.estado='PENDIENTE';return c})(),false],
  ['rechazado denegado', (()=>{const c=crear();c.miembro.estado='RECHAZADO';return c})(),false],
  ['rol desconocido denegado', (()=>{const c=crear();c.miembro.rol='SUPERADMIN';return c})(),false],
  ['recurso desconocido denegado', crear('ADMINISTRADOR','SECRETO'),false],
  ['sin miembro denegado', {identidad:{verificada:true,uid:'u'},recurso:{visibilidad:'ESTANDAR'}},false],
  ['entrada nula denegada',null,false],
  ['entrada array denegada',[],false]
];
for (const [nombre, entrada, esperado] of casos) {
  test(nombre, () => {
    const resultado = evaluar(entrada);
    assert.equal(resultado.autorizado, esperado);
    assert.equal(resultado.datosPrivados, false);
    assert.equal(resultado.pagosHabilitados, false);
    assert.ok(Object.isFrozen(resultado));
  });
}
