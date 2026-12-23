// Public UI metadata only. No membership, catalog entries, assessment answers or private URLs.
// The rules below describe the approved academic structure, not a user's permissions.
export const RUTA = Object.freeze([
  Object.freeze({id:'nivel-0', label:'Nivel 0', short:'0', detail:'Examen final'}),
  Object.freeze({id:'nivel-1', label:'Nivel 1', short:'1', detail:'Evaluaciones y examen final'}),
  Object.freeze({id:'nivel-2', label:'Nivel 2', short:'2', detail:'Evaluaciones y examen final'}),
  Object.freeze({id:'nivel-3', label:'Nivel 3', short:'3', detail:'Evaluaciones y examen final'}),
  Object.freeze({id:'nivel-4-mas', label:'Niveles 4 en adelante', short:'4+', detail:'Videos y recursos; sin exámenes obligatorios'})
]);
const BASE = ['inicio','cursos','biblioteca','comunidad','mas','acceso','progreso','favoritos','premium','foros','perfil','clasificacion','buscar','novedades','calendario','ajustes','ayuda','privacidad'];
export function resolvePage(value) {
  return typeof value === 'string' && (BASE.includes(value) || RUTA.some(r=>r.id===value)) ? value : 'inicio';
}
export function parentPage(value) {
  const page=resolvePage(value);
  if (RUTA.some(r=>r.id===page)) return 'cursos';
  if (page==='foros'||page==='clasificacion') return 'comunidad';
  if (['buscar','novedades','calendario'].includes(page)) return 'inicio';
  if (['acceso','progreso','favoritos','premium','perfil','ajustes','ayuda','privacidad'].includes(page)) return 'mas';
  return page;
}
export function academicStructure(level) {
  if (!Number.isSafeInteger(level) || level<0) return null;
  if (level===0) return 'examen-final';
  if (level<=3) return 'evaluaciones-y-examen';
  return 'videos-y-recursos';
}
// Never infer authorization from local storage, URL parameters, role or QA results.
// There is deliberately no switch to enable private content in this public shell.
export function privateAccess() { return false; }



// CHAT 4: public navigation only; no catalogue or person records.
export const PUBLIC_PAGES = Object.freeze([
  ['inicio','Inicio','Bienvenida'],['cursos','Cursos','Aprendizaje y estructura'],
  ['biblioteca','Biblioteca','Ebooks y recursos'],['comunidad','Comunidad','Publicaciones, comentarios y likes'],
  ['foros','Foros por curso','Participación académica'],['clasificacion','Clasificación y logros','Niveles y puntos'],
  ['perfil','Perfil educativo','Cuenta y avance'],['progreso','Mi progreso','Resultados'],
  ['favoritos','Favoritos','Recursos guardados'],['premium','Premium','Membresía'],
  ['acceso','Acceso','Inicio de sesión'],['novedades','Novedades','Avisos'],
  ['calendario','Calendario','Fechas'],['ajustes','Ajustes','Tema, accesibilidad y avisos'],
  ['ayuda','Ayuda','Instalación y soporte'],['privacidad','Privacidad','Datos y acceso']
].map(Object.freeze));
const normalize = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function searchPublicPages(value) {
  if(typeof value!=='string'||value.length>120) return [];
  const q=normalize(value);
  return q ? PUBLIC_PAGES.filter(([id,label,desc])=>normalize(label+' '+desc).includes(q)) : [];
}
export function publicRecommendation(page) {
  if(page==='cursos'||RUTA.some(r=>r.id===page)) return 'biblioteca';
  if(page==='comunidad'||page==='foros') return 'ayuda';
  return 'cursos';
}
export function validTheme(value) {return ['light','dark','auto'].includes(value)?value:'dark';}
export function monthInfo(year,month) {
  if(!Number.isInteger(year)||year<1900||year>2100||!Number.isInteger(month)||month<0||month>11) return null;
  return Object.freeze({year,month,days:new Date(year,month+1,0).getDate(),leading:(new Date(year,month,1).getDay()+6)%7});
}
export const PUBLIC_SHARE_URL='https://sulbaranr41.github.io/uuc-prueba-pwa/';
