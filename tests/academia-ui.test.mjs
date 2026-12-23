// Lightweight DOM harness (not a real browser); no network or persistent member state.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { RUTA, resolvePage, parentPage } from '../academia-publica.mjs';
class Element {
 constructor(tag='div'){this.tagName=tag;this.children=[];this.attrs={};this.listeners={};this.dataset={};this.hidden=false;this.disabled=false;this._text='';}
 set textContent(v){this._text=String(v);this.children=[]}
 get textContent(){return this._text+this.children.map(c=>c.textContent).join('')}
 append(...items){this.children.push(...items)}
 replaceChildren(...items){this.children=items;this._text=''}
 setAttribute(k,v){this.attrs[k]=v}
 removeAttribute(k){delete this.attrs[k]}
 addEventListener(k,f){this.listeners[k]=f}
 click(){if(!this.disabled)this.listeners.click?.({preventDefault(){}})}
 focus(){this.focused=true}
}
function harness(hash=''){
 const title=new Element('h2'),view=new Element('section'),hero=new Element('section'),theme=new Element('button'),main=new Element('main'),skip=new Element('a'),state=new Element('span'),root=new Element('html');
 const nav=['inicio','cursos','biblioteca','comunidad','mas'].map(page=>{const b=new Element('button');b.dataset.page=page;return b});
 const sel={'#view':view,'#section-title':title,'#theme':theme,'#connection-state':state,'.hero':hero,'.skip-link':skip,'#main':main};
 const history=[],events={},storage=new Map();
 const location={hash,protocol:'http:',hostname:'localhost'};
 const sandbox={RUTA,resolvePage,parentPage,document:{documentElement:root,querySelector:q=>sel[q],querySelectorAll:()=>nav,createElement:tag=>new Element(tag),createTextNode:text=>({textContent:text})},history:{pushState:(s,_,h)=>{history.push(h);location.hash=h}},location,window:{scrollTo(){}},navigator:{onLine:true,userAgent:'',standalone:false},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},matchMedia:()=>({matches:false}),addEventListener:(k,f)=>events[k]=f,innerWidth:320,innerHeight:640,isSecureContext:true,Date,URL};
 vm.runInNewContext(readFileSync(new URL('../app.js',import.meta.url),'utf8').replace(/^import[^\n]+\n/,''),sandbox);
 const all=(el=view)=>[el,...el.children.flatMap(c=>c instanceof Element?all(c):[])];
 const find=(text)=>all().find(e=>e.tagName==='button'&&e.textContent===text);
 return {view,title,hero,theme,main,skip,root,state,nav,history,storage,location,events,all,find};
}
test('inicio, navegación y foco de encabezado',()=>{const h=harness();assert.equal(h.title.textContent,'Inicio');assert.equal(h.hero.hidden,false);h.nav[1].click();assert.equal(h.title.textContent,'Cursos');assert.equal(h.title.focused,true);assert.equal(h.hero.hidden,true);assert.equal(h.nav[1].attrs['aria-current'],'page');});
test('cinco niveles y regreso, sin examen obligatorio desde 4',()=>{const h=harness('#cursos');for(const [i,r] of RUTA.entries()){const routes=h.all().filter(e=>e.className==='route-button');assert.equal(routes.length,5);routes[i].click();assert.equal(h.title.textContent,r.label);assert.equal(h.all().filter(e=>e.disabled).length,i===4?0:1);h.find('Volver a cursos').click();assert.equal(h.title.textContent,'Cursos');}});
test('deep link alterado y navegación hash',()=>{const h=harness('#nivel-0?role=ADMIN');assert.equal(h.title.textContent,'Inicio');h.location.hash='#nivel-3';h.events.hashchange();assert.equal(h.title.textContent,'Nivel 3');assert.equal(h.nav[1].attrs['aria-current'],'page');});
test('acceso no solicita credenciales y acciones deshabilitadas',()=>{const h=harness('#acceso');assert.equal(h.title.textContent,'Acceso a mi cuenta');assert.equal(h.find('Iniciar sesión').disabled,true);assert.equal(h.find('Recuperar contraseña').disabled,true);assert.equal(h.all().some(e=>['form','input','iframe'].includes(e.tagName)),false);});
test('biblioteca no inventa títulos ni enlaces',()=>{const h=harness('#biblioteca');assert.match(h.view.textContent,/Sin ebooks disponibles/);assert.equal(h.all().some(e=>e.tagName==='a'),false);});
test('progreso, favoritos y premium sin datos reales, edición o compras',()=>{const h=harness();for(const page of ['progreso','favoritos','premium']){h.location.hash='#'+page;h.events.hashchange();assert.equal(h.nav[4].attrs['aria-current'],'page');assert.equal(h.all().some(e=>e.tagName==='input'||e.tagName==='a'),false);}assert.match(h.view.textContent,/Acceso protegido/);assert.equal(h.storage.size,0);});
test('cambio de tema solo guarda preferencia pública',()=>{const h=harness();h.theme.click();assert.equal(h.root.dataset.theme,'light');assert.deepEqual([...h.storage.keys()],['uuc-demo-theme']);});
test('enlace saltar contenido e historial sin duplicación',()=>{const h=harness();h.skip.click();assert.equal(h.main.focused,true);h.nav[1].click();h.nav[1].click();assert.deepEqual(h.history,['#cursos']);assert.equal(h.title.textContent,'Cursos');});
