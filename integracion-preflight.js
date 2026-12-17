/*
 * UUC — Paso 177: comprobación local previa de integración.
 * No realiza solicitudes de red, no solicita credenciales y no revela datos
 * de configuración. No constituye autorización para acceder a datos privados.
 */
export function comprobarConfiguracionIntegracionUUC(configuracion = {}) {
  const esObjeto = configuracion !== null &&
    typeof configuracion === 'object' && !Array.isArray(configuracion);
  const config = esObjeto ? configuracion : {};
  const firebase = config.firebase || {};
  const puente = config.puente || {};
  const permisos = config.permisos || {};

  const cadenaValida = (valor) =>
    typeof valor === 'string' && valor.trim().length > 0;
  const esHttps = (valor) => {
    if (!cadenaValida(valor)) return false;
    try {
      const url = new URL(valor);
      return url.protocol === 'https:' &&
        Boolean(url.hostname) && !url.username && !url.password &&
        !url.hash && !url.search;
    } catch (_) { return false; }
  };

  const verificaciones = Object.freeze({
    firebaseConfigurado: cadenaValida(firebase.apiKey) &&
      cadenaValida(firebase.authDomain) &&
      cadenaValida(firebase.projectId) &&
      cadenaValida(firebase.appId),
    puenteHttps: esHttps(puente.url),
    validacionServidorObligatoria: permisos.requiereValidacionServidor === true,
    registroDesdeAppDeshabilitado: permisos.permiteRegistroDesdeApp === false,
    accesoPrivadoDeshabilitado: permisos.accesoPrivadoHabilitado === false,
    pagosDeshabilitados: permisos.pagosHabilitados === false
  });
  const configuracionValida = Object.values(verificaciones).every(Boolean);

  return Object.freeze({
    configuracionValida,
    // Únicamente una auditoría local. El servidor debe autorizar cada petición.
    permiteConexionExterna: configuracionValida && permisos.modoPruebaPublica === true,
    permiteDatosPrivados: false,
    permitePagos: false,
    verificaciones
  });
}
