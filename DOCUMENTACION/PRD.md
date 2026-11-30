# PRD — Sistema de gestión LABFICAT

**Versión:** 1.0 · **Fecha:** 2026-11-25 · **Estado:** documento de producto basado en la implementación y los requisitos existentes.

## 1. Resumen ejecutivo

LABFICAT (Laboratorio de Caracterización Fisicoquímica de Alimentos del Centro Agroturístico de San Gil, SENA) necesita gestionar en una sola plataforma el recorrido de un análisis: consulta del portafolio, registro, pre-solicitud, cotización, autorización, pago manual cuando aplica, recepción física, análisis, informe, encuesta y cierre. El sistema debe dar trazabilidad y visibilidad al cliente sin comprometer la confidencialidad de sus datos ni permitir procesar muestras sin pago aprobado o exoneración.

Este PRD describe el **producto actual y su evolución**, no una autorización para cambiar las reglas existentes. En caso de divergencia, prevalecen el código vigente y las decisiones más recientes de [MEMORIA_PROYECTO.md](./MEMORIA_PROYECTO.md); [REGLAS_NEGOCIO.md](./REGLAS_NEGOCIO.md) conserva secciones históricas con cuatro roles que no deben interpretarse como vigentes.

## 2. Problema, objetivos y usuarios

**Problema:** el seguimiento de solicitudes, soportes de pago, muestras, resultados y comunicaciones en pasos separados incrementa el trabajo manual, dificulta la auditoría y expone a errores de cobro, recepción y privacidad.

**Objetivos del producto**

1. Acompañar el flujo completo desde la solicitud hasta el cierre, con estado consultable por el cliente.
2. Exonerar únicamente a usuarios SENA verificados y priorizar sus muestras sin alterar el orden de llegada dentro de cada prioridad.
3. Impedir la recepción/procesamiento de una muestra sin pago aprobado o exoneración válida.
4. Garantizar identificación consecutiva, trazabilidad inmutable de muestras y acceso del cliente solo a sus registros.
5. Permitir al personal administrar catálogo, pagos, muestras, informes, configuración, PQR y reportes.

**Actores actuales:** `Cliente` (externo o SENA, según verificación) y `Administrador` (todo el personal del laboratorio, incluido el responsable de validar pagos e informes). `Recepcionista`, `Analista`, `Cajero` y `Jefe de Laboratorio` no son roles independientes en la versión vigente. El acceso público permite consultar el catálogo y usar registro/ingreso. La verificación SENA no otorga un rol nuevo: determina exoneración y prioridad.

## 3. Alcance y exclusiones

**Incluido:** identidad y verificación SENA; tipologías; catálogo; pre-solicitud y sugerencias; cotización PDF y firma; cupón y pago manual; recepción, cola A1/A2, rechazo, rótulos y hoja de trabajo; trazabilidad; informe y encuesta; PQR; notificaciones, plantillas y alertas; chatbot; dashboard y reportes.

**Fuera de alcance actual:** cobro en línea, pasarela bancaria, recepción de pagos por el sistema, roles operativos separados y garantía de asistencia con IA generativa. La especificación original RF-11 propone IA; actualmente `/api/asistente` usa un **chatbot por reglas** con consultas de solo lectura. La integración OpenAI-compatible documentada anteriormente no está montada en las rutas vigentes; no se debe prometer como función disponible.

## 4. Recorrido de extremo a extremo

