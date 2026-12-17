/**
 * PASO 183 — plantilla de guardia de membresía, SOLO PARA SIMULACIÓN.
 *
 * No conectar este archivo a la PWA, a una ruta HTTP ni a Firebase real.
 * Las funciones verificarIdToken y consultarMiembroPorUid serán adaptadores
 * de servidor confiables, implementados en una etapa posterior.
 * Nunca aceptar rol, estado, premiumVigente ni uid del cuerpo del cliente.
 * Una consulta fresca de membresía en CADA solicitud protegida permite
 * aplicar revocaciones y cambios de rol sin fiarse de cachés del dispositivo.
 */
import { evaluarPoliticaMiembroUUC } from './politicas-autorizacion.mjs';

const VISIBILIDADES = new Set(['ESTANDAR','PREMIUM','ADMINISTRADOR']);
const own = (obj, key) => obj !== null && typeof obj === 'object' &&
  !Array.isArray(obj) && Object.hasOwn(obj, key);

const denegar = codigo => Object.freeze({
  autorizado: false, codigo, accesoPrivado: false, pagosHabilitados: false
});

export async function simularGuardiaServidorUUC({
  token,
  visibilidad,
  verificarIdToken,
  consultarMiembroPorUid
} = {}) {
  if (!VISIBILIDADES.has(visibilidad)) return denegar('RECURSO_NO_RECONOCIDO');
  if (typeof token !== 'string' || !token.trim() ||
      typeof verificarIdToken !== 'function' ||
      typeof consultarMiembroPorUid !== 'function') {
    return denegar('SOLICITUD_NO_VERIFICABLE');
  }

  try {
    // El adaptador real debe verificar firma, issuer, audience, expiración,
    // revocación de token y pertenencia al proyecto Firebase esperado.
    const identidad = await verificarIdToken(token);
    if (!own(identidad, 'verificada') || !own(identidad, 'uid') ||
        identidad.verificada !== true || typeof identidad.uid !== 'string' ||
        !identidad.uid.trim()) {
      return denegar('IDENTIDAD_NO_VERIFICADA');
    }

    // El registro se obtiene por uid verificado, no por correo ni por rol
    // declarado por el navegador.
    const registro = await consultarMiembroPorUid(identidad.uid);
    if (!['uid','estado','rol','premiumVigente'].every(key => own(registro, key)) ||
        registro.uid !== identidad.uid) {
      return denegar('MEMBRESIA_NO_VALIDA');
    }
    // Proyección cerrada de datos: no filtrar nombres, correos o información
    // de pagos en el resultado. La vigencia Premium viene del servidor.
    const decision = evaluarPoliticaMiembroUUC({
      identidad: { verificada: true, uid: identidad.uid },
      miembro: {
        uid: registro.uid,
        estado: registro.estado,
        rol: registro.rol,
        premiumVigente: registro.premiumVigente === true
      },
      recurso: { visibilidad }
    });
    return Object.freeze({
      autorizado: decision.autorizado,
      codigo: decision.codigo,
      // Es SOLO una decisión del simulador; no abre acceso al backend real.
      accesoPrivado: false,
      pagosHabilitados: false
    });
  } catch (_) {
    return denegar('VERIFICACION_NO_DISPONIBLE');
  }
}
