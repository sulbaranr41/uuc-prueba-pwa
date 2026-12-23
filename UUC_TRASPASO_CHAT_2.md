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


---
## CHAT 2 — 2026-12-23 — fuente Worker aportada por el titular
**B01.1: desbloqueado para revisión de código, no para consola.** Fuente íntegra recibida en chat; /health declara versión 1.1.0; /auth/check valida firma RS256, aud/iss, sub, exp/iat/auth_time básicos usando Google JWKS; devuelve identidad verificada pero membresía no validada y accesoPrivado:false. GET /integracion/diagnostico devuelve 403 y toda otra ruta bloqueada. CORS restringe origen PWA, no autoriza recursos. No hay llamada a Apps Script, ni consulta de cuenta Firebase, ni uso de bindings en el código. No se verifica equivalencia código/despliegue ni bindings de consola. B01.2 y B01.3 mantienen evidencia previa. B01 interfaces de código verificadas; identidad de versión productiva pendiente.

**B02: diseño actualizado, no activado.** No hay autenticación S2S en el código recibido. Se conserva propuesta HMAC con nonce atómico/ventana y secreto fuera de GitHub; OAuth de servicio para lookup Firebase como mecanismo independiente. Apps Script Solo yo y doPost bloqueado: B03 permanece bloqueado para conexión real. No se alterará permiso ni se desplegará sin autorización explícita.

**B04: candidato implementado y probado localmente, no desplegado.** Rama chat2-integracion-aislada-20261223, chat2/worker.mjs, commit adb4bd85b068d801a16e6479d4867ce4c1be84ac; conserva rutas originales y acceso privado false. Endurece tiempos y proveedor password, consulta cuenta por UID verificado con OAuth administrado + accounts:lookup oficial; deniega ausente, disabled, auth_time anterior a validSince, error de red o credenciales ausentes. No cachea estado de cuenta. Reintento JWKS una vez por kid desconocido, sin TTL fijo. Requiere credenciales de cuenta de servicio con permiso mínimo firebaseauth.users.get (no creadas), evaluar cuota/coste y protección de clave, comprobación de compatibilidad real. SHA256 candidato b31784e40d7ed1c7c772ad0aa61dc4bbfcb08219d3898fc9c8d2d0217cc5d9bc. Sin prueba con Firebase real.

**B05–B07: bloqueos concretos.** El Worker aportado no consulta membresía y Apps Script móvil no la devuelve. Falta identificar la asociación UID-miembro, lógica real de estado/rol/Premium y fuente autorizada; se prohíbe inferirlas de email, ID de fila o datos del cliente. No se autoriza acceso real ni se escribe sobre registros.

**B08: preparación SDK real en rama aislada, no activada.** firebase-auth.js commit 409581a91a85e370bab3dc0177eaef29d0ab1f53: correo/contraseña, recuperación, cierre y restauración, persistencia de sesión por defecto/local solo si recordar, validación por /auth/check, cierre ante fallo y ninguna autorización de contenido; sin token heredado ni inscripción. Flag habilitada:false y registro:false conservados, verificados en GitHub. Sintaxis Node verificada; prueba SDK real pendiente de cuenta ficticia/entorno y autorización.

**B09: 37/37 pruebas locales nuevas ejecutadas con Node v24.24.0.** chat2/tests/worker.test.mjs commit 66c8c7a8c837875efc93467aac17249b56294b49; comando node --test chat2/tests/worker.test.mjs, exit 0. Firma RSA real con claves efímeras; HTTP Google sustituido por respuestas ficticias. Casos de expiración, audiencia/issuer, tiempos, proveedor, firma inválida, rotación, cuenta deshabilitada/ausente/UID cruzado, revocación y reutilización tras revocación, fallos de red, origen ajeno y rutas privadas denegadas. Inyección de rol nunca concede membresía. No se validaron roles reales, replay S2S ni red real. B10 parcial local; pruebas de integración real pendientes. README commit 94d19dce788fe81f13d22c0fccc8e45b75d62473. Los tres archivos y el módulo cliente fueron releídos en GitHub y coinciden con las versiones guardadas. Sin fusión con main, despliegues, secretos, pagos ni datos reales.

