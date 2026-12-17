/**
 * PASO 182 — motor de POLÍTICAS de autorización (simulador puro).
 * NO autentica ni autoriza peticiones reales. Solo para pruebas unitarias.
 * Los datos 'identidad' y 'miembro' deberán obtenerse EXCLUSIVAMENTE en
 * servidor desde un token Firebase verificado y la base de miembros fiable.
 * Nunca aceptar este objeto desde el navegador como fuente de autoridad.
 *
 * Regla por defecto: DENEGAR.
 * Este módulo no lee datos privados, no realiza fetch ni habilita pagos.
 */

const roles = new Set(['ESTANDAR', 'PREMIUM', 'ADMINISTRADOR']);
const estados = new Set(['APROBADO', 'PENDIENTE', 'RECHAZADO', 'REVOCADO']);
const visibilidades = new Set(['PUBLICO', 'ESTANDAR', 'PREMIUM', 'ADMINISTRADOR']);
const own = (obj, key) => obj !== null && typeof obj === 'object' &&
  !Array.isArray(obj) && Object.hasOwn(obj, key);

function negar(codigo) {
  return Object.freeze({
    autorizado: false,
    codigo,
    datosPrivados: false,
    pagosHabilitados: false
  });
}

/**
 * @param {object} entrada SIMULADA
 * @param {object} entrada.identidad {verificada: boolean, uid: string}
 * @param {object} entrada.miembro {uid: string, estado: string, rol: string,
 *  premiumVigente: boolean} [campos resueltos y validados en servidor]
 * @param {object} entrada.recurso {visibilidad: string}
 */
export function evaluarPoliticaMiembroUUC(entrada) {
  if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) {
    return negar('SOLICITUD_INVALIDA');
  }
  const { identidad, miembro, recurso } = entrada;
  if (!own(entrada, 'recurso') || !own(recurso, 'visibilidad') ||
      !visibilidades.has(recurso.visibilidad)) {
    return negar('RECURSO_NO_RECONOCIDO');
  }
  // La vista pública no requiere sesión; nunca devuelve contenido protegido.
  if (recurso.visibilidad === 'PUBLICO') {
    return Object.freeze({
      autorizado: true, codigo: 'CONTENIDO_PUBLICO',
      datosPrivados: false, pagosHabilitados: false
    });
  }
  if (!own(entrada, 'identidad') || !own(identidad, 'verificada') ||
      !own(identidad, 'uid') || identidad.verificada !== true ||
      typeof identidad.uid !== 'string' || !identidad.uid.trim()) {
    return negar('IDENTIDAD_NO_VERIFICADA');
  }
  if (!own(entrada, 'miembro') ||
      !['uid','rol','estado','premiumVigente'].every(key => own(miembro, key)) ||
      typeof miembro.uid !== 'string' ||
      miembro.uid !== identidad.uid ||
      !roles.has(miembro.rol) || !estados.has(miembro.estado)) {
    return negar('MEMBRESIA_NO_VALIDA');
  }
  if (miembro.estado !== 'APROBADO') return negar('MIEMBRO_NO_APROBADO');

  let permitido = false;
  if (recurso.visibilidad === 'ESTANDAR') permitido = true;
  if (recurso.visibilidad === 'PREMIUM') {
    permitido = miembro.rol === 'ADMINISTRADOR' ||
      (miembro.rol === 'PREMIUM' && miembro.premiumVigente === true);
  }
  if (recurso.visibilidad === 'ADMINISTRADOR') {
    permitido = miembro.rol === 'ADMINISTRADOR';
  }
  if (!permitido) return negar('ACCESO_RESTRINGIDO');

  return Object.freeze({
    autorizado: true,
    codigo: 'POLITICA_SIMULADA_APROBADA',
    // Solo una decisión simulada; aquí no se entregan datos de miembros.
    datosPrivados: false,
    pagosHabilitados: false
  });
}
