(() => {
  'use strict';
  // No member authentication, credentials, scores or private content are stored in this shell.
  const pages = new Set(['inicio','cursos','biblioteca','comunidad','mas']);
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
        version:'12',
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
      const output='UUC PWA Entrega 12 — Diagnóstico público\n'+Object.entries(info).map(([k,v])=>`${k}: ${v}`).join('\n');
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
    addEventListener('uuc-install-change', check);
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

  function show(page, updateHash = false) {
    if (!pages.has(page)) page = 'inicio';
    const labels = {inicio:'Inicio',cursos:'Cursos',biblioteca:'Biblioteca',comunidad:'Comunidad',mas:'Más opciones'};
    title.textContent = labels[page];
    view.replaceChildren();
    nav.forEach(button => {
      if (button.dataset.page === page) button.setAttribute('aria-current','page');
      else button.removeAttribute('aria-current');
    });
    if (page === 'inicio') {
      const group = t('div',null,'tiles');
      group.append(tile('🎓','Cursos','Ruta de niveles y lecciones','cursos'),tile('📖','Biblioteca','Ebooks y recursos','biblioteca'),tile('💬','Comunidad','Club de los Mil','comunidad'),tile('👤','Mi espacio','Perfil y progreso','mas'));
      view.append(group);
      view.append(panel('🔐','Acceso protegido','La autenticación real se conectará mediante un servicio seguro. No se permite ingresar credenciales en esta demostración.','Demostración sin inicio de sesión'));
    }
    if (page === 'cursos') {
      view.append(panel('🧠','Catálogo educativo','El proyecto original contiene 20 niveles de catálogo. Los detalles, el avance y los candados solo se mostrarán después de que el servidor valide la sesión.'));
      view.append(panel('🔒','Lecciones y evaluaciones','No se descargan contenidos restringidos, preguntas de examen ni resultados en el modo sin conexión.'));
    }
    if (page === 'biblioteca') view.append(panel('📚','Ebooks de la comunidad','Las portadas y documentos se recuperarán tras autorizar al miembro. No se incluyen archivos privados en la caché instalable.'));
    if (page === 'comunidad') view.append(panel('💬','Publicaciones y comentarios','La consulta y escritura requieren sesión validada. Los likes y los puntos son calculados por el servidor del Club.'));
    if (page === 'mas') {
      view.append(panel('👤','Mi cuenta','Los datos de membresía, puntos, progreso y clasificación permanecen en el servidor. Este prototipo no inventa un perfil.'));
      view.append(panel('⚙️','Preferencias','Puedes cambiar el aspecto de esta demostración con el icono del encabezado. La preferencia no se envía a ningún servicio.','Preferencia local no sensible'));
      view.append(panel('🛡️','Privacidad y acceso','La demo no recoge contraseñas, nombres, correos ni datos de aprendizaje. Cuando se conecte el servidor, las autorizaciones deberán aplicarse allí.','Solo recursos públicos'));
      view.append(installPanel());
      view.append(deviceDiagnostics());
    }
    view.append(t('p','Modo de prueba: la instalación PWA no implica que el acceso al Club esté conectado.','footer-note'));
    if (updateHash) history.pushState({page},'',`#${page}`);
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
  addEventListener('hashchange', () => show(location.hash.slice(1)));
  addEventListener('online',syncOnline);
  addEventListener('offline',syncOnline);
  addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPromptEvent=event;dispatchEvent(new Event('uuc-install-change'));});
  addEventListener('appinstalled',()=>{installPromptEvent=null;dispatchEvent(new Event('uuc-install-change'));});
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