1. El visitante consulta el catálogo público; se registra como `Cliente/EXTERNO`. Si pertenece al SENA, solicita verificación con correo institucional `@sena.edu.co` y soporte; un administrador aprueba o rechaza.
2. El cliente describe su muestra, recibe sugerencias de ensayos y confirma expresamente los exámenes de la pre-solicitud. El servidor emite `PRE-AAAA-NNNN`.
3. El personal emite la cotización `COT-AAAA-NNNN` con precio y datos técnicos congelados en el documento. La cotización de SENA verificado vale **$0**.
4. El cliente acepta términos y firma digitalmente. Para un externo se genera un único cupón `CUP-AAAA-NNNN` con cuentas oficiales y vencimiento; para SENA exonerado **no** se crea cupón ni pago.
5. El externo paga **fuera de la plataforma** y reporta comprobante o recibo de caja. Un administrador lo aprueba o rechaza manualmente; el rechazo exige observación. La aprobación habilita instrucciones de preparación y entrega.
6. Solo con solicitud habilitada por pago aprobado o exoneración, el administrador recibe la muestra presencialmente. Se registran condiciones físicas y datos de recolección, se asignan código `A1/A2-AAAA-NNNN` y turno diario correlativo, y se imprime rótulo sin identidad del cliente.
7. La muestra avanza por Recepción → Análisis → Observaciones → Resultados → Validación → Finalizada. El re-ensayo requiere justificación; un rechazo requiere motivo parametrizado, acta y cancelación del ciclo técnico.
8. El administrador carga y aprueba el informe. El cliente completa el 100 % de las preguntas activas de satisfacción antes de poder descargarlo. Informe aprobado **más** encuesta completa cierran automáticamente la solicitud y notifican al cliente.

## 5. Requisitos funcionales y criterios de aceptación

La columna «estado» distingue funciones implementadas de objetivos pendientes; «Implementado» se basa en memoria/bitácora y no sustituye una nueva ejecución de pruebas. La numeración conserva los identificadores del borrador original: **RF-03 y RF-10 no aparecen en ese archivo**.

