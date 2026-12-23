# UUC — Traspaso integración real 01 (continuación del CHAT 5)
Fecha: 23-12-2026. Estado: **identidad QA comprobada en una ejecución real; lanzamiento NO autorizado**.

## Leer primero
- `UUC_BITACORA_MAESTRA.md` y `UUC_INFORME_FINAL_IMPLEMENTACION.md` en rama `chat3-academia-aislada-20261223`.
- `UUC_TRASPASO_CHAT_4.md` solo para continuidad funcional; no reconstruir.
- Rama técnica `chat2-integracion-aislada-20261223`, carpeta `chat2/` (candidato original, QA Apps Script/transporte y pruebas) y `chat2/qa-real/` (variantes nuevas).

## Hito comprobado
Captura del titular en /qa/login: **Identidad QA verificada. Membresía no validada. Acceso privado bloqueado.**
Prueba positiva real de inicio de sesión Firebase, validación JWT y UID explícito, lookup de estado de cuenta desde Cloudflare mediante OAuth temporal. Lookup directo Cloud Shell también comprobado (un usuario, validSince string, disabled false). La incidencia HTTP 503 se localizó en OAUTH_CONFIG y se resolvió con generación/copia controlada de token de formato verificado. No se conoce el valor incorrecto previo. Esto no comprueba membresía, roles, revocación real, web/app, ni producción. Queda pendiente una credencial renovable segura sin intervención humana.

## Infraestructura aislada
- Producción: Firebase `club-de-los-mil-uuc`, Worker `uuc-puente-seguro`; no tocar sin autorización. PWA pública main no es esta rama.
- QA: Firebase `uuc-registro-pruebas`, Spark, app web existente, correo/contraseña habilitado, cuenta ficticia Estándar creada; UID explícito en secreto `UUC_QA_ALLOWED_UID`, no repetir identificador ni credenciales en repositorio. Administrador preexistente intacto.
- Worker `uuc-puente-qa` en https://uuc-puente-qa.sulbaranr41.workers.dev ; /health y /qa/login; versión diagnóstica qa-identidad-1.2.0-diagnostico, Workers Logs y Traces desactivados en QA. No usar datos reales.
- Cuenta de servicio QA `uuc-puente-qa@uuc-registro-pruebas.iam.gserviceaccount.com`, rol personalizado `UucQaFirebaseReader` con único permiso firebaseauth.users.get. IAM Credentials API habilitada en QA. No se generó clave privada de larga vida en esta sesión.
- Binding temporal roles/iam.serviceAccountTokenCreator solo sobre recurso cuenta de servicio QA, condición `UUC_QA_TEMPORAL`, vencimiento UTC 2026-12-23T18:58:25Z; retirar si permanece. Los tokens emitidos tienen vida propia. No deshabilitar IAM Credentials API automáticamente (podría deshabilitar IAM).
- Secreto `UUC_QA_OAUTH_ACCESS_TOKEN` temporal (900s), eliminación pendiente de confirmación. No renovar como solución permanente.

## Punto exacto de continuación: 3.28
1. Solicitar al titular eliminar solo `UUC_QA_OAUTH_ACCESS_TOKEN` del Worker QA, implementar, conservar UID; verificar captura con valor oculto. Confirmar que archivo temporal de Cloud Shell fue eliminado. Revocar/revisar binding condicional de impersonación, sin tocar permisos de otras cuentas. Verificar rechazo sin credencial y bloqueo privado. No volver a ejecutar prueba positiva ya acreditada salvo cambio o necesidad de regresión.
2. Diseñar y validar mecanismo permanente de credencial de servicio, priorizando credenciales de corta duración automatizadas, mínimo privilegio y US$0; verificar viabilidad real de WIF u alternativa existente, sin fingir que Cloudflare ofrece identidad federable ni crear claves persistentes sin decisión explícita y evaluación de riesgos. Si no viable, documentar bloqueo y mantener acceso cerrado.
3. Recuperar candidato Apps Script QA y transporte firmados del CHAT 2; preparar Sheet/Apps Script independiente con datos ficticios, fuente autorizada de membresía, UID↔ID interno explícito (UID real QA no empieza por qa-). Pruebas de firma, nonce, replay, revocación y estado. No tocar fuente productiva.
4. Completar pruebas reales de membresías Estándar/Premium/Administrador/no miembro/revocado, acceso por recurso, protección y sincronización, adaptar app QA sin introducir secretos en cliente. Pagos siempre fuera de app; no operativos antes de 01-01-2027.
5. Retomar E03–E12 del informe: integración web/app, funcional cursos/biblioteca/evaluaciones/comunidad; seguridad adversarial, rendimiento/accesibilidad, Android, instalación PWA/SW/offline; APK firmado, integridad e instalación física; voluntarios sin mínimo; documentación y autorización gradual. No declarar versión estable antes de verificación.

## Evidencias y pruebas que no deben repetirse sin cambio
CHAT 2: 88/88 locales; CHAT 3: 36/36; CHAT 4: 54/54 (incluye regresión). CHAT 5: cierre documental E01–E12, no apto. Nuevas variantes QA: 14, 15, 17 y finalmente 20/20 pruebas locales de variante diagnóstica (son suites sucesivas, no sumarlas como casos únicos). Última variante y tests en commits 401adb5e1d06795fd26a7885476ffc32e39a3eef y 5c972e933ffae9ddd27e780cfdd54e4181df6c54, rama técnica. Última evidencia real positiva registrada en commit 430aaabc563583b49aa480237fa25cb336f5f98c de rama UI.

## Disciplina
Actualizar bitácora después de cada actividad, informe final al cambiar veredicto/evidencia. Separar pruebas simuladas de reales. Sin gastos, sin fusionar ramas ni desplegar producción, sin exponer claves/tokens/PII, sin pagos en app y sin pruebas operativas de contratación antes de fecha autorizada. Detener si requiere facturación. No proclamar implementación finalizada mientras falten criterios. El cierre de este chat es de continuidad; no es cierre integral del proyecto.
