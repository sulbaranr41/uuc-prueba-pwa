// Paso 178 — pruebas locales sin cuentas ni datos privados.
// Ejecutar: node --test tests/integracion-preflight.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { comprobarConfiguracionIntegracionUUC as comprobar } from '../integracion-preflight.js';

const base = () => ({
  firebase: {
    apiKey: 'clave-ficticia',
    authDomain: 'prueba.firebaseapp.com',
    projectId: 'prueba',
    appId: 'app-ficticia'
  },
  puente: { url: 'https://example.org' },
  permisos: {
    requiereValidacionServidor: true,
    permiteRegistroDesdeApp: false,
    accesoPrivadoHabilitado: false,
    pagosHabilitados: false,
    modoPruebaPublica: true
  }
});

const escenarios = [
  ['configuración válida', () => {}, true],
  ['clave Firebase ausente', c => { c.firebase.apiKey = ''; }, false],
  ['ID de app ausente', c => { c.firebase.appId = ''; }, false],
  ['HTTP no seguro', c => { c.puente.url = 'http://example.org'; }, false],
  ['URL con credenciales', c => { c.puente.url = 'https://u:p@example.org'; }, false],
  ['validación de servidor desactivada', c => { c.permisos.requiereValidacionServidor = false; }, false],
  ['registro desde app habilitado', c => { c.permisos.permiteRegistroDesdeApp = true; }, false],
  ['acceso privado habilitado', c => { c.permisos.accesoPrivadoHabilitado = true; }, false],
  ['pagos habilitados', c => { c.permisos.pagosHabilitados = true; }, false],
  ['modo público desactivado', c => { c.permisos.modoPruebaPublica = false; }, false],
  ['configuración incompleta', c => { delete c.firebase; }, false]
];

for (const [nombre, modificar, esperado] of escenarios) {
  test(nombre, () => {
    const configuracion = base();
    modificar(configuracion);
    const resultado = comprobar(configuracion);
    assert.equal(resultado.permiteConexionExterna, esperado);
    assert.equal(resultado.permiteDatosPrivados, false);
    assert.equal(resultado.permitePagos, false);
  });
}
