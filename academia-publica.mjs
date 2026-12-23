// Public UI metadata only. No membership, catalog entries, assessment answers or private URLs.
// The rules below describe the approved academic structure, not a user's permissions.
export const RUTA = Object.freeze([
  Object.freeze({id:'nivel-0', label:'Nivel 0', short:'0', detail:'Examen final'}),
  Object.freeze({id:'nivel-1', label:'Nivel 1', short:'1', detail:'Evaluaciones y examen final'}),
  Object.freeze({id:'nivel-2', label:'Nivel 2', short:'2', detail:'Evaluaciones y examen final'}),
  Object.freeze({id:'nivel-3', label:'Nivel 3', short:'3', detail:'Evaluaciones y examen final'}),
  Object.freeze({id:'nivel-4-mas', label:'Niveles 4 en adelante', short:'4+', detail:'Videos y recursos; sin exámenes obligatorios'})
]);
const BASE = ['inicio','cursos','biblioteca','comunidad','mas','acceso','progreso','favoritos','premium'];
export function resolvePage(value) {
  return typeof value === 'string' && (BASE.includes(value) || RUTA.some(r=>r.id===value)) ? value : 'inicio';
}
export function parentPage(value) {
  const page=resolvePage(value);
  if (RUTA.some(r=>r.id===page)) return 'cursos';
  if (['acceso','progreso','favoritos','premium'].includes(page)) return 'mas';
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
