/**
 * UUC PASO 187: evaluación temporal en SERVIDOR, SIMULADOR SIN RED.
 * No valida JWT/Firebase, no almacena credenciales ni habilita acceso real.
 * En producción: verificar criptográficamente el ID token Firebase, revocación,
 * membresía fresca y registro de sesión en almacenamiento servidor confiable.
 * Nunca confiar en timestamps, roles o estados enviados por el dispositivo.
 */
const own=(v,k)=>v!==null && typeof v==='object' && !Array.isArray(v) && Object.hasOwn(v,k);
const deny=code=>Object.freeze({vigente:false,codigo:code,accesoPrivado:false,pagosHabilitados:false});
const MAX_DURACION_MS=60*60*1000;
const validTime=n=>Number.isSafeInteger(n)&&n>=0;

export function evaluarSesionSimuladaUUC({sesion,ahoraServidor,conexionDisponible,versionActualServidor}={}) {
  if (conexionDisponible !== true) return deny('SIN_VERIFICACION_EN_LINEA');
  if (!validTime(ahoraServidor) || !Number.isSafeInteger(versionActualServidor) || versionActualServidor<1) {
    return deny('CONTEXTO_NO_CONFIABLE');
  }
  if (!['uid','emitidaEn','venceEn','version','cerrada','revocada'].every(k=>own(sesion,k)) ||
      typeof sesion.uid!=='string' || !sesion.uid.trim() ||
      !validTime(sesion.emitidaEn)||!validTime(sesion.venceEn)||
      !Number.isSafeInteger(sesion.version)||sesion.version<1||
      typeof sesion.cerrada!=='boolean'||typeof sesion.revocada!=='boolean') {
    return deny('SESION_INVALIDA');
  }
  if (sesion.cerrada) return deny('SESION_CERRADA');
  if (sesion.revocada || sesion.version!==versionActualServidor) return deny('SESION_REVOCADA');
  if (sesion.venceEn<=sesion.emitidaEn || sesion.venceEn-sesion.emitidaEn>MAX_DURACION_MS) {
    return deny('DURACION_NO_PERMITIDA');
  }
  if (sesion.emitidaEn>ahoraServidor) return deny('RELOJ_INCONSISTENTE');
  if (ahoraServidor>=sesion.venceEn) return deny('SESION_EXPIRADA');
  // Solo confirma la validez temporal en la simulación; falta autorización por recurso.
  return Object.freeze({vigente:true,codigo:'VIGENCIA_SIMULADA',accesoPrivado:false,pagosHabilitados:false});
}

/**
 * Cierre simulado: devuelve un nuevo registro, no modifica identidades reales.
 * El servidor real debe persistir la revocación de forma atómica.
 */
export function cerrarSesionSimuladaUUC(sesion) {
  if (!sesion || typeof sesion!=='object' || Array.isArray(sesion)) return null;
  return Object.freeze({...sesion,cerrada:true});
}