| ID | Necesidad y comportamiento esperado | Criterio de aceptación esencial | Estado |
|---|---|---|---|
| RF-01 | Registro, acceso, perfil y recuperación de contraseña. El alta pública fija `Cliente/EXTERNO`, independientemente de los valores enviados por el usuario. | Correo único; nunca se aceptan rol, tipo SENA o estados privilegiados desde el cuerpo. La recuperación exige código de 6 dígitos enviado por correo, válido 10 min y hasta 5 intentos antes del token de restablecimiento. | Implementado |
| RF-02 | Verificación SENA por administrador con correo `@sena.edu.co` exacto y soporte. | Sin aprobación/condición SENA administrada en servidor no hay exoneración ni A1; correo de otro dominio se rechaza. | Implementado |
| RF-04 | Selección de tipología de cliente desde catálogo configurado. | El cliente puede asignar su tipología; el catálogo vigente contiene ocho opciones según el formulario LABFICAT, no las seis del borrador. | Implementado |
| RF-05 | Catálogo público de ensayos, categorías y tipos de muestra, con búsqueda, filtros y precios. | Se consulta sin token; solo se muestran exámenes activos; filtros y paginación funcionan. | Implementado |
| RF-06 | Cotización oficial con PDF, cálculo y snapshot de precios/método/técnica. | Solo el servidor calcula totales; SENA verificado = $0; editar el catálogo no cambia una cotización emitida. Descarga solo autorizada. | Implementado; **envío automático de la cotización por correo pendiente** |
| RF-07 | Cupón con cuentas oficiales activas, referencia y fecha límite, solo si el valor es mayor que cero. | Al aceptar una cotización de pago se emite un único cupón; cotización exonerada no crea cupón. | Implementado |
| RF-08 | Reporte de pago por transferencia, consignación o efectivo en caja, sin procesar dinero. | Comprobante JPG/PNG/PDF para los dos primeros; recibo de caja para efectivo; cupón vencido bloquea **nuevos** reportes. | Implementado |
| RF-09 | Verificación humana de pago y bloqueo de recepción hasta aprobación. | Solo administrador verifica; rechazo sin observación falla; sin solicitud pagada/exonerada la recepción responde 409. | Implementado |
| RF-11 | Asistencia a consultas frecuentes sobre el laboratorio. | El chatbot actual responde por reglas y consultas acotadas; no accede a datos ajenos. No presentar como IA generativa en producción. | Chatbot por reglas implementado; **IA generativa del borrador no disponible** |
| RF-12 | Instrucciones físicas de muestra tras aprobación de pago. | Notificación con cantidad, envase, conservación y plazo de traslado a partir de los ensayos. | Implementado |
| RF-13 | Aceptación de términos y firma digital antes de continuar. | Se guardan imagen de firma, nombre/documento, fecha/hora e IP; sin aceptación válida no se emite cupón ni se avanza. | Implementado |
| RF-14 | Plantillas de mensajes editables con variables y envíos por app/correo. | Editar plantilla afecta el siguiente envío; solo administrador edita; correo de recuperación usa plantilla y confirma entrega antes de avanzar. | Implementado |
| RF-15 | Aviso de cierre al cliente. | Solo con informe aprobado y encuesta completa la solicitud pasa a `Finalizada` y se notifica. | Implementado |
| RF-16 | Pre-solicitud con sugerencias de ensayos y selección confirmada. | Las sugerencias no se guardan como selección si el cliente no envía exámenes; se genera `PRE-AAAA-NNNN`. | Implementado |
| RF-17 / RF-19 | Recepción presencial y ficha de muestra con entrega, empaque, cantidad, recolección y temperatura cuando aplique. | Solo administrador registra; con ensayo que requiere frío, falta de temperatura = 400; estado inicial `Aceptada` o `En observación`. | Implementado |
| RF-18 | Identificación A1 (SENA verificado) / A2 (externo) y turno correlativo diario. | Códigos y turnos atómicos y consecutivos, no aleatorios ni suministrados por el cliente. Cola A1 antes que A2, respetando turno dentro de cada grupo. | Implementado |
| RF-20 | Rechazo de muestra con motivo del catálogo, evidencia opcional, acta y decisión de reenviar/recoger. | Sin motivo parametrizado falla; muestra queda `Rechazada` y etapa `Cancelada`; se notifica al dueño. | Implementado |
| RF-21 / RF-22 | Rótulo 58/80 mm y hoja de trabajo A4 con código ciego. | Documentos técnicos imprimibles contienen código y ensayos, **sin** nombre, correo ni documento del cliente. | Implementado; el ciego es del documento, no de un rol Analista |
| RF-23 / RF-24 | Etapas, avance, hitos notificados y historial inmutable. | Transición inválida = 409; re-ensayo sin justificación = 400; `HistorialMuestra` no permite edición ni borrado. | Implementado |
| RF-25 / RF-26 | Informe aprobado y PDF protegido por encuesta completa. | No aprobado = 409; sin encuesta completa = 403 `ENCUESTA_PENDIENTE` aun con URL directa; cliente ajeno no descarga. | Implementado |
| RF-27 / RF-28 / RF-29 | Dashboard administrativo; asignación, reasignación y reapertura motivadas; consulta de identidad con reautenticación y auditoría. | Sin motivo no se reasigna/reabre; reapertura solo desde `Finalizada`; consultar datos del cliente exige contraseña y motivo y crea historial. | Implementado |
| RF-30 / RF-31 | Indicadores y reportes JSON/CSV/XLSX/PDF; configuración auditada de catálogo, cuentas, plantillas y parámetros. | Solo administrador consulta reportes globales y modifica configuración; cambios registran autor y valores antes/después. | Implementado |
| RF-32 | Alertas de muestras/cupones retrasados y recuperación de correos pendientes. | Umbral configurable, exclusión de ciclos cancelados/rechazados y marca para evitar alertas repetidas. | Implementado |
| RF-33 | «Mis pagos» con estado, historial y motivo de rechazo. | Cliente ve solo sus pagos y cambios; reintento de pago rechazado crea hoy un registro nuevo. | Implementado; **enlace explícito entre reintentos pendiente** |

**Funciones transversales también existentes:** PQR (`Abierta → En revisión → Resuelta → Cerrada`, con respuesta obligatoria al resolver); notificaciones por app y correo; panel de administración. No se asignan números RF nuevos a estas funciones.

## 6. Reglas de negocio no negociables

