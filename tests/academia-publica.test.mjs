import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { RUTA, resolvePage, parentPage, academicStructure, privateAccess, PUBLIC_PAGES, searchPublicPages, publicRecommendation, validTheme, monthInfo, PUBLIC_SHARE_URL } from '../academia-publica.mjs';

test('nivel 0: solo examen final',()=>assert.equal(academicStructure(0),'examen-final'));
for(const n of [1,2,3]) test('nivel '+n+': evaluaciones y examen',()=>assert.equal(academicStructure(n),'evaluaciones-y-examen'));
for(const n of [4,5,18,100]) test('nivel '+n+': videos y recursos sin examen obligatorio',()=>assert.equal(academicStructure(n),'videos-y-recursos'));
for(const n of [-1,NaN,Infinity,0.5,'1',null]) test('rechaza nivel inválido '+String(n),()=>assert.equal(academicStructure(n),null));
test('rutas por grupo correctas y sin títulos de cursos inventados',()=>{assert.deepEqual(RUTA.map(x=>x.id),['nivel-0','nivel-1','nivel-2','nivel-3','nivel-4-mas']); for(const r of RUTA){assert.equal(resolvePage(r.id),r.id);assert.equal(parentPage(r.id),'cursos');}});
test('subsecciones mantienen navegación activa',()=>{for(const p of ['acceso','progreso','favoritos','premium']) assert.equal(parentPage(p),'mas')});
test('URL/inyección no permite rutas desconocidas',()=>{for(const p of ['__proto__','constructor','nivel-0?role=ADMIN','<script>','https://example.com',undefined,{}])assert.equal(resolvePage(p),'inicio')});
test('roles falsos y decisión QA jamás desbloquean acceso real',()=>{for(const val of [{rol:'ADMIN',permisoQA:true}, {role:'PREMIUM'},true,undefined])assert.equal(privateAccess(val),false)});
test('app no conecta SDK, ni pide credenciales, notas, pagos ni datos',()=>{
 const src=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.doesNotMatch(src,/fetch\s*\(|firebase-auth|signInWithEmailAndPassword|XMLHttpRequest|indexedDB|innerHTML/);
 assert.doesNotMatch(html,/<input\b|<form\b|<iframe\b/);
 assert.match(src,/b\.disabled=true/);
});
test('caché solo shell, sin query, auth, otros orígenes, POST o rutas privadas',()=>{
 const src=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
 const handlers={};let added=[];let fromCache=[];const cache={addAll:a=>{added=[...a];return Promise.resolve()},match:req=>{fromCache.push(req.url);return Promise.resolve('cached')}};
 const self={location:{origin:'https://local.test'},registration:{scope:'https://local.test/uuc/'},addEventListener:(n,f)=>handlers[n]=f,skipWaiting:()=>Promise.resolve(),clients:{claim:()=>Promise.resolve()}};
 vm.runInNewContext(src,{self,URL,caches:{open:()=>Promise.resolve(cache)},fetch:()=>Promise.resolve('network')});
 let install;handlers.install({waitUntil:p=>install=p});
 return install.then(async()=>{
 assert.deepEqual(added,['./','./index.html','./styles.css','./app.js','./academia-publica.mjs','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png']);
 const check=(url,{method='GET',auth=false}={})=>{let result;handlers.fetch({request:{url,method,headers:{has:h=>auth&&h==='Authorization'}},respondWith:p=>result=p});return result};
 for(const url of ['https://local.test/uuc/api/courses','https://local.test/uuc/app.js?secret=x','https://outside.test/uuc/app.js','https://local.test/uuc/private.pdf']) assert.equal(check(url),undefined);
 assert.equal(check('https://local.test/uuc/app.js',{method:'POST'}),undefined);
 assert.equal(check('https://local.test/uuc/app.js',{auth:true}),undefined);
 assert.equal(await check('https://local.test/uuc/academia-publica.mjs'),'cached');
 assert.deepEqual(fromCache,['https://local.test/uuc/academia-publica.mjs']);
 });
});



test('D07: índice público con acentos, sin rutas desconocidas',()=>{assert.equal(searchPublicPages('clasificacion')[0][0],'clasificacion');assert.equal(searchPublicPages('NO_EXISTE').length,0);assert.equal(searchPublicPages('x'.repeat(121)).length,0);for(const [id] of PUBLIC_PAGES)assert.equal(resolvePage(id),id);});
test('D07: febrero bisiesto, calendario empieza lunes, límites',()=>{assert.equal(monthInfo(2024,1).days,29);assert.equal(monthInfo(2026,1).days,28);assert.equal(monthInfo(2026,11).leading,1);for(const [y,m] of [[2026,12],[1899,0],[2101,0],[2026,NaN]])assert.equal(monthInfo(y,m),null);});
test('D10: recomendaciones por ruta, nunca por roles o puntos',()=>{assert.equal(publicRecommendation('cursos'),'biblioteca');assert.equal(publicRecommendation('foros'),'ayuda');assert.equal(publicRecommendation({rol:'ADMIN',points:9999}),'cursos');assert.equal(new URL(PUBLIC_SHARE_URL).search,'');assert.equal(new URL(PUBLIC_SHARE_URL).hash,'');});
test('D11: tema inválido no persiste como opción ejecutable',()=>{assert.equal(validTheme('auto'),'auto');assert.equal(validTheme('__proto__'),'dark');assert.equal(validTheme({}),'dark');});
