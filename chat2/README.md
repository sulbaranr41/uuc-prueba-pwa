# CHAT 2 — UUC candidato aislado (NO DESPLEGAR)
Fecha: 2026-12-23. Fuente de Worker: texto entregado por el titular en CHAT 2, versión declarada /health 1.1.0; no se comprobó identidad con el artefacto desplegado ni bindings reales. Se conservan las rutas, CORS, ausencia de datos privados y diagnóstico bloqueado. El candidato no es una sustitución de producción.
 
## B04: verificación ampliada
- RS256, proyecto/issuer, subject, tiempos y proveedor password; clave oficial Google, respeta vigencia de caché del origen, reintento sin caché una vez si kid desconocido.
- Después de firma válida: OAuth de cuenta de servicio y accounts:lookup por UID. Cuenta inexistente, deshabilitada, revocada (auth_time anterior a validSince) o fallo de consulta impiden identidad exitosa. No se cachea la respuesta de cuenta. Sin membresía validada, el acceso privado siempre es false.
- Configuración NO creada: Worker Secrets UUC_FIREBASE_ADMIN_CLIENT_EMAIL y UUC_FIREBASE_ADMIN_PRIVATE_KEY. Permiso mínimo solicitado firebaseauth.users.get en el proyecto indicado; no dar Owner, Editor ni permisos de escritura. Comprobar disponibilidad sin costes, limitar cuotas y evaluar una opción sin clave persistente antes de aprovisionar. No copiar credenciales a repositorio ni chat. No se ha obtenido ni almacenado ninguna.
- Las llamadas salientes son HTTPS fijas, no siguen redirecciones ni registran tokens. Los tests generan claves RSA efímeras y sustituyen únicamente Google HTTP; no prueban IAM, Google real, revocación productiva ni Worker runtime. La firma auténtica es comprobada localmente.
- Una sesión de Firebase puede reutilizar un ID token válido hasta expiración; no se promete uso único del token de usuario. La revocación se comprueba por solicitud. El futuro protocolo S2S debe tener nonce de uso único y protección independiente.
- Limitaciones a revisar en staging: política efectiva de caché Cloudflare, compatibilidad de RequestInit, límites de red/cuotas, validSince de cuentas reales, latencias y rate limiting; las consultas OAuth por solicitud priorizan frescura pero deben evaluarse antes de producción.

## B02/B03/B05–B07
Apps Script móvil permanece Solo yo y doPost retorna siempre INTEGRACION_NO_HABILITADA; no hay endpoint de membresía ni vínculo UID confirmado. No se inventa un esquema ni se consulta la hoja real. Pendiente identificar lógica de alta/estado/rol/vigencia y asociación UID inmutable de la fuente autorizada; validar el mecanismo de acceso entre servidores sin abrir el endpoint por adelantado. HMAC-SHA256 y protección de replay siguen como diseño, no como integración ejecutada.
 
## Prueba local
```sh
node --test chat2/tests/worker.test.mjs
```
Fuentes oficiales:
- https://firebase.google.com/docs/auth/admin/verify-id-tokens
- https://firebase.google.com/docs/auth/admin/manage-sessions
- https://docs.cloud.google.com/identity-platform/docs/reference/rest/v1/projects.accounts/lookup
- https://docs.cloud.google.com/identity-platform/docs/reference/rest/v1/UserInfo
- https://developers.google.com/identity/protocols/oauth2/service-account
- https://developers.cloudflare.com/workers/runtime-apis/request/

## B02/B03/B05–B07 — entorno QA autorizado 23-12-2026
Se añadió un endpoint candidato separado `POST /qa/membership/status` al Worker de la rama, apagado por defecto. Conserva /health y /auth/check; nunca devuelve accesoPrivado:true, ni datos de miembros reales. El transporte utiliza HMAC-SHA256 con separación de dominio (audiencia QA, petición/respuesta, operación, kid), nonce aleatorio de 128 bits, timestamp y firma de ambos sentidos. Se verifica respuesta, nonce, identidad, estado, rol y expiración; no se envía token Firebase a Apps Script. Se permite únicamente endpoint HTTPS de Apps Script, y una redirección GET a su host ContentService, sin reenviar cuerpo ni credenciales. No se guardan respuestas en caché. La verificación de Firebase permanece previa a cualquier consulta.