1. No recibir ni procesar muestras sin pago aprobado o exoneración válida. El pago es manual y externo a la plataforma.
2. Exoneración $0 y A1 únicamente para SENA verificado; el alta pública siempre inicia como `EXTERNO`. Según la decisión vigente, el servidor reconoce `tipoUsuario === 'SENA'` **o** verificación SENA `Aprobada`.
3. Códigos `PRE/COT/CUP-AAAA-NNNN`, `A1/A2-AAAA-NNNN` y turnos diarios se asignan de forma consecutiva y atómica.
4. `HistorialMuestra` y registros de auditoría no se editan ni borran. La cotización conserva un snapshot de precio.
5. Cliente solo puede acceder a recursos propios; rol y estado los controla el servidor. Documentos técnicos de código ciego nunca revelan identidad.
6. Des-anonimizar exige contraseña, motivo y registro de auditoría; rechazar un pago exige observación; rechazar una muestra exige motivo parametrizado; re-ensayo exige justificación.
7. Ningún informe se descarga sin aprobación y encuesta completa al 100 %.

## 7. Requisitos no funcionales

El documento fuente enumera **RNF-01, 02, 03, 04, 06, 07, 08 y 09; no contiene RNF-05**. Los umbrales que siguen son objetivos del borrador, **no métricas medidas ni certificadas**.

| ID | Objetivo / criterio verificable | Situación documentada |
|---|---|---|
| RNF-01 | Privacidad: vistas de trabajo y rótulos sin identidad; archivos sensibles accesibles solo por endpoints autorizados. | Código ciego en hoja/rótulo; binarios persistidos en GridFS. El administrador sí ve identidad por su función. |
| RNF-02 | Visibilidad de estado de pago; objetivo original: decisión en menos de 24 horas hábiles desde el reporte. | «Mis pagos» e historial existen. El plazo depende de revisión humana; **no hay evidencia de SLA garantizado**. |
| RNF-03 | Interfaz usable en móvil y escritorio; objetivo original: registro presencial de una muestra en menos de 3 minutos. | Vue 3 + Quasar y formularios de recepción; **falta medición de tiempo/usabilidad**. |
| RNF-04 | Objetivo: 95 % de peticiones API < 2 s; respuestas de asistente y estados en ~2–3 s. | Hay índices y paginación opcional; **no consta prueba de carga ni percentil medido**. Considerar arranque en frío del despliegue por separado. |
| RNF-06 | Rótulos térmicos imprimibles en 58 y 80 mm. | HTML de impresión para ambos tamaños. |
| RNF-07 | JWT, autorización por rol, propiedad de registros y validación de escritura. | Rutas protegidas; sin token se espera 401, con rol/propiedad insuficiente 403. |
| RNF-08 | Prioridad A1/A2 y actualización rápida de la cola, objetivo original < 1 s. | Ordenamiento por prioridad/turno disponible; **no afirmar WebSockets ni latencia < 1 s sin medición**. |
| RNF-09 | Notificaciones multicanal sin bloquear el flujo normal de negocio, con reintentos. | Cola persistente de correo con reintentos; **excepción deliberada:** recuperación de contraseña espera entrega de correo y falla si no puede enviarlo. |

**Seguridad y operación:** contraseñas hasheadas, códigos/tokens de recuperación hasheados y con vencimiento; límites de carga (5 MB, JPG/PNG/PDF), rate-limit en autenticación, CSP y API same-origin `/api`. Los documentos privados se sirven mediante autorización, no por enlace público. El correo principal previsto es Gmail API OAuth2; existen alternativas HTTP/SMTP. No almacenar credenciales en código o en este PRD.

## 8. Estados, datos e interfaces clave

- **Solicitud:** `Pre-solicitud → Cotizada → Pendiente de pago → Pagada → En proceso → Finalizada`; la exonerada salta de cotizada a pagada tras la aceptación. Existen salidas terminales de no aceptación/cancelación según la máquina vigente.
- **Cotización:** `Enviada → Aceptada | No aceptada`. **Pago:** `Pendiente de verificación → Pagado | Rechazado`.
- **Muestra:** nace `Aceptada` o `En observación` en recepción; `Recibida` queda como valor histórico. Rechazo termina en etapa `Cancelada`; re-ensayo exige justificación.
- **Informe:** `En revisión → Aprobado`. **PQR:** `Abierta → En revisión → Resuelta → Cerrada`, con posibilidad de volver de `Resuelta` a `En revisión`.
- **Datos principales:** `Usuario`, `VerificacionSena`, `Examen`, `Solicitud`, `Cotizacion`, `CuponPago`, `Pago`, `Muestra`, `HistorialMuestra`, `Rechazo`, `Informe`, `Encuesta`, `Inconformidad`, `Notificacion` y auditoría de configuración. Las decisiones de estado, exoneración, precio, prioridad y códigos son del servidor.
- **Canales:** SPA web en español y API `/api`; PDF de cotización e informe protegido; rótulo y hoja HTML imprimibles; avisos en app/correo. El frontend de producción se sirve desde el backend en el mismo origen.

