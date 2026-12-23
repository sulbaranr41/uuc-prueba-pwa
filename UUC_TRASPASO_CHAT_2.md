# UUC — Traspaso CHAT 2 actualizado
Fecha 2026-12-17. Sustituye el bloqueo documental inicial; historial preservado en Git y bitácora.

## Resultado
CHAT 1 leído y reconciliado. B01 parcial, B02 diseño propuesto, B03–B10 bloqueados. Cierre documental por bloqueos, no cierre técnico ni autorización real.


- Leídos bitácora y traspaso CHAT 1; bloqueo documental RESUELTO. HEAD comprobado al reanudar: 8918b9ad9d363116301e41b2203f76eb5211ed27. Se conserva historial de chats 1–5.
- B01 iniciado: pendiente obtener fuente y configuración efectiva de Worker, Firebase y Apps Script sin modificar producción.

### B01 — PARCIAL / BLOQUEADO
Lectura dirigida firebase-auth.js, integracion-preflight.js, salud-publica.mjs: SDK 11.10.0, proyecto club-de-los-mil-uuc, GET /health, acceso privado y login deshabilitados. No hay acceso confirmado a fuentes/versiones desplegadas Worker/Apps Script ni consola Firebase. Búsqueda de conectores: Firebase disponible para conectar, no conectado; sin conector directo Worker/Apps Script identificado. No repetir auditoría A.

### B02 — DISEÑO DEFINIDO / NO IMPLEMENTADO
Propuesta condicionada a revisión de código real: HTTPS, autenticación servidor-servidor HMAC-SHA256 con secreto exclusivo en Worker Secrets y Script Properties; firma de versión, operación, timestamp, nonce y hash de payload canónico. Comparación constante, ventana corta, nonce de uso único con almacenamiento atómico y rechazo si no disponible; rotación por identificador de clave. Apps Script doPost recibe sobre firmado en body (no asumir acceso a headers HTTP). Respuesta mínima ligada a nonce/UID, autenticada si atraviesa intermediarios. No enviar ID token al Apps Script ni roles suministrados por cliente. CORS solo origen PWA; CORS no es autorización. Evaluar alternativa existente antes de adoptar HMAC; sin costes ni despliegue.

### B03 — BLOQUEADO
Obtener fuente Worker actual y Apps Script v1.3.0, configuración de despliegue y permisos de lectura; sin ello no se puede insertar integración sin reemplazar trabajo previo.

### B04 — BLOQUEADO
Exigir verificación de firma RS256 con claves oficiales Firebase y rotación, iss=https://securetoken.google.com/club-de-los-mil-uuc, aud=club-de-los-mil-uuc, sub no vacío, exp/iat/auth_time válidos; comprobar cuenta deshabilitada y revocación mediante consulta autorizada a Firebase Auth (auth_time frente a validSince/tokensValidAfterTime); denegar ante fallo. No se probó ningún token real.

### B05 — BLOQUEADO
Consulta por UID Firebase verificado a fuente autorizada; asociación UID-miembro única, no asumir ID de hoja igual a UID ni usar email del cliente. Sin filas reales ni cambios de esquema; respuesta mínima y no-store.

### B06 — BLOQUEADO
Reutilizar política existente sin reconstruirla; recurso y rol resueltos en servidor. Premium vigente por tiempo del servidor y regla de gracia existente confirmada por fuente; administrador aprobado sin candados; Premium vencido conserva acceso estándar si aprobado. No inferir vigencia de un campo no documentado.

### B07 — BLOQUEADO
Solo APROBADO habilita recursos privados; PENDIENTE, RECHAZADO, REVOCADO y desconocidos denegados. Revocación efectiva en cada solicitud; validar transición y evitar reactivación por registro repetido.

### B08 — BLOQUEADO
SDK actual solo inicializa Auth; mantener habilitada=false hasta verificación. Preparar después signInWithEmailAndPassword, signOut, sendPasswordResetEmail y persistencia SDK; no guardar tokens manualmente, no cachear privados, borrar estado al cerrar sesión, revalidar membresía y revocación en servidor. Sin alta desde app.

### B09 — BLOQUEADO / NO EJECUTADO
Matriz de aceptación: token ausente, alterado, expirado, proyecto incorrecto, revocado o cuenta deshabilitada; UID cruzado, rol inyectado, miembro no aprobado, Premium vencido, nonce repetido, firma incorrecta, timeout, fallo fuente, CORS origen ajeno. Todos deben denegar acceso privado según corresponda; no declarar resultados sin ejecución.

### B10 — BLOQUEADO / NO EJECUTADO
Pruebas reales controladas y revisión adversarial pendientes de fuente/configuración y entorno autorizado. CI histórica no acredita integración. No activar pagos ni producción.


## Archivos, conexiones y pruebas
Solo documentación: UUC_BITACORA_MAESTRA.md actualizada individualmente B01–B10 y este traspaso. Sin cambios de código o despliegue. GitHub conectado. Firebase club-de-los-mil-uuc configurado en cliente, consola no validada. Worker https://uuc-puente-seguro.sulbaranr41.workers.dev con rutas declaradas GET /health y POST /auth/check (según CHAT 1), despliegue no verificado. Apps Script UUC_DESARROLLO_APP_MOVIL v1.3.0 informado, endpoint efectivo y código no confirmados. PWA https://sulbaranr41.github.io/uuc-prueba-pwa/ conserva modo público. Pruebas: lectura documental y estática; sin nuevas pruebas automatizadas ni HTTP privado, credenciales o pagos.

