# UUC — Bitácora maestra

> ESTADO DOCUMENTAL PROVISIONAL. Este archivo fue creado el 17-12-2026 durante CHAT 2 porque no existía en la rama `main`. **No reconstruye ni sustituye la evidencia del CHAT 1.**

## Registro CHAT 2 — 2026-12-17

- Repositorio: https://github.com/sulbaranr41/uuc-prueba-pwa
- Rama consultada: `main` (única rama devuelta por búsqueda).
- `UUC_BITACORA_MAESTRA.md`: no encontrado (GitHub 404 al inicio de CHAT 2).
- `UUC_TRASPASO_CHAT_1.md`: no encontrado (GitHub 404).
- Decisión: **no intervenir código, despliegues, credenciales ni servicios** por falta de evidencia de cierre de CHAT 1.
- B01–B10: **BLOQUEADAS POR PRERREQUISITO DOCUMENTAL**. No se afirma que estén incompletas en el sistema; su estado es **NO VERIFICADO EN CHAT 2**.
- No se ejecutaron pruebas de identidad, membresías o integración ni pagos.
- Restricciones vigentes: presupuesto US$0; correo/contraseña en app; no token heredado como login; no pruebas de contratación/pago antes del 2027-01-01; acceso privado denegado sin autorización real; no activar producción sin aprobación.

### Desbloqueo

1. Incorporar al repositorio la bitácora original del CHAT 1 o su contenido verificable sin sobrescribir este registro sin conciliación.
2. Incorporar `UUC_TRASPASO_CHAT_1.md` con evidencia técnica, versiones y pendientes validados.
3. Retomar B01–B10 **solo** desde los pendientes verificables de aquel traspaso.

### Estado de cierre

CHAT 2: **NO CERRADO TÉCNICAMENTE**. Handoff documental de bloqueo disponible en `UUC_TRASPASO_CHAT_2.md`. No proceder con CHAT 3 como si la integración estuviese validada.


---

## Registro retrospectivo y verificable — CHAT 1 — 2026-12-17
Esta sección preserva íntegro el registro precedente de CHAT 2. Auditoría sin cambios en código ni sistemas productivos. Referencia histórica: commit 72108e0a8bea8a238548b7daf43379086c426760, PASO 187.

| Paso | Estado | Evidencia | Resultados | Pendientes / riesgos |
|---|---|---|---|---|
| A01 GitHub | VERIFICADO, clasificación parcial | Árbol main, archivos leídos, run CI 50169309957 success | PWA shell, 9 tests, CI y simuladores presentes | CI exitoso no prueba integración real; obsolescencia no certificada |
| A02 PWA | PARCIAL / navegador Android BLOQUEADO | index.html, app.js, manifest, sw.js | 5 vistas públicas; registro SW, caché pública v12, iconos | Instalación física, HTTP/TLS y caché en navegador pendientes; entorno no resolvió hosts |
| A03 Firebase | PARCIAL / consola BLOQUEADA | firebase-auth.js | projectId club-de-los-mil-uuc, SDK inicializado, habilitada=false | Authentication, dominios, roles y usuarios no verificables; configurar SDK no es autenticación |
| A04 Cloudflare | PARCIAL / despliegue BLOQUEADO | firebase-auth.js, salud-publica.mjs, prueba-conexion.html | URL Worker; cliente usa GET /health y POST /auth/check con token ausente o ficticio | Código, rutas totales, CORS y verificación token real no accesibles |
| A05 Apps Script | BLOQUEADO | Nombre informado UUC_DESARROLLO_APP_MOVIL, v1.3.0 indicada; búsqueda Drive sin coincidencia | Sin fuente de código ni consola del script | Funciones, propiedades, despliegue y permisos sin auditar |
| A06 Miembros | ESTRUCTURA VERIFICADA / LÓGICA PARCIAL | BASE_USUARIOS_BLOG, metadatos de Sheets y encabezados | MIEMBROS: ID, CREADO, NOMBRE, EMAIL, ESTADO, NOVEDADES, CORREO_CONFIRMADO, ACTUALIZADO, ADMINISTRADOR, ROL; además MIEMBROS_SESIONES, MIEMBROS_AUDITORIA, REGISTRO_VERIFICACIONES | Falta probar qué backend lee las tablas y dónde se autoriza por UID. No se leyeron datos personales |
| A07 Arquitectura | PARCIAL / privadas BLOQUEADAS | Imports y rutas de archivos de PWA | index.html -> app.js (público); prueba-conexion.html -> firebase-auth.js -> Worker /health; Firebase SDK sin login en shell | Worker -> Apps Script -> hoja NO DEMOSTRADO |

### Inventario conservado
Interfaz: index.html, app.js, styles.css. PWA: sw.js, manifest.webmanifest, icons/icon-192.png e icon-512.png. Integración preparada: firebase-auth.js, integracion-preflight.js, salud-publica.mjs. Diagnóstico: prueba-conexion.html, prueba-identidad.html (deshabilitada). Simuladores: contrato-autorizacion.mjs, guardia-membresia-simulada.mjs, politicas-autorizacion.mjs, recorrido-integracion-simulado.mjs, sesion-temporal-simulada.mjs. Pruebas: tests/ (9 archivos), package.json y .github/workflows/pruebas-seguridad.yml. No eliminar ninguno por presunción.

### Árbitro adversarial
La ejecución verde de CI no prueba conexión productiva; la configuración SDK no prueba login; la URL Worker no prueba despliegue; la hoja MIEMBROS no prueba integración; el código SW no prueba instalación Android; /health nunca autoriza membresías.

### Decisiones
Presupuesto US$0; app Universo de Unos y Ceros; Android APK + PWA; correo y contraseña, sin token heredado de acceso; alta previa en Club, administración de membresías en web; Premium con candado, sin contratación ni pruebas de pago antes de 2027-01-01; no cachear datos privados; rol Administrador completo condicionado a validación confiable; nivel 0 examen final, niveles 1–3 evaluaciones, 4+ vídeos/recursos sin examen obligatorio.

### Cambios y próxima actividad
Cambios documentales únicamente: añadir esta sección sin eliminar historial y crear UUC_TRASPASO_CHAT_1.md. No se alteraron configuraciones, código de ejecución, cuentas ni datos. CHAT 2 debe reconciliar su bloqueo previo con este documento y auditar integraciones reales antes de implementar.


---

## CHAT 3 — 2026-12-17 — inspección conservadora de Academia Móvil
- Documentos: se leyeron `UUC_BITACORA_MAESTRA.md` y `UUC_TRASPASO_CHAT_2.md`; durante CHAT 3 apareció `UUC_TRASPASO_CHAT_1.md` y se leyó sin borrar historia anterior.
- Evidencia de código en `main`: `app.js`, `index.html`, `styles.css`, `firebase-auth.js`, `integracion-preflight.js`, `sw.js`, `package.json`.
- C01: revisión estática parcial, sin cambio de diseño ni prueba física.
- C02: navegación demo existente; acceso real deshabilitado expresamente en `firebase-auth.js`.
- C03–C05 y C07–C11: sin integración académica real verificada; BLOQUEADAS por fuente/contratos backend y seguridad pendiente de B01–B10.
- C06: reglas de nivel 0 examen final; 1–3 evaluaciones/exámenes; 4+ vídeos/recursos sin examen obligatorio, **registradas, no implementadas**.
- C12: no ejecutadas pruebas académicas integradas. La CI previa mencionada por CHAT 1 no certifica academia real.
- No se modificó código, no se publicaron contenidos, no se probaron pagos ni credenciales.
- El traspaso CHAT 1 ya existe ahora, pero CHAT 2 sigue documentado como no cerrado; requiere reconciliación y ejecución segura de B01–B10.
- Fuente de detalle: `UUC_TRASPASO_CHAT_3.md`.
- **Estado CHAT 3: cierre documental por bloqueo, no C01–C12 técnicamente completados.**


---

## CHAT 4 — 2026-12-17 — continuidad y comunidad
- GitHub accesible; se revisó código demostrativo (`app.js`), caché de shell público (`sw.js`) y contrato simulado (`contrato-autorizacion.mjs`).
- Al consultar directamente `UUC_TRASPASO_CHAT_3.md` se obtuvo 404; un registro de CHAT 3 apareció en esta bitácora durante una edición concurrente, pero el archivo obligatorio continuó ausente al reintentar.
- El cierre técnico de B01–B10 del CHAT 2 permanece sin acreditación. No se han confirmado contratos reales de comunidad, permisos, puntos ni sincronización.
- D01–D08, D10 y D12: bloqueados/no verificados; D09 parcial (solo shell público); D11 parcial (tema claro/oscuro demo). No se han ejecutado pruebas reales D01–D12.
- Se creó `UUC_TRASPASO_CHAT_4.md` con matriz de estado, pruebas documentales, riesgos y condiciones de desbloqueo.
- Sin modificaciones de código o infraestructura, sin operaciones sobre datos privados ni pagos.
- **CHAT 4: TRASPASO DOCUMENTAL PROVISIONAL; NO CERRADO TÉCNICAMENTE. No iniciar CHAT 5.**


---

## Registro CHAT 5 — 2026-12-17 — control de lanzamiento

- Se leyeron obligatoriamente esta bitácora y `UUC_TRASPASO_CHAT_4.md`, además de traspasos 1 y 2 y archivos principales del repositorio.
- `UUC_TRASPASO_CHAT_3.md` no figuró en el inventario de raíz de `main`. El traspaso 4 declara **CHAT 4 BLOQUEADO — NO CERRADO TÉCNICAMENTE** y el traspaso 2 conserva B01–B10 sin validación real.
- Código `app.js`: interfaz **demostrativa pública** (Inicio, Cursos, Biblioteca, Comunidad y Más); no implementa acceso privado, cursos, comunidad ni sincronización en vivo.
- `firebase-auth.js`: Firebase configurado pero `habilitada:false`, `permiteRegistroDesdeApp:false`; no se certifica autenticación.
- `sw.js`: `uuc-public-shell-v12`, recursos públicos limitados; manifest con modo standalone. No se acreditó prueba física Android ni instalación real.
- Inventariados nueve archivos `tests/*.test.mjs` y workflow de seguridad. CHAT 1 documentó un run verde histórico 50169309957. Consulta en CHAT 5 detectó run reciente 50171758520 aún en cola y ejecuciones anteriores canceladas; no se infiere CI actual exitoso.
- E01 parcial documental; E05/E07 parciales estáticos; E11 parcial documental. E02/E03/E12 bloqueados; E04/E06/E08/E09/E10 no ejecutados.
- **Sin cambios de funcionalidad, sin despliegues, sin APK, sin pagos, sin credenciales de prueba y sin intervención sobre miembros reales.**
- Restricciones conservadas: US$0, correo/contraseña, administración en web, contenido Premium protegido, sin compras in-app, no activar contratación antes de 2027-01-01.
- Evidencia y procedimiento de desbloqueo: `UUC_INFORME_FINAL_IMPLEMENTACION.md`.
- **Veredicto: NO APTO PARA LANZAMIENTO FINAL.** No se autoriza rotular la app como versión estable ni afirmar implementación finalizada. Se requiere cierre técnico comprobable de B, C y D y las pruebas E01–E12 pertinentes.


---

## CHAT 2 — Reanudación 2026-12-17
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


---

## CHAT 2 — Reanudación 2026-12-23 — B01.1/B01.2/B01.3
Evidencia nueva directa en consolas autorizadas, sin modificar código, configuración, permisos ni producción.

- **B01.1 Cloudflare: pendiente de autenticación.** El dashboard abrió correctamente, pero presentó formulario de inicio de sesión; no se obtuvo todavía fuente del Worker, versionado ni bindings. Próximo paso: acceso a consola por el método habitual del titular; no publicar credenciales ni secretos.
- **B01.2 Firebase: configuración verificada en consola.** Proyecto club-de-los-mil-uuc, Authentication: único proveedor listado correo/contraseña habilitado; plan Spark (USD 0/mes). Dominios autorizados: sulbaranr41.github.io, script.google.com y los defaults localhost, club-de-los-mil-uuc.firebaseapp.com, club-de-los-mil-uuc.web.app. Protección contra enumeración de correo habilitada. Creación y eliminación de cuentas por usuarios habilitadas en Firebase: no equivalen a aprobación del Club. La autorización debe denegar cuentas no vinculadas/aprobadas incluso si obtienen ID token. No se consultaron usuarios ni se alteró configuración. Pendiente comprobar revocación/deshabilitación en el backend, no deducirlo de la consola.
- **B01.3 Apps Script: fuente actual y despliegue identificados.** Proyecto UUC_DESARROLLO_APP_MOVIL, editor Código.gs (único archivo visible). doGet retorna diagnóstico v1.0.0 y membresías bloqueadas; doPost retorna incondicionalmente INTEGRACION_NO_HABILITADA v1.2.0, sin autenticación ni conexión a membresías, aun si la propiedad UUC_INTEGRACION_HABILITADA fuese true. Existen pruebas internas de bloqueo y diagnóstico ficticio; no se repitieron. La implementación activa más reciente es «UUC Diagnostico Seguro v1.3.0», versión 4 del 17/12/2026, 18:25, ejecuta como titular, acceso **Solo yo**; también figuran dos implementaciones activas anteriores. El endpoint efectivo se observó en consola, se omite del repositorio público por ser privado. La fuente del editor no se equipara automáticamente a la versión desplegada. El permiso Solo yo es un bloqueo de integración con Worker sin identidad/permiso autorizado; no ampliar acceso ni cambiar propiedad. No se accedió a filas de miembros.
- **B02/B03/B05:** la propuesta previa de autenticación S2S sigue condicionada; no existe un receptor de membresía en el script móvil actual; falta contrastar con Worker y fuente autorizada del Club. No cambiar permisos de Apps Script ni conectar hoja real sin diseño y autorización.
- **B04/B06–B10:** sin nueva prueba criptográfica, autorización, login real ni integración adversarial. Se mantiene bloqueo de datos privados. Sin pagos ni altas de miembros.
- Próxima acción exacta: desbloquear consola Cloudflare, revisar fuente/versiones/bindings sin valores secretos, contrastar las rutas con Apps Script; después preparar integración aislada y pruebas ficticias antes de solicitar autorización de producción. No repetir B01.2 ni B01.3; solo verificar versión desplegada si se requiere.


### B01.1 — Seguimiento de acceso Cloudflare (23-12-2026)
El titular confirmó que usa Google para acceder a Cloudflare. La consola mostró el error de verificación «There was a problem with verification. Please reload and try again.»; una recarga permitida devolvió el mismo error. No se inició sesión ni se recuperó la fuente. No se intentó eludir el control. Continúa pendiente obtener una copia privada y saneada del Worker y la identificación de su versión/bindings (sin valores secretos), o acceso autorizado cuando el verificador funcione. No hubo cambios de configuración ni despliegues. B01.2 y B01.3 no se repiten.

## CHAT 2 — 2026-12-23 — fuente Worker aportada por el titular
**B01.1: desbloqueado para revisión de código, no para consola.** Fuente íntegra recibida en chat; /health declara versión 1.1.0; /auth/check valida firma RS256, aud/iss, sub, exp/iat/auth_time básicos usando Google JWKS; devuelve identidad verificada pero membresía no validada y accesoPrivado:false. GET /integracion/diagnostico devuelve 403 y toda otra ruta bloqueada. CORS restringe origen PWA, no autoriza recursos. No hay llamada a Apps Script, ni consulta de cuenta Firebase, ni uso de bindings en el código. No se verifica equivalencia código/despliegue ni bindings de consola. B01.2 y B01.3 mantienen evidencia previa. B01 interfaces de código verificadas; identidad de versión productiva pendiente.

**B02: diseño actualizado, no activado.** No hay autenticación S2S en el código recibido. Se conserva propuesta HMAC con nonce atómico/ventana y secreto fuera de GitHub; OAuth de servicio para lookup Firebase como mecanismo independiente. Apps Script Solo yo y doPost bloqueado: B03 permanece bloqueado para conexión real. No se alterará permiso ni se desplegará sin autorización explícita.

**B04: candidato implementado y probado localmente, no desplegado.** Rama chat2-integracion-aislada-20261223, chat2/worker.mjs, commit adb4bd85b068d801a16e6479d4867ce4c1be84ac; conserva rutas originales y acceso privado false. Endurece tiempos y proveedor password, consulta cuenta por UID verificado con OAuth administrado + accounts:lookup oficial; deniega ausente, disabled, auth_time anterior a validSince, error de red o credenciales ausentes. No cachea estado de cuenta. Reintento JWKS una vez por kid desconocido, sin TTL fijo. Requiere credenciales de cuenta de servicio con permiso mínimo firebaseauth.users.get (no creadas), evaluar cuota/coste y protección de clave, comprobación de compatibilidad real. SHA256 candidato b31784e40d7ed1c7c772ad0aa61dc4bbfcb08219d3898fc9c8d2d0217cc5d9bc. Sin prueba con Firebase real.

**B05–B07: bloqueos concretos.** El Worker aportado no consulta membresía y Apps Script móvil no la devuelve. Falta identificar la asociación UID-miembro, lógica real de estado/rol/Premium y fuente autorizada; se prohíbe inferirlas de email, ID de fila o datos del cliente. No se autoriza acceso real ni se escribe sobre registros.

**B08: preparación SDK real en rama aislada, no activada.** firebase-auth.js commit 409581a91a85e370bab3dc0177eaef29d0ab1f53: correo/contraseña, recuperación, cierre y restauración, persistencia de sesión por defecto/local solo si recordar, validación por /auth/check, cierre ante fallo y ninguna autorización de contenido; sin token heredado ni inscripción. Flag habilitada:false y registro:false conservados, verificados en GitHub. Sintaxis Node verificada; prueba SDK real pendiente de cuenta ficticia/entorno y autorización.

**B09: 37/37 pruebas locales nuevas ejecutadas con Node v24.24.0.** chat2/tests/worker.test.mjs commit 66c8c7a8c837875efc93467aac17249b56294b49; comando node --test chat2/tests/worker.test.mjs, exit 0. Firma RSA real con claves efímeras; HTTP Google sustituido por respuestas ficticias. Casos de expiración, audiencia/issuer, tiempos, proveedor, firma inválida, rotación, cuenta deshabilitada/ausente/UID cruzado, revocación y reutilización tras revocación, fallos de red, origen ajeno y rutas privadas denegadas. Inyección de rol nunca concede membresía. No se validaron roles reales, replay S2S ni red real. B10 parcial local; pruebas de integración real pendientes. README commit 94d19dce788fe81f13d22c0fccc8e45b75d62473. Los tres archivos y el módulo cliente fueron releídos en GitHub y coinciden con las versiones guardadas. Sin fusión con main, despliegues, secretos, pagos ni datos reales.


### B05–B07 — Evidencia nueva del Club (23-12-2026)
Lectura autorizada del editor SISTEMA_ACCESO_BLOG, sin ejecutar funciones ni consultar filas. MiembrosUUC.gs: mMember_ localiza por EMAIL (columna D), mApproved_ exige APROBADO (columna E); estados de hoja PENDIENTE/APROBADO/RECHAZADO/REVOCADO. decidirMiembroUUC exige admin y estado aprobado, y actualiza estado; la aprobación también aprovisiona contraseña. Roles fuente MIEMBRO/PREMIUM/ADMIN (columna J), MIEMBRO corresponde a Estándar; el admin de web se determina además por configuración de correo; uucSinCandados_ utiliza rol y los consumidores deben exigir aprobación. No llamar a uucAsegurarRoles_ para consulta solo lectura: puede modificar hoja. ClaveMiembrosUUC.gs: uucClaveProvisionar_ usa Firebase REST signUp/sendOobCode, iniciarSesionClaveMiembrosUUC usa signInWithPassword y compara correo retornado con correo normalizado, comprueba APROBADO y crea sesión heredada web. No se guarda localId/UID en esas funciones ni aparece referencia UID/Firebase en MiembrosUUC.gs. No se ha verificado que el valor de la propiedad de proyecto Firebase de la web coincida con el de la PWA (no leer ni publicar secretos); no reutilizar sesión heredada en la app.
PremiumSandboxUUC.gs: fuente explícitamente sandbox; calcula mensual activo, gracia hasta día 7, pausado desde día 8 sin pago y anual vigente. No se puede usar PREMIUM_SANDBOX_ESTADO ni sincronización de rol desnuda para otorgar Premium productivo. No se ejecutaron funciones de sandbox/pago. La lógica productiva de vigencia aún no está verificada.
**Bloqueo real B03/B05/B06/B07:** vínculo UID inmutable ausente en el código inspeccionado, Apps Script móvil privado Solo yo y receptor no implementado, fuente Premium productiva pendiente. Propuesta a aprobar: enlace UID Firebase ↔ ID interno de miembro, único y administrado en backend (no basado en correo aportado por cliente, no autoenlace por correo), consulta read-only de estado/rol por UID, sin usar token web; preparar y probar en una copia de datos 100% ficticia, con premium denegado mientras no exista fuente autorizada de vigencia. No modificar esquema, permisos, roles ni cuentas reales sin aprobación. B02 definido; aprovisionamiento de identidad de servicio y secreto S2S y configuración del endpoint test pendientes de aprobación. No se ha habilitado producción.