## 9. Prioridades de evolución y validación pendiente

| Prioridad | Tema | Condición de cierre propuesta |
|---|---|---|
| Alta | Revisar y medir privacidad, propiedad, bloqueo de pago y descarga protegida en pruebas de regresión. | Casos automatizados demuestran 401/403/409 según corresponda, sin filtración de datos ni bypass de RF-09/RF-26. |
| Media | Enviar cotización por correo, brecha señalada en la memoria. | Entrega a destinatario autorizado sin exponer PDF público y con registro de resultado. Requiere definición funcional antes de implementar. |
| Media | Relacionar reintentos de un pago rechazado con el anterior. | Historial permite seguir el reintento sin alterar el registro rechazado; requiere decisión de modelo. |
| Media | Medir metas RNF-02/03/04/08. | SLA operativo acordado, pruebas de usabilidad/carga y evidencia de latencia de cola. |
| Por decidir | IA generativa frente al chatbot por reglas. | Decisión explícita de alcance, coste, privacidad y fuente de conocimiento antes de anunciar RF-11 como IA. |
| Operativa | Rotar credenciales Atlas si fueron compartidas y revisar vulnerabilidades de desarrollo aceptadas. | Rotación verificada fuera del repositorio; revisión documentada de dependencias. |

## 10. Criterios generales de entrega

- Probar el flujo externo completo (registro → cotización → firma → cupón → pago reportado → aprobación → recepción → análisis → informe → encuesta → descarga → cierre) y la variante SENA exonerada sin cupón ni pago.
- Cubrir errores y propiedad: cliente ajeno = 403, transición inválida = 409, solicitud no pagada = 409, encuesta pendiente = 403 `ENCUESTA_PENDIENTE`; validar 400 en entradas obligatorias.
- Comprobar consecutividad/atomicidad de códigos y turnos bajo concurrencia, y que cambiar el precio del catálogo no altera cotizaciones previas.
- Verificar que hoja/rótulo no contienen identidad y que ni historial de muestras ni auditorías admiten modificación/borrado.
- Para cada entrega de código, ejecutar pruebas backend (`npm test`, `npm run verificacion`) y, si se modifica el frontend, `npm run build` para actualizar también `BACKEND/public`. Estas comprobaciones **no se ejecutaron al redactar este documento**.

## 11. Fuentes y criterio de vigencia

1. `DOCUMENTACION/Requerimientos/REQUERIMIENTOS_LABORATORIO Borrador 4.docx` — RF-01..RF-33 (con saltos 03 y 10) y RNF-01..RNF-09 (sin 05); propuesta original, no implementación garantizada.
2. [MEMORIA_PROYECTO.md](./MEMORIA_PROYECTO.md), secciones 2, 5, 7–9 — flujo, invariantes, decisiones más recientes y avances. La sección de matriz histórica de cuatro roles no describe la autorización actual.
3. [REGLAS_NEGOCIO.md](./REGLAS_NEGOCIO.md) — reglas de negocio y criterios de aceptación; algunas referencias a Analista/Recepcionista y almacenamiento en `uploads/` son históricas.
4. [BITACORA.md](./BITACORA.md) y `BACKEND/src/routes/index.js` — cambios posteriores, incluida la simplificación a dos roles y el chatbot por reglas.
5. Formularios institucionales `DOCUMENTACION/0015-2026.xlsx` (recepción) y `0041-2026V1.xlsx` (oferta), incorporados según ADR de noviembre de 2026.

**Control de cambios:** este documento consolida requisitos y decisiones existentes; no introduce una nueva regla de negocio ni reemplaza el ADR del proyecto.
