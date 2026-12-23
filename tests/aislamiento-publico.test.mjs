// Paso 181 — auditoría estática de aislamiento de la PWA pública.
// No realiza solicitudes de red ni utiliza cuentas, tokens o datos privados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = path => readFileSync(join(root, path), 'utf8');
const sw = read('sw.js');
const app = read('app.js');
const index = read('index.html');
const identity = read('prueba-identidad.html');
const manifest = JSON.parse(read('manifest.webmanifest'));

const allowed = [
  './','./index.html','./styles.css','./app.js','./academia-publica.mjs','./manifest.webmanifest',
  './icons/icon-192.png','./icons/icon-512.png'
];
const assetsMatch = sw.match(/const ASSETS = (\[[^;]+\]);/);
test('la caché pública tiene una lista explícita de recursos', () => {
  assert.ok(assetsMatch);
  assert.deepEqual(JSON.parse(assetsMatch[1].replaceAll("'", '"')), allowed);
});
test('la caché solo intercepta GET del mismo origen', () => {
  assert.match(sw, /req\.method !== 'GET'/);
  assert.match(sw, /new URL\(req\.url\)\.origin !== self\.location\.origin/);
});
test('la caché no intercepta rutas fuera de la lista pública', () => {
  assert.match(sw, /!ASSETS\.some\(/);
  assert.match(sw, /return;/);
});
test('las rutas públicas no contienen nombres de recursos privados', () => {
  for (const asset of allowed) {
    assert.doesNotMatch(asset, /auth|token|membresia|perfil|progreso|examen|premium|privad|password|secret|firebase/i);
  }
});
test('la interfaz principal no importa autenticación ni consulta el puente', () => {
  assert.doesNotMatch(index, /firebase-auth|prueba-identidad|prueba-conexion/i);
  assert.doesNotMatch(app, /signInWithEmailAndPassword|getIdToken\s*\(|\/auth\/check|workers\.dev/i);
});
test('el diagnóstico de identidad no solicita ni envía credenciales', () => {
  assert.doesNotMatch(identity, /<form\b|<input\b|<script\b|type=["']password["']|signInWithEmailAndPassword/i);
});
test('el manifiesto solo declara la interfaz pública como inicio', () => {
  assert.match(manifest.start_url, /^\.\/index\.html(?:#inicio)?$/);
  assert.equal(manifest.scope, './');
});
test('la interfaz muestra explícitamente el modo demostración', () => {
  assert.match(index, /Modo demostración: sin conexión a datos de miembros/);
  assert.match(app, /Modo de prueba: la instalación PWA no implica/);
});