## Desbloqueo
1. Obtener fuentes actuales Worker y Apps Script de consolas autorizadas, versiones, rutas, permisos y nombres de bindings/propiedades sin valores. No publicar secretos ni datos personales ni fuente privada sin autorización.
2. Conectar Firebase o aportar configuración de solo lectura: proveedor email/password, dominios, controles revocación y cuenta deshabilitada.
3. Retomar B01 con evidencia real, conciliar B02 con contratos existentes y ejecutar B03–B10 en entorno controlado con cuentas ficticias autorizadas.

## CHAT 3
Solo shell público y recursos ficticios, sin reconstruir simuladores. No habilitar academia privada hasta evidencia de B03–B10. Mantener restricciones educativas, US$0 y prohibición de contratación/pruebas operativas de pago antes del 2027-01-01. No iniciar CHAT 3 automáticamente. Cierre documental con bloqueos explícitos, no certificación técnica.


---

## CHAT 2 — Reanudación 2026-12-23 — B01.1/B01.2/B01.3
Evidencia nueva directa en consolas autorizadas, sin modificar código, configuración, permisos ni producción.

- **B01.1 Cloudflare: pendiente de autenticación.** El dashboard abrió correctamente, pero presentó formulario de inicio de sesión; no se obtuvo todavía fuente del Worker, versionado ni bindings. Próximo paso: acceso a consola por el método habitual del titular; no publicar credenciales ni secretos.
- **B01.2 Firebase: configuración verificada en consola.** Proyecto club-de-los-mil-uuc, Authentication: único proveedor listado correo/contraseña habilitado; plan Spark (USD 0/mes). Dominios autorizados: sulbaranr41.github.io, script.google.com y los defaults localhost, club-de-los-mil-uuc.firebaseapp.com, club-de-los-mil-uuc.web.app. Protección contra enumeración de correo habilitada. Creación y eliminación de cuentas por usuarios habilitadas en Firebase: no equivalen a aprobación del Club. La autorización debe denegar cuentas no vinculadas/aprobadas incluso si obtienen ID token. No se consultaron usuarios ni se alteró configuración. Pendiente comprobar revocación/deshabilitación en el backend, no deducirlo de la consola.
- **B01.3 Apps Script: fuente actual y despliegue identificados.** Proyecto UUC_DESARROLLO_APP_MOVIL, editor Código.gs (único archivo visible). doGet retorna diagnóstico v1.0.0 y membresías bloqueadas; doPost retorna incondicionalmente INTEGRACION_NO_HABILITADA v1.2.0, sin autenticación ni conexión a membresías, aun si la propiedad UUC_INTEGRACION_HABILITADA fuese true. Existen pruebas internas de bloqueo y diagnóstico ficticio; no se repitieron. La implementación activa más reciente es «UUC Diagnostico Seguro v1.3.0», versión 4 del 17/12/2026, 18:25, ejecuta como titular, acceso **Solo yo**; también figuran dos implementaciones activas anteriores. El endpoint efectivo se observó en consola, se omite del repositorio público por ser privado. La fuente del editor no se equipara automáticamente a la versión desplegada. El permiso Solo yo es un bloqueo de integración con Worker sin identidad/permiso autorizado; no ampliar acceso ni cambiar propiedad. No se accedió a filas de miembros.
- **B02/B03/B05:** la propuesta previa de autenticación S2S sigue condicionada; no existe un receptor de membresía en el script móvil actual; falta contrastar con Worker y fuente autorizada del Club. No cambiar permisos de Apps Script ni conectar hoja real sin diseño y autorización.
- **B04/B06–B10:** sin nueva prueba criptográfica, autorización, login real ni integración adversarial. Se mantiene bloqueo de datos privados. Sin pagos ni altas de miembros.
- Próxima acción exacta: desbloquear consola Cloudflare, revisar fuente/versiones/bindings sin valores secretos, contrastar las rutas con Apps Script; después preparar integración aislada y pruebas ficticias antes de solicitar autorización de producción. No repetir B01.2 ni B01.3; solo verificar versión desplegada si se requiere.

**Estado:** avance verificable parcial de B01. No cierre técnico; pendientes B02–B10 permanecen en la matriz previa. CHAT 3 no debe consumir datos privados ni habilitar autorización hasta superar los bloqueos.

### B01.1 — Seguimiento de acceso Cloudflare (23-12-2026)
El titular confirmó que usa Google para acceder a Cloudflare. La consola mostró el error de verificación «There was a problem with verification. Please reload and try again.»; una recarga permitida devolvió el mismo error. No se inició sesión ni se recuperó la fuente. No se intentó eludir el control. Continúa pendiente obtener una copia privada y saneada del Worker y la identificación de su versión/bindings (sin valores secretos), o acceso autorizado cuando el verificador funcione. No hubo cambios de configuración ni despliegues. B01.2 y B01.3 no se repiten.