## Próximo paso exacto
B03/B05: localizar fuente de verdad de membresías y confirmar contrato UID, estados, rol y vigencia Premium; acceso real Worker -> Apps Script exige resolver permiso Solo yo sin ampliar a producción. No repetir las 37 pruebas salvo cambios. Rama de revisión https://github.com/sulbaranr41/uuc-prueba-pwa/tree/chat2-integracion-aislada-20261223. Sin merge ni despliegues. CHAT 3 solo puede trabajar con público/ficticio mientras persista el bloqueo de autorización; no iniciarlo. Cierre técnico real pendiente.


### B05–B07 — Evidencia nueva del Club (23-12-2026)
Lectura autorizada del editor SISTEMA_ACCESO_BLOG, sin ejecutar funciones ni consultar filas. MiembrosUUC.gs: mMember_ localiza por EMAIL (columna D), mApproved_ exige APROBADO (columna E); estados de hoja PENDIENTE/APROBADO/RECHAZADO/REVOCADO. decidirMiembroUUC exige admin y estado aprobado, y actualiza estado; la aprobación también aprovisiona contraseña. Roles fuente MIEMBRO/PREMIUM/ADMIN (columna J), MIEMBRO corresponde a Estándar; el admin de web se determina además por configuración de correo; uucSinCandados_ utiliza rol y los consumidores deben exigir aprobación. No llamar a uucAsegurarRoles_ para consulta solo lectura: puede modificar hoja. ClaveMiembrosUUC.gs: uucClaveProvisionar_ usa Firebase REST signUp/sendOobCode, iniciarSesionClaveMiembrosUUC usa signInWithPassword y compara correo retornado con correo normalizado, comprueba APROBADO y crea sesión heredada web. No se guarda localId/UID en esas funciones ni aparece referencia UID/Firebase en MiembrosUUC.gs. No se ha verificado que el valor de la propiedad de proyecto Firebase de la web coincida con el de la PWA (no leer ni publicar secretos); no reutilizar sesión heredada en la app.
PremiumSandboxUUC.gs: fuente explícitamente sandbox; calcula mensual activo, gracia hasta día 7, pausado desde día 8 sin pago y anual vigente. No se puede usar PREMIUM_SANDBOX_ESTADO ni sincronización de rol desnuda para otorgar Premium productivo. No se ejecutaron funciones de sandbox/pago. La lógica productiva de vigencia aún no está verificada.
**Bloqueo real B03/B05/B06/B07:** vínculo UID inmutable ausente en el código inspeccionado, Apps Script móvil privado Solo yo y receptor no implementado, fuente Premium productiva pendiente. Propuesta a aprobar: enlace UID Firebase ↔ ID interno de miembro, único y administrado en backend (no basado en correo aportado por cliente, no autoenlace por correo), consulta read-only de estado/rol por UID, sin usar token web; preparar y probar en una copia de datos 100% ficticia, con premium denegado mientras no exista fuente autorizada de vigencia. No modificar esquema, permisos, roles ni cuentas reales sin aprobación. B02 definido; aprovisionamiento de identidad de servicio y secreto S2S y configuración del endpoint test pendientes de aprobación. No se ha habilitado producción.