Archivos:
- `qa/transport.mjs`: protocolo Worker.
- `qa/membership.gs`: receptor Apps Script de un proyecto **nuevo exclusivo QA**, no copiar a SISTEMA_ACCESO_BLOG ni sustituir doPost de producción. Usa Script Properties, LockService y SpreadsheetApp. El nonce se consume bajo bloqueo antes de consultar; los registros expiran tras su ventana de 60 s (tolerancia futura 5 s), capacidad 100, fallo/agotamiento deniega. Sin persistencia de resultados ni registros de personas. Script Properties se usa sólo para nonces y configuración de QA.
- `qa/fixture.json`: libro ficticio con marcador, UID y miembro únicos, roles fuente MIEMBRO/PREMIUM/ADMIN, estados existentes, y vigencias **ficticias**; no es una exportación ni copia de la base real.
- `tests/qa-integration.test.mjs`: 51 pruebas nuevas. VM ejecuta el código efectivo de Apps Script con adaptadores de servicios Google ficticios; criptografía RSA y HMAC auténticas. 88/88 incluyendo regresión tras cambio de Worker. No se ejecuta Google real, Cloudflare real ni Firebase real.

### Configuración futura exclusivamente QA, no realizada
1. Crear Google Sheet nuevo **UUC_QA_MEMBRESIAS_FICTICIAS_CHAT2** con pestañas/filas del fixture JSON, marcador QA_META y sin integrantes reales. Las fechas epoch de Premium son casos de prueba, no pagos. No copiar la hoja del Club. Los UID QA tienen prefijo qa- y IDs internos QA-. 
2. Crear Apps Script nuevo y privado separado. Instalar `membership.gs`; configurar UUC_QA_SPREADSHEET_ID con ID de esta hoja ficticia, UUC_QA_S2S_KID con identificador qa-..., UUC_QA_S2S_KEY con secreto aleatorio de 32 bytes codificado base64url sin padding (43 caracteres), y UUC_QA_ENABLED=true sólo en QA. No exponer valores ni activar producción. Antes de habilitar un Web App accesible por Worker, revisar permisos, ejecución como titular y límite de cuota; no cambiar el despliegue existente Solo yo. La hoja y Script Properties tienen que ser privadas; ningún identificador ni secreto real se sube al repositorio.
3. En Worker QA separado, configurar UUC_QA_S2S_KID/UUC_QA_S2S_KEY coincidentes, UUC_QA_APPS_SCRIPT_URL con URL del endpoint QA, UUC_QA_MEMBERSHIP_ENABLED=true exclusivamente en QA. Se necesitan también credenciales Firebase IAM de lectura de cuentas y un proyecto de autenticación de prueba separado; **el candidato hoy usa el identificador Firebase existente y en local todo Google HTTP está interceptado**. Antes de despliegue QA independiente adaptar el identificador de proyecto/origen a QA y probar con cuentas ficticias explícitamente provisionadas; no usar cuentas reales.
4. Prueba real controlada: verificar Google IAM, ContentService redirección efectiva, LockService concurrencia, horizonte/agotamiento de nonces y cuotas de Apps Script/Worker dentro de US$0. No asumir que un mock verifica infraestructura o permisos. Revisar fuente de verdad Premium real después de fecha autorizada, no ejecutar pagos.
5. Para producción futura, diseño de vinculación única UID→ID miembro con alta administrada, auditar cambios y revocaciones; aprobar esquema/permiso por separado. No copiar fixture ni usar estado sandbox como fuente de vigencia. Las decisiones QA no habilitan contenidos privados. Ningún código de rama QA se fusiona a main sin revisiones y aprobación.

```sh
node --test chat2/tests/*.test.mjs
```

Documentación de implementaciones:
- https://developers.google.com/apps-script/guides/content
- https://developers.google.com/apps-script/reference/lock/lock-service
- https://developers.google.com/apps-script/reference/utilities/utilities
- https://developers.google.com/apps-script/guides/services/quotas
