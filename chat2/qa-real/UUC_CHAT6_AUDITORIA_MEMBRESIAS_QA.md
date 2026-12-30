# CHAT 6 — Auditoría adversarial del candidato de membresías QA — 30-12-2026

## Dictamen
97/100 LOCAL, sin hallazgos críticos detectados; 55/55 pruebas focalizadas superadas de forma independiente por el árbitro y el implementador. No representa porcentaje de objetivos del CHAT 6 ni aprobación operativa o productiva.

| Criterio local | Puntos / 10 |
|---|---:|
| Aislamiento y flags | 10 |
| Firma y claims JWT | 10 |
| Allowlist y origen de identidad | 10 |
| Estado vigente de cuenta y expiración | 10 |
| Pseudónimo y minimización | 10 |
| HMAC, nonce, esquema y redirecciones | 10 |
| Matriz de roles y estados | 10 |
| Fallos, no-cache y revocación de membresía fresca | 10 |
| UX y ausencia de persistencia (sin navegador real) | 9 |
| Evidencia reproducible (al emitir dictamen faltaba commit/evidencia operativa) | 8 |
| TOTAL | 97/100 |

Ciclo: 49/49, árbitro 92/100; se corrigió ventana de vencimiento Premium, esquema exacto, inmovilización de controles y captura anticipada de acción. Se añadieron pruebas de emisor y expiración, token/Premium vencidos durante tránsito, pendiente/rechazado y esquema manipulado. Reauditoría 55/55, 97/100. Se conservó este puntaje sin incrementarlo por guardar este documento.

## Candidato
- `worker-membership-qa.mjs` commit 2b98bba2e435a67abbfe4242c52200bc6c9fa095; SHA-256 642a7acd336d93d92f91c6d9d927e0cbded7dac35c7ac3335d755cbc0be099c8.
- `worker-membership-qa.test.mjs` commit b3a40799de710bc31610ef3c7b0f562ab2d0bacb; SHA-256 3e6b34b3f88854c530709b4d7388d788e8eb0a479abf3acd368bfdbba1c26f98.
- Archivo receptor original `../qa/membership.gs` sin cambios; el Worker incorpora transporte compatible, no necesita imports para consola Cloudflare.
- Node v24.24.0, `node --test chat2/qa-real/worker-membership-qa.test.mjs`. RSA/HMAC reales con claves efímeras; red Google/Cloudflare, Apps Script services y Sheet simulados. No se ejecutaron llamadas a producción ni se repitieron suites ajenas.

## Contrato y preparación
Rutas POST /qa/membership/status, /qa/resource/comun, /qa/resource/premium, /qa/resource/admin. Todas requiren flag exacto true, bearer Firebase QA verificado, allowlist exacta y lookup de cuenta. Sin cuerpo ni consulta URL. Recursos exclusivamente ficticios, nunca entregan contenido privado ni capacidad productiva. /qa/membership es interfaz diagnóstica. /auth/check conserva semántica del candidato previo y UID único original.

UID del libro: `qa-` + SHA-256 hexadecimal UTF-8 de JSON.stringify(['UUC_QA_UID_V1','uuc-registro-pruebas',uid]). Es un pseudónimo estable, no secreto ni anonimización. El receptor existente acepta formato qa-. No se transmite UID bruto a Apps Script. Worker usa UUC_QA_ALLOWED_UID existente y opcional UUC_QA_ALLOWED_UIDS como JSON array explícito adicional sin duplicados, máximo 19. Nunca se incorporan cuentas de producción.
Configuración: UUC_QA_MEMBERSHIP_ENABLED=false inicialmente; UUC_QA_S2S_KEY (secreto compartido 43 caracteres base64url literal UTF-8), UUC_QA_S2S_KID=qa-chat6-v1, UUC_QA_APPS_SCRIPT_URL (solo /exec de proyecto QA autorizado). Apps Script UUC_QA_ENABLED=false inicialmente; hoja QA ID, KID y secreto en propiedades. No guardar valores privados en repo.
Matriz ficticia: Estándar común; Premium común+premium; Administrador todos; sin vínculo, pendiente, rechazado y revocado ninguno. Premium vencido degrada al estándar en una resolución fresca conforme a receptor existente; si vence en tránsito se deniega. No hay cache de autorización.

## Pendientes/bloqueos
Paso 4.06 (secreto compartido) indicado, todavía sin confirmación. No desplegar candidato ni publicar receptor antes de confirmar configuración y permisos QA; después validación remota de vínculo, roles, revocación, fallos, sin producción. Integración real app/web sigue pendiente. No demostrar transacción atómica entre Firebase y Sheet, lecturas entre pestañas pueden cambiar por edición concurrente; comprobar revocación en peticiones consecutivas. Receptor público para transporte puede consumir cuota aun con HMAC rechazado; ledger 100 nonces/60 s y lock de 2 s limitan capacidad. Mantener kill switches y acceso privado bloqueado. No probar carga contra servicios reales sin necesidad. No pagos, no cargos nuevos reportados, no merge, sin credenciales reales en artefactos.

Referencias: https://firebase.google.com/docs/auth/admin/verify-id-tokens ; https://developers.google.com/apps-script/guides/content (redirección ContentService).


## Corrección focalizada 2.0.1 — 30-12-2026
Primera prueba real devuelve HTTP 400; condición previa request.body!==null posiblemente interpreta stream vacío como contenido. No se confirma causa remota todavía. v2.0.1 acepta null o stream comprobado de cero bytes, rechaza Content-Length distinto de 0, query, bytes, stream estancado (1,5 s/8 chunks) e incluye código de error de lista cerrada en UI. 60/60 pruebas locales, 5 nuevas; reauditoría independiente 97/100, sin críticos. Riesgo residual de DoS acotado: lectura previa a JWT puede ocupar hasta 1,5 s; no certifica producción. Worker commit 7d8f98bff82d5d21799be6fd972155a7239606cc SHA-256 9c2a2be5c751068921cbbfd8189ea02d99bfefd89072862ff3269100177e00a1; pruebas commit 53451b9f9dc5246c6916e759b06f01a516cf093a SHA-256 3832a362fae87c19554822736b38c28a7862b107d0234f1c5fe989fa83871482. Relectura exacta GitHub. Despliegue pendiente solo QA, verificar /health y repetir consulta que falló, no otras suites remotas. No exponer secretos.