## CHAT 2 — QA aislado autorizado por el titular — 23-12-2026
Alcance: entorno de prueba con datos ficticios; no producción, no pagos, US$0. Se reutilizó candidato de Worker B04 y fuente/contratos inspeccionados. Rama chat2-integracion-aislada-20261223.
**B02 PROBADO LOCALMENTE:** chat2/qa/transport.mjs (052a282402ea851872c8b7d329ba1fe05f062327) y chat2/qa/membership.gs (da68d5950471121abf866b682ac35e68ad857a4c). HMAC-SHA256 petición y respuesta, aud QA, operación read-only, kid, UID de prueba, timestamp, nonce de 128 bits, 60 s y tolerancia 5 s futura. Receptor LockService + ledger Script Properties, capacidad 100 y denegación si falla persistencia/lock/replay. Transporte restringido a HTTPS Apps Script y único redirect ContentService GET sin reenviar credenciales/cuerpo. Sin secretos ni datos reales. Validación criptográfica real local; ejecución LockService/Properties en VM con adaptadores ficticios, no simultaneidad real ni cuotas comprobadas.

**B03/B05 candidato de integración verificable en QA local:** Worker chat2/worker.mjs, commit f54f82522a8fbe28810c123deb5e812552a7d419, ruta POST /qa/membership/status sólo si UUC_QA_MEMBERSHIP_ENABLED=true; requiere identidad Firebase verificada y cuenta vigente antes de HMAC. Receptor Apps Script de proyecto separado, sin sustituir doPost existente, exige UUC_QA_ENABLED=true, marcador SOLO_DATOS_FICTICIOS_V1, nombre de libro UUC_QA_MEMBRESIAS_FICTICIAS_CHAT2, UID prefijo qa-, IDs QA-, esquemas y unicidad. Fixture chat2/qa/fixture.json commit 499a6b9076730abd2fc36ed67c2e25b8b1e10cc7 contiene vínculos con IDs ficticios (sin correo) y tablas de miembro/estado/Premium QA. No se lee hoja del Club, no hay autoenlace. UUC_QA_SPREADSHEET_ID, UUC_QA_S2S_KID, UUC_QA_S2S_KEY en Script Properties, UUC_QA_APPS_SCRIPT_URL y flags en Worker: sin valores aprovisionados. No se crearon recursos cloud o endpoints QA reales. Integración Worker->Apps Script remoto permanece bloqueada por permisos/credenciales, Cloudflare consola y necesidad de entorno Firebase separado. Código candidato aún usa project ID Firebase existente; adaptar exclusivamente a QA antes de desplegar.

**B06/B07 probados con datos ficticios:** APROBADO habilita decisión permisoQA:true, nunca accesoPrivado:true. Sin vínculo, vínculo revocado, PENDIENTE/RECHAZADO/REVOCADO y estado desconocido denegados. MIEMBRO→ESTANDAR, ADMIN requiere marcador SI y aprobación, PREMIUM exige estado ACTIVO/GRACIA y fecha futura ficticios; caducidad/pausa/ausencia conserva Estándar. Roles o UID inyectados por cliente ignorados; repetición de consulta lee fuente actual. No se valida Premium productivo, vínculo UID de reales ni se cambia lógica web, pagos o esquema real; bloqueos documentados.

