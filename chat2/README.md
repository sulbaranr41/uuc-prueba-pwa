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
