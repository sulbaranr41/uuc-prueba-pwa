/*
 * PASO 179 — comprobación pública HTTPS, sin credenciales.
 * Un resultado positivo solo confirma el modo público /health;
 * jamás autoriza sesiones ni acceso a datos del Club.
 */
const TIEMPO_LIMITE_MS = 5000;
const MAX_RESPUESTA_BYTES = 2048;
const ERROR_PUBLICO = 'No se pudo verificar de forma segura el estado público del puente.';

export async function comprobarSaludPublicaUUC(urlBase, opciones = {}) {
  const fetchFn = opciones.fetchFn ?? globalThis.fetch;
  const timeoutMs = opciones.timeoutMs ?? TIEMPO_LIMITE_MS;
  let base;
  try {
    base = new URL(urlBase);
    if (base.protocol !== 'https:' || !base.hostname ||
        base.username || base.password || base.search || base.hash ||
        base.pathname !== '/' || !Number.isInteger(timeoutMs) ||
        timeoutMs < 1 || timeoutMs > 10000 ||
        typeof fetchFn !== 'function') throw new Error();
  } catch (_) {
    throw new Error(ERROR_PUBLICO);
  }

  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), timeoutMs);
  try {
    const respuesta = await fetchFn(new URL('/health', base).href, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'manual',
      referrerPolicy: 'no-referrer',
      headers: { Accept: 'application/json' },
      signal: controlador.signal
    });

    if (!respuesta || respuesta.status !== 200 ||
        respuesta.redirected === true || respuesta.type === 'opaqueredirect' ||
        !/^application\/json(?:\s*;|\s*$)/i.test(respuesta.headers?.get?.('content-type') ?? '')) {
      throw new Error();
    }
    const cuerpo = await respuesta.text();
    if (new TextEncoder().encode(cuerpo).length > MAX_RESPUESTA_BYTES) throw new Error();
    const datos = JSON.parse(cuerpo);
    if (!datos || Array.isArray(datos) || typeof datos !== 'object' ||
        datos.ok !== true || datos.datosPrivados !== 'bloqueados' ||
        typeof datos.estado !== 'string' ||
        typeof datos.autenticacion !== 'string') throw new Error();

    return Object.freeze({
      conectado: true,
      estado: 'Verificación pública superada',
      autenticacion: 'No habilitada por esta comprobación',
      accesoPrivado: false,
      pagos: false
    });
  } catch (_) {
    // No devolver mensajes de red, cuerpo remoto ni datos internos.
    throw new Error(ERROR_PUBLICO);
  } finally {
    clearTimeout(temporizador);
  }
}