---
## CHAT 2 — QA aislado autorizado por el titular — 23-12-2026
Alcance: entorno de prueba con datos ficticios; no producción, no pagos, US$0. Se reutilizó candidato de Worker B04 y fuente/contratos inspeccionados. Rama chat2-integracion-aislada-20261223.
**B02 PROBADO LOCALMENTE:** chat2/qa/transport.mjs (052a282402ea851872c8b7d329ba1fe05f062327) y chat2/qa/membership.gs (da68d5950471121abf866b682ac35e68ad857a4c). HMAC-SHA256 petición y respuesta, aud QA, operación read-only, kid, UID de prueba, timestamp, nonce de 128 bits, 60 s y tolerancia 5 s futura. Receptor LockService + ledger Script Properties, capacidad 100 y denegación si falla persistencia/lock/replay. Transporte restringido a HTTPS Apps Script y único redirect ContentService GET sin reenviar credenciales/cuerpo. Sin secretos ni datos reales. Validación criptográfica real local; ejecución LockService/Properties en VM con adaptadores ficticios, no simultaneidad real ni cuotas comprobadas.

**B03/B05 candidato de integración verificable en QA local:** Worker chat2/worker.mjs, commit f54f82522a8fbe28810c123deb5e812552a7d419, ruta POST /qa/membership/status sólo si UUC_QA_MEMBERSHIP_ENABLED=true; requiere identidad Firebase verificada y cuenta vigente antes de HMAC. Receptor Apps Script de proyecto separado, sin sustituir doPost existente, exige UUC_QA_ENABLED=true, marcador SOLO_DATOS_FICTICIOS_V1, nombre de libro UUC_QA_MEMBRESIAS_FICTICIAS_CHAT2, UID prefijo qa-, IDs QA-, esquemas y unicidad. Fixture chat2/qa/fixture.json commit 499a6b9076730abd2fc36ed67c2e25b8b1e10cc7 contiene vínculos con IDs ficticios (sin correo) y tablas de miembro/estado/Premium QA. No se lee hoja del Club, no hay autoenlace. UUC_QA_SPREADSHEET_ID, UUC_QA_S2S_KID, UUC_QA_S2S_KEY en Script Properties, UUC_QA_APPS_SCRIPT_URL y flags en Worker: sin valores aprovisionados. No se crearon recursos cloud o endpoints QA reales. Integración Worker->Apps Script remoto permanece bloqueada por permisos/credenciales, Cloudflare consola y necesidad de entorno Firebase separado. Código candidato aún usa project ID Firebase existente; adaptar exclusivamente a QA antes de desplegar.

**B06/B07 probados con datos ficticios:** APROBADO habilita decisión permisoQA:true, nunca accesoPrivado:true. Sin vínculo, vínculo revocado, PENDIENTE/RECHAZADO/REVOCADO y estado desconocido denegados. MIEMBRO→ESTANDAR, ADMIN requiere marcador SI y aprobación, PREMIUM exige estado ACTIVO/GRACIA y fecha futura ficticios; caducidad/pausa/ausencia conserva Estándar. Roles o UID inyectados por cliente ignorados; repetición de consulta lee fuente actual. No se valida Premium productivo, vínculo UID de reales ni se cambia lógica web, pagos o esquema real; bloqueos documentados.

