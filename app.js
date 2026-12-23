import { RUTA, resolvePage, parentPage } from './academia-publica.mjs';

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
        version:'chat3-qa',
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
      const output='UUC PWA CHAT 3 QA — Diagnóstico público\n'+Object.entries(info).map(([k,v])=>`${k}: ${v}`).join('\n');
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
    title.textContent = route?.label || labels[page];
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
    }
    if (page === 'cursos') {
      const summary=panel('🎓','Ruta de aprendizaje','Esta vista muestra únicamente las reglas académicas aprobadas. El catálogo real todavía no está conectado.','Sin listado de cursos verificado');
      const list=t('ul',null,'route-list');
      list.setAttribute('aria-label','Estructura por niveles');
      for (const item of RUTA) {const li=t('li');li.append(routeButton(item));list.append(li);}
      view.append(summary,list);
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
    if (page === 'comunidad') view.append(panel('💬','Publicaciones y comentarios','La consulta y escritura requieren sesión validada. Los likes y los puntos son calculados por el servidor del Club.'));
    if (page === 'mas') {
      const group=t('div',null,'tiles');
      group.append(tile('👤','Mi cuenta','Acceso con correo y contraseña','acceso'),tile('📈','Mi progreso','Resultados y avance','progreso'),tile('☆','Favoritos','Recursos guardados','favoritos'),tile('🔒','Premium','Contenido de membresía','premium'));
      view.append(group);
      view.append(panel('⚙️','Preferencias','Puedes cambiar el aspecto de esta demostración con el icono del encabezado. La preferencia no se envía a ningún servicio.','Preferencia local no sensible'));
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
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    themeButton.textContent = theme === 'light' ? '☾' : '☀';
    themeButton.setAttribute('aria-label',theme === 'light'?'Activar modo oscuro':'Activar modo claro');
  }
  themeButton.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    applyTheme(next);
    try {localStorage.setItem('uuc-demo-theme', next);} catch (_) {}
  });
  nav.forEach(button => button.addEventListener('click', () => show(button.dataset.page, true)));
  addEventListener('hashchange', () => show(location.hash.slice(1),false,true));
  document.querySelector('.skip-link').addEventListener('click',event=>{event.preventDefault();document.querySelector('#main').focus();});
  addEventListener('online',syncOnline);
  addEventListener('offline',syncOnline);
  addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPromptEvent=event;refreshInstallPanel?.();});
  addEventListener('appinstalled',()=>{installPromptEvent=null;refreshInstallPanel?.();});
  navigator.serviceWorker?.addEventListener('controllerchange',()=>{inspectServiceWorker();});
  let preferred = 'dark';
  try {preferred = localStorage.getItem('uuc-demo-theme') === 'light' ? 'light' : 'dark';} catch (_) {}
  applyTheme(preferred);
  syncOnline();
  show(location.hash.slice(1));
  inspectServiceWorker();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost','127.0.0.1'].includes(location.hostname))) {
    addEventListener('load', async () => { try { await navigator.serviceWorker.register('./sw.js'); await navigator.serviceWorker.ready; await inspectServiceWorker(); } catch (_) {swStatus='No se pudo registrar';} });
  }
})();
