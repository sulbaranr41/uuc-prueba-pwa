# UUC — TRASPASO CHAT 6 / 6.1 — CONTINUIDAD PARCIAL
**31-12-2026 — MEMBRESÍAS QA FICTICIAS APROBADAS. OBJETIVO 7 NO ACREDITADO.** Este documento NO es cierre integral ni aprobación productiva, ni habilita CHAT 7 G12, CHAT 8 o APK. Retomar objetivo 7 en CHAT 6, paso 4.20 (o su continuación 6.2).

## Continuidad verificable
- Repositorio `sulbaranr41/uuc-prueba-pwa`; técnica `chat2-integracion-aislada-20261223` HEAD `763df4fa1e1a0420c36ca17bc272cc60e91c4432`; UI/documentos `chat3-academia-aislada-20261223`, evidencia 4.20 commit `656443e1a93826ddd06a0f0dc8dbc16a67945c46`. main `c80e8ddc1deedb62c6237337c328b241fbf243ff` intacta. No fusionar.
- Leer bitácora e informe final actuales, UUC_TRASPASO_INTEGRACION_REAL_01.md y UUC_INFORME_QA_SEGURIDAD.md; este traspaso actualiza el estado antiguo de 3.28 que figura en UUC_TRASPASO_CHAT_7.md. No repetir pruebas acreditadas.
- QA: Firebase `uuc-registro-pruebas`, Spark, Worker `uuc-puente-qa` remoto versión `qa-membresias-2.0.5-secuencia`, Apps Script `UUC_QA_INTEGRACION_MEMBRESIAS`, hoja privada `UUC_QA_MEMBRESIAS_FICTICIAS_CHAT2` marcador SOLO_DATOS_FICTICIOS_V1. API, JWT, listas, HMAC y demás valores de secretos quedan en sus sistemas; no copiar ni publicar.
- Worker `chat2/qa-real/worker-membership-matrix-v205.mjs` SHA-256 a9f24248c490a2e4668f12d2300d364a2c8c87361023ff3cd0188344c7168ef7; test SHA-256 4fb0d5a11e2e3c303bc3bc3d5eec9bce031ee67a6f650ba1bcd746f09159ced7. Nodo 24.24.0, 147/147 reproducidas, árbitro 98/100 LOCAL sin críticos detectados en ese alcance. No sumar pruebas históricas ni remotas a las 147.

## Evidencia de aceptación parcial
| Objetivo original CHAT 6 | Estado a 31-12-2026 |
|---|---|
| 1 Retirada temporal | Acreditado QA; evidencia previa 3.28–3.29. |
| 2 Autenticación renovable | Acreditada QA, verificación Firebase y denegación real; sin certificación producción. |
| 3 Receptor Apps Script | Acreditado flujo QA Firebase→Cloudflare→Apps Script→Sheet de datos ficticios. |
| 4 Consulta de membresías | Acreditada QA, respuestas de propia identidad y estados. |
| 5 Roles | Acreditados 6 rondas/24 respuestas, Estándar, Premium vigente/vencido, Admin, revocado y restaurado. |
| 6 No autorizados y revocados | Acreditado QA; 4/4 401 poscierre; identidad independiente válida 4/4 denegada; revocación con sesión vigente. |
| 7 Sincronización de web y PWA | **PENDIENTE/BLOQUEANTE**; UI real no conecta y web QA no vinculada al receptor. |
| 8 Bitácora | Actualizada y verificada. |
| 9 Traspaso | **PARCIAL**, este documento; no certificar cierre integral. |

32/32 nuevas observaciones remotas de CHAT 6.1 (24 respuestas autenticadas + 4 cierre + 4 identidad separada). Se restauraron filas ficticias de miembro, Premium y vínculo exactamente a su línea base; única cuenta autorizada ficticia en perfil Estándar y nueva cuenta ficticia independiente sin acceso. Se conserva esta segunda cuenta para regresiones, no eliminar ni alterar otras cuentas. La sesión de diagnóstico quedó vacía tras cierre. No revelar UIDs, contraseñas, tokens o claves. 98/100 corresponde a auditoría local, no porcentaje de avance operativo. No datos protegidos reales.

Evidencia: [matriz y restauración](https://github.com/sulbaranr41/uuc-prueba-pwa/commit/ed1b96ec3437309e6e8e733f7db4d0179fb9610b), [denegación independiente](https://github.com/sulbaranr41/uuc-prueba-pwa/commit/3cf9a14cf6c836d788259b569af0057de55d4969), [inventario y bloqueo 4.20](https://github.com/sulbaranr41/uuc-prueba-pwa/commit/656443e1a93826ddd06a0f0dc8dbc16a67945c46).

## Siguiente paso exacto 4.20 — sincronización
1. Confirmar decisión del titular sobre usar `UUC_QA_AREA_COMPLETA_V166_NO_PRODUCCION` (copia existente de otro circuito QA, datos sintéticos, no conectividad demostrada al receptor actual) **solo como base/reference para variante separada dedicada**, sin sobrescribir su implementación ni tocar producción. Verificar si requiere base QA más reciente; no asumir paridad con web vigente.
2. Reutilizar PWA UI existente y módulo técnico `firebase-auth.js` de rama técnica (sign-in/cierre/recuperación/restauración preparados, flag false). Inyectar únicamente configuración de Firebase QA y Worker QA en origen explícito, por defecto deshabilitado; NO activar módulo UI actual que apunta a servicios de producción. Mantener main intacta y no almacenar secretos o tokens manualmente en caché.
3. Un único backend QA y registro sintético compartido. Aprobar contrato de lectura/escritura por objeto/operación, autorización servidor, ID/vínculo estable, idempotencia, conflicto/deduplicación. Membresías se administran desde web, sin compra ni escritura de rol desde app; operaciones bidireccionales solamente de recursos autorizados y ficticios. No duplicar bases de datos ni recursos reales.
4. Ensayar desde dos clientes reales distintos: cambios de estado web QA→PWA y, para operaciones autorizadas, PWA→web QA; confirmar reconsulta real, fallos red, revocación, denegaciones cruzadas, cierre, no-store y ausencia de persistencia privada. No confundir el diagnóstico o edición de hoja con sincronización completa web/app.
5. Auditar candidato/adaptaciones, corregir, repetir solo suites afectadas, acreditar mínima 90/100. Actualizar bitácora y este documento con evidencia íntegra antes de continuar CHAT 7. Mantener G03–G08 reales y G09–G10 físicas, accesibilidad/rendimiento/instalación, G11/G12 pendientes. APK estable y lanzamiento bloqueados.

## Restricciones
USD 0, no producción ni main, no pagos reales ni Premium comercial, no registros reales, no modificar despliegues de otros QA sin coordinación, no guardar credenciales ni datos privados en caché, no pruebas operativas sin autorización, no afirmar cierre mientras falte 7.