**B09/B10 pruebas controladas locales:** chat2/tests/qa-integration.test.mjs commit a45f952a0aa392d2b7fada7510aaa95476a37010: 51/51 pruebas nuevas. Regresión justificada de 37 previas tras modificar Worker, 88/88 totales (Node v24.24.0, comando node --test chat2/tests/*.test.mjs, exit 0). Casos: flujo RSA/lookup/HMAC/GAS/resultado firmado, estados/roles, premium activo/gracia/vencido/pausado, vínculo ausente/cross-role/duplicado, manipulación, firmas, replay, ventana, ledger corrupto/lleno, lock y persistencia, red/redirect, fuente errónea, flags apagados, no datos privados. Criptografía efectiva con claves efímeras; Google/Cloudflare y Sheet emulados como capacidad de prueba, no integración real. README 211fc73146d172abb1347c1c67f6236d3c6a4278. Se releyeron los 6 archivos de rama y coincidieron byte a byte; firebase-auth.js main sigue habilitada:false. No merge, ni despliegue, ni pagos ni credenciales nuevas. Coste US$0. B08 candidato conserva flag deshabilitado y no se ejecutó login real.

**Cierre de alcance CHAT 2 (documental + QA local):** B01 interfaz conocida; versión Worker real pendiente; B02 implementado QA, B03/B05–B07 candidatos probados QA, B04 criptografía local, B08 preparado sin activación, B09/B10 pruebas locales y bloqueos reales documentados. No se certifica integración real ni autorización de miembros. Próxima acción técnica: acceso a Cloudflare, proyecto Firebase QA independiente y cuenta de servicio de lectura, Apps Script/Sheet QA privados y permisos de endpoint, comprobar cuotas y concurrencia, prueba real con ficticios. Requiere revisar alcance y autorización antes de producción. CHAT 3 puede avanzar únicamente en shell público, catálogo público autorizado y datos ficticios, sin integrar contenido privado o pagos ni reutilizar QA como membresía real. No iniciar CHAT 3 desde este chat.
**CHAT 2 CERRADO — CONTINUAR CON CHAT 3.** Cierre por criterios de tareas ejecutadas o bloqueos documentados; no cierre técnico de producción.

## Matriz definitiva de traspaso (23-12-2026)
| Actividad | Entrega | Bloqueo remanente |
|---|---|---|
| B01 | interfaces y fuentes inspeccionadas | versión desplegada y bindings Cloudflare sin comprobar |
| B02 | protocolo S2S firmado y probado localmente | secretos/permisos de servicios no aprovisionados |
| B03 | candidato de consulta QA local | Worker y Apps Script QA remoto no desplegados |
| B04 | RSA, claims, cuenta, revocación, fallos probados localmente | IAM/JWKS/lookup de Firebase real pendientes |
| B05 | fuente ficticia con enlace único UID-ID y lectura validada | enlace y consulta de membresía real no implementados/activados |
| B06 | roles y vigencia ficticios | fuente productiva Premium y autorización por recurso pendientes |
| B07 | estados y revocación QA verificados | sincronización Club real pendiente |
| B08 | SDK correo/clave/cierre/reset/persistencia preparado | flag false, login de prueba real pendiente |
| B09 | 88/88 pruebas suite local | adversarial en infraestructura real pendiente |
| B10 | integración local de código candidato con adaptadores de servicios | prueba real controlada pendiente de permisos, entorno QA y Cloudflare |

### Instrucciones CHAT 3
- Leer esta matriz y bitácora desde GitHub; no reconstruir simuladores ni repetir pruebas salvo cambios. Rama aislada de código: https://github.com/sulbaranr41/uuc-prueba-pwa/tree/chat2-integracion-aislada-20261223. No fusionarla a main sin autorización.
- Mantener autenticación y acceso privado deshabilitados. Reutilizar PWA actual; UI/catálogo estrictamente públicos o ficticios. No inferir estados/roles/membresías del QA ni desplegar código de autenticación hasta completar bloqueos. Respetar estructura real de cursos (nivel 0 examen final, 1–3 evaluaciones/exámenes, 4+ video/recursos) y mantener candados de privados. Presupuesto US$0, no contratar ni probar pagos antes de 2027-01-01.
- Antes de permitir acceso privado en cualquier chat posterior: resolver Cloudflare, autorizar IAM y contexto Firebase QA separado, configurar Apps Script/Sheet ficticio, validar red real y simultaneidad del nonce, aprobar vinculación UID↔miembro real y fuente Premium productiva, verificar autorización de cada recurso y revalidar revocación. No utilizar token heredado para login PWA. No exponer secretos ni filas reales.
- El cierre de CHAT 2 es local/documental, no afirma autorización real de miembros ni integración efectiva en producción. No iniciar CHAT 3 automáticamente.

**CHAT 2 CERRADO — CONTINUAR CON CHAT 3.**