**B09/B10 pruebas controladas locales:** chat2/tests/qa-integration.test.mjs commit a45f952a0aa392d2b7fada7510aaa95476a37010: 51/51 pruebas nuevas. Regresión justificada de 37 previas tras modificar Worker, 88/88 totales (Node v24.24.0, comando node --test chat2/tests/*.test.mjs, exit 0). Casos: flujo RSA/lookup/HMAC/GAS/resultado firmado, estados/roles, premium activo/gracia/vencido/pausado, vínculo ausente/cross-role/duplicado, manipulación, firmas, replay, ventana, ledger corrupto/lleno, lock y persistencia, red/redirect, fuente errónea, flags apagados, no datos privados. Criptografía efectiva con claves efímeras; Google/Cloudflare y Sheet emulados como capacidad de prueba, no integración real. README 211fc73146d172abb1347c1c67f6236d3c6a4278. Se releyeron los 6 archivos de rama y coincidieron byte a byte; firebase-auth.js main sigue habilitada:false. No merge, ni despliegue, ni pagos ni credenciales nuevas. Coste US$0. B08 candidato conserva flag deshabilitado y no se ejecutó login real.

**Cierre de alcance CHAT 2 (documental + QA local):** B01 interfaz conocida; versión Worker real pendiente; B02 implementado QA, B03/B05–B07 candidatos probados QA, B04 criptografía local, B08 preparado sin activación, B09/B10 pruebas locales y bloqueos reales documentados. No se certifica integración real ni autorización de miembros. Próxima acción técnica: acceso a Cloudflare, proyecto Firebase QA independiente y cuenta de servicio de lectura, Apps Script/Sheet QA privados y permisos de endpoint, comprobar cuotas y concurrencia, prueba real con ficticios. Requiere revisar alcance y autorización antes de producción. CHAT 3 puede avanzar únicamente en shell público, catálogo público autorizado y datos ficticios, sin integrar contenido privado o pagos ni reutilizar QA como membresía real. No iniciar CHAT 3 desde este chat.
**CHAT 2 CERRADO — CONTINUAR CON CHAT 3.** Cierre por criterios de tareas ejecutadas o bloqueos documentados; no cierre técnico de producción.


---
## CHAT 3 — Reanudación 23-12-2026 (alcance público/local)
Cierre CHAT 2 local/documental y 88/88 pruebas reconocidos. Rama aislada `chat3-academia-aislada-20261223` desde main; no merge, no despliegue. Sin datos privados, pagos ni cambios de identidad. Se mantienen los bloqueos de autorización real.

### C01 — Implementado en shell público / prueba de navegador pendiente
Cambios mínimos index.html y styles.css: jerarquía, etiquetas, salto al contenido, foco visible, blancos táctiles, responsive y movimiento reducido; conserva paleta y estructura. Commits 1d2895d y dd2dea7. Verificación estática y posteriormente harness DOM. Chromium del entorno no tiene ejecutable real (/usr/lib/chromium/chromium ausente); no se certifica diseño físico ni accesibilidad visual. No se alteró main.

### C02 — PARCIAL — navegación pública implementada
Inicio, enlaces internos, botones táctiles, rutas hash validadas, foco y retroceso mediante hashchange; pantallas acceso/progreso/favoritos/Premium. Acciones sesión y recuperación deshabilitadas, sin formulario ni SDK conectado. Código e3e6c93, a7493df; pruebas DOM 8, incluido foco/historial. Pendiente prueba de navegador y login autorizado.

### C03 — BLOQUEADO — catálogo real
No existe contrato académico público autorizado y verificado en CHAT 2. Vista estado vacío explícito; eliminada afirmación no verificada de 20 niveles. No se añadió curso alguno; no leer datos privados.

### C04 — PARCIAL — ruta navegable
Módulo academia-publica.mjs a592ec6 y app.js e3e6c93: 0, 1, 2, 3 y grupo 4+, detalles por tipo académico y regreso; no IDs ni páginas de cursos reales. 5 recorridos comprobados en DOM. Catálogo/IDs/registro fuente bloqueados.

### C05 — BLOQUEADO — videos y recursos
No se conoce listado de lecciones ni URLs públicas autorizadas; no se incrusta ni descarga material. Se mantiene descripción del tipo de contenido, sin vídeos de ejemplo.

### C06 — IMPLEMENTADO EN UI LOCAL — estructura aprobada
academicStructure aplica nivel 0 examen final, 1–3 evaluaciones/examen, >=4 videos/recursos; niveles inválidos rechazados. En la UI el grupo 4+ no presenta examen obligatorio y las acciones de evaluación 0–3 están deshabilitadas. Pruebas unitarias y DOM superadas; requisitos backend y excepciones reales pendientes.

### C07 — BLOQUEADO — progreso real
Pantalla Mi progreso sin porcentajes, datos ni escritura; no hay progreso paralelo ni sincronización falsa. Requiere fuente académica y autorización por UID/recurso con revocación.

### C08 — BLOQUEADO — evaluaciones reales
Solo muestra tipo de actividad y botones deshabilitados. No envía intentos, ni contiene respuestas, cálculos, notas o resultados. Requiere evaluación/corrección en servidor y reglas verificadas.

### C09 — BLOQUEADO — Biblioteca real
Vista Biblioteca con estado explícito y acceso informativo, sin títulos, portadas, URLs o archivos protegidos. No se dispone de catálogo público autorizado.

### C10 — PARCIAL — presentación protegida
Pantalla Premium con candado informativo genérico; no obtiene rol de cliente, ni ofrece suscripción/pagos. Ningún contenido autorizado real disponible. Regla ADMIN aprobado sin candados sigue requisito del servidor; no es aplicable aún a la pantalla pública. B06 real pendiente.

### C11 — BLOQUEADO — favoritos sincronizados
Pantalla Favoritos informa no sincronización, no almacena listas locales. Se mantiene únicamente preferencia de tema pública preexistente. Pendiente API de favoritos del Club.

### C12 — PARCIAL — pruebas locales superadas
Node v24.24.0: node --test tests/academia*.test.mjs tests/aislamiento-publico.test.mjs, exit 0, 36/36 (20 estructura/seguridad, 8 DOM simulado, 8 regresión justificada por modificación de shell). Se actualizó allowlist para módulo público y SW excluye query, Authorization, POST, origen ajeno y rutas no listadas; test VM de interceptación. Prueba Chromium no pudo iniciar por ausencia del binario real, por lo que no se certifican pantalla, dispositivo, lector de pantalla ni offline real. No se repitieron 88 pruebas CHAT 2. Archivos releídos y equivalentes. Sin red real, membresías, pagos o despliegues.

### Cierre CHAT 3 — 23-12-2026
36/36 pruebas locales (28 nuevas y 8 regresión pública), rama aislada, 8 archivos cotejados. No se repitieron las 88 de CHAT 2. C01/C02/C04/C06/C10 cuentan con entregas UI locales; C03/C05/C07/C08/C09/C11 y funciones reales restantes bloqueadas; C12 local exitoso, prueba visual/E2E real pendiente. Traspaso actualizado: UUC_TRASPASO_CHAT_3.md. No se fusionó código a main ni se desplegó. Para CHAT 4, leer el cierre más reciente y usar rama aislada de UI, mantener bloqueos de CHAT 2, no alterar membresías ni pagos. **CHAT 3 CERRADO — CONTINUAR CON CHAT 4.** Cierre local/documental, no certificación de academia conectada.


---
## CHAT 4 — 23-12-2026 — Reanudación local/documental
Se leyeron bitácora y traspaso CHAT 3 en la rama chat3-academia-aislada-20261223. Reconocidos cierres locales CHAT 2 (88) y CHAT 3 (36). Se conserva bloqueo de acceso privado y pagos, no se fusionan ramas. Cambios en módulo público, shell, CSS, SW y pruebas; commits aeb97d5, 82fce10, 7b57bc4, 2d0afd7, 4bebaa9, ef776a3. Coste US$0.

### D01 — PARCIAL — interfaz pública del muro
Muro navegable con estado de conexión pendiente, sin consultas ni registros; comparte shell C. Requiere contrato real del Club y autorización B. DOM: muro sin registros.

### D02 — PARCIAL — permisos visibles, acciones bloqueadas
Publicar, comentar y Me gusta deshabilitados. Reglas informativas confirmadas: publicar desde nivel 5, comentarios/likes desde 0 y secciones Recursos y herramientas/Actualidad exclusivas admin. No conceden permisos; validar reglas y excepciones en servidor y secciones reales. DOM: botones deshabilitados antes/después de offline.

### D03 — PARCIAL — navegación a foros
Vista Foros por curso, sin IDs ni hilos inventados, escritura deshabilitada; enlace a ruta C. DOM: navegación y acciones bloqueadas. Pendiente catálogo y contrato de foro.

### D04 — BLOQUEADO — sincronización real; regla informativa
Regla existente mostrada: +1 por like válido al autor, un punto mensual por par emisor-receptor, comentar sin like no puntúa. Sin cálculo, cola offline ni mutaciones cliente. Pendientes atomicidad/idempotencia del ledger real, reversión y calendario del servidor, no inventar reglas adicionales. DOM: texto y bloqueo.

### D05 — PARCIAL — vista de clasificación y logros
No muestra nivel, puntos ni clasificación de nadie; fuente de verdad Club. Pendiente obtener reglas/versiones reales y autorización. DOM: estado sin datos.

### D06 — PARCIAL — perfil educativo
Vista perfil con accesos a progreso/favoritos/acceso existentes; sin datos de usuario ni edición, conserva B/C. DOM: sin inputs de datos personales. Pendiente perfil autorizado.

### D07 — PARCIAL — búsqueda pública, novedades y calendario
Buscador por secciones reales de la interfaz (acentos, longitud limitada, sin persistencia), estado de novedades sin eventos ficticios, calendario local navegable por mes y día actual; sin eventos privados. Pruebas de búsqueda, bisiesto, límites, navegación y estado vacío. Pendiente índice de catálogo autorizado, novedades y agenda del Club.

### D08 — PARCIAL — avisos informativos locales
Preferencia opt-in en Inicio, no oculta estado de conexión; sin suscripción push, servidor, temporizador de fondo ni permiso de notificaciones. DOM: activar/desactivar. Push/avisos reales requieren backend y evaluación de cuota/compatibilidad bajo US$0.

### D09 — PARCIAL — shell público offline
Versión caché chat4-qa-v1 para invalidar shell anterior, misma allowlist; sin query, Authorization, POST, origen externo o rutas ajenas. Pruebas VM y estáticas dirigidas a caché pública. Chromium wrapper sin binario, no prueba offline físico; sin datos privados, cola de operaciones ni permisos offline.

### D10 — IMPLEMENTADO LOCALMENTE — compartir público y recomendación contextual
Web Share si disponible, portapapeles alternativo, texto URL si falla; URL fija pública sin atributos de sesión/hash/query. Recomendaciones por sección (Inicio→Cursos, Cursos→Biblioteca, Comunidad→Ayuda), no por identidad. DOM adaptado con share/clipboard ficticios; prueba en teléfono pendiente. Recomendaciones personales bloqueadas.

### D11 — PARCIAL — ajustes y ayuda/privacidad
Tema claro/oscuro/automático con preferencia local, texto ampliado, avisos opt-in, ayuda y privacidad navegables. Sugerencias y valoración explícitamente inhabilitadas sin canal autorizado; no se guardan mensajes. DOM: preferencias y privacidad. Pruebas visuales, lector de pantalla y dispositivos pendientes.

### D12 — PARCIAL — auditoría local superada
Node v24.24.0: node --test tests/academia*.test.mjs tests/aislamiento-publico.test.mjs, 54/54, 18 nuevas + 36 regresiones justificadas por cambios en shell, módulo compartido y SW. Roles/puntos falsificados y hash alterado no confieren permisos, sin operaciones privadas. No repetir 88 pruebas CHAT 2: no se alteró su candidato. No se prueba sincronización real, concurrencia, revocación ni dispositivo. Se releen 6 archivos modificados y coinciden byte a byte.

### Cierre CHAT 4 — 23-12-2026
54/54 pruebas locales aprobadas. 18 nuevas y 36 regresión justificada; no repetidas 88 CHAT 2. Cierre por entrega local de UI y documentación de pendientes D01–D12. Se conserva estado histórico, sin producción ni merge. `UUC_TRASPASO_CHAT_4.md` actualizado en esta rama (commit b3e6a513c49ffec5f7f5ea649f9a2ea3136d3483). CHAT 5 puede continuar solo en alcance local/documental y sin lanzamiento hasta resolver B/C/D reales y pruebas físicas. **CHAT 4 CERRADO — CONTINUAR CON CHAT 5.** No iniciar CHAT 5 aquí.


---
## CHAT 5 — Reanudación 23-12-2026, validación final local/documental
Se sustituye como estado vigente la evaluación histórica del 17-12; se preserva íntegra. No se fusionan ramas, no se despliega ni se repiten suites sin cambio. Presupuesto US$0.

### E01 — REVISIÓN DOCUMENTAL COMPLETADA; aceptación funcional pendiente
Leídos traspasos B/C/D y bitácora en chat3-academia-aislada-20261223. HEAD inicial 859b102b7122e21ba68e2e61d19b26a03584651a. Comparación desde ef776a3585060d540c311d74e782e105a4dc8279 solo cambia bitácora y traspaso D. Rama B independiente HEAD 211fc73146d172abb1347c1c67f6236d3c6a4278; desde commit Worker f54f82522a8fbe28810c123deb5e812552a7d419 solo README. Se aceptan evidencias locales 88/88, 36/36 y 54/54 (36 regresiones incluidos en 54; no sumar como casos distintos). Cierre documental/local, no integración real. Requisitos aprobados cotejados: navegación/estructura y preferencias locales implementadas; acceso, catálogo, biblioteca, progreso, evaluaciones, comunidad, puntos, perfil, favoritos y agenda reales pendientes; APK y pruebas físicas pendientes. Sin nueva suite.

### E02 — PARCIAL LOCAL / BLOQUEADO REAL
En rama UI firebase-auth.js conserva habilitada:false y sin registro/pagos/acceso privado; app.js no importa SDK ni ofrece inicio de sesión operativo. Candidato B separado con RSA/lookup/HMAC/roles ficticios probados. Faltan Cloudflare autorizado, equivalencia de versión/bindings, Firebase QA aislado e IAM mínimo, Apps Script QA y fuente UID-miembro/rol/vigencia Premium real. Apps Script móvil real Solo yo, doPost de bloqueo. Prueba real de autenticación y revocación no ejecutada. No cambiar permisos ni usar cuentas reales.

### E03 — BLOQUEADO REAL
Sin contrato autorizado ni endpoint de lectura/escritura académica/comunidad. UI no sincroniza ni inventa estado. Para aprobar: IDs fuente, autorización por UID/recurso, comparar cambios web→app y app→web con fixtures, invalidación al revocar, conflicto/deduplicación de mutaciones y reconciliación. No crear segunda base de datos.

### E04 — PARCIAL LOCAL HEREDADO / E2E BLOQUEADO
54/54 suite vigente C/D (incluye las 36 previas) respaldada por traspaso y comparación sin cambios de ejecución; reglas de niveles y recorrido público/local, acciones privadas deshabilitadas. No repetir pruebas. Cursos reales, videos, ebooks, exámenes, muro, foros, likes/puntos y perfiles necesitan backend y cuentas QA. No hay resultados de integración reales.

### E05 — PARCIAL LOCAL HEREDADO / BLOQUEADO REAL
88/88 QA B con criptografía efímera y servicios emulados; 54/54 UI/aislamiento. Revisión dirigida: SW rechaza origen externo, query, Authorization y métodos no GET; cache allowlist; módulo público privateAccess=false; preferencias locales no sensibles. Pendiente validar autorización server-side, revocación, operaciones cruzadas, concurrentes y replay remoto, privacidad tras cerrar sesión/cambio de cuenta, no-store y cuotas. No acceder a cuentas reales ni intentar eludir controles. No se certifica ausencia de vulnerabilidades.

### E06 — PARCIAL ESTÁTICO / DISPOSITIVO BLOQUEADO
Inspección de index.html/CSS: viewport, lang es-CL, estados y etiquetas, foco, salto al contenido, navegación, tamaño ampliado y movimiento reducido. Inventario de ocho archivos de shell+SW total 49.575 bytes sin comprimir según árbol Git (no es tiempo de carga ni transferencia). Chromium wrapper /usr/bin/chromium falla por binario real ausente; no hay ADB/emulador. No se ejecutó Lighthouse, TalkBack, interacción real o prueba física. Requiere dispositivo Android o navegador QA con revisión de foco, contraste, zoom, orientación, ancho, red lenta y métricas.

### E07 — PARCIAL ESTÁTICO / INSTALACIÓN Y OFFLINE BLOQUEADOS
Manifest parseable con nombre, scope, standalone y start_url; cabeceras PNG comprobadas 192×192 y 512×512; los archivos allowlist existen. SW versión uuc-public-shell-chat4-qa-v1; precaché pública y eliminación de versiones anteriores de su prefijo, rutas privadas excluidas. Prueba de ciclo real instalación/actualización/offline/reconexión pendiente; URL pública fija apunta a main, no demuestra esta rama. No publicar rama ni usar datos privados.

### E08 — PLAN DE EMPAQUETADO PREPARADO / CONSTRUCCIÓN BLOQUEADA
No existe proyecto Android/APK en árbol de rama. Java 21 disponible, SDK/Gradle/adb/apksigner/zipalign/emulador ausentes; no descargar herramientas desde red no autorizada ni gastar. Candidato solo para QA después de disponer de entorno seguro: Android SDK y herramientas gratuitas, empaque de shell o PWA QA por origen HTTPS controlado; definir identificador, mínimo Android y método tras prueba; no construir APK estable ni apuntar a main por error.

### E09 — BLOQUEADO
Sin APK verificable ni dispositivo/SDK. Tras E08 firmar localmente con clave QA fuera de GitHub; comprobar apksigner verify, certificado y SHA-256; instalar en dispositivo autorizado, probar permisos, arranque, actualización, offline y cierre. Clave de liberación del titular separada y protegida, no compartir claves ni contraseñas. No hay firma o instalación ejecutadas.

### E10 — BLOQUEADO / SIN CONVOCATORIA
Voluntarios opcionales, sin mínimo. Solo invitar tras aprobar versión QA segura; guion de navegación, instalación, offline, cierre y errores con cuentas ficticias, consentimiento y reporte sin datos personales. No contactar voluntarios ni usar acceso real con seguridad sin validar. No hay pruebas de participantes.

### E11 — DOCUMENTACIÓN Y TRIAGE COMPLETADOS; FIX DE INTEGRACIÓN BLOQUEADO
Informe actualizado incluye instalación limitada, protocolo QA, severidad, mantenimiento/rollback y soporte; se conservan bloqueos de app, no se abre acceso ni se cambia código solo para aparentar solución. Las correcciones de integración dependen de E02–E05. Sin defectos críticos nuevos confirmados, pero riesgo crítico de autorización no validada; no afirmar seguridad. No hay canal de soporte operativo nuevo.
Informe actualizado en commit 37e9108cc76c82aa32b145bb82fe7dda9f343228, preserva evaluación histórica.

### E12 — NO APTO / CIERRE LOCAL Y DOCUMENTAL
No fusionar ni desplegar; no publicar APK ni activar pagos. Informe vigente y bitácora conservan historial. Lanzamiento condicionado a QA real aprobado, catálogo/comunidad sincronizados, Android/PWA instalados, seguridad, firma y autorización formal. US$0: no se contrató ni compró en este chat; cuotas/facturación de QA futuras requieren verificar. No declarar implementación finalizada.


---
## Integración real — paso 1.1 — 23-12-2026
El titular confirma acceso a Cloudflare y aporta captura del panel del Worker `uuc-puente-seguro`, entorno Producción, dominio workers.dev esperado. Panel muestra 0 enlaces de servicio, registros habilitados, trazas deshabilitadas; implementación más reciente visible `10ae0695`, manual, lista. Métricas visibles últimas 24 h: 4 invocaciones, 0 errores; no prueban autenticación ni membresía. Acceso a consola recuperado por el titular; versión de código activa y variables/bindings aún pendientes de contrastar. Solo inspección, sin cambios ni despliegues. Próximo paso: revisar Configuración y Variables y secretos sin revelar valores.

### Paso 1.2 — Configuración de Cloudflare, 23-12-2026
Captura del titular en Configuración del entorno Producción: tabla Variables y secretos de runtime vacía, Vinculaciones sin conexiones; Workers Logs habilitados con registros de invocación y conservación en panel, Workers Traces deshabilitadas. No se observaron credenciales ni se modificaron ajustes. Confirma ausencia visible de configuración de integración S2S en producción; no descarta constantes en código. Próximo paso: contrastar fuente del editor con fuente del Worker aportada previamente, sin guardar ni desplegar; después preparar ambiente separado QA.

### Paso 1.3 — Inspección de código activo, 23-12-2026 (parcial)
Captura del editor Cloudflare confirma versión activa más reciente `10ae0695`, archivo worker.js y constantes ORIGIN y PROJECT coherentes con el puente de identidad Firebase aportado en CHAT 2. Cabeceras no-store y CORS condicional visibles. Vista previa GET raíz devuelve error ACCESO_NO_HABILITADO y mensaje de integración privada no activa. No se certifica igualdad del código completo ni autorización por token a partir de la captura parcial. Siguiente comprobación: obtener código completo saneado para cotejo o verificar /health como diagnóstico público; no guardar, implementar ni cambiar producción.

### Paso 1.3 — Diagnóstico /health verificado, 23-12-2026
Captura de vista previa Cloudflare para GET /health devuelve ok:true, estado:operativo, autenticacion:verificacion_preparada, datosPrivados:bloqueados, version:1.1.0. Coincide con versión de diagnóstico documentada del Worker aportado en CHAT 2. Se confirma respuesta del puente desde consola; no certifica igualdad byte a byte del código ni login, roles o membresías. No se cambió ni desplegó producción. Acceso al panel y diagnóstico recuperados. Siguiente: verificar plan/cuotas Cloudflare antes de crear Worker QA independiente; mantener US$0 y separar proyecto Firebase y fuente ficticia Apps Script.

### Paso 1.4 — Plan Cloudflare verificado, 23-12-2026
Captura del titular muestra plan actual Gratuito, 0 US$, 100.000 solicitudes/día y hasta 10 ms CPU/solicitud. No se cambió plan ni contrató servicio. Cuotas observadas no equivalen a prueba de rendimiento del candidato RSA/HMAC/OAuth. Mantener dentro de límites gratuitos, detener QA si no viable; producción intacta. Paso 1 de inventario y acceso recuperado. Siguiente: crear entorno QA independiente, comenzando por Firebase QA separado y plan Spark verificable; después Worker QA con proyecto y origen QA, Apps Script/Sheet ficticios y secreto S2S fuera de GitHub.

### Paso 2.1 — Inventario Firebase, 23-12-2026
Captura de consola del titular muestra dos proyectos separados: Club de los Mil UUC (`club-de-los-mil-uuc`) y UUC Registro Pruebas (`uuc-registro-pruebas`). Se prioriza evaluar reutilización del segundo antes de crear otro, sujeto a confirmar finalidad, plan gratuito, aislamiento de producción y ausencia de datos reales. No se modifica ningún proyecto. Próximo paso: revisar resumen del proyecto de pruebas, sin exponer usuarios ni secretos.

### Paso 2.2 — Plan Firebase QA verificado, 23-12-2026
Captura de resumen del proyecto `uuc-registro-pruebas` muestra plan Spark sin costo y 1 aplicación registrada. El ID difiere del proyecto productivo. No se presume que la app o sus usuarios sean exclusivamente ficticios; verificar finalidad y estado de Authentication antes de reutilizar. Sin cambios de configuración. Próximo: comprobar si existen usuarios y si son ficticios sin divulgar identificadores/correos, luego revisar proveedor de acceso.

### Paso 2.3 — Usuarios Firebase QA, 23-12-2026
Titular reporta un único correo (Administrador) en Authentication de `uuc-registro-pruebas`. No se obtuvo ni registró correo, UID ni credenciales. Falta confirmar que proyecto se usa exclusivamente para pruebas y que esa cuenta no pertenece a un flujo productivo; preservar usuario existente, no usarlo en fixtures y crear únicamente identidades QA cuando se autorice. Sin modificaciones.

### Paso 2.4 — Proveedor de autenticación QA, 23-12-2026
Captura en Authentication > Método de acceso del proyecto `uuc-registro-pruebas`: único proveedor listado correo electrónico/contraseña habilitado. No se activaron Google, MFA/SMS, ni servicios adicionales. Falta confirmación explícita del titular sobre uso exclusivamente de pruebas; no modificar el proyecto ni crear usuarios/credenciales hasta confirmarla. Próxima inspección: dominios autorizados en Configuración de Authentication.

### Paso 2.5 — Dominios autorizados Firebase QA, 23-12-2026
Captura de Authentication > Configuración > Dominios autorizados en `uuc-registro-pruebas`: localhost, uuc-registro-pruebas.firebaseapp.com y uuc-registro-pruebas.web.app (predeterminados), script.google.com (personalizado). No se modificaron dominios. La presencia de script.google.com y una app registrada no prueba uso exclusivo de QA; confirmar con titular que ningún registro de producción utiliza el proyecto antes de crear cuentas o configurar servicios. Mantener origen QA separado y no agregar dominios productivos por ahora.

### Paso 2.6 — Aislamiento funcional confirmado por titular, 23-12-2026
El titular confirma explícitamente que UUC Registro Pruebas (`uuc-registro-pruebas`) es exclusivamente de pruebas y no interviene en producción. Se reutilizará en plan Spark; cuenta administrador existente preservada. Próximo: crear únicamente una identidad ficticia inicial por consola, sin compartir contraseña; UID asignado por Firebase se cotejará para ajustar fixture/validación QA de manera explícita (el prefijo qa- existente no se presume), con regresión pertinente si se cambia código. No otorgar rol por correo, no usar cuentas reales ni tocar producción.

### Paso 2.7 — Identidad ficticia inicial, 23-12-2026
Titular confirma creación manual de `qa-estandar@example.com` en Firebase QA. Sin contraseña, token ni UID compartidos; creación reportada, no login verificado. Cuenta administrador existente no intervenida. No se ha concedido rol ni permisos de Club; siguiente paso identificar UID de la cuenta ficticia para asociación explícita en fuente QA, sin inferir permisos por email.

### Paso 2.8 — UID ficticio recibido, 23-12-2026
El titular proporcionó el UID de la cuenta QA creada en `uuc-registro-pruebas`. Se utilizará para una vinculación explícita con ID interno ficticio; no se reproduce en la bitácora pública ni se confunde con credencial, token o autorización. El UID no tiene el prefijo qa- del fixture local, por lo que se requiere adaptar el candidato a UID real de QA mediante lista y fuente autorizadas, sin relajar el aislamiento; ejecutar regresión pertinente tras cambios. No se ha probado login. Siguiente: preparar cuenta de servicio IAM únicamente en proyecto QA, permiso mínimo de lectura de usuario; no crear claves ni compartir secretos hasta verificar configuración.

### Paso 2.9 — Inventario de cuentas de servicio QA, 23-12-2026
Captura del titular en IAM > Cuentas de servicio del proyecto UUC Registro Pruebas: se observa una cuenta Firebase Admin SDK habilitada, sin claves listadas. No se modifica ni reutiliza dicha identidad administrativa. Se propone una identidad dedicada `uuc-puente-qa`, inicialmente sin roles ni claves, exclusivamente en QA; posteriormente asignar únicamente el permiso requerido para lectura de estado de usuario y evaluar autenticación segura. No se activa facturación ni se toca producción. Creación de la nueva identidad aún pendiente de confirmación.

### Paso 2.10 — Identidad de servicio QA creada, 23-12-2026
Captura confirma creación y estado habilitado de `uuc-puente-qa` en UUC Registro Pruebas, sin claves listadas. No se seleccionaron roles en el flujo de creación; la política efectiva se verificará en IAM antes de asignar acceso. Cuenta Firebase Admin SDK preexistente preservada. Próximo: crear rol personalizado de proyecto con solo `firebaseauth.users.get` (permiso de lectura de cuentas a nivel de proyecto, no limitado por UID), sin permisos de modificación ni lectura de secretos/hash, verificar disponibilidad y asignarlo únicamente a la identidad QA. Referencias: https://docs.cloud.google.com/identity-platform/docs/access-control y https://docs.cloud.google.com/iam/docs/creating-custom-roles. Sin despliegue, claves ni pruebas de autenticación real.

### Paso 2.11 — Rol personalizado QA creado, 23-12-2026
Capturas del titular confirman configuración de un único permiso compatible `firebaseauth.users.get`, etapa Alfa, y creación habilitada de `projects/uuc-registro-pruebas/roles/UucQaFirebaseReader` (UUC QA Lectura Firebase). El rol permite lectura de cuentas a nivel de proyecto; todavía no se ha confirmado asignación ni acceso efectivo. Próximo: verificar IAM del proyecto QA y asignar este rol exclusivamente a `uuc-puente-qa@uuc-registro-pruebas.iam.gserviceaccount.com`, sin roles adicionales. Sin claves, sin modificación productiva, sin facturación activada durante este paso.

### Paso 2.12 — Asignación IAM QA confirmada, 23-12-2026
Captura del titular muestra actualización exitosa de política IAM en UUC Registro Pruebas y asignación visible de un único rol `UUC QA Lectura Firebase` a la cuenta `uuc-puente-qa`. Otras entidades conservan sus roles visibles; no se publican datos personales. Propagación de política y permisos efectivos aún requieren prueba. Sin claves generadas en este paso ni cambios productivos. Próximo: preparar Worker QA independiente y determinar mecanismo de autenticación servidor-servidor compatible con el presupuesto cero; no introducir credenciales en chat ni repositorio.

### Paso 3.1 — Worker Cloudflare QA independiente creado, 23-12-2026
Capturas del titular confirman creación mediante plantilla Hello World y panel activo de `uuc-puente-qa` con dominio `https://uuc-puente-qa.sulbaranr41.workers.dev`, sin vinculaciones de servicios visibles, 0 invocaciones en la captura. No se modificó `uuc-puente-seguro`. El Worker QA aún no contiene integración privada ni credenciales; verificar respuesta pública inicial antes de adaptar el candidato de Chat 2. Seguimiento en plan gratuito sin activar facturación.

### Paso 3.2 — Respuesta inicial Worker QA, 23-12-2026
Titular aportó captura del texto `Hello World!` tras abrir la URL HTTPS indicada del nuevo Worker QA. Evidencia de acceso inicial reportado, no de autenticación, integración o latencia. Sin modificaciones de producción. Siguiente: inspeccionar el código existente de Chat 2, adaptar proyecto/origen y configuración QA, mantener rechazo por defecto y realizar regresión de componentes modificados antes de habilitar acceso privado. No compartir claves ni activar facturación.

### Paso 3.3 — Aplicación web Firebase QA confirmada, 23-12-2026
Captura de configuración general confirma aplicación web registrada `Registro UUC prueba web`, configuración SDK correspondiente a `uuc-registro-pruebas`, sin necesidad de registrar otra app. No se reproducen valores de configuración en la bitácora. Se plantea página de diagnóstico de acceso QA aislada en el propio Worker QA, con origen HTTPS independiente; autorizar únicamente ese hostname en Firebase QA antes de probar. No habilitar Hosting, pagos ni servicios adicionales. No se ha iniciado sesión ni realizado prueba de seguridad real.

### Paso 3.4 — Origen QA autorizado, 23-12-2026
Captura de Firebase Authentication muestra nuevo dominio `uuc-puente-qa.sulbaranr41.workers.dev` junto a los cuatro dominios preexistentes; sin eliminaciones visibles. La lista de dominios no sustituye autenticación/autorización y no comprueba acceso. Próximo: adaptación de candidato Worker Chat 2 al proyecto y origen QA, manteniendo acceso privado bloqueado. Sin tocar producción ni habilitar facturación.

### Paso 3.5 — Candidato de identidad QA adaptado y probado localmente, 23-12-2026
Se deriva `chat2/qa-real/worker.mjs` del candidato anterior, sin modificar el Worker original. Rama `chat2-integracion-aislada-20261223`: commits 98045c6dc68bfeaaef866de687cb03c772d72b10 y 9977b2d554c2863f8c822f10311b0dd57ede3e83. Proyecto y origen QA fijos, identidad de servicio QA fija, lista explícita de un UID por variable `UUC_QA_ALLOWED_UID`, cuenta deshabilitada y revocación verificadas por lookup, rechazo por defecto; rutas de membresía deshabilitadas incluso con flag. Página `/qa/login` usa formulario exclusivo para cuenta ficticia, API key web introducida localmente, contraseña directa a Firebase vía HTTPS, token transitorio hacia puente, sin persistencia ni visualización del token, CSP restrictiva. Se ejecutó `node --check worker.mjs` y `node --test worker.test.mjs` (14/14 nuevas pruebas locales con RSA experimental y red simulada; sin repetir suites ajenas al cambio). No se confirma login real ni interoperabilidad Cloudflare/Google. Candidato no desplegado; preparar editor del Worker QA y desplegar únicamente versión de pruebas con credenciales ausentes inicialmente, luego evaluar método de autenticación de servicio sin compartir claves, desactivar logs de invocación antes de pruebas. Riesgo residual de clave persistente si se requiere en QA; no aprobar producción por esta prueba. Fuente oficial login REST: https://firebase.google.com/docs/reference/rest/auth/.

### Pasos 3.6–3.7 — Código cargado y diagnóstico de vista previa QA, 23-12-2026
Capturas del titular muestran código del candidato QA en editor de `uuc-puente-qa` y respuesta `/health` en vista previa: `ok:true`, estado operativo, autenticación verificación preparada, datos privados bloqueados, versión qa-identidad-1.0.0. No confirma despliegue activo ni ejecución de verificación JWT. Editor indica un diagnóstico en la línea de `TextDecoder` (opción `fatal:true`); solicitar mensaje exacto y no retirar validación estricta sin prueba. Pendiente confirmar compatibilidad y despliegue solo QA.

### Paso 3.8 — Diagnóstico de tipado y corrección local, 23-12-2026
Captura confirma TS2345 del editor: `TextDecoderConstructorOptions` exige `ignoreBOM`. Se conserva `fatal:true` y se explicita `ignoreBOM:false` (valor predeterminado), sin relajar rechazo UTF-8. Cambio guardado en rama de integración QA: 3bf541060ed92a9c7fdfb16e46c387a001ce482e y prueba nueva 712624f17e3f80bc168ea150f5f6e5b6623645e5. `node --check` correcto; 15/15 pruebas locales del componente modificado, incluida entrada UTF-8 malformada con rechazo 401 antes de red. Pendiente corroborar desaparición de diagnóstico en editor y despliegue QA; no se ha modificado producción ni probado autenticación real.

### Paso 3.9 — Verificación posterior a intento de implementación QA, 23-12-2026
Captura confirma corrección de `ignoreBOM:false` sin subrayado visible en esa línea. Posterior acceso externo HTTPS a `/health` devuelve `Hello World!`, no la respuesta de qa-identidad-1.0.0. Despliegue nuevo no confirmado; revisar Implementaciones/versiones y tráfico activo en `uuc-puente-qa`, sin agregar credenciales ni tocar producción. No confundir la vista previa anterior con versión publicada.

### Paso 3.9 — Seguimiento de respuesta QA, 23-12-2026
Nueva captura presenta JSON esperado de qa-identidad-1.0.0 con estado operativo y datos privados bloqueados; no incluye URL ni indicador de versión activa, por lo que se registra respuesta esperada reportada sin confirmar independientemente despliegue o tráfico. Próximo: verificar pantalla de configuración de Worker QA (observabilidad, variables y secretos), desactivar registros de invocación antes de utilizar tokens y configurar UID ficticio permitido. Verificar URL pública y versión activa antes de inicio de sesión real.

### Paso 3.10 — Observabilidad QA, 23-12-2026
Captura inicial sin variables ni vinculaciones; Workers Logs activos, Traces desactivados. Titular ejecutó cambio de configuración en Worker QA y la pantalla muestra recomendación de sincronizar Wrangler con `observability.enabled:false`. Pendiente confirmar interruptores efectivos al cerrar aviso y antes de enviar token. No se usa Wrangler para la implementación manual actual; no modificar producción. Siguiente: variable de UID de cuenta ficticia y mecanismo de credencial de servicio, sin publicar secretos.

### Paso 3.10 — Observabilidad QA confirmada, 23-12-2026
Captura posterior confirma Workers Logs, Workers Traces y Problemas desactivados; sin destinos de exportación disponibles. Reducción de telemetría durante diagnóstico, no garantía de ausencia de registros en toda la infraestructura. No se altera Worker de producción. Próximo: configurar `UUC_QA_ALLOWED_UID` como secreto de runtime de Worker QA con UID ficticio previamente obtenido, sin reproducir valor en repositorio. Todavía sin clave privada ni login real.

### Paso 3.11 — UID permitido en Worker QA, 23-12-2026
Captura confirma `UUC_QA_ALLOWED_UID` de tipo Secreto y valor cifrado en entorno activo del Worker QA. El valor no es visible y no se reproduce en GitHub; correspondencia efectiva requiere prueba. Sin clave privada de cuenta de servicio aún. Próximo: prueba negativa de acceso con Firebase QA real y ausencia de credencial de servicio (esperar 503 tras login y rechazo de acceso privado); usar solo cuenta ficticia y clave API web QA introducida localmente, nunca copiar contraseña o token al chat. No se declara autenticación integrada hasta completar lookup real.

### Paso 3.12 — Primera prueba real de login y rechazo seguro, 23-12-2026
Captura del formulario QA tras introducir localmente credencial ficticia muestra `Firebase inició sesión; puente no validado (HTTP 503). Acceso privado bloqueado.` Se considera evidencia funcional reportada de login Firebase real y rechazo seguro esperado sin credencial de servicio, no diagnóstico inequívoco de la causa del 503 ni prueba positiva de lookup. No se recibieron contraseña ni ID token. Próximo: priorizar token OAuth de corta duración mediante impersonación restringida de `uuc-puente-qa` para validar lookup real sin crear clave persistente; revisar Cloud Shell gratuito y API IAM Credentials, adaptar candidato con regresión antes del uso. No conceder rol de creador de tokens a nivel proyecto ni activar facturación. Credencial temporal no equivale a solución de producción. Referencias https://docs.cloud.google.com/iam/docs/create-short-lived-credentials-direct y https://cloud.google.com/shell/pricing.

### Paso 3.13 — Cloud Shell QA disponible, 23-12-2026
Capturas confirman aviso de gratuidad de Cloud Shell y terminal con proyecto `uuc-registro-pruebas`. Titular confirma autorización de Cloud Shell. No se ejecutaron comandos ni emitieron credenciales todavía. Próximo: consulta de solo lectura del proyecto y del estado de IAM Service Account Credentials API antes de evaluar impersonación temporal restringida a la cuenta QA (no roles de proyecto), sin activar facturación.

### Paso 3.14 — Consulta de API de credenciales, 23-12-2026
Captura de Cloud Shell en proyecto QA confirma ejecución de consulta de servicios habilitados filtrada por `iamcredentials.googleapis.com`, sin coincidencia visible ni error. Se interpreta que la API no está habilitada. Próximo: habilitar exclusivamente IAM Service Account Credentials API en QA, servicio IAM sin cargo según https://cloud.google.com/iam/pricing; detener si se solicita facturación. No emitir token ni cambiar roles todavía. Advertencia: deshabilitar esta API también deshabilita IAM API según documentación oficial, no hacerlo como limpieza automática.

### Paso 3.15 — API IAM Credentials habilitada y candidato temporal QA, 23-12-2026
Captura confirma operación de habilitación de `iamcredentials.googleapis.com` finalizada exitosamente en `uuc-registro-pruebas`; sin solicitud de facturación visible. Se deriva `chat2/qa-real/worker-token.mjs` del candidato QA v1.0.0 para usar exclusivamente secreto `UUC_QA_OAUTH_ACCESS_TOKEN` (sin clave privada ni generación/renovación de token en Worker); Google valida expiración y permisos; no aceptar credencial desde cliente. Versión qa-identidad-1.1.0-temporal. Commits b622085ba4d425783bf8c00bd378a04bf5303d3f y 5178d483b035967d7c70b7474211edf058a173f3 en rama Chat 2. Pruebas del componente modificado: 17/17 simuladas, dos nuevas para token rechazado y malformado. No desplegado todavía. Próximo: comprobar posibilidad de generar token de servicio sin mostrarlo (`gcloud auth print-access-token` con impersonación QA y salida descartada); si falta permiso, asignar temporalmente en la cuenta de servicio específica y retirar luego; nunca otorgar a nivel proyecto. Credencial temporal no resuelve autenticación permanente; no declarar lanzamiento.

### Paso 3.16 — Permiso de impersonación ausente, 23-12-2026
Prueba con `gcloud auth print-access-token --impersonate-service-account` y stdout descartado devolvió `PERMISSION_DENIED` por `iam.serviceAccounts.getAccessToken`. No se emitió token utilizable. Propuesta: conceder temporalmente a la cuenta humana activa `roles/iam.serviceAccountTokenCreator` exclusivamente sobre el recurso de cuenta de servicio `uuc-puente-qa`, con condición de caducidad de una hora (sin rol a nivel de proyecto), retirar tras prueba. Este rol incluye capacidades de firma adicionales, acotadas a esa identidad QA con lectura; no ampliar permisos de la identidad misma. Si condición no es admitida, detener y evaluar; no conceder de forma indefinida. Sin cambios productivos.

### Paso 3.17 — Permiso temporal acotado creado, 23-12-2026
Captura de Cloud Shell confirma actualización de política IAM versión 3 sobre el recurso de cuenta de servicio QA, rol `roles/iam.serviceAccountTokenCreator` para el operador titular, condición `UUC_QA_TEMPORAL` con expiración UTC `2026-12-23T18:58:25Z`. No se otorgó permiso a nivel de proyecto ni a otras cuentas. Retirar después de pruebas; caducidad del binding no revoca automáticamente tokens previamente emitidos. No se ha generado token en este paso. Siguiente: cargar variante QA temporal ya validada; comprobar despliegue y luego emitir credencial temporal sin compartirla en chat.

### Paso 3.18 — Variante temporal Worker QA, 23-12-2026
Captura del editor muestra variante temporal cargada, sin diagnósticos visibles (0 errores/advertencias); captura posterior de `/health` reporta versión `qa-identidad-1.1.0-temporal`, estado operativo, datos privados bloqueados. Se prepara secreto `UUC_QA_OAUTH_ACCESS_TOKEN` en Worker QA con token OAuth impersonado de 900 segundos, introducido por titular exclusivamente en panel Cloudflare, sin enviarlo al chat ni repositorio. Alcance IAM restringido al permiso de lectura QA; token de corta vida no es solución de producción. Retirar secreto y binding tras pruebas. Aún no se confirma lookup real ni permiso de emisión efectivo.

### Pasos 3.19–3.20 — Credencial OAuth temporal QA configurada (reporte del titular), 23-12-2026
Titular confirma generación de token mediante impersonación QA con duración solicitada 900 s y registro como secreto `UUC_QA_OAUTH_ACCESS_TOKEN` en Cloudflare QA. No se compartió valor ni captura del token. Emisión y almacenamiento reportados, no verificados independientemente; realizar prueba positiva de identidad de inmediato, retirar secreto/binding después y no tratar esta credencial efímera como integración de producción.

### Paso 3.21 — Prueba positiva no superada, 23-12-2026
Captura del titular tras configurar token temporal: Firebase inicia sesión, puente no validado (HTTP 503), acceso privado bloqueado. No se considera verificación positiva de identidad ni lookup. Posibles causas pendientes de diagnóstico: credencial vencida o incompleta, secreto incorrecto, permisos/API, respuesta de lookup inesperada, error de red/runtime Worker. Siguiente: consulta directa mediante impersonación QA desde Cloud Shell con credencial efímera, filtrando salida a estados y tipos sin revelar datos/token. No habilitar membresías; mantener bloqueo. Retirar credenciales temporales al terminar.

### Paso 3.22 — Lookup Firebase real directo superado, 23-12-2026
Captura Cloud Shell confirma API accounts:lookup mediante impersonación de cuenta QA: error y código nulos, exactamente un usuario, `validSince` de tipo string, `disabled:false`. Permiso IAM y consulta directa real comprobados en QA. No confundir con lookup desde Cloudflare, que sigue retornando 503. Siguiente: sustituir valor secreto por credencial fresca emitida para la misma identidad, luego probar inmediatamente; si persiste 503, instrumentar diagnóstico acotado sin tokens ni PII y validar compatibilidad de runtime Worker. Sin costes activados ni cambios productivos.

### Paso 3.23 — Segundo HTTP 503 y diagnóstico dirigido, 23-12-2026
Titular reportó rotación de token OAuth temporal y captura posterior mantiene Firebase login correcto y puente HTTP 503. No se repetirá rotación como única acción. Se deriva candidato `chat2/qa-real/worker-diagnostic.mjs` (qa-identidad-1.2.0-diagnostico) que emite códigos de etapa QA controlados de configuración, obtención JWKS, red/HTTP, importación y lookup, sin PII, tokens ni mensajes de proveedores; permanece en rechazo por defecto. Commits 401adb5e1d06795fd26a7885476ffc32e39a3eef y 5c972e933ffae9ddd27e780cfdd54e4181df6c54. Componente modificado validado 20/20 pruebas locales (3 nuevas de diagnóstico). No se han diagnosticado aún servicios reales; desplegar solo Worker QA y leer etapa en formulario. No activar membresías ni producción; retirar OAuth y binding al concluir.

### Paso 3.24 — Etapa OAUTH_CONFIG identificada, 23-12-2026
Captura del titular confirma versión diagnóstica funcional: Firebase inició sesión, HTTP 503, etapa `OAUTH_CONFIG`, acceso privado bloqueado. En el código esta etapa se alcanza después de comprobar firma JWT de QA, claims y UID permitido, antes de enviar lookup: secreto `UUC_QA_OAUTH_ACCESS_TOKEN` ausente/no string, longitud fuera de 20–8192 o caracteres no permitidos. El fallo está acotado a configuración local de la credencial, no al permiso de lectura ni a expiry remoto (lookup no fue invocado). Próximo: inspeccionar lista de secretos del entorno activo sin revelar valores; distinguir ausencia de formato y corregir copia/configuración. No repetir rotación sin esta comprobación.

### Paso 3.25 — Inventario secretos QA, 23-12-2026
Captura muestra dos secretos cifrados en entorno activo: `UUC_QA_ALLOWED_UID` y segundo nombre truncado visualmente `UUC_QA_OAUTH_ACCESS_T...`. Confirmar nombre completo en edición sin revelar valor. OAUTH_CONFIG persiste; se propone generar token en memoria/archivo temporal protegido, verificar formato localmente sin imprimirlo, abrir archivo de una sola línea para copia exacta al secreto QA y eliminarlo inmediatamente. Evitar copia de aviso WARNING, espacios o prompt. Mantener límite temporal y no ampliar roles.

### Pasos 3.26–3.27 — Identidad QA real verificada, 23-12-2026
Titular confirma nombre exacto del secreto, completó generación/copia con formato comprobado y reportó resultado del formulario: `Identidad QA verificada. Membresía no validada. Acceso privado bloqueado.` Captura confirma prueba positiva real con Firebase QA, JWT, UID permitido, consulta de cuenta vía Cloudflare con OAuth temporal y ausencia de autorización privada. Incidencia OAUTH_CONFIG resuelta en esta ejecución mediante reemplazo controlado; no es posible determinar retrospectivamente el contenido incorrecto anterior. No se recibieron credenciales. Pendiente: borrar secreto OAuth temporal de Worker, retirar binding condicional de impersonación (si permanece), verificar rechazo tras retirada y preparar solución permanente y pruebas reales de membresía/sincronización. No es autorización de lanzamiento ni integración productiva; US$0 sin activación de facturación reportada.

### Traspaso de integración real 01 — 23-12-2026
Por extensión de la integración real, se propone continuar en un chat dedicado sin reiniciar el proyecto. Documento `UUC_TRASPASO_INTEGRACION_REAL_01.md` creado en rama de desarrollo, commit c09e21bd1eaebb3900b70a75b74846c7a35550ea. Punto exacto: 3.28, retirada del secreto OAuth temporal y binding condicional, pendiente de confirmación; luego credencial permanente y membresías. Identidad QA verificada en ejecución real positiva; no es aprobación de lanzamiento. No merge, no despliegue productivo, US$0 sin gasto nuevo reportado.


---
## CHAT 6 — Integración real de membresías — 23-12-2026
Continuidad recuperada mediante lectura de los tres documentos obligatorios en `chat3-academia-aislada-20261223`: bitácora (blob 28cc5fac275cacd717fe9e0eedd2efc18f6eead1), traspaso integración real 01 (blob b44c0171c0bd27e95124eecde98dea49624cdb47) e informe final (blob 3d4c7793f2ede2be4751800ade33f72de850c57d). Se conserva el resultado positivo real de identidad QA de 3.27, sin repetirlo. Membresías no validadas y acceso privado bloqueado; lanzamiento no autorizado.

### Paso 3.28 — Limpieza de credenciales temporales (INICIADO / PENDIENTE)
Primera acción solicitada al titular: eliminar exclusivamente el secreto `UUC_QA_OAUTH_ACCESS_TOKEN` del Worker QA `uuc-puente-qa`, confirmar implementación activa y conservar `UUC_QA_ALLOWED_UID`. A continuación, confirmar eliminación del archivo temporal en Cloud Shell y retirar solamente binding condicional `UUC_QA_TEMPORAL` de `roles/iam.serviceAccountTokenCreator` sobre la cuenta de servicio QA si sigue presente; verificar denegación sin token. No confundir eliminación de binding con revocación inmediata de tokens emitidos. No deshabilitar IAM Credentials API, no modificar producción, no renovar token ni generar claves. Ninguna limpieza ha sido verificada todavía. US$0; sin cambios de código, despliegues, permisos ni pruebas nuevas en esta apertura. Continuar paso a paso tras evidencia del titular, antes de evaluar autenticación permanente y receptor QA Apps Script.


---

## CHAT 8 — H01: puerta de lanzamiento — 23-12-2026

**H01: revisión documental realizada; aceptación BLOQUEADA.** No se ha identificado una versión candidata aprobada por CHAT 7. Consulta GitHub: ramas `main` (HEAD c80e8ddc1deedb62c6237337c328b241fbf243ff), `chat3-academia-aislada-20261223` (HEAD c9bd98640b5ed13be4be710e146d31ef23f283ff, «CHAT 6: reanudar integración real en paso 3.28 sin modificar producción») y `chat2-integracion-aislada-20261223` (HEAD 5c972e933ffae9ddd27e780cfdd54e4181df6c54). Estos hashes identifican estado consultado, no candidatos aprobados ni restauraciones certificadas.
- Bitácora (blob 41f97cdc875be97269cba363bc5d95c8651447b4) e informe final (blob 3d4c7793f2ede2be4751800ade33f72de850c57d) recuperados. Los archivos obligatorios `UUC_TRASPASO_CHAT_7.md` y `UUC_INFORME_QA_SEGURIDAD.md` devuelven 404 en las tres ramas; también `UUC_TRASPASO_CHAT_6.md`. No se presume que no existan fuera del repositorio ni se sustituye su evidencia.
- Último estado: paso 3.27, identidad QA real positiva mediante credencial temporal, membresía no validada y acceso privado bloqueado; paso 3.28 iniciado, retirada de secreto OAuth temporal, archivo temporal, binding IAM y prueba de denegación aún sin confirmación documental. Pendientes: mecanismo renovable seguro, autorización real, roles, revocación, sincronización académica/comunidad y QA real. Los resultados locales previos se conservan; no se repitieron pruebas.
- Reversión: commits anteriores identificados; respaldo y recuperación efectiva para lanzamiento no acreditados. US$0: ninguna contratación, descarga de herramientas ni compra en este chat.
- H02–H10: no ejecutados por puerta H01; ni selección definitiva de empaquetado, ni SDK, configuración, APK, clave, SHA-256, instalación, QA PWA, voluntarios o regresiones.
- H11: documentación final pendiente de una versión y pruebas efectivas; no emitir manual aprobado, informe de pruebas como si se hubieran ejecutado ni acta de cierre conforme.
- H12: NO APTO para solicitar autorización de lanzamiento; no fusionar, desplegar ni distribuir. No habilitar pagos.
- Próxima acción exacta: reanudar CHAT 6 en 3.28, obtener evidencia de limpieza y denegación, completar integración real y traspaso 6; después finalizar CHAT 7 con informe QA, traspaso y hash candidato aprobado. Retomar H01 únicamente con esos documentos y criterios verificados. No reiniciar proyecto.
- Cambios de este chat exclusivamente documentales en rama aislada; ningún cambio a producción, código ejecutable, servicios, secretos o miembros.


---
## CHAT 7 — QA funcional y seguridad — 23-12-2026
**NO APROBADO PARA EMPAQUETADO ANDROID.** G01–G12 revisados según UUC_INFORME_QA_SEGURIDAD.md; UUC_TRASPASO_CHAT_6.md devuelve 404 en ambas ramas. Último CHAT 6 indica 3.28 iniciado pendiente, identidad QA sólo verificada temporalmente; no se presume membresía. UI entrada c9bd98640b5ed13be4be710e146d31ef23f283ff, código/pruebas final ccc0c9389d2706774ea34c350f5c1c95906cc559; rama técnica 5c972e933ffae9ddd27e780cfdd54e4181df6c54 sin cambios. G02–G08 conservan evidencia local heredada y bloqueos reales. G09/G11: 17/18 contrastes previos, corrección acento claro #087d80 a #087476; 18/18 después. G10/G11: SW nuevo uuc-public-shell-chat7-qa-v2 por actualización CSS, 3/3 pruebas VM correspondientes. Total final 21/21 pruebas focalizadas locales, Node v24.24.0; blobs cotejados con GitHub. Chromium sigue sin binario (exit 127); sin QA en dispositivo, rendimiento, accesibilidad integral ni instalación PWA real. Sin repetir suites heredadas ajenas a cambios, sin pruebas de pagos, merge, producción, APK, ni nuevos gastos. G12 bloqueado; retornar a CHAT 6 paso 3.28, luego integración real y aceptación G02–G10 pendientes. Se crearon UUC_INFORME_QA_SEGURIDAD.md (03fb34312d74917169e705c680e80ec1c5181b56) y UUC_TRASPASO_CHAT_7.md (440ce6d89b31742e97ea28ae6c8e86e82d906d6f). Se preserva anotación concurrente de CHAT 8: cuando H01 fue revisado no existían estos documentos; ahora sí existen con dictamen NO APROBADO, por tanto H01 sigue bloqueado. No sobrescribir avances de otro chat.

### CHAT 6 — Paso 3.28.1 — Retirada de secreto OAuth QA (23-12-2026)
Captura previa del titular mostraba dos secretos cifrados, UID y OAuth temporal. Tras instrucción de eliminar exclusivamente el OAuth y seleccionar Eliminar e implementar en QA, el titular confirma «listo». Retirada e implementación reportadas, todavía pendientes de cotejo visual del entorno activo y prueba de rechazo. Conservar UID. No se recibieron valores secretos. Pendiente confirmar eliminación de archivo temporal y retirar binding condicional UUC_QA_TEMPORAL de la cuenta de servicio QA. Se preservan los registros concurrentes de CHAT 7 y 8, que siguen bloqueados. Sin modificación de producción ni gasto nuevo reportado.

### CHAT 6 — Paso 3.28.2 — Inventario posterior a retirada (23-12-2026)
Captura aportada muestra en Variables y secretos de runtime únicamente UUC_QA_ALLOWED_UID cifrado; UUC_QA_OAUTH_ACCESS_TOKEN ya no figura. Junto con confirmación de Eliminar e implementar, se acredita retirada visible reportada en QA; la captura es parcial y no incluye nombre de Worker ni distribución de tráfico. Pendiente prueba de rechazo sin token, confirmación de archivo temporal eliminado y retirada del binding condicional QA. Próximo: Cloud Shell en proyecto uuc-registro-pruebas, inspeccionar política del recurso cuenta de servicio QA sin modificar otros permisos. Sin datos/tokens expuestos ni gasto nuevo reportado.

### CHAT 6 — Paso 3.28.3 — Consulta IAM no superada (23-12-2026)
Cloud Shell en proyecto QA: consulta de solo lectura get-iam-policy de la cuenta QA devolvió UNAUTHENTICATED, motivo ACCESS_TOKEN_TYPE_UNSUPPORTED. No se obtuvo política ni se modificó permiso. No inferir que el binding esté ausente. Priorizar consola gráfica IAM de la cuenta de servicio específica, sin emitir nuevos tokens ni cambiar otros permisos. Captura no reproducida en repositorio. Archivo temporal continúa pendiente de confirmación. Sin producción ni nuevos gastos reportados.

### CHAT 6 — Paso 3.28.3 — Retirada del binding temporal verificada visualmente (23-12-2026)
Secuencia de capturas de la cuenta de servicio uuc-puente-qa (proyecto QA) muestra binding directo Creador de tokens de cuenta de servicio con condición UUC_QA_TEMPORAL, edición de ese único rol y tabla posterior sin dicho binding. Se preservan los roles heredados preexistentes del operador y Firebase Admin SDK; no se deshabilitó cuenta de servicio ni API. La retirada de binding no revoca tokens ya emitidos. Sin credenciales ni PII reproducidas. Pendientes: confirmar eliminación de archivo temporal Cloud Shell y prueba negativa real de diagnóstico QA sin secreto OAuth. Sin producción ni gastos nuevos reportados.

### CHAT 6 — Paso 3.28.4 — Archivo temporal pendiente confirmado (23-12-2026)
El titular confirma que la eliminación del archivo temporal del token OAuth se pospuso al abrir los chats 6, 7 y 8. No se conoce su ruta exacta en los documentos de continuidad. Antes de eliminar, localizar por nombre y propietario en Cloud Shell sin visualizar contenido; eliminar exclusivamente el archivo identificado y verificar ausencia. No emitir nuevo token. Pendiente prueba negativa QA. Sin producción ni gastos nuevos reportados.

### CHAT 6 — Paso 3.28.4 — Archivo temporal no localizado en ruta original (23-12-2026)
Se recuperó instrucción original del CHAT 5: mktemp bajo HOME con patrón .uuc-qa-token.XXXXXX. Captura de búsqueda dirigida por nombre, propietario y ruta, con eliminación solo de coincidencias, no muestra archivos ni errores. Archivo ausente en ruta original en Cloud Shell actual; no se acredita retrospectivamente cuándo desapareció. No se tocaron bases o credenciales de otras aplicaciones halladas en búsqueda previa. No se emitieron tokens. Pendiente prueba negativa real de /qa/login con cuenta ficticia existente tras retirada del secreto. Sin producción ni gastos nuevos reportados.

### CHAT 6 — Paso 3.28.5 — Regresión negativa real superada (23-12-2026)
Captura del titular de /qa/login con cuenta ficticia confirma Firebase inició sesión; puente no validado HTTP 503, etapa OAUTH_CONFIG, acceso privado bloqueado. Resultado esperado tras eliminar secreto OAuth temporal. Se acredita rechazo seguro real del candidato al retirar credencial, sin repetir prueba positiva anterior. No se reprodujeron valores de configuración en repositorio. Se completa 3.28 en alcance de limpieza: secreto ya no visible, binding temporal directo retirado, archivo original ausente en Cloud Shell actual y rechazo real verificado. No equivale a revocación de todos los tokens previamente emitidos ni a membresías autorizadas. Siguiente 3.29: evaluar autenticación permanente sin clave de larga duración preferentemente, US$0 y fail-closed; no desplegar producción.

### CHAT 6 — Paso 3.29 — Alternativa permanente de identidad QA implementada localmente (23-12-2026)
Según Firebase Auth REST API (https://firebase.google.com/docs/reference/rest/auth/, Get user data) y https://docs.cloud.google.com/identity-platform/docs/reference/rest/v1/accounts/lookup, accounts:lookup de usuario final con ID token y clave web del proyecto consulta exclusivamente la propia cuenta y documenta localId, disabled y validSince. No necesita OAuth administrativo ni clave privada de cuenta de servicio. WIF con proveedor externo requiere identidad confiable OIDC/SAML (https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-other-providers); no se ha acreditado tal identidad nativa del Worker y no se aprovisiona. Se elige autoconsulta para identidad de usuario, no para autorización S2S Apps Script. Variante derivada de candidato diagnóstico: chat2/qa-real/worker-self-lookup.mjs y worker-self-lookup.test.mjs, commits 0fbc1903f969adeb5cf8fe968c618095973a6904 y ed93a9ae42bbd3bbb1d519caf0080228569f9dc0, rama técnica. Configuración fija UUC_QA_FIREBASE_API_KEY en runtime (clave de configuración web no privilegiada, no copia en GitHub), mantiene UID explícito, firma JWT, proyecto/claims, estado disabled y validSince obligatorio; responde fail-closed a fallo, no reenvía datos de cuenta ni guarda sesión. No admite API key del solicitante para consulta backend ni usa OAuth anterior. Node --check y 25/25 pruebas locales con RSA efímera y lookup simulado; regresiones focalizadas del componente modificado, 5 pruebas nuevas, no sumar suites sucesivas. No se prueba aún respuesta real de autoconsulta ni rechazo real de token revocado/deshabilitación; no asumir disponibilidad de campos. No desplegado, acceso privado y membresía siguen bloqueados, US$0 sin gasto nuevo. Próximo: configurar clave web QA fija en Worker QA y cargar únicamente nueva variante; validar /health, éxito real, cuenta revocada/deshabilitada y fail-closed antes de Apps Script. No modificar IAM ni usar credencial persistente.

### CHAT 6 — Pasos 3.29.1–3.29.2 — Configuración web QA (23-12-2026)
Titular confirma que añadió UUC_QA_FIREBASE_API_KEY como secreto de runtime e implementó en Worker QA, utilizando configuración web del proyecto QA; no se recibió ni reprodujo valor. Configuración reportada, no verificada todavía por captura ni respuesta operativa. Próximo: cargar código candidato worker-self-lookup.mjs desde rama técnica, verificar edición y luego implementar solo Worker QA. Datos privados bloqueados, sin producción ni nuevos cargos reportados.

### CHAT 6 — Pasos 3.29.3–3.29.4 — Nueva variante QA cargada y salud reportada (23-12-2026)
Captura del editor uuc-puente-qa muestra proyecto uuc-registro-pruebas y endpoint de autoconsulta, coherentes con candidato. Tras instrucción de implementar solo QA, captura de respuesta /health reporta ok:true, estado operativo, datosPrivados bloqueados y versión qa-identidad-1.3.0-autoconsulta. No verifica login, lookup ni revocación; captura parcial sin URL, no equivale a cotejo completo de fuente. Siguiente: prueba positiva real con cuenta ficticia y sin OAuth administrativo, luego pruebas de revocación y deshabilitación. Sin producción ni cargos nuevos reportados.

### CHAT 6 — Paso 3.29.5 — Identidad QA real por autoconsulta superada (23-12-2026)
Captura de formulario QA confirma «Identidad QA verificada. Membresía no validada. Acceso privado bloqueado.» posterior a versión qa-identidad-1.3.0-autoconsulta, sin OAuth administrativo. Se acredita ejecución positiva real de nueva arquitectura: JWT verificado y autoconsulta ID token con clave web fija, UID/validSince y estado aceptados. No se reproducen claves web ni datos de configuración. Falta prueba real de revocación/deshabilitación con token ya emitido (no basta intentar nuevo login); preparar harness QA temporal que conserve token solo en memoria para revalidar y borrar, luego eliminar al finalizar. No se valida aún autorización ni S2S de membresías. Sin producción ni gastos reportados.

### CHAT 6 — Paso 3.29.6 — Arnés temporal de revalidación QA (local, 23-12-2026)
Se deriva variante qa-identidad-1.4.0-revalidacion sin modificar backend de autoconsulta (solo página, JS y versión). Conserva ID token original solo en memoria de página para comprobar la misma identidad después de cambios administrativos, sin refresh ni segunda autenticación; borra campos, oculta clave web, botón borrar e invalida al abandonar página incluso con solicitud pendiente; no almacena tokens ni muestra datos. Pruebas focalizadas DOM/VM 7/7 con red simulada, no repetición de suite backend sin cambio. Node --check correcto. Archivos chat2/qa-real/worker-revalidation.mjs y worker-revalidation.test.mjs, commits 995cf619506abcb792c80561b1053932e71d90d5 y 31757dfce4008fef76244f729f5d0582665735c1; cotejo con GitHub. No desplegado aún; preparar solo QA, iniciar cuenta ficticia, mantener pestaña abierta y verificar token original ante deshabilitación/revocación, restaurar estado QA y retirar arnés al finalizar. No acceder a cuentas reales ni exponer datos. Acceso privado sigue bloqueado. Sin cargos nuevos reportados.

### CHAT 6 — Paso 3.29.7 — Arnés activo y token QA original obtenido (23-12-2026)
Capturas reportan formulario de revalidación en QA, botones inicialmente deshabilitados y luego habilitados, campos de configuración/contraseña vacíos y mensaje positivo de identidad. Token original mantenido solo en memoria de pestaña según candidato, no recibido en chat ni persistido por código. Próximo: conservar pestaña sin recargar; abrir Authentication de proyecto QA en pestaña separada, deshabilitar solo cuenta ficticia inicial, revalidar el mismo token y restaurar cuenta tras prueba. No tocar administrador preexistente ni producción. Sin gastos nuevos reportados.

### CHAT 6 — Pasos 3.29.8–3.29.9 — Rechazo real tras deshabilitación reportada (23-12-2026)
El titular confirma deshabilitación de cuenta ficticia inicial en Firebase QA. Captura de revalidación del token previamente aceptado, con botones habilitados y sin nuevos datos de login, muestra HTTP 503 etapa LOOKUP_HTTP_400 y acceso privado bloqueado. Evidencia de rechazo fail-closed de token en sesión existente tras cambio reportado; no se obtuvo detalle del error remoto, no atribuir código 400 inequívocamente a una causa específica ni declarar revocación aún. Próximo: rehabilitar exclusivamente misma cuenta QA y revalidar exactamente mismo token, manteniendo pestaña; verificar revocación separada o reconocer si token vuelve a ser válido. No tocar administrador ni producción. Sin gastos reportados.

### CHAT 6 — Paso 3.29.10 — Rehabilitación y revalidación del token previo (23-12-2026)
Tras rehabilitación de cuenta ficticia QA reportada, captura muestra identidad nuevamente verificada con ambos botones activos y campos vacíos. El token previo vuelve a aceptarse; deshabilitación temporal no constituye evidencia de revocación definitiva de ese ID token. Mantener acceso privado bloqueado. Según documentación Firebase (https://firebase.google.com/docs/auth/admin/manage-sessions y https://firebase.google.com/docs/reference/rest/auth, Change password), cambio de contraseña es evento de invalidación y se puede realizar por autoconsulta autorizada accounts:update. Propuesta: comprobar token previo después de cambio controlado de contraseña exclusivamente de cuenta ficticia, sin guardar/revelar contraseña y sin ampliar IAM, con autorización expresa del titular; después comprobar nueva sesión y retirar arnés. No se ha cambiado contraseña ni desplegado modificación adicional. Sin producción ni gastos reportados.

### CHAT 6 — Paso 3.29.11 — Cambio de contraseña QA autorizado y arnés preparado (23-12-2026)
Titular autoriza explícitamente cambio de contraseña de la cuenta ficticia inicial para prueba de revocación. Se deriva qa-identidad-1.5.0-revocacion, exclusivamente QA, sin modificar backend de identidad; botón de cambio habilitado solo tras identidad verificada por servidor, usa REST accounts:update con ID token anterior y clave web QA, doble confirmación de nueva contraseña (mínimo 12), campos ocultos y borrados, no retiene respuesta/token nuevo ni secreto. Permite revalidar token anterior y después autenticar con contraseña nueva. 10/10 pruebas locales DOM/VM del arnés modificado, tres casos nuevos; no repetir suites backend sin cambios. Archivos worker-revocation.mjs y worker-revocation.test.mjs en chat2/qa-real, commits 832f804b7a614c04d23c98a2b7cc1664a81dfefe y 1fe7b4d44bf2a92a68e9c395e02562b53e4f2f06, cotejados. No desplegado, no cambio de contraseña ejecutado. Próximo: implementar solo QA, iniciar sesión ficticia antigua, cambiar contraseña localmente y comprobar token anterior. Retirar arnés al finalizar. Sin producción ni cargos.

### CHAT 6 — Paso 3.29.12 — Reanudación de prueba de revocación (30-12-2026)
Captura del titular muestra formulario QA con sección de cambio de contraseña disponible en página, pero deshabilitada: Firebase no autorizó el inicio de sesión. No se consiguió token de prueba, no se ejecutó cambio de contraseña ni revocación. El mensaje es genérico y no permite inferir causa. Próxima acción: verificar que cuenta ficticia inicial sigue habilitada en Authentication del proyecto QA; después cotejar configuración web y contraseña localmente sin divulgar credenciales. Mantener acceso privado bloqueado y no modificar producción. Sin gastos reportados.

### CHAT 6 — Paso 3.29.12.2 — Contraseña ficticia no recuperada (30-12-2026)
Titular reporta que no encontró la contraseña de cuenta ficticia QA. Para preservar UID, vínculo y evidencia, no eliminar ni recrear cuenta. Se propone recuperar acceso mediante actualización administrativa autorizada exclusivamente de la contraseña del usuario ficticio existente, con identidad humana ya autorizada y sin claves persistentes ni ampliar IAM (documentación oficial https://docs.cloud.google.com/identity-platform/docs/reference/rest/v1/accounts/update, https://firebase.google.com/docs/auth/admin/manage-users). Primero verificar acceso de lectura y cuenta exacta por proyecto/correo en Cloud Shell; si no hay permiso, detener y revisar. No registrar contraseña, token, UID o datos de otras cuentas. No se ha realizado cambio. Posteriormente obtener nueva sesión y ejecutar la prueba separada de revocación. No producción ni cargos.

### CHAT 6 — Paso 3.29.12.3 — Consulta administrativa previa denegada (30-12-2026)
Captura de Cloud Shell en proyecto QA muestra HTTP 403 durante consulta de solo lectura de cuenta ficticia por correo con credencial activa del operador; no se obtuvo UID/estado ni causa detallada, no se modificó contraseña. No ampliar permisos ni crear nueva clave. Próximo diagnóstico acotado: obtener únicamente status/reason de ErrorInfo del rechazo para determinar si es alcance o autorización; sin imprimir token ni cuerpo completo. Sin producción ni cargos.

### CHAT 6 — Paso 3.29.12.4 — Diagnóstico de error administrativo (30-12-2026)
Captura del titular confirma HTTP 403, PERMISSION_DENIED, motivo SERVICE_DISABLED. No se identifica el proyecto consumidor ni servicio exacto en salida, no deducir que API Firebase QA esté deshabilitada. Para distinguir proyecto consumidor predeterminado de CLI y QA, siguiente consulta de solo lectura con cabecera x-goog-user-project fijada a uuc-registro-pruebas, según documentación Cloud Quotas. No habilitar servicios o facturación ni ampliar permisos sin nueva evaluación. Sin cambio de contraseña.

### CHAT 6 — Paso 3.29.12.5 — Consulta administrativa QA autorizada (30-12-2026)
Captura confirma Cuenta encontrada: True tras fijar cabecera x-goog-user-project a uuc-registro-pruebas. Se resolvió rechazo SERVICE_DISABLED indicando el proyecto consumidor explícito, sin activar API, facturación ni cambiar IAM. Próximo: lookup exacto por correo ficticio y comprobación de identidad/UID/estado, actualizar únicamente contraseña mediante projects.accounts.update usando getpass sin eco, con confirmación doble y respuesta mínima. No imprimir credenciales ni UID; no borrar usuario ni cambiar configuración del Worker. Aún no se ejecutó cambio.

### CHAT 6 — Paso 3.29.12.6 — Recuperación de contraseña QA superada (30-12-2026)
Captura de Cloud Shell confirma CONTRASEÑA ACTUALIZADA. UID CONSERVADO. Se utilizó actualización administrativa de la cuenta ficticia exacta, lookup previo por email y verificación de estado, entrada getpass sin eco y doble confirmación; resultado localId coincidente. No se recibieron contraseñas ni tokens en chat, no se recreó usuario, no se modificaron permisos ni producción. Recuperación no constituye prueba de revocación controlada porque no existía token previo actual conservado. Próximo: iniciar sesión QA con nueva contraseña, conservar token en arnés 1.5.0 y efectuar segundo cambio controlado según autorización previa; revalidar token anterior y nueva sesión. US$0 sin nuevos cargos reportados.

### CHAT 6 — Paso 3.29.13 — Identidad recuperada y token previo de revocación obtenido (30-12-2026)
Captura de formulario QA de cambio de contraseña confirma identidad verificada con contraseña restablecida, membresía no validada y acceso privado bloqueado; botones de revalidación y cambio habilitados, campos vacíos. Se acredita recuperación funcional con UID conservado. Próximo: cambio controlado en sección inferior con nueva contraseña distinta, sin recargar ni iniciar sesión nuevamente, posteriormente revalidar token anterior. No se ha cambiado contraseña por segunda vez todavía. Sin datos privados ni producción.

### CHAT 6 — Paso 3.29.14 — Cambio de contraseña por usuario no confirmado (30-12-2026)
Captura de arnés QA muestra Firebase no confirmó el cambio (HTTP 400), acceso privado bloqueado; botones de revalidación/borrado continúan activos y sección inferior inhabilitada. No se conoce causa del 400 (no afirmar contraseña modificada ni revocación). Antes de otra mutación, revalidar token previo sin recargar. Si continúa aceptado, usar alternativa de revocación administrativa explícita validSince en misma cuenta QA, con credencial humana ya autorizada y proyecto de cuota QA; evita nuevo cambio de contraseña. Ningún dato sensible compartido ni producción modificada.

### CHAT 6 — Paso 3.29.15 — Token previo aún válido tras intento fallido (30-12-2026)
Captura de revalidación muestra identidad QA nuevamente verificada, sección de cambio habilitada, sin nuevo login reportado. No se acredita revocación por cambio fallido. Se utilizará mecanismo administrativo documentado projects.accounts.update de validSince (timestamp actual UTC) para revocación explícita de la única cuenta ficticia, sin contraseña ni modificaciones IAM. Verificar lectura posterior validSince y luego revalidar mismo token, seguido de login nuevo con contraseña vigente. No tocar otras cuentas. Sin producción ni cargos.

### CHAT 6 — Paso 3.29.16 — Revocación administrativa QA confirmada (30-12-2026)
Captura de Cloud Shell muestra REVOCACION QA CONFIRMADA tras lookup por correo exacto en QA, update de validSince en UID obtenido y consulta posterior que confirma timestamp igual o posterior al corte. No se cambió contraseña ni se otorgaron permisos. Prueba de invalidación en puente aún pendiente: en pestaña existente sin recargar ni reautenticar, pulsar Revalidar identidad anterior, verificar rechazo; después comprobar nueva sesión. No se muestran tokens, UID ni PII. Sin producción ni gastos nuevos reportados.

### CHAT 6 — Paso 3.29.17 — Rechazo real de token revocado confirmado (30-12-2026)
Después de revocación administrativa validSince confirmada, captura del arnés en misma pestaña muestra Puente no validado HTTP 503, etapa LOOKUP_HTTP_400, acceso privado bloqueado y botones de revalidación/borrado activos. El token previamente aceptado se rechaza tras revocación explícita; falta confirmar que nueva sesión se acepta para descartar indisponibilidad general y completar prueba. Código responde 503 fail-closed ante error remoto, no atribuir mensaje exacto de Firebase no recuperado. Próximo: borrar token anterior e iniciar sesión nueva con contraseña recuperada de 3.29.12.6 (intento de cambio posterior no confirmado). Luego retirar arnés de cambio de contraseña y mantener candidato de identidad QA. Sin producción ni gastos reportados.

### CHAT 6 — Paso 3.29.18 — Nueva sesión tras revocación aceptada (30-12-2026)
Dos capturas del titular muestran identidad anterior borrada de memoria con botones deshabilitados y posterior sesión nueva con identidad QA verificada, membresía no validada, acceso privado bloqueado. Secuencia real diferencial completa: token previamente válido, revocación explícita confirmada por validSince, token anterior rechazado, nueva sesión aceptada con contraseña vigente. Se acredita verificación de identidad QA sin OAuth administrativo permanente (para lookup de usuario), cuenta deshabilitada y revocación explícita. No se acredita cambio de contraseña autoservicio (HTTP 400) ni membresía real. Próximo: borrar token de memoria y retirar arnés 1.5.0 restaurando candidato 1.3.0-autoconsulta ya probado, comprobar salud, sin modificar backend o repetir suites ajenas. Mantener UID y clave web QA fijos; iniciar 4.x integración receptor ficticio Apps Script/Sheet una vez confirmada retirada. Sin producción ni cargos nuevos reportados.


### CHAT 6 — Paso 3.29.19 — Retorno al candidato estable de identidad QA (30-12-2026)
Captura del titular de /health del Worker uuc-puente-qa confirma ok=true, estado operativo, autenticación verificacion_preparada, datosPrivados bloqueados y versión qa-identidad-1.3.0-autoconsulta. Retirada del arnés temporal 1.5 confirmada por versión reportada; no se repiten suites previas. La revocación real y nueva sesión aceptada ya constan en 3.29.16–18; cambio autoservicio no validado. Se abre fase 4: preparar fuente ficticia aislada y receptor Apps Script QA. Revisión del candidato chat2/qa/membership.gs y transport.mjs identifica restricción de UID sintético qa- que requiere adaptación segura antes de conectar Firebase real; no instalar aún. No se modifica producción ni se reportan nuevos gastos.


### CHAT 6 — Paso 4.01 — Creación de libro QA aislado (30-12-2026)
El titular confirma creación de una nueva hoja de cálculo vacía con nombre solicitado UUC_QA_MEMBRESIAS_FICTICIAS_CHAT2. Confirmación por mensaje, no inspección directa ni verificación de ID. No se solicitó compartir ID ni acceso, ni copiar base real. Próximo 4.02: crear cuatro pestañas y encabezados exactos del receptor QA existente, marcador ficticio y sin registros todavía; posteriormente adaptar validación de UID y desplegar receptor separado. Presupuesto US$0, no producción.


### CHAT 6 — Paso 4.02 — Esquema de fuente ficticia QA comprobado visualmente (30-12-2026)
Cuatro capturas del titular muestran libro UUC_QA_MEMBRESIAS_FICTICIAS_CHAT2 con las cuatro pestañas requeridas y cabeceras exactas del receptor existente: QA_META [TIPO] con SOLO_DATOS_FICTICIOS_V1; QA_UID_LINKS [UID,MIEMBRO_ID,ESTADO]; QA_MIEMBROS [ID,ESTADO,ROL,ADMINISTRADOR]; QA_PREMIUM [MIEMBRO_ID,ESTADO,HASTA_EPOCH,FUENTE]. Sin filas de miembros visibles. Aprobación visual de estructura, pendiente comprobación automática de datos y permisos por receptor. No registrar ID de hoja en GitHub. Próximo 4.03: crear proyecto Apps Script independiente para QA, sin desplegar ni cambiar acceso, después adaptar candidato y pruebas. Sin producción ni cargos nuevos reportados.


### CHAT 6 — Paso 4.03 — Proyecto Apps Script QA independiente creado (30-12-2026)
Titular confirma creación de proyecto nuevo UUC_QA_INTEGRACION_MEMBRESIAS, por mensaje; no se verifica ID ni implementación. Se propone conservar el receptor chat2/qa/membership.gs y su esquema UID sintético sin modificar: el futuro Worker, después de verificar identidad Firebase del proyecto QA y su allowlist, derivará un identificador qa- seguido de SHA-256 hexadecimal con separación de dominio por proyecto. Así no se transmite UID bruto a Apps Script ni se amplía el patrón del receptor; la vinculación con miembro ficticio sigue siendo explícita y se comprobará en pruebas focalizadas. Es una decisión de diseño pendiente de implementación y validación, no evidencia de conectividad. Próximo 4.04: instalar código existente en proyecto nuevo, guardar sin implementar; configuración deshabilitada primero. Sin producción ni gastos.


### CHAT 6 — Paso 4.04 — Receptor de membresía QA instalado en editor (30-12-2026)
Titular confirma copia y guardado de chat2/qa/membership.gs en proyecto nuevo QA UUC_QA_INTEGRACION_MEMBRESIAS, sin ejecución ni implementación reportadas. No se inspecciona editor directamente y no se considera validación de ejecución. Próximo 4.05 configurar propiedades UUC_QA_SPREADSHEET_ID (ID del libro ficticio, no registrar en repositorio), UUC_QA_ENABLED=false y UUC_QA_S2S_KID=qa-chat6-v1. Secreto HMAC se aprovisionará por separado, sin exponerlo. Mantener receptor deshabilitado. Sin producción ni gastos nuevos reportados.


### CHAT 6 — Paso 4.05 — Propiedades iniciales de receptor QA (30-12-2026)
Titular confirma guardado de UUC_QA_ENABLED=false, UUC_QA_S2S_KID=qa-chat6-v1 y UUC_QA_SPREADSHEET_ID del libro ficticio. Confirmación por mensaje, no inspección directa de valores. Próximo 4.06: aprovisionar misma clave HMAC aleatoria de 32 bytes codificada base64url sin padding (43 caracteres) en propiedades del Apps Script QA y secreto runtime Worker QA; generar localmente sin imprimir, no enviar valor al chat ni GitHub, limpiar portapapeles. Mantener receptor apagado y sin implementación Apps Script; sólo Worker QA puede guardar cambio de configuración. Sin producción ni cargos.


### CHAT 6 — Corte de auditoría de proceso (30-12-2026, antes de completar 4.06)
Evaluación de los nueve objetivos originales: 1 retirada temporal COMPLETADA en QA; 2 autenticación permanente COMPLETADA en alcance de identidad QA (no certificación productiva); 3 integración Apps Script EN CURSO, libro y esquema QA preparados, proyecto/código/configuración inicial confirmados por titular, receptor todavía sin implementación ni consulta real, paso 4.06 de aprovisionamiento HMAC indicado pero no confirmado; 4 consulta autorizada PENDIENTE; 5 roles Estándar/Premium/Administrador PENDIENTE real; 6 usuarios no autorizados y revocados PARCIAL, identidad deshabilitada/token revocado y nueva sesión verificados; faltan ausencia de vínculo, permisos no autorizados y revocación de membresía en flujo completo; 7 sincronización app/web PENDIENTE real; 8 bitácora EN CURSO y al día para actividades confirmadas; 9 traspaso CHAT 7 PENDIENTE. Recuento: 2/9 completados en alcance QA, 3/9 en curso/parciales, 4/9 pendientes; no utilizar recuento como porcentaje de esfuerzo o aprobación productiva. Cambio autoservicio de contraseña no validado (HTTP 400), no acredita revocación; se utilizó alternativa administrativa explícita validada. No se acredita membresía real, datos privados siguen bloqueados. No se fusionan ramas ni se modifica producción; sin gastos nuevos reportados. Retomar 4.06 únicamente tras decisión del titular y no repetir pruebas anteriores sin cambios.


### CHAT 6 — Trabajo autónomo paralelo al paso 4.06: candidato membresías QA y auditoría adversarial (30-12-2026)
Titular autoriza ciclo autónomo con árbitro y mínimo 90/100. Se implementa candidato nuevo monolítico qa-membresias-2.0.0 sobre identidad existente; rutas de consulta y matriz de recursos ficticios común/Premium/admin, flag default-off, allowlist exacta, pseudónimo SHA-256 separado por proyecto, HMAC firmado, nonce, ventana y redirección acotados, no-store, respuesta mínima, sin datos privados. Receptor GAS original sin cambios. Primera suite 49/49, árbitro independiente 92/100; correcciones de esquema exacto, expiración Premium/token al retornar, controles inmovilizados y 6 pruebas nuevas. Reejecución independiente 55/55, rúbrica 97/100 local, sin críticos detectados; no equivale a certificación remota ni avance porcentual de CHAT 6. Commits técnicos 2b98bba2e435a67abbfe4242c52200bc6c9fa095 (Worker), b3a40799de710bc31610ef3c7b0f562ab2d0bacb (tests), fbdbe60b4c1b50194fdbb41c605c3c9d2d59bb33 (UUC_CHAT6_AUDITORIA_MEMBRESIAS_QA.md bajo chat2/qa-real), relectura exacta de los tres. Node v24.24.0, RSA/HMAC reales efímeros y servicios remotos simulados. Pendientes: navegador real, cuotas, prueba remota, membresías/roles reales y sincronización. No se desplegó ni se fusionó rama, sin secretos reales ni gastos reportados. Paso 4.06 no confirmado: solicitar al titular solamente confirmar aprovisionamiento clave compartida, después proceder con configuración QA y despliegue controlado. Estado de objetivos 2/9 cerrados en alcance QA, 3/9 en curso/parciales, 4/9 pendientes, no se cierran roles hasta evidencia real.


### CHAT 6 — Paso 4.06 — Inspección parcial de aprovisionamiento HMAC (30-12-2026)
Captura recortada del titular muestra nombres UUC_QA_ENABLED, UUC_QA_S2S_KID y UUC_QA_SPREADSHEET_ID en Apps Script QA; UUC_QA_S2S_KEY no aparece. No se muestran valores. Confirmar existencia del secreto en Worker QA antes de aprovisionar ambos con la misma clave. No se afirma igualdad de claves ni cierre del paso. Mantener todo deshabilitado.


### CHAT 6 — Paso 4.06 — Confirmación visual de ausencia de secreto HMAC (30-12-2026)
Captura de nombres runtime del Worker QA muestra UUC_QA_ALLOWED_UID y UUC_QA_FIREBASE_API_KEY; UUC_QA_S2S_KEY no aparece. Junto a captura Apps Script anterior confirma ausencia visible en ambas configuraciones. Proceder generación única local y aprovisionamiento en los dos destinos, sin mostrar valor ni eliminar secretos existentes. Conexión sigue deshabilitada; igualdad se comprobará por HMAC real. No producción.


### CHAT 6 — Paso 4.06.1 — Generación local de clave (30-12-2026)
Titular confirma ejecución de instrucción PowerShell de generación criptográfica de 32 bytes y copia base64url al portapapeles sin impresión. No se conoce ni verifica el valor. Próximo guardar la misma clave en Cloudflare QA y Apps Script QA, sin copiar otros textos ni compartir capturas de valores, y limpiar portapapeles al finalizar. Aún sin prueba HMAC.


### CHAT 6 — Pasos 4.06.2–4.06.3 — Clave HMAC aprovisionada según titular (30-12-2026)
Titular confirma guardado de la misma clave generada localmente en secreto runtime UUC_QA_S2S_KEY del Worker uuc-puente-qa y propiedad homónima de Apps Script UUC_QA_INTEGRACION_MEMBRESIAS. No se reciben valores ni capturas sensibles; confirmación operativa de igualdad pendiente por intercambio HMAC. Instruir limpieza inmediata de portapapeles y configuración no secreta Worker QA: UUC_QA_MEMBERSHIP_ENABLED=false y UUC_QA_S2S_KID=qa-chat6-v1, conservar bindings existentes. No habilitar ni desplegar receptor aún. Sin producción ni cargos nuevos reportados.


### CHAT 6 — Paso 4.07 — Variables de control QA verificadas (30-12-2026)
Captura del titular en Worker uuc-puente-qa confirma cinco bindings: UID y API key QA cifrados, UUC_QA_S2S_KEY cifrado, UUC_QA_MEMBERSHIP_ENABLED=false y UUC_QA_S2S_KID=qa-chat6-v1; variables no confidenciales exactas visibles en bloque Wrangler. No se muestra secreto ni se modifica producción real. Próximo 4.08 desplegar candidato auditado qa-membresias-2.0.0 en Worker QA exclusivamente con flag false, confirmar /health y que datos privados y membresías permanecen bloqueados. Receptor Apps Script no implementado aún; URL no configurada. Sin gastos nuevos reportados.


### CHAT 6 — Paso 4.08 — Primera verificación de despliegue no aprobada (30-12-2026)
Captura /health del titular sigue mostrando qa-identidad-1.3.0-autoconsulta, estado operativo y datos privados bloqueados; no aparece qa-membresias-2.0.0 ni membresiasQA. No se acredita despliegue de candidato nuevo. Antes de cambiar código nuevamente comprobar URL /health con query única y recarga; si persiste, revisar Worker QA, versión activa y contenido guardado antes de implementar. Flags deben permanecer false. Sin producción ni cargos nuevos reportados.


### CHAT 6 — Paso 4.08 — Candidato nuevo activo con flag apagado (30-12-2026)
Captura titular de URL /health con query única confirma ok=true, estado operativo, verificacion_preparada, datosPrivados bloqueados, version qa-membresias-2.0.0 y membresiasQA deshabilitada. La primera respuesta anterior ya no aparece; no inferir causa exacta. Candidato QA reportado activo, integración real todavía no validada. Próximo 4.09 implementar exclusivamente Apps Script QA como aplicación web ejecutada por titular con acceso de transporte a cualquiera, UUC_QA_ENABLED=false, código receptor niega GET y POST sin configuración/firmas. Endpoint públicamente invocable con riesgo residual de cuota; ningún dato real ni finalidad productiva, no compartir URL ni credenciales en repo. No activar flags hasta configurar URL y validar bloqueo.


### CHAT 6 — Paso 4.09 — Pausa de autorización y rotación preventiva HMAC (30-12-2026)
Captura del titular muestra solicitud de autorización de la aplicación web UUC_QA_INTEGRACION_MEMBRESIAS; en el fondo aparece visible información del valor de la clave HMAC. No reproducir ni almacenar ningún valor. Tratar secreto como expuesto, cancelar autorización pendiente, mantener ambos flags false y rotar con una nueva generación local en Apps Script y Cloudflare QA antes de proseguir. No se acredita implementación del receptor ni consentimiento. La siguiente captura de consentimiento debe tomarse desde editor sin propiedades visibles o recortarse exclusivamente a diálogo. No producción.


### CHAT 6 — Paso 4.09.1 — Rotación preventiva de clave confirmada por titular (30-12-2026)
Titular confirma sustitución de UUC_QA_S2S_KEY en Apps Script QA y Cloudflare QA con nueva clave local. Igualdad y anulación efectiva de la anterior se comprobarán por comunicación posterior, no se inspeccionan valores. Se solicitó limpiar portapapeles. Reanudar autorización desde editor de Apps Script (no propiedades) y revisar pantalla de permisos antes de conceder. Mantener flags false y no tocar otros proyectos. Sin producción ni cargos nuevos reportados.


### CHAT 6 — Paso 4.09 — Segunda exposición visual; cambio de protocolo de captura (30-12-2026)
Titular vuelve a enviar captura de modal autorización desde página Configuración con valor HMAC visible detrás. No registrar ni reproducir valores. Receptor confirmado configurado false por captura y Worker flag false previamente comprobado. Para evitar bucle, continuar revisión de consentimiento por texto únicamente, sin autorizar aún hasta revisar alcance solicitado; completar rotación final de clave en ambos servicios después de cerrar pantallas de configuración y antes de habilitar integración. No considerar clave actual apta, ni receptor aprobado. Sin datos reales ni producción.


### CHAT 6 — Paso 4.09 — Titular informa salida de pantalla de permisos (30-12-2026)
No se documentó detalle de ámbitos OAuth ni confirmación inequívoca de URL /exec; no declarar consentimiento auditado ni despliegue aprobado. Solicitar recuperar URL de aplicación web QA desde Administrar implementaciones y comprobar GET directo devuelve QA_SOLO_POST y accesoPrivado:false, sin compartir URL. Mantener flags false; rotación final de secreto todavía pendiente. No producción.


### CHAT 6 — Paso 4.09.2 — Receptor Apps Script QA implementado, GET denegado (30-12-2026)
Titular reporta respuesta exacta {ok:false,error:QA_SOLO_POST,accesoPrivado:false} al abrir URL /exec del receptor aislado. Se acredita ejecución GET y bloqueo según código; no se acredita POST, autenticación HMAC, acceso anónimo desde Cloudflare ni permisos OAuth revisados. Próximo 4.10 registrar URL /exec de receptor QA en Worker como binding secreto UUC_QA_APPS_SCRIPT_URL (URL no es credencial, ocultarla por prudencia), conservar UUC_QA_MEMBERSHIP_ENABLED=false y UUC_QA_ENABLED=false. Rotación final de HMAC pendiente obligatoria antes de activar. Sin producción ni gastos nuevos reportados.


### CHAT 6 — Paso 4.10 — URL del receptor configurada según titular (30-12-2026)
Titular confirma registro de UUC_QA_APPS_SCRIPT_URL en Worker QA (URL original /exec de proyecto ficticio). No se recibió ni verificó valor. Flags se mantienen false según instrucciones; no declarar conexión remota validada. Próximo 4.11 rotación definitiva HMAC debido a segunda exposición visual, nueva clave en ambos destinos, limpieza portapapeles; ninguna captura de propiedades ni valores. Solo después habilitar y verificar intercambio con cuenta ficticia. Sin producción ni gastos nuevos reportados.


### CHAT 6 — Paso 4.11 — Rotación definitiva reportada (30-12-2026)
Titular confirma cambio de clave HMAC en ambos destinos QA y limpieza solicitada de portapapeles, sin nueva exposición visual. No se recibieron valores, cumplimiento reportado no verificado criptográficamente. Próximo habilitar únicamente el receptor Apps Script QA primero (UUC_QA_ENABLED=true), dejando Worker con UUC_QA_MEMBERSHIP_ENABLED=false, comprobar POST anónimo sin firma denegado, antes de habilitar Worker y consultar por identidad válida. No autorizar datos reales ni cambiar producción. Sin gastos nuevos reportados.


### CHAT 6 — Paso 4.12 — Receptor habilitado según titular (30-12-2026)
Titular confirma UUC_QA_ENABLED=true en proyecto QA. Worker debe permanecer UUC_QA_MEMBERSHIP_ENABLED=false. Próximo 4.13 comprobar POST directo anónimo sin firma con cuerpo vacío JSON {} desde PowerShell/curl, sin credenciales ni cookies; esperar QA_DENEGADO y accesoPrivado:false. No se acredita todavía conexión HMAC legítima. Sin producción.


### CHAT 6 — Paso 4.13 — POST anónimo sin firma denegado (30-12-2026)
Titular reporta respuesta exacta {ok:false,error:QA_DENEGADO,accesoPrivado:false} al ejecutar curl directo POST JSON {} a /exec de Apps Script QA, sin OAuth/credenciales. Evidencia real de denegación de solicitud no autenticada; no prueba por sí sola habilitación correcta, firma válida, igualdad HMAC ni acceso Sheet. Próximo 4.14 habilitar UUC_QA_MEMBERSHIP_ENABLED=true en Worker QA, utilizar UI /qa/membership con la cuenta ficticia existente y clave web QA; esperar SIN_VINCULO (tablas vacías) y acceso privado bloqueado, primera consulta positiva firmada. Si falla, no exponer datos ni probar producción. Sin cargos nuevos reportados.


### CHAT 6 — Paso 4.14 — Primera consulta de membresías no aprobada (30-12-2026)
Titular reporta activación de UUC_QA_MEMBERSHIP_ENABLED=true y mensaje UI 'Consulta QA no autorizada o no disponible (HTTP 400). Acceso privado bloqueado.' No se acredita Firebase→GAS→Sheet ni HMAC positivo. En código v2.0.0 único HTTP 400 de la ruta corresponde a URL con query o body no nulo; hipótesis de interoperabilidad con representación stream vacío de un POST sin payload, no causa remota acreditada. Se prepara modificación focalizada v2.0.1 para aceptar solo stream vacío comprobado y rechazar bytes, query, longitud inconsistente y stream estancado; incluir código de error seguro en interfaz. Revalidar candidato local antes de pedir despliegue exclusivamente QA. Acceso privado continúa bloqueado, sin producción ni gastos nuevos reportados.


### CHAT 6 — Paso 4.14.1 — Corrección focalizada y reauditoría antes de reintento
Primera prueba real devuelve HTTP 400; condición previa request.body!==null posiblemente interpreta stream vacío como contenido. No se confirma causa remota todavía. v2.0.1 acepta null o stream comprobado de cero bytes, rechaza Content-Length distinto de 0, query, bytes, stream estancado (1,5 s/8 chunks) e incluye código de error de lista cerrada en UI. 60/60 pruebas locales, 5 nuevas; reauditoría independiente 97/100, sin críticos. Riesgo residual de DoS acotado: lectura previa a JWT puede ocupar hasta 1,5 s; no certifica producción. Worker commit 7d8f98bff82d5d21799be6fd972155a7239606cc SHA-256 9c2a2be5c751068921cbbfd8189ea02d99bfefd89072862ff3269100177e00a1; pruebas commit 53451b9f9dc5246c6916e759b06f01a516cf093a SHA-256 3832a362fae87c19554822736b38c28a7862b107d0234f1c5fe989fa83871482. Relectura exacta GitHub. Despliegue pendiente solo QA, verificar /health y repetir consulta que falló, no otras suites remotas. No exponer secretos.


### CHAT 6 — Paso 4.14.1 — Despliegue candidato corregido confirmado (30-12-2026)
Tras primera respuesta /health aún 2.0.0, titular reporta nueva respuesta /health con query de comprobación: ok=true, operativo, autenticación verificacion_preparada, datosPrivados bloqueados, version qa-membresias-2.0.1, membresiasQA configurada. Se acredita versión reportada y flag activo, no comunicación HMAC ni causa confirmada del HTTP 400. Próximo repetir únicamente consulta de membresía que falló, con recarga de UI y cuenta ficticia existente, esperar SIN_VINCULO. No modificar credenciales ni producción.


### CHAT 6 — Paso 4.14.2 — Primera consulta real HMAC y fuente QA aprobada (30-12-2026)
Titular reporta resultado UI exacto: Identidad QA verificada. Membresía: SIN_VINCULO. Rol: NINGUNO. Permiso ficticio: NO. Acceso privado bloqueado. En candidato qa-membresias-2.0.1 activo este resultado requiere JWT/allowlist/lookup Firebase válidos, respuesta Apps Script con HMAC verificado, nonce/vigencia/contrato correctos y resolución de Sheet con nombre/marcador/esquema QA. Se acredita comunicación real de identidad y consulta autorizada del propio estado sin vínculo, rechazo de permiso para usuario sin membresía. No prueba rol activo ni datos productivos. La corrección de cuerpo vacío permitió el reintento; no se capturó causa exacta del primer 400. Operación 3 completada en alcance QA, 4 y 6 parciales hasta casos roles/vínculo y revocación remotos; 5/7/9 pendientes. Próximo 4.15 vincular cuenta ficticia estándar al registro QA-STD mediante pseudónimo SHA-256 con dominio/proyecto, sin divulgar UID real. No producción ni gastos nuevos reportados.


### CHAT 6 — Paso 4.15 — Alta y vínculo ficticio Estándar verificados por navegador (30-12-2026)
Con acceso autorizado a Google en navegador, se verificó la hoja privada UUC_QA_MEMBRESIAS_FICTICIAS_CHAT2 y se insertó únicamente el registro QA-STD/APROBADO/MIEMBRO/NO en QA_MIEMBROS (A2:D2), guardado en Drive. Se consultó la cuenta ficticia exacta qa-estandar@example.com en Firebase proyecto uuc-registro-pruebas (Spark), derivando localmente su pseudónimo SHA-256 con dominio UUC_QA_UID_V1 y proyecto. Se insertó el vínculo pseudónimo/QA-STD/ACTIVO en QA_UID_LINKS (A2:C2), se verificó contenido exacto y guardado en Drive. No se registran UID, pseudónimo, contraseña, clave API ni HMAC; no se modificaron otras cuentas ni producción. Próximo: consulta autenticada real con la cuenta QA para confirmar rol Estándar y permisos de recursos ficticios. Resultado de autorización aún no probado tras alta; no declarar paso 4 completo. Sin gastos nuevos.


### CHAT 6 — Paso 4.16 — Inicio de sesión QA rechazado (30-12-2026)
Tras el alta y vínculo guardados, titular reporta rechazo; se comprueba en navegador del diagnóstico QA, con cuenta ficticia Estándar seleccionada y acción Consultar membresía, mensaje exacto 'Firebase no autorizó el inicio de sesión.' No se obtiene diagnóstico específico de Firebase ni se acredita nueva consulta de membresía. No atribuir a HMAC, vínculo o contraseña sin evidencia. No cambiar credenciales ni registros; comprobar clave web del proyecto uuc-registro-pruebas y contraseña QA vigente mediante entrada segura del titular. Paso 4.16 pendiente; acceso productivo sigue fuera de alcance.


### CHAT 6 — Paso 4.16 — Consulta autenticada Estándar aprobada (30-12-2026)
Titular reportó que el teclado del navegador alteraba mayúsculas/minúsculas; tras pegar los datos directamente (sin compartir valores), se observó en el navegador QA, cuenta qa-estandar@example.com y acción Consultar membresía, resultado exacto: 'Identidad QA verificada. Membresía: APROBADO. Rol: ESTANDAR. Permiso ficticio: SÍ. Acceso privado bloqueado.' Se confirma ciclo completo Firebase→Cloudflare→Apps Script→Sheet y resolución positiva de vínculo y miembro estándar. La causa del rechazo anterior se reporta por titular, no se instrumentó por separado. No se acreditan aún recursos común/Premium/admin ni otros roles. Siguiente: matriz de autorización real sobre recursos ficticios, empezando por Estándar; comprobar permitido común y denegados Premium/admin. Mantener aislamiento y no exponer credenciales.


### CHAT 6 — Paso 4.17 — Preparación de matriz agrupada, pendiente de arbitraje y despliegue (30-12-2026)
Titular solicita mayor autonomía tras la consulta Estándar verificada. Candidato 2.0.1 elimina clave web, contraseña e ID token al terminar cada acción: no es posible reutilizar ese login. Se prepara variante aislada qa-membresias-2.0.2-matriz en chat2/qa-real/worker-membership-matrix.mjs; agrega opción de matriz completa con una autenticación y cuatro POST secuenciales fijos (membresía, común, Premium, administrador), token efímero solo durante la operación, credenciales borradas, controles inmovilizados, y resultados inconclusos diferenciados de denegación. Backend idéntico salvo versión /health; sin alterar permisos, allowlist, HMAC ni Apps Script. 66/66 pruebas locales (60 regresiones + 6 DOM/VM nuevas), Node --check correcto. Worker commit 9837ef2ec42e8288d11de27efcf76c43dfd7f93b SHA-256 b78141cf5ef5e7c225d922e6c1fb0165b2e39d7e89012b742eb3765dff40116e, pruebas commit d777a1a47fc585eedb720ffc8478fe371d12b62b SHA-256 7054d026a89375cae137e76342cb123caceb89732a594ba89341dd5d776fef31; cotejo exacto GitHub. Árbitro solicitado pero indisponible por límite de uso; NO se acredita 90/100 para este nuevo candidato, no desplegar hasta arbitraje satisfactorio. La versión remota 2.0.1 se mantiene sin modificación; permisos de recursos Estándar y otros roles pendientes de pruebas remotas. Sin credenciales, producción ni gastos nuevos.


### CHAT 6 — Paso 4.17.1 — Matriz QA aprobada por árbitro (30-12-2026)
Se retomó árbitro independiente; 97/100 sobre borrador 66/66, sin críticos. Detectó semántica de privacidad ante resultados inconclusos, falta de plazo UI y naturaleza de cuatro consultas secuenciales no atómicas. Se corrigió: INCONCLUSO no acredita privacidad; AbortSignal.timeout(15000) exclusivamente para login y cada petición de matriz; mensaje explícito no atómico; 1 prueba adicional y verificación de las cinco señales VM. Reauditoría independiente 98/100, 67/67 pruebas, sin críticos, backend idéntico a 2.0.1 salvo /health. Navegadores sin AbortSignal.timeout fallan cerrado; VM verifica cableado, no duración remota real. Apto exclusivamente para desplegar candidato QA aislado manteniendo bindings y flags; no certificado remoto ni producción. Worker commit e8486bc70a9277a1e8b772fa034afc8a8c5ce129 SHA-256 c8765d0f5c15be1a45866438eee7ba08fdbb0a6179ddff9e48b933ad5f0a8794, pruebas commit dd84ff4cb59b55fd20ef6471b79d30d14520cc14 SHA-256 d4d795c9ebaa9ef1f1a67e09f0274ea55ba38e3fdbe1ef269dd14439c65faba4; cotejo exacto GitHub. Navegador remoto abre editor Cloudflare uuc-puente-qa pero redirige a pantalla de inicio de sesión; no se modificó el despliegue. Se requiere iniciar sesión en cuenta Cloudflare del titular, no compartir credenciales. Versión remota 2.0.1 permanece; matriz remota pendiente. No gastos ni cambios productivos.


### CHAT 6 — Paso 4.17.2 — Despliegue QA de matriz auditada confirmado (30-12-2026)
Tras acceso autorizado del titular, en editor Cloudflare del Worker exclusivo uuc-puente-qa se cotejó código anterior v2.0.1 (SHA-256 9c2a2be5c751068921cbbfd8189ea02d99bfefd89072862ff3269100177e00a1 incluyendo salto final). Se reconstruyó candidato ya auditado y verificó copia exacta pegada SHA-256 c8765d0f5c15be1a45866438eee7ba08fdbb0a6179ddff9e48b933ad5f0a8794; implementación activa cambió de ef2f8844 a 611cdccb. Editor muestra un diagnóstico de error preexistente tanto antes como después; no impidió implementación, detalle no evaluado. /health observado directamente: ok:true, estado:operativo, autenticacion:verificacion_preparada, datosPrivados:bloqueados, version:qa-membresias-2.0.2-matriz, membresiasQA:configurada. Vista inicial /qa/membership retenía menú anterior; URL con query de comprobación nueva muestra opción Matriz completa (un inicio de sesión), seleccionada para qa-estandar@example.com. Pendiente titular autenticar una vez en UI; no declarar resultado de matriz hasta observarlo. No cambios de variables, bindings, datos reales, producción o pagos; no gastos nuevos.


### CHAT 6 — Paso 4.17.3 — Matriz remota inconclusa y corrección de diagnóstico (30-12-2026)
Titular reporta y se observa directamente en navegador formulario Estándar, acción Matriz completa: 'No se pudo completar la consulta QA. Acceso privado bloqueado.' No hay resultados individuales; no se acredita permiso de recurso ni causa exacta. El formulario 2.0.2 usa la misma URL /qa/membership.js de 2.0.1, pese a haber observado menú antiguo hasta nueva URL de HTML. Hipótesis: mezcla HTML nuevo y script anterior; otras causas posibles son red, tiempo agotado o respuesta de autenticación inválida. Consulta directa JS no disponible en navegador por ERR_BLOCKED_BY_CLIENT; no se prueba caché como causa. Candidato 2.0.3 preparado localmente con rutas HTML/JS únicas y modo diagnóstico 2.0.3 visible, alias anteriores, códigos de etapa y plazo explícito sin imprimir errores o secretos; lógica de autorización y configuración sin cambios. 72/72 pruebas locales, incluye cinco adicionales y conservación de regresiones. Pendiente arbitraje y despliegue exclusivo QA; no modificar credenciales ni permisos de los sistemas.


### CHAT 6 — Paso 4.17.4 — Corrección 2.0.3 aprobada antes de despliegue (30-12-2026)
Árbitro independiente: 98/100, 72/72 pruebas reproducidas, cero críticos. Backend de autorización intacto, aliases GET específicos, CSP/no-store y etapas cerradas sin revelar excepciones; incompatibilidad de plazo falla cerrado antes de credenciales. Diagnóstico de rutas internas conserva INCONCLUSO; causa original no acreditada. Worker commit 84cf95a0cd5c4602ae648174def696821014dd96 SHA-256 6df4b35479a7f7a7e4b33f670026d0d7888c3b931f73bb1de2557a753ece74bf; pruebas commit 31c3e58ec16a91baa17d3fac71ac93290b7d2f98 SHA-256 d33fe5f4c4963513d464ba37ab6e8ad971b3c5143ea98fe822ffa1d96cbfc733. Cotejo exacto de ambos archivos en GitHub. Autorizado solo candidato QA, pendiente evidencia remota; no producción.


### CHAT 6 — Paso 4.17.5 — Despliegue de 2.0.3 confirmado (30-12-2026)
Worker uuc-puente-qa: código activo 2.0.2 cotejado SHA-256 c8765d0f5c15be1a45866438eee7ba08fdbb0a6179ddff9e48b933ad5f0a8794, candidato pegado cotejo exacto SHA-256 6df4b35479a7f7a7e4b33f670026d0d7888c3b931f73bb1de2557a753ece74bf. Activación de versión Cloudflare 611cdccb → f083ac84. /health observado: operativo, autenticacion:verificacion_preparada, datosPrivados:bloqueados, version:qa-membresias-2.0.3-matriz, membresiasQA:configurada. Ruta /qa/membership-v203 muestra 2.0.3-matriz, carga script /qa/membership-v203.js y botón habilitado; seleccionada cuenta Estándar y Matriz completa. Un diagnóstico preexistente de editor sigue sin detalle confirmado; despliegue correcto. La matriz remota sigue pendiente de autenticación de prueba; no concluir que caché causó el fallo. Sin cambios de flags, credenciales, datos reales o producción.


### CHAT 6 — Paso 4.17.5 — Reanudación y evidencia pendiente (30-12-2026)
Al retomar, la página 2.0.3 se abrió sin mensaje de resultado y con selector inicial; no se puede determinar si la prueba anterior se ejecutó o se perdió por reinicio del navegador. Se seleccionó nuevamente Matriz completa para qa-estandar@example.com. Se intentó consultar metadatos de la hoja QA mediante conector de Drive para adelantar verificación de casos; respondió 403 PERMISSION_DENIED. No se alteraron datos ni permisos, no se solicitó ampliar compartición. Requerida prueba autenticada del titular o reporte literal del resultado ya obtenido. No repetir pruebas locales ni declarar aprobación operativa sin evidencia.

### CHAT 6 — Paso 4.17.6 — Incidencia en consulta de membresía (30-12-2026)
El titular reporta HTTP 503 con MEMBRESIA_QA_NO_DISPONIBLE y acceso privado bloqueado. En 2.0.3 este código aparece después de verificar la identidad, la lista autorizada y el estado de la cuenta. El texto corresponde a una consulta individual en esa interfaz. No acredita los cuatro resultados de la matriz. La etapa exacta de la consulta firmada todavía es desconocida. No cambiar credenciales, permisos o datos a partir de este síntoma.

### CHAT 6 — Paso 4.17.6 — Verificación en navegador y alcance (30-12-2026)
Se observó la pantalla 2.0.3 con Estándar y «Consultar membresía» seleccionados, estado HTTP 503 y acceso privado bloqueado. La versión activa f083ac84 del Worker QA coincide en SHA-256 con el código revisado. El aviso del editor en la línea 138 pide ignoreBOM en TextDecoder. No identifica la causa de la indisponibilidad. La ruta de Apps Script comparte 6 s entre envío, redirección y lectura y agrupa múltiples fallos en un único 503. El árbitro recomienda separar esas etapas con códigos fijos, conservar la validación y no guardar datos. Se elige la rama de integración de CHAT 2 para la siguiente pareja Worker/pruebas porque allí está la dependencia ../qa/membership.gs. El archivo local y esa dependencia coinciden salvo un salto de línea final. Se conserva aquí la bitácora maestra.

### CHAT 6 — Paso 4.17.7 — Candidato 2.0.4 y pruebas locales (30-12-2026)
Se preparó un candidato aislado a partir del código 2.0.3 cotejado. Se distinguen fases mediante etiquetas cerradas para las cuentas de QA ya verificadas, con un plazo de 12 s compartido por la operación con Apps Script y lectura acotada a 4096 bytes. Se explicitó ignoreBOM=false. El formulario abre en matriz completa, con un solo inicio de sesión, cuatro operaciones sucesivas y plazo individual de 35 s. El navegador nunca interpreta un 503 como denegación de rol. Si recibe la forma exacta de QA_DENEGADO, la etiqueta GAS_DENEGADO describe una respuesta sin firma y no acredita una causa interna. La página sigue sin guardar tokens. Se ejecutaron 107/107 pruebas locales con éxito en Node 24, 72 adaptadas y 35 adicionales. Casos nuevos de tiempo agotado, cancelación de lectura, HTTP, firma, concurrencia y resultados parciales. Pendientes arbitraje independiente, cotejo y ejecución remota.

### CHAT 6 — Paso 4.17.8 — Reauditoría y versiones reproducibles (30-12-2026)
El árbitro dio 97/100 al borrador y observó que un mensaje de fallo individual podía acreditar indebidamente el bloqueo. Se ajustaron el modo individual y las excepciones técnicas para mostrar «respuesta no verificable» cuando falta evidencia. Se agregaron dos casos de regresión. Resultado local final 109/109, incluidas pruebas con la copia exacta de membership.gs de la rama de integración (blob f8620dc474e82debdb9faf9e207645901168c15b). El árbitro reprodujo 109/109 y puntuó 98/100 sin hallazgos críticos. Nota del diagnóstico local, sin acreditar el servicio remoto.
Rama chat2-integracion-aislada-20261223. [Worker 2.0.4](https://github.com/sulbaranr41/uuc-prueba-pwa/blob/c2b75f0f944c9196414019c41c5a75cebed06dba/chat2/qa-real/worker-membership-matrix-v204.mjs), SHA-256 3d77cac0ae7ba11f14973e47ea9a33a6c66b8b74457064182d40a4b39d63c0d7. [Pruebas](https://github.com/sulbaranr41/uuc-prueba-pwa/blob/d1974fc00d8aa57b573322722e49dc8e5f496f2a/chat2/qa-real/worker-membership-matrix-v204.test.mjs), SHA-256 7adfa7672d993d926294fbaff4e5ab7906fbc4ab3e506d75053924d30dddf1ca. Ambos contenidos releídos e idénticos. Apto únicamente para desplegar el diagnóstico en uuc-puente-qa sin alterar variables, credenciales ni permisos. La versión activa comprobada antes del despliegue sigue siendo 2.0.3. Sin cambios a producción.

### CHAT 6 — Paso 4.17.9 — Diagnóstico activo en el Worker QA (30-12-2026)
Se verificó la huella del original 2.0.3 y se cotejó byte por byte el contenido pegado en el editor con el candidato 2.0.4 aprobado, SHA-256 3d77cac0ae7ba11f14973e47ea9a33a6c66b8b74457064182d40a4b39d63c0d7. El editor pasó de un problema a «No Problems». En uuc-puente-qa cambió la versión activa de f083ac84 a f7675b0e. En la primera lectura /health todavía indicaba 2.0.3 y la nueva ruta devolvió 403. Al recargar, /health informó qa-membresias-2.0.4-matriz, operativo, membresías QA configuradas, datos privados bloqueados. La pantalla /qa/membership-v204 abrió correctamente con cuenta Estándar, matriz completa seleccionada y botón habilitado. Sin modificaciones a Apps Script, hojas, variables, credenciales, permisos, aplicación productiva ni pagos. El estado del servicio no comprueba la consulta firmada. Pendiente una matriz autenticada Estándar para observar el resultado o la fase de error. No atribuir el 503 anterior a una causa concreta y no cerrar el paso 4.17 hasta observar las cuatro respuestas.

### CHAT 6 — Paso 4.17.10 — Matriz remota Estándar verificada (30-12-2026)
En el diagnóstico QA 2.0.4, tras una autenticación de prueba del titular, se observó la opción Matriz completa para la cuenta ficticia Estándar y el resultado «MEMBRESIA: APROBADO / ESTANDAR / SÍ | COMUN: SÍ | PREMIUM: NO | ADMINISTRADOR: NO | Acceso privado bloqueado». 4 de 4 comprobaciones coinciden con lo esperado. Cuatro consultas independientes, sin 503 en esta ejecución. Se cierra 4.17 para Estándar. La causa del 503 anterior sigue sin determinarse. Falta comprobar los otros perfiles y las denegaciones correspondientes en el entorno remoto. No se cambiaron cuentas, permisos o producción.

### CHAT 6 — Paso 4.18 — Preparación de la prueba Premium (30-12-2026)
Se actualizó y verificó el informe final con la evidencia Estándar (commit 83e4c22545cafca0cbada67e4e819b3df44f83b0). El siguiente caso exige verificar en la fuente QA una membresía ficticia Premium aprobada y vigente, con acceso común y Premium y sin acceso de administrador. El conector de Drive devuelve 403 PERMISSION_DENIED para el libro privado de pruebas y su búsqueda por nombre no lo muestra. Esto afecta al acceso del operador a la hoja, distinto de la consulta firmada Estándar que sí se completó. Se revisará la sesión del navegador. Sin ampliar permisos, editar la hoja, cambiar credenciales ni modificar producción.

### CHAT 6 — Paso 4.18.1 — Lectura del libro privado QA (30-12-2026)
Con la sesión Google autorizada se comprobó el libro de membresías ficticias desde el navegador. El indicador de privacidad se conserva. QA_META contiene SOLO_DATOS_FICTICIOS_V1. En A1:C10 de QA_UID_LINKS hay un vínculo seudonimizado activo con QA-STD. En A1:D10 de QA_MIEMBROS consta QA-STD APROBADO MIEMBRO NO. En A1:D10 de QA_PREMIUM solo están los encabezados. La fuente examinada es coherente con el resultado Estándar. Se requiere comprobar la disponibilidad de perfiles de prueba antes de ensayar Premium. Sin escrituras en la hoja ni cambios de permisos.

### CHAT 6 — Paso 4.18.2 — Comprobación de identidades y diseño de prueba (30-12-2026)
En la lista completa de Firebase Authentication de UUC Registro Pruebas, solo la cuenta ficticia Estándar coincide con los perfiles de la matriz. Se excluye cualquier otra identidad. No se crearon usuarios ni se cambió su configuración. El árbitro considera válida una secuencia con un único ID token para probar cambios reversibles de membresías ficticias y pérdida de permisos con la sesión abierta. El diagnóstico 2.0.4 borra el token al concluir cada lote, por lo que se prepara una pantalla opcional y separada de reconsulta. La prueba remota de identidades independientes y fuera de la lista sigue pendiente. Las decisiones de autorización y el acceso privado se mantienen en el servidor.

### CHAT 6 — Paso 4.18.3 — Pantalla opcional de secuencia en desarrollo (30-12-2026)
Candidato 2.0.5 en espacio local. Añade tres recursos GET de interfaz y la identificación de versión. Se mantienen intactos los controladores de identidad, consulta de membresías, recursos, autorización y el formulario 2.0.4. La pantalla permite una matriz sin credenciales y rondas manuales con el mismo ID token, limitado a la memoria de la pestaña por hasta diez minutos. Primera regresión local 109/109 con servicios simulados. Pruebas específicas y arbitraje pendientes. Sin despliegue ni cambios en las fuentes.

### CHAT 6 — Paso 4.18.4 — Arbitraje y control de versión de la secuencia (30-12-2026)
Se corrigieron los casos de matriz contradictoria, vencimiento Premium al cierre y limpieza tras consulta anónima. 147/147 pruebas locales aprobadas en Node 24, incluidas 38 específicas, también frente a la copia exacta de membership.gs de la rama de integración. Se observaron 36 decisiones nuevas en nueve rondas simuladas con una sola identidad. El árbitro reprodujo 147/147, sin hallazgos críticos. Calificación local 98/100, con 8/10 en evidencia operativa y documentación. La puntuación no mide el avance de CHAT 6.
Rama chat2-integracion-aislada-20261223. [Worker 2.0.5](https://github.com/sulbaranr41/uuc-prueba-pwa/blob/e0da68876a5c964053d989ab7b08115e804595cc/chat2/qa-real/worker-membership-matrix-v205.mjs), SHA-256 a9f24248c490a2e4668f12d2300d364a2c8c87361023ff3cd0188344c7168ef7. [Pruebas](https://github.com/sulbaranr41/uuc-prueba-pwa/blob/763df4fa1e1a0420c36ca17bc272cc60e91c4432/chat2/qa-real/worker-membership-matrix-v205.test.mjs), SHA-256 4fb0d5a11e2e3c303bc3bc3d5eec9bce031ee67a6f650ba1bcd746f09159ced7. Contenidos recuperados de ambos commits y cotejados. Apto solo para el Worker aislado de pruebas. Pendientes despliegue y resultados remotos.

### CHAT 6 — Paso 4.18.5 — Versión 2.0.5 y matriz sin sesión en QA (30-12-2026)
Se cotejó en el editor el original 2.0.4 con la huella registrada y la copia del candidato con la huella auditada. uuc-puente-qa pasó de f7675b0e a fd7bd9d2, sin problemas indicados por el editor. /health confirmó qa-membresias-2.0.5-secuencia operativo, membresías configuradas y datos privados bloqueados. En /qa/secuencia-v205, la prueba sin sesión devolvió 401 por identidad ausente en las cuatro consultas de membresía, común, Premium y administrador. Resultado esperado 4/4 comprobado en navegador. La interfaz exige TOKEN_REQUERIDO y accesoPrivado falso en cada respuesta para dar ese resultado. Este ensayo no cubre una identidad autenticada fuera de la lista ni la revocación de un vínculo existente. Sin cambios a secretos, cuentas, variables, aplicación productiva, pagos o membresías.

### CHAT 6 — Paso 4.18.6 — Punto de reanudación en una sola sesión (30-12-2026)
Se verificó la limpieza de los resultados anónimos y se identificó la aplicación web del proyecto QA. El navegador remoto se desconectó mientras se esperaba la autorización de acceso a la cuenta de ensayo. No se recibió confirmación de envío ni un resultado autenticado en 2.0.5. No se atribuye un fallo a Firebase. No se modificaron las filas, roles, usuarios ni controles de acceso. Se actualizó y cotejó el [informe de implementación](https://github.com/sulbaranr41/uuc-prueba-pwa/commit/9cd8d9331c1bae6ec8c82d514b17344897d60d82) con la secuencia esperada y el orden de restauración. Al recuperar el navegador, comprobar si hay sesión de prueba vigente antes de pedir otro inicio. Retomar la matriz de transiciones en 4.18 sin repetir la implementación, la verificación de 2.0.4 o las pruebas previas de identidad.


### CHAT 6.1 — Paso 4.18.6-R — Recuperación verificada y nueva autenticación pendiente (31-12-2026)

- Se recuperaron los registros y el código sin reconstruir arquitectura. HEAD técnico `763df4fa1e1a0420c36ca17bc272cc60e91c4432`; HEAD UI/documental de entrada `057a1bc964e77e5a3c1f8668df68e14ed9ae7571`; main `c80e8ddc1deedb62c6237337c328b241fbf243ff`. Lecturas repetidas de refs coinciden y no se listan PR abiertos. La consulta de ejecuciones en curso informó total=1 sin detalle de runs; no es posible garantizar exclusividad global ni identificar esa ejecución. El workflow de seguridad sólo se activa con rutas de código de main o manualmente; esta anotación es documental en rama aislada.
- Árbitro independiente recuperó Worker 2.0.5, test y membership.gs exactos de la rama técnica; SHA-256 Worker `a9f24248c490a2e4668f12d2300d364a2c8c87361023ff3cd0188344c7168ef7`, tests `4fb0d5a11e2e3c303bc3bc3d5eec9bce031ee67a6f650ba1bcd746f09159ced7`, GAS blob `f8620dc474e82debdb9faf9e207645901168c15b`. Node 24.24.0: syntax check correcto, **147/147**, 0 fallos y 0 omitidos. Auditoría independiente nueva **98/100 local**, 0 críticos detectados: riesgos residuales, cuatro lecturas no transaccionales y límite de 10 minutos del cliente no equivale a revocación Firebase. No certificación operativa.
- Navegador recuperado: /health recargado mostró `qa-membresias-2.0.5-secuencia`, operativo, autenticación preparada, membresías QA configuradas y datos privados bloqueados. Se conserva evidencia heredada de 2.0.4 Estándar 4/4 y 2.0.5 sin sesión 4/4; no repetirlas por rutina.
- Libro privado QA verificado por lectura A1:A2 de QA_META y A1:D10/A1:C10 de las pestañas correspondientes: marcador SOLO_DATOS_FICTICIOS_V1 presente; único miembro en rango QA-STD/APROBADO/MIEMBRO/NO, único vínculo pseudonimizado activo con QA-STD, QA_PREMIUM solo encabezados. Guardado en Drive y sin colaboradores concurrentes visibles; esto no garantiza exclusividad total. No se divulgó pseudónimo ni se modificó ninguna fila.
- La pantalla /qa/secuencia-v205 de la cuenta ficticia muestra «Tiempo agotado. Se borró la sesión de prueba.» No hay resultados autenticados 2.0.5; se requiere nueva autenticación legítima en Firebase QA `uuc-registro-pruebas`, no en producción.
- Punto exacto: restablecer una sesión con la cuenta ficticia en la pantalla de secuencia. Confirmar primera matriz Estándar 100 y fuente inicial antes de cualquier cambio. Continuar Premium vigente 110, vencido 100, administrador 111, vínculo revocado 000 y restauración 100; cada ronda debe ser coherente, sin consultas durante escrituras. Ante fallo, restaurar MIEMBRO/NO y retirar Premium temporal antes de reactivar vínculo; cerrar y borrar. Identidad independiente no autorizada y sincronización app/web siguen pendientes. Sin modificaciones de código, despliegues, cuentas reales, pagos o producción. No emitir traspaso de cierre hasta evidencia suficiente.


### CHAT 6.1 — Paso 4.18.7 — Secuencia autenticada de seis estados y restauración exitosa (31-12-2026)

En `uuc-puente-qa` 2.0.5-secuencia, el titular inició sesión con la única cuenta ficticia Estándar. Se observaron seis rondas consecutivas, cada una con cuatro respuestas verificadas, utilizando la misma sesión efímera sin reautenticar. Antes de modificar cada fila se comprobó hoja privada QA, identidad de la fila, valores previos y guardado en Drive. No se alteró la identidad, allowlist, cuentas reales, Apps Script, Worker ni producción. Se modificaron temporalmente únicamente C2:D2 de QA_MIEMBROS de QA-STD, A2:D2 de QA_PREMIUM creada para el ensayo y C2 de QA_UID_LINKS.
| Ronda | Estado/membresía verificada | Común | Premium | Admin | Resultado |
|---|---|---|---|---|---|
| 1 | APROBADO / ESTANDAR / SÍ | SÍ | NO | NO | 4/4 |
| 2 | APROBADO / PREMIUM / SÍ | SÍ | SÍ | NO | 4/4 |
| 3 | APROBADO / ESTANDAR / SÍ (Premium vencido) | SÍ | NO | NO | 4/4 |
| 4 | APROBADO / ADMINISTRADOR / SÍ | SÍ | SÍ | SÍ | 4/4 |
| 5 | REVOCADO / NINGUNO / NO | NO | NO | NO | 4/4 |
| 6 | APROBADO / ESTANDAR / SÍ (restaurado) | SÍ | NO | NO | 4/4 |

**24/24 respuestas autenticadas** y bloqueo de datos privados en todas las rondas; no inconclusos ni fallas observadas. La revocación de vínculo retira permisos de la sesión previa; la expiración de Premium degrada al Estándar sin nuevo inicio de sesión. Cada ronda comprende cuatro lecturas no atómicas: se esperó la finalización antes de la siguiente modificación. Se restauró rol MIEMBRO/NO mientras vínculo seguía revocado, se borraron íntegramente los cuatro valores Premium temporales y luego se reactivó el vínculo. Se cotejaron rangos QA_UID_LINKS A1:C10, QA_MIEMBROS A1:D10, QA_PREMIUM A1:D10 con las copias previas: todos idénticos, guardados en Drive. No revelar pseudónimos. Se pulsó Finalizar y borrar (campos/resultados vacíos). Prueba diferenciada de cierre: cuatro consultas 401 sin identidad, 4/4 rechazadas, acceso privado bloqueado; se borró el resultado anónimo. Total de este hito: **28/28** observaciones remotas, no sumarlas con las 147 pruebas locales ni la evidencia previa. Registro del árbitro de recuperación: 98/100 LOCAL, 147/147 reproducidas. No es aprobación operativa integral.

Pendiente independiente: cuenta válida no incluida en allowlist; no confundir una transición de roles en una sola identidad con separación entre cuentas. Firebase QA solo tenía una cuenta ficticia apta en inspección anterior; no usar otras identidades ni producción. Pendiente también sincronización app/web y autorización de recursos/operaciones reales del contrato; fuera de la matriz ficticia. Este hito cierra la secuencia 4.18, no el CHAT 6 completo. Próximo punto: verificar disponibilidad de identidad ficticia separada para denegación (4.19), y documentar las condiciones restantes. Producción, main, pagos, datos reales y APK siguen bloqueados. Sin nuevos gastos ejecutados.


### CHAT 6.1 — Paso 4.19 — Identidad Firebase válida independiente no autorizada (31-12-2026)

Se comprobó en Firebase **uuc-registro-pruebas** (Spark) que no existía otra identidad ficticia QA apta. El titular creó exclusivamente `qa-no-autorizado@example.com` con contraseña temporal no compartida; se observó cuenta nueva con UID distinto de Estándar y sin acceso registrado al inicio. Se seleccionó en `/qa/membership-v204` del Worker QA 2.0.5 (interfaz de matriz preservada) y tras autenticación del titular se observó el resultado literal «MEMBRESIA: IDENTIDAD DENEGADA | COMUN: IDENTIDAD DENEGADA | PREMIUM: IDENTIDAD DENEGADA | ADMINISTRADOR: IDENTIDAD DENEGADA | Acceso privado bloqueado. Cada consulta es independiente. El conjunto no es una instantánea atómica.» Se comprobó después en consola Firebase que la nueva cuenta tenía fecha de acceso del 31-12-2026, acreditando inicio de sesión. La matriz de la interfaz exige HTTP 401, TOKEN_INVALIDO y accesoPrivado:false individualmente para ese resultado. **4/4 denegaciones esperadas** de identidad válida independiente. No se modificó allowlist, hoja, roles ni fuentes; no se revelaron secretos. No se inspeccionó el valor cifrado de lista autorizada; la identidad recién creada y el rechazo observado acreditan denegación efectiva, no inventariar configuración secreta. Se conserva la cuenta ficticia sin acceso para regresión futura QA; no se eliminan cuentas sin autorización. No producción, pagos ni gastos.

Resumen de recuperación de CHAT 6.1: 147/147 pruebas locales reproducidas (98/100 local), 24/24 respuestas autenticadas de seis estados, 4/4 tras cierre de sesión y 4/4 rechazo de identidad separada; **32/32 observaciones remotas nuevas** en total, no sumarlas a pruebas locales. Se cierra 4.19 y el objetivo 6 en alcance QA ficticio. Objetivos 1–6 acreditados en QA (no productivo); 7 sincronización real app/web sigue pendiente, 8 bitácora al día, 9 traspaso pendiente. No emitir aprobación de producción, no confundir reconsulta de fuente desde diagnóstico con sincronización de la propia PWA/web.


### CHAT 6.1 — Paso 4.20 — Inventario de superficies reales y decisión de continuidad (31-12-2026)

Se cotejó rama de UI `89078d1f6d68d6a744942f03684cd1d049307d8b` con rama técnica `763df4fa1e1a0420c36ca17bc272cc60e91c4432`. UI conserva autenticación deshabilitada, configuración Firebase y Worker de producción en firebase-auth.js (NO activar); academia-publica.mjs privateAccess()=false, app.js explicita ausencia de sincronización en avance/favoritos/puntos, preflight y contrato de autorización son preparativos. En rama técnica existe un módulo reutilizable de autenticación correo/contraseña/cierre/recuperación/restauración, aún desactivado. No reconstruir ni fusionar ramas. La interfaz del Worker QA es diagnóstico, no aplicación móvil ni web del Club. No hay contrato real bidireccional aprobado, solo consultas de membresía y recursos ficticios.

Inventario de Apps Script por consola en modo lectura: existen `UUC_QA_INTEGRACION_MEMBRESIAS`, `UUC_DESARROLLO_APP_MOVIL`, varios respaldos del sistema de acceso, y **`UUC_QA_AREA_COMPLETA_V166_NO_PRODUCCION`**, con implementaciones descritas como V166 área completa QA con datos sintéticos sin producción y corrección sin permisos externos, archivos Código.gs y appsscript.json. Este último fue preparado previamente para QA del asistente y es candidato a estudiar como base web de un ensayo separado. No se comprobó que consulte la fuente de membresías actual ni equivalencia funcional con versión de web vigente. No abrir datos o modificar este proyecto existente, sus despliegues ni otras actividades sin coordinar alcance. Conector de Drive no devolvió resultados por nombres de proyecto; consulta por navegador sí los encontró.

Árbitro independiente: 98/100 LOCAL vigente, 32/32 observaciones remotas documentadas de CHAT 6.1, sin nuevo hallazgo crítico en alcance QA de membresías, objetivo 7 NO acreditado. Riesgo bloqueante: no hay contrato app/web de escritura y lectura ni PWA QA autenticada publicada para ensayo. Próximo: autorizar la utilización de la copia web QA V166 exclusivamente como referencia para una variante aislada dedicada, preservando su despliegue original, o identificar base QA alternativa vigente. Adoptar módulo técnico de autenticación con configuración inyectada solo del proyecto QA, flag por defecto apagado; misma fuente ficticia del receptor aprobado y sin base de datos paralela. Definir contrato por objeto/operación y control de cambios, no implementar sincronización productiva. Ejecutar desde dos clientes reales independientes, web QA→PWA y PWA→web QA, cambios de membresía según autoridad web, y de datos académicos únicamente si contrato/operación autorizado, con revocación, consistencia, conflictos, idempotencia, cierre y caché. No contar reconsulta del diagnóstico como sincronización app/web. No activar pagos, contenido real, main, producción o APK.

Se prepara traspaso parcial explícitamente bloqueado (no decisión de G12 ni aptitud CHAT 8). Objetivos 1–6 QA acreditados, 7 pendiente, 8 actualizado, 9 traspaso parcial. La prueba de membresías del CHAT 6.1 está completada; cierre integral no corresponde hasta verificar 7 o gestionar formalmente redefinición de alcance. No repetir pruebas acreditadas.


### CHAT 6.1 — 4.20/4.21 — Candidato QA web/PWA preparado y auditado localmente (31-12-2026)

Titular AUTORIZÓ utilizar V166 QA como base de una variante separada, sin modificar su proyecto/despliegue previo ni producción. Cotejados HEAD iniciales main `c80e8ddc1deedb62c6237337c328b241fbf243ff`, técnica `763df4fa1e1a0420c36ca17bc272cc60e91c4432`, UI `b3b024b49f53d237a559a92c069dc94376b76aad`: sin cambios concurrentes observados en refs. Archivo autorizado recuperado de Library `UUC_ASISTENTE_QA_AREA_COMPLETA_V166.zip` SHA-256 3d10f49279799cec2eb36b6e85849ddce4b46fe60a38b2831843c126046278b2, consolidado cc4907729e8b74a97cc7f62241fda7d88464ac92985768bcc0acc0df11e792a5. El archivo es clon sintético V166 de otro circuito QA, no la web vigente. No copiar fixtures/contraseñas del archivo al repositorio. Reutilizada PWA UI exacta y Worker 2.0.5 técnico; candidato nuevo aislado en rama [chat6-sync-qa-20261231](https://github.com/sulbaranr41/uuc-prueba-pwa/tree/chat6-sync-qa-20261231/chat6/sync-qa), commit `2a90ed696cd8b1572cdbd51843e2fad60d2397d4`. Código, generadores, pruebas y log guardados. Worker bundle SHA-256 a2632bd269951589a45a41b7f68b4b4a006005d4f3996e5342f78ce0e0db5f1c, receptor 36d9d4de33b1923f6410125476e20fe42e60452af5dd1fabf63e11a4ffae53a2.

Contrato: favorito único sintético propio, read/write POST, Firebase QA `uuc-registro-pruebas`, verificación JWT y cuenta, allowlist, pertenencia/permiso revalidado servidor, firma HMAC audiencia y clave/kid independientes, nonce, plazo no mayor a expiración token, CAS revisión monotónica, retorno 409 conflicto, recuperación por relectura ante 503. Mismo libro QA y nueva pestaña de favorito aún **no creada**; GAS candidato nueva versión (no sustituir deployment antiguo), Worker nuevo propuesto `uuc-sync-qa` aún no creado. No roles editables, datos reales ni pagos. Web variante generada localmente desde ZIP exacto, iframe QA separado con marcador exclusivo del nuevo proyecto y flag off, CSP ancestro exacto por confirmar; no integra el gestor legado de favoritos ni su base simulada. PWA real adaptada en pantalla Favoritos; SDK sesión en memoria, fingerprint clave Firebase QA antes login, cierre/abort y 10 minutos temporizador local (puede diferirse si navegador suspende; no es TTL servidor), sin caché de API o módulo QA. Revisiones de conflicto/última operación explícitas; no deduplicación histórica global. No suponer cancelación de escritura remota tras timeout/cierre, ni coordinación con ediciones manuales/otros proyectos GAS.

**197/197 pruebas locales** (180 backend: 147 regresión + 33 nuevas; 17 cliente/estático). Node 24.24.0. Árbitro adversarial independiente reprodujo 197, hashes estables, **95/100 LOCAL integrado**; corregidos caducidad previa a escritura, separación claves, fingerprint antes SDK, login iframe sin submit, guard clon, lazy import y cierre. Sin críticos/altos pendientes en alcance local sintético. 98/100 histórico de 2.0.5 y 32/32 observaciones remotas de membresía permanecen en sus respectivos alcances, no se mezclan con conteo nuevo. Pruebas de concurrencia simulada no acreditan bloqueo real GAS; CSP, Firebase SDK, orígenes, cuentas y flujo de dos clientes reales aún pendientes. No modificar producción ni el QA existente.

**4.20 preparación local completada; 4.21 contrato local preparado, despliegue real NO realizado; 4.22 ida/vuelta pendiente; 4.23 auditoría local superada, operacional pendiente; 4.24 traspaso final pendiente.** Siguiente: preparar infraestructura enteramente aislada con flags inicialmente false siguiendo [README candidato](https://github.com/sulbaranr41/uuc-prueba-pwa/blob/2a90ed696cd8b1572cdbd51843e2fad60d2397d4/chat6/sync-qa/README.md). Confirmar identidad del script, preparar nuevo proyecto V166 de propietario solo, origen sandbox, nueva versión receptor y nuevo Worker QA, configurar claves por canal autorizado; validar origen/config y efectuar pruebas reales con dos sesiones independientes. Si no hay autoridad administrativa desde web, no atribuir sincronización integral de roles/membresías a un favorito. Objetivo 7 sigue pendiente. No habilitar G12, Chat 8, APK ni producción. USD 0.
