// Lightweight DOM harness (not a real browser); no network or persistent member state.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { RUTA, resolvePage, parentPage, PUBLIC_PAGES, searchPublicPages, publicRecommendation, validTheme, monthInfo, PUBLIC_SHARE_URL } from '../academia-publica.mjs';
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
function harness(hash='', options={}){
 const title=new Element('h2'),view=new Element('section'),hero=new Element('section'),theme=new Element('button'),main=new Element('main'),skip=new Element('a'),state=new Element('span'),root=new Element('html');
 const nav=['inicio','cursos','biblioteca','comunidad','mas'].map(page=>{const b=new Element('button');b.dataset.page=page;return b});
 const sel={'#view':view,'#section-title':title,'#theme':theme,'#connection-state':state,'.hero':hero,'.skip-link':skip,'#main':main};
 const history=[],events={},storage=new Map(options.storage||[]);
 const location={hash,protocol:'http:',hostname:'localhost'};
 const sandbox={RUTA,resolvePage,parentPage,PUBLIC_PAGES,searchPublicPages,publicRecommendation,validTheme,monthInfo,PUBLIC_SHARE_URL,document:{documentElement:root,querySelector:q=>sel[q],querySelectorAll:()=>nav,createElement:tag=>new Element(tag),createTextNode:text=>({textContent:text})},history:{pushState:(s,_,h)=>{history.push(h);location.hash=h}},location,window:{scrollTo(){}},navigator:{onLine:true,userAgent:'',standalone:false,...options.navigator},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},matchMedia:()=>({matches:!!options.dark}),addEventListener:(k,f)=>events[k]=f,innerWidth:320,innerHeight:640,isSecureContext:true,Date,URL};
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



test('D01/D02/D04: muro sin registros, sin capacidad de publicar o dar likes',()=>{
 const h=harness('#comunidad');for(const label of ['Publicar','Comentar','Me gusta'])assert.equal(h.find(label).disabled,true);
 assert.match(h.view.textContent,/límite mensual de un punto por par emisor-receptor/);
 assert.equal(h.storage.size,0);assert.equal(h.all().some(e=>e.tagName==='input'),false);
 h.events.offline();assert.equal(h.find('Publicar').disabled,true);
});
test('D03: foros sin cursos inventados ni escritura',()=>{const h=harness('#foros');assert.equal(h.find('Crear publicación').disabled,true);assert.equal(h.find('Responder').disabled,true);assert.equal(h.nav[3].attrs['aria-current'],'page');});
test('D05/D06: clasificación y perfil sin información privada',()=>{for(const page of ['clasificacion','perfil']){const h=harness('#'+page);assert.equal(h.storage.size,0);assert.equal(h.all().some(e=>e.tagName==='input'),false);assert.match(h.view.textContent,/Sin (datos sincronizados|perfil disponible)/);}});
test('D07: búsqueda real de navegación y no persistencia',()=>{const h=harness('#buscar');const input=h.all().find(e=>e.tagName==='input');input.value='biblioteca';input.listeners.input();assert.match(h.view.textContent,/Ebooks y recursos/);assert.equal(h.storage.size,0);input.value='<script>';input.listeners.input();assert.match(h.view.textContent,/Sin coincidencias/);});
test('D07: calendario local navegable y sin eventos falsos',()=>{const h=harness('#calendario');const old=h.all().find(e=>e.className==='calendar-heading').textContent;h.find('Siguiente').click();assert.notEqual(h.all().find(e=>e.className==='calendar-heading').textContent,old);h.find('Anterior').click();assert.equal(h.all().find(e=>e.className==='calendar-heading').textContent,old);assert.match(h.view.textContent,/Sin agenda sincronizada/);assert.equal(h.storage.size,0);});
test('D07: novedades identifican que no hay fuente conectada',()=>assert.match(harness('#novedades').view.textContent,/Sin novedades del Club disponibles/));
test('D08/D11: aviso opt-in, tema automático y texto ampliado',()=>{const h=harness('#ajustes',{dark:true});h.find('Automático').click();assert.equal(h.root.dataset.theme,'dark');assert.equal(h.storage.get('uuc-demo-theme'),'auto');h.find('Texto ampliado').click();assert.equal(h.root.dataset.textSize,'large');h.find('Avisos informativos en Inicio').click();h.nav[0].click();assert.match(h.view.textContent,/Aviso de la app/);assert.deepEqual([...h.storage.keys()].sort(),['uuc-demo-notices','uuc-demo-text-size','uuc-demo-theme']);});
test('D08: avisos desactivables sin ocultar estado de conexión',()=>{const h=harness('#ajustes',{storage:[['uuc-demo-notices','on']]});h.find('Avisos informativos en Inicio').click();h.nav[0].click();assert.doesNotMatch(h.view.textContent,/Aviso de la app/);assert.match(h.state.textContent,/Modo demostración/);});
test('D10: compartir solo URL pública fija sin query/hash o datos locales',async()=>{let actual;const h=harness('#mas',{navigator:{share:async payload=>{actual=payload}},storage:[['uid','NO-USAR']]});h.location.hash='#mas?token=NO-USAR';await h.find('Compartir enlace público').listeners.click();assert.equal(actual.url,PUBLIC_SHARE_URL);assert.equal(JSON.stringify(actual).includes('NO-USAR'),false);});
test('D10: compartir fallback de portapapeles',async()=>{let actual;const h=harness('#mas',{navigator:{clipboard:{writeText:async value=>{actual=value}}}});await h.find('Compartir enlace público').listeners.click();assert.equal(actual,PUBLIC_SHARE_URL);assert.match(h.view.textContent,/Enlace copiado/);});
test('D11: ayuda y privacidad, sugerencias/valoraciones no enviadas',()=>{const h=harness('#ayuda');assert.equal(h.find('Enviar sugerencia').disabled,true);assert.equal(h.find('Valorar').disabled,true);h.location.hash='#privacidad';h.events.hashchange();assert.match(h.view.textContent,/No almacena credenciales/);});
test('D12: rol/puntos locales falsificados no desbloquean interacción',()=>{const h=harness('#comunidad',{storage:[['role','ADMIN'],['points','9999'],['token','falso']]});assert.equal(h.find('Publicar').disabled,true);assert.equal(h.find('Me gusta').disabled,true);assert.doesNotMatch(h.view.textContent,/9999|falso/);});

test('D10: recomendaciones públicas llevan a biblioteca o ayuda según contexto',()=>{const h=harness('#cursos');h.find('Explorar biblioteca').click();assert.equal(h.title.textContent,'Biblioteca');h.nav[3].click();h.find('Consultar ayuda').click();assert.equal(h.title.textContent,'Ayuda');});
test('D12: hash de escalamiento no abre vista privada',()=>{const h=harness('#comunidad?role=ADMIN');assert.equal(h.title.textContent,'Inicio');h.location.hash='#comunidad';h.events.hashchange();assert.equal(h.find('Publicar').disabled,true);});
