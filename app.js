import { RUTA, resolvePage, parentPage, PUBLIC_PAGES, searchPublicPages, publicRecommendation, validTheme, monthInfo, PUBLIC_SHARE_URL } from './academia-publica.mjs';

(() => {
  'use strict';
  // No member authentication, credentials, scores or private content are stored in this shell.
  const view = document.querySelector('#view');
  const title = document.querySelector('#section-title');
  const nav = [...document.querySelectorAll('[data-page]')];
  const themeButton = document.querySelector('#theme');
  const stateText = document.querySelector('#connection-state');
  const t = (tag, text, className) => {
    const el = document.createElement(tag);
    if (typeof text === 'string') el.textContent = text;
    if (className) el.className = className;
    return el;
  };
  const tile = (emoji, heading, description, page) => {
    const button = t('button', null, 'tile');
    button.type = 'button';
    button.append(t('span', emoji, 'emoji'),t('strong', heading),t('small', description));
    button.addEventListener('click', () => show(page, true));
    return button;
  };
  function panel(emoji, heading, description, label = 'Pendiente de integración segura') {
    const article = t('article', null, 'panel');
    article.append(t('span', emoji, 'icon'),t('h3', heading),t('p', description),t('span',label,'tag'));
    return article;
  }
  let installPromptEvent = null;
  let refreshInstallPanel = null;
  let swStatus = 'No comprobado';
  let cachedAssetsStatus = 'No comprobado';
  // Diagnóstico únicamente de capacidades del dispositivo. Nunca consulta cuentas o datos privados.
  function deviceDiagnostics() {
    const card = t('article',null,'panel');
    card.append(t('span','📱','icon'),t('h3','Diagnóstico del teléfono'));
    const note=t('p','Revisa la compatibilidad de esta vista. No se envían datos a ningún servidor.');
    const result=t('ul',null,'diagnostic-list');
    const report=() => {
      const ua=navigator.userAgent || '';
      const info={
        version:'chat4-qa',
        pantalla:`${innerWidth} × ${innerHeight}`,
        orientacion:innerWidth>innerHeight?'horizontal':'vertical',
        tipoDispositivo:/Android/i.test(ua)?'Android':/iPhone|iPad/i.test(ua)?'iOS/iPadOS':'Otro',
        conexion:navigator.onLine?'Con conexión reportada':'Sin conexión reportada',
        contextoSeguro:!!isSecureContext,
        serviceWorker:'serviceWorker' in navigator,
        swActivo:!!navigator.serviceWorker?.controller,
        modoInstalado:matchMedia('(display-mode: standalone)').matches || !!navigator.standalone,
        protocolo:location.protocol.replace(':',''),
        origen:location.origin,
        ruta:location.pathname,
        instalacionDisponible:!!installPromptEvent,
        estadoSW:swStatus,
        recursosPublicosCacheados:cachedAssetsStatus,
        hora:new Date().toISOString()
      };
      result.replaceChildren();
      for(const [key,val] of Object.entries(info)) {
        const li=t('li');li.append(t('strong',key+': '),document.createTextNode(String(val)));result.append(li);
      }
      return info;
    };
    card.append(note,result);
    const controls=t('div',null,'diag-actions');
    const refresh=t('button','Actualizar diagnóstico','action');refresh.type='button';
    refresh.addEventListener('click',async()=>{await inspectServiceWorker();report();});
    const copy=t('button','Copiar informe','action action-secondary');copy.type='button';
    const feedback=t('p','', 'diag-feedback');feedback.setAttribute('role','status');
    copy.addEventListener('click',async()=>{
      await inspectServiceWorker();
      const info=report();
      const output='UUC PWA CHAT 4 QA — Diagnóstico público\n'+Object.entries(info).map(([k,v])=>`${k}: ${v}`).join('\n');
      try {await navigator.clipboard.writeText(output);feedback.textContent='Informe copiado. Puedes pegarlo en el chat.';}
      catch (_) {feedback.textContent='No se pudo copiar automáticamente. Puedes tomar una captura del diagnóstico.';}
    });
    controls.append(refresh,copy);card.append(controls,feedback);
    report();return card;
  }

  // La instalación se ofrece únicamente si el navegador informa que es posible.
  function installPanel() {
    const card=t('article',null,'panel');
    card.append(t('span','📲','icon'),t('h3','Instalación de prueba'));
    const status=t('p','', 'install-status');
    const check=()=>{
      const installed=matchMedia('(display-mode: standalone)').matches || !!navigator.standalone;
      status.textContent=installed?'La vista se está ejecutando como aplicación instalada.':installPromptEvent?'Tu navegador permite solicitar la instalación.':'Si no aparece Instalar, utiliza el menú de Chrome: ⋮ → Añadir a pantalla de inicio. La opción depende del navegador.';
      installBtn.hidden=installed || !installPromptEvent;
    };
    const installBtn=t('button','Instalar versión de prueba','action');
    installBtn.type='button'; installBtn.hidden=true;
    installBtn.addEventListener('click',async()=>{
      const event=installPromptEvent;if(!event)return;
      installPromptEvent=null;installBtn.hidden=true;
      try{await event.prompt();await event.userChoice;}catch(_){}
      check();
    });
    card.append(status,installBtn);
    refreshInstallPanel = check;
    check();return card;
  }

  async function inspectPublicCache() {
    if (!('caches' in window)) {cachedAssetsStatus='API no disponible';return;}
    try {
      const res=await caches.match(new URL('./index.html',location.href));
      cachedAssetsStatus=res?'index.html en caché':'index.html no disponible en caché';
    } catch (_) {cachedAssetsStatus='No se pudo consultar';}
  }

  async function inspectServiceWorker() {
    if(!('serviceWorker' in navigator)) {swStatus='No compatible';return;}
    try {
      const registration=await navigator.serviceWorker.getRegistration('./');
      swStatus=registration?.active?'Registrado y activo':registration?.installing?'Instalándose':registration?.waiting?'Esperando activación':'Sin registro activo';
      await inspectPublicCache();
    } catch (_) {swStatus='Error de inspección';}
  }

  function routeButton(route) {
    const b=t('button',null,'route-button');
    b.type='button';
    const copy=t('span',null,'route-copy');
    copy.append(t('strong',route.label),t('small',route.detail));
    const number=t('span',route.short,'route-number');number.setAttribute('aria-hidden','true');
    const arrow=t('span','›','route-chevron');arrow.setAttribute('aria-hidden','true');
    b.append(number,copy,arrow);
    b.addEventListener('click',()=>show(route.id,true));
    return b;
  }
  function action(heading,page) {
    const b=t('button',heading,'action');b.type='button';
    b.addEventListener('click',()=>show(page,true));return b;
  }
  function disabledAction(heading) {
    const b=t('button',heading,'action');b.type='button';b.disabled=true;return b;
  }
  function show(page, updateHash = false, moveFocus = updateHash) {
    page=resolvePage(page);
    const route=RUTA.find(r=>r.id===page);
    const labels = {inicio:'Inicio',cursos:'Cursos',biblioteca:'Biblioteca',comunidad:'Comunidad',mas:'Más opciones',acceso:'Acceso a mi cuenta',progreso:'Mi progreso',favoritos:'Favoritos',premium:'Contenido Premium'};
    title.textContent = route?.label || labels[page] || PUBLIC_PAGES.find(r=>r[0]===page)?.[1];
    document.querySelector('.hero').hidden = page !== 'inicio';
    refreshInstallPanel=null;
    view.replaceChildren();
    nav.forEach(button => {
      if (button.dataset.page === parentPage(page)) button.setAttribute('aria-current','page');
      else button.removeAttribute('aria-current');
    });
    if (page === 'inicio') {
      const group = t('div',null,'tiles');
      group.append(tile('🎓','Cursos','Ruta de niveles y lecciones','cursos'),tile('📖','Biblioteca','Ebooks y recursos','biblioteca'),tile('💬','Comunidad','Club de los Mil','comunidad'),tile('👤','Mi espacio','Perfil y progreso','mas'));
      view.append(group);
      const access=panel('🔐','Tu cuenta del Club','El acceso con correo y contraseña estará disponible después de validar la integración segura.','Acceso aún no habilitado');
      access.append(action('Consultar acceso','acceso'));
      view.append(access);
      const tools=t('div',null,'action-row');
      tools.append(action('Buscar en la app','buscar'),action('Novedades','novedades'),action('Calendario','calendario'));
      view.append(tools);
      if(readPref('uuc-demo-notices')==='on') view.append(panel('ℹ️','Aviso de la app','El acceso al Club está deshabilitado en esta versión.','Aviso local'));
      const rec=panel('→','Explora la ruta educativa','Sugerencia general, sin utilizar datos personales.','Recomendación por navegación');
      rec.append(action('Ver cursos',publicRecommendation('inicio')));view.append(rec);

    }
    if (page === 'cursos') {
      const summary=panel('🎓','Ruta de aprendizaje','Esta vista muestra únicamente las reglas académicas aprobadas. El catálogo real todavía no está conectado.','Sin listado de cursos verificado');
      const list=t('ul',null,'route-list');
      list.setAttribute('aria-label','Estructura por niveles');
      for (const item of RUTA) {const li=t('li');li.append(routeButton(item));list.append(li);}
      view.append(summary,list,action('Explorar biblioteca',publicRecommendation('cursos')));
    }
    if (route) {
      const card=panel('📘',route.detail,'El servidor del Club deberá proporcionar el curso, sus lecciones, recursos y permisos. No se muestran títulos o materiales sin validar.','Catálogo no disponible');
      if (route.id==='nivel-0') card.append(disabledAction('Examen final no disponible'));
      else if (route.id!=='nivel-4-mas') card.append(disabledAction('Evaluaciones no disponibles'));
      const controls=t('div',null,'action-row');controls.append(action('Volver a cursos','cursos'),action('Consultar acceso','acceso'));
      view.append(card,controls);
    }
    if (page === 'biblioteca') {
      const card=panel('📚','Biblioteca','Todavía no se dispone de un listado público autorizado. Los ebooks del Club se consultarán únicamente tras validar la membresía.','Sin ebooks disponibles');
      card.append(action('Consultar acceso','acceso'));view.append(card);
    }
    if (page==='acceso') {
      const card=panel('🔐','Inicio de sesión','Se utilizará el correo y contraseña del Club. No introduzcas credenciales en esta versión: la conexión de membresías sigue bloqueada.','Sin autenticación activa');
      const actions=t('div',null,'action-row');actions.append(disabledAction('Iniciar sesión'),disabledAction('Recuperar contraseña'));
      card.append(actions);view.append(card);
    }
    if (page==='progreso') {
      const card=panel('📈','Avance y resultados','El progreso, intentos y calificaciones provienen del servidor del Club. No hay datos sincronizados ni se calcularán notas en este dispositivo.','Información no disponible');
      card.append(action('Ver cursos','cursos'));view.append(card);
    }
    if (page==='favoritos') {
      const card=panel('☆','Mis favoritos','Los favoritos se mostrarán y actualizarán desde el Club cuando el acceso sea autorizado. No se guardan listas paralelas.','Sin sincronización');
      card.append(action('Ver cursos','cursos'));view.append(card);
    }
    if (page==='premium') {
      const card=panel('🔒','Contenido Premium','La disponibilidad de recursos depende de la membresía validada por el servidor. Esta vista no permite conocer ni modificar tu rol.','Acceso protegido');
      card.append(action('Consultar acceso','acceso'));view.append(card);
    }
    if (page === 'comunidad') {
      const wall=panel('💬','Muro del Club de los Mil','No hay conexión autorizada al muro. No se muestran publicaciones, autores ni comentarios.','Conexión pendiente');
      const controls=t('div',null,'action-row');
      controls.append(disabledAction('Publicar'),disabledAction('Comentar'),disabledAction('Me gusta'),action('Consultar acceso','acceso'));
      wall.append(controls);
      const rules=panel('🔐','Reglas de participación','Publicación de miembros desde nivel 5; comentarios y likes desde nivel 0, sujetos a autorización del Club. Recursos y herramientas y Actualidad son secciones exclusivas de administración.','Permisos determinados por el servidor');
      const points=panel('☆','Puntos','Cada like válido aporta un punto al autor, con límite mensual de un punto por par emisor-receptor. Comentar sin like no otorga puntos. El dispositivo no calcula ni concede puntos.','Sin datos sincronizados');
      view.append(wall,rules,points,action('Foros por curso','foros'),action('Clasificación y logros','clasificacion'),action('Consultar ayuda',publicRecommendation('comunidad')));
    }
    if(page==='foros'){
      const card=panel('💬','Foros por curso','Los foros se vincularán a los cursos reales y sus permisos. No se han creado hilos ni identificadores ficticios.','Sin cursos conectados');
      card.append(disabledAction('Crear publicación'),disabledAction('Responder'),action('Ver ruta de cursos','cursos'));view.append(card);
    }
    if(page==='clasificacion'){
      view.append(panel('🏆','Niveles, logros y clasificación','El nivel, los puntos y los logros se reciben del Club. No hay clasificación ni estadísticas disponibles; no se calculan en el teléfono.','Sin datos sincronizados'),action('Volver a comunidad','comunidad'));
    }
    if(page==='perfil'){
      view.append(panel('👤','Mi perfil educativo','Tu cuenta, membresía, ruta, avance, logros y favoritos solo estarán disponibles después de validar el acceso.','Sin perfil disponible'),action('Consultar acceso','acceso'),action('Mi progreso','progreso'),action('Favoritos','favoritos'));
    }
    if(page==='buscar')view.append(searchPanel());
    if(page==='novedades')view.append(panel('ℹ️','Estado de la app','La integración del Club aún no está habilitada. Las novedades reales se consultarán cuando exista una fuente autorizada.','Sin novedades del Club disponibles'));
    if(page==='calendario')view.append(calendarPanel());
    if(page==='ajustes')view.append(settingsPanel());
    if(page==='ayuda'){
      const card=panel('❔','Centro de ayuda','Explora el contenido público, cambia tus preferencias o instala la vista de prueba. No introduzcas credenciales.','Ayuda pública');
      card.append(action('Consultar acceso','acceso'),action('Preferencias','ajustes'));view.append(card,installPanel());
      const feedback=panel('💬','Sugerencias y valoración','El envío estará disponible cuando exista un canal autorizado. No se guardan mensajes o valoraciones de prueba.','Envío no habilitado');
      feedback.append(disabledAction('Enviar sugerencia'),disabledAction('Valorar'));view.append(feedback);
    }
    if(page==='privacidad'){
      view.append(panel('🛡️','Privacidad','La caché solo contiene archivos públicos de la interfaz. No almacena credenciales, publicaciones, puntos, perfil, resultados ni contenido Premium. Las preferencias locales solo guardan opciones de interfaz.','Sin acceso privado'),action('Gestionar preferencias','ajustes'));
    }
    if (page === 'mas') {
      const group=t('div',null,'tiles');
      group.append(tile('👤','Perfil educativo','Cuenta y progreso','perfil'),tile('📈','Mi progreso','Resultados y avance','progreso'),tile('☆','Favoritos','Recursos guardados','favoritos'),tile('🔒','Premium','Contenido de membresía','premium'));
      view.append(group);
      const settings=panel('⚙️','Preferencias','Tema, tamaño de texto y avisos locales.','Preferencias no sensibles');
      settings.append(action('Abrir ajustes','ajustes'));view.append(settings);
      const extras=t('div',null,'action-row');extras.append(action('Ayuda','ayuda'),action('Privacidad','privacidad'));view.append(extras,sharePanel());
      view.append(panel('🛡️','Privacidad y acceso','La demo no recoge contraseñas, nombres, correos ni datos de aprendizaje. Cuando se conecte el servidor, las autorizaciones deberán aplicarse allí.','Solo recursos públicos'));
      view.append(installPanel());
      view.append(deviceDiagnostics());
    }
    view.append(t('p','Modo de prueba: la instalación PWA no implica que el acceso al Club esté conectado.','footer-note'));
    if (updateHash && location.hash!==`#${page}`) history.pushState({page},'',`#${page}`);
    if (moveFocus) {title.focus({preventScroll:true});window.scrollTo(0,0);}
  }
  function syncOnline() {
    stateText.textContent = navigator.onLine ? 'Modo demostración: sin conexión a datos de miembros' : 'Sin internet: solo interfaz pública disponible';
  }
  function readPref(key){try{return localStorage.getItem(key);}catch(_){return null;}}
  function writePref(key,value){try{localStorage.setItem(key,value);}catch(_){}}
  const media=matchMedia('(prefers-color-scheme: dark)');
  let themePreference=validTheme(readPref('uuc-demo-theme'));
  function applyTheme(theme) {
    themePreference=validTheme(theme);
    const applied=themePreference==='auto'?(media.matches?'dark':'light'):themePreference;
    document.documentElement.dataset.theme = applied;
    themeButton.textContent = applied === 'light' ? '☾' : '☀';
    themeButton.setAttribute('aria-label',applied === 'light'?'Activar modo oscuro':'Activar modo claro');
  }
  function setTheme(theme){applyTheme(theme);writePref('uuc-demo-theme',themePreference);}
  themeButton.addEventListener('click',()=>setTheme(document.documentElement.dataset.theme==='light'?'dark':'light'));
  media.addEventListener?.('change',()=>{if(themePreference==='auto')applyTheme('auto');});
  function settingsPanel(){
    const card=panel('⚙️','Ajustes','Preferencias del dispositivo, sin sincronización ni información sensible.','Solo configuración local');
    const themeRow=t('div',null,'action-row');
    for(const [val,label] of [['light','Claro'],['dark','Oscuro'],['auto','Automático']]){
      const b=t('button',label,'action action-secondary');b.type='button';b.setAttribute('aria-pressed',String(themePreference===val));
      b.addEventListener('click',()=>{setTheme(val);show('ajustes',false,true);});themeRow.append(b);
    }
    const size=t('button','Texto ampliado','action action-secondary');size.type='button';size.setAttribute('aria-pressed',String(document.documentElement.dataset.textSize==='large'));
    size.addEventListener('click',()=>{const value=document.documentElement.dataset.textSize==='large'?'normal':'large';document.documentElement.dataset.textSize=value;writePref('uuc-demo-text-size',value);show('ajustes',false,true);});
    const notices=t('button','Avisos informativos en Inicio','action action-secondary');notices.type='button';notices.setAttribute('aria-pressed',String(readPref('uuc-demo-notices')==='on'));
    notices.addEventListener('click',()=>{writePref('uuc-demo-notices',readPref('uuc-demo-notices')==='on'?'off':'on');show('ajustes',false,true);});
    card.append(themeRow,size,notices,t('p','No se envían notificaciones push ni avisos en segundo plano. El estado de conexión permanece visible en Inicio.'));
    return card;
  }
  function searchPanel(){
    const card=panel('⌕','Buscar secciones','Busca en la navegación pública, no en contenido privado. No se guarda la consulta.','Índice local');
    const label=t('label','Buscar en la app');label.setAttribute('for','public-search');
    const input=t('input',null,'public-search');input.id='public-search';input.type='search';input.maxLength=120;input.placeholder='Ej. biblioteca';
    const results=t('div',null,'search-results');results.setAttribute('aria-live','polite');
    function render(){
      results.replaceChildren();
      const matches=searchPublicPages(input.value);
      if(!matches.length)results.append(t('p',input.value?'Sin coincidencias':'Escribe para buscar secciones.'));
      else for(const [id,name,desc] of matches)results.append(tile('→',name,desc,id));
    }
    input.value='';input.addEventListener('input',render);card.append(label,input,results);render();return card;
  }
  function calendarPanel(){
    const now=new Date();let year=now.getFullYear(),month=now.getMonth();
    const card=panel('📅','Calendario','Calendario local del dispositivo. No incluye eventos del Club ni guarda actividades.','Sin agenda sincronizada');
    const controls=t('div',null,'action-row'),grid=t('div',null,'calendar-grid'),heading=t('h3','','calendar-heading');
    heading.setAttribute('aria-live','polite');
    const prev=t('button','Anterior','action action-secondary'),next=t('button','Siguiente','action action-secondary');
    prev.type=next.type='button';
    function render(){
      const info=monthInfo(year,month);if(!info)return;
      heading.textContent=new Intl.DateTimeFormat('es-CL',{month:'long',year:'numeric'}).format(new Date(year,month,1));
      grid.replaceChildren();
      for(const d of ['Lu','Ma','Mi','Ju','Vi','Sá','Do'])grid.append(t('strong',d));
      for(let i=0;i<info.leading;i++)grid.append(t('span',''));
      for(let i=1;i<=info.days;i++){const cell=t('span',String(i),'calendar-day');if(year===now.getFullYear()&&month===now.getMonth()&&i===now.getDate())cell.setAttribute('aria-current','date');grid.append(cell);}
      prev.disabled=year===1900&&month===0;next.disabled=year===2100&&month===11;
    }
    const move=delta=>{const date=new Date(year,month+delta,1), y=date.getFullYear(),m=date.getMonth();if(monthInfo(y,m)){year=y;month=m;render();}};
    prev.addEventListener('click',()=>move(-1));next.addEventListener('click',()=>move(1));controls.append(prev,next);card.append(heading,controls,grid);render();return card;
  }
  function sharePanel(){
    const card=panel('↗','Compartir la app','Comparte solamente el enlace público oficial, nunca la sesión ni datos del miembro.','Enlace público');
    const button=t('button','Compartir enlace público','action');button.type='button';
    const feedback=t('p','');feedback.setAttribute('role','status');
    button.addEventListener('click',async()=>{
      try{if(typeof navigator.share==='function'){await navigator.share({title:'Universo de Unos y Ceros',url:PUBLIC_SHARE_URL});feedback.textContent='Compartido.';}
      else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(PUBLIC_SHARE_URL);feedback.textContent='Enlace copiado.';}
      else feedback.textContent=PUBLIC_SHARE_URL;}
      catch(error){feedback.textContent=error?.name==='AbortError'?'Se canceló el envío.':PUBLIC_SHARE_URL;}
    });card.append(button,feedback);return card;
  }
  nav.forEach(button => button.addEventListener('click', () => show(button.dataset.page, true)));
  addEventListener('hashchange', () => show(location.hash.slice(1),false,true));
  document.querySelector('.skip-link').addEventListener('click',event=>{event.preventDefault();document.querySelector('#main').focus();});
  addEventListener('online',syncOnline);
  addEventListener('offline',syncOnline);
  addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPromptEvent=event;refreshInstallPanel?.();});
  addEventListener('appinstalled',()=>{installPromptEvent=null;refreshInstallPanel?.();});
  navigator.serviceWorker?.addEventListener('controllerchange',()=>{inspectServiceWorker();});
  document.documentElement.dataset.textSize=readPref('uuc-demo-text-size')==='large'?'large':'normal';
  applyTheme(themePreference);
  syncOnline();
  show(location.hash.slice(1));
  inspectServiceWorker();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost','127.0.0.1'].includes(location.hostname))) {
    addEventListener('load', async () => { try { await navigator.serviceWorker.register('./sw.js'); await navigator.serviceWorker.ready; await inspectServiceWorker(); } catch (_) {swStatus='No se pudo registrar';} });
  }
})();

