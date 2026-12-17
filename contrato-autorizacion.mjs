/**
 * PASO 184 — Contrato simulado de comunicación del puente.
 * Uso exclusivo en pruebas. No hace peticiones ni valida tokens reales.
 * A implementar únicamente en servidor tras verificar Firebase ID token
 * (firma, emisor, audiencia, vigencia y revocación) y consultar membresía.
 * Nunca usar datos del cliente para decidir rol o estado de membresía.
 */
const estados = new Set(['AUTORIZADO','DENEGADO']);
const codigosDenegacion = new Set([
  'IDENTIDAD_NO_VERIFICADA','MEMBRESIA_NO_VALIDA','MIEMBRO_NO_APROBADO',
  'ACCESO_RESTRINGIDO','RECURSO_NO_RECONOCIDO','VERIFICACION_NO_DISPONIBLE',
  'SOLICITUD_INVALIDA','TOKEN_REQUERIDO','TOKEN_INVALIDO'
]);
const VISIBILIDADES = new Set(['ESTANDAR','PREMIUM','ADMINISTRADOR']);
const PROTOCOLO = 'uuc-autorizacion-v1';
const fail = () => Object.freeze({
  valido:false, autorizado:false, codigo:'RESPUESTA_NO_VALIDA',
  accesoPrivado:false, pagosHabilitados:false
});
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const keysEqual = (o, allowed) => Object.keys(o).length === allowed.length &&
  Object.keys(o).every(key => allowed.includes(key));

/**
 * Contrato de solicitud únicamente para la RUTA PROTEGIDA simulada.
 * No incluye uid, rol, correo, contraseña ni datos de miembros.
 * El token Firebase real irá en cabecera Authorization: Bearer, solo HTTPS,
 * y jamás se guardará en caché, logs o almacenamiento local.
 */
export function crearSolicitudAutorizacionUUC(visibilidad) {
  if (!VISIBILIDADES.has(visibilidad)) throw new Error('RECURSO_NO_RECONOCIDO');
  return Object.freeze({ protocolo:PROTOCOLO, recurso:Object.freeze({visibilidad}) });
}

/**
 * Valida la FORMA de una respuesta del futuro backend.
 * NOTA: una respuesta de red con estos campos no demuestra autenticidad;
 * deben existir TLS y autenticación/autorización real en servidor.
 * Nunca confiere permisos de cliente por sí sola.
 */
export function comprobarRespuestaAutorizacionUUC(payload) {
  if (!object(payload) ||
    !keysEqual(payload,['protocolo','estado','codigo','accesoPrivado','pagosHabilitados']) ||
    payload.protocolo !== PROTOCOLO ||
    !estados.has(payload.estado) ||
    typeof payload.codigo !== 'string' ||
    typeof payload.accesoPrivado !== 'boolean' ||
    payload.pagosHabilitados !== false) return fail();

  // Durante la etapa de simulación NO habilitar acceso a datos privados.
  if (payload.accesoPrivado !== false) return fail();
  if (payload.estado === 'AUTORIZADO') {
    if (payload.codigo !== 'POLITICA_SIMULADA_APROBADA') return fail();
    return Object.freeze({valido:true,autorizado:true,codigo:payload.codigo,
      accesoPrivado:false,pagosHabilitados:false});
  }
  if (!codigosDenegacion.has(payload.codigo)) return fail();
  return Object.freeze({valido:true,autorizado:false,codigo:payload.codigo,
    accesoPrivado:false,pagosHabilitados:false});
}

/** Serializa únicamente el resultado mínimo de la simulación servidor. */
export function construirRespuestaSimuladaUUC(decision) {
  const autorizado = decision?.autorizado === true &&
    decision?.codigo === 'POLITICA_SIMULADA_APROBADA';
  return Object.freeze({
    protocolo:PROTOCOLO,
    estado:autorizado?'AUTORIZADO':'DENEGADO',
    codigo:autorizado?'POLITICA_SIMULADA_APROBADA':
      codigosDenegacion.has(decision?.codigo)?decision.codigo:'SOLICITUD_INVALIDA',
    accesoPrivado:false,
    pagosHabilitados:false
  });
}
