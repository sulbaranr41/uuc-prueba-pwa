/**
 * PASO 185 — recorrido integral SIMULADO, sin red ni cuentas reales.
 * Solo admite una solicitud estricta y adaptadores de prueba.
 * No importar desde app.js ni desplegar como endpoint.
 */
import { crearSolicitudAutorizacionUUC, construirRespuestaSimuladaUUC, comprobarRespuestaAutorizacionUUC } from './contrato-autorizacion.mjs';
import { simularGuardiaServidorUUC } from './guardia-membresia-simulada.mjs';

function salidaBloqueada(codigo = 'SOLICITUD_INVALIDA') {
  const respuesta = construirRespuestaSimuladaUUC({ autorizado: false, codigo });
  return Object.freeze({
    respuesta,
    verificacion: comprobarRespuestaAutorizacionUUC(respuesta),
    contenidoPrivadoEntregado: false,
    pagosEjecutados: false
  });
}

export async function ejecutarRecorridoSimuladoUUC({
  visibilidad,
  tokenFicticio,
  verificarIdToken,
  consultarMiembroPorUid
} = {}) {
  let solicitud;
  try {
    solicitud = crearSolicitudAutorizacionUUC(visibilidad);
  } catch (_) {
    return salidaBloqueada('RECURSO_NO_RECONOCIDO');
  }
  // Ni rol ni UID del dispositivo se envían en la solicitud.
  const decision = await simularGuardiaServidorUUC({
    token: tokenFicticio,
    visibilidad: solicitud.recurso.visibilidad,
    verificarIdToken,
    consultarMiembroPorUid
  });
  const respuesta = construirRespuestaSimuladaUUC(decision);
  const verificacion = comprobarRespuestaAutorizacionUUC(respuesta);
  return Object.freeze({
    respuesta,
    verificacion,
    // La autorización simulada NO libera recursos ni ejecuta pagos.
    contenidoPrivadoEntregado: false,
    pagosEjecutados: false
  });
}
