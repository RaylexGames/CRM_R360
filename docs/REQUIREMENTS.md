# Matriz de trazabilidad

[Comentarios de validación operativa del 8 de diciembre](VALIDACION-OPERATIVA-2026-12-08.md).

## Fuentes

- [DESARROLLO SISTEMA V2.xlsx](<fuentes/DESARROLLO SISTEMA V2.xlsx>), original de 14 hojas. SHA-256 `7753441ea46714ccee92a9811fea5141cfb8284513260683a49770afdafd7fe5`.
- [Contrato y anexos A–E](contratos/Contrato_R360.md) y [cotización](cotizaciones/Cotizacion_R360.md).
- Copia recibida `DESARROLLO SISTEMA V2 (1).xlsx`, SHA-256 `fe82d64c14b5a1d04424d757eedbd50365ae07521f48278e3ef03ae07b61330c`. Mantiene las mismas 14 hojas. La comparación de celdas con contenido detectó cambios en seis hojas. En `GESTORIA` solo cambia `C25`, que añade «REASIGNACIÓN». La versión definitiva para las otras hojas queda por confirmar.
- Procedimiento recibido `PROCEDIMIENTO RECEPCIÓN, ASIGNACIÓN Y SEGUIMIENTO JURÍDICO R360 (1).doc`, SHA-256 `dc0845af5bf742e102fd0fc43532e11aba7b6bf59ca9307979902286c28b31de`.
- `R360_WORKFLOW_ENGINE.md` v1.0, notas de trabajo recibidas el 1 de diciembre de 2026, SHA-256 `02add3a849d41549dbe18195fc5b4a68c79a0ed0a8d5e69822cac5093ac0ae3a`. Se contrastan sus reglas con las fuentes del cliente. Las propuestas de implementación quedan sujetas a validación.
- `R360_Tecnologias.docx`, pendiente de recepción.

## Gestoría Vehicular

Las referencias pertenecen a la hoja `GESTORIA`. La columna de aceptación describe qué debe poder verificarse en cada entrega. [Campos por etapa](CAMPOS-GESTORIA.md)

| ID | Fuente | Requisito y aceptación | Estado |
| --- | --- | --- | --- |
| GV-01 | A4:B17 | Guardar datos de cliente y generar fecha y folio `GV-AÑO-CONSECUTIVO`. Seleccionar persona moral y recuperar su ID/RFC, o capturar persona física y generar ID. Capturar reportante, teléfono, correo, origen de pago y observaciones. | Captura y persistencia de nombre y correo del reportante, teléfono de 10 dígitos, origen de pago y observaciones. La bandeja muestra fecha de alta y folio automático, con búsqueda por varios campos. Pendientes el catálogo de clientes corporativos y los identificadores de cliente. |
| GV-02 | A20:C25, A75:A86, C75:C106 | Seleccionar de 1 a 6 trámites del catálogo y mostrar lo seleccionado. Elegir entidad, municipio y gestor autorizado. | Validación de cantidad y tipo implementada. El Excel aporta 12 tipos y 32 entidades. El responsable del proyecto confirmó que un gestor puede crear y administrar varios trámites. Municipio en texto disponible. Catálogo de municipios, padrón de gestores y reasignación de gestor (C25 de la copia recibida) pendientes. |
| GV-03 | A28:B34 | Capturar serie o VIN obligatorio y placa opcional, marca, modelo, año y propietario. | Captura y persistencia de VIN, placa, marca, modelo, año y propietario. Las dos filas de propietario se representan con un campo mientras se confirma si son equivalentes. |
| GV-04 | A37:F46, A62:A65 | Registrar original, copia o sin entregar con observaciones. Detallar identificación y años de tenencia. Adjuntar archivos y comprobante de depósito. | El gestor responsable puede guardar las nueve categorías, cargar archivos privados y vincular el comprobante de depósito en un pago. Pendientes las reglas de completitud por trámite. |
| GV-05 | A48:B48, E75:E84, A59:C64 | Seleccionar estatus del catálogo y registrar historial con fecha, usuario y movimiento. Verificar expediente completo y conclusión. | El candidato permite avanzar por trámite, revisar evidencias, entregar, concluir y reabrir. Conserva identidad, fecha y motivo. Pendientes la validación de condiciones específicas y la identificación nominal visible. |
| GV-06 | A51:C58 | Registrar costos gubernamentales, honorarios, anticipos, saldo, método, fecha y factura. | Registro manual con importe en centavos, referencia, saldo informado y archivo. Pendientes cálculo, conciliación y emisión fiscal. |
| GV-07 | A67:A71, contrato A.1 y A.2 | Administrador, Supervisor, Gestor y Cliente–Usuario con visibilidad y acciones por cuenta. | El API aplica permisos de alta, consulta y corrección. La bandeja común requiere permisos de consulta y edición. El detalle, la corrección y el registro documental corresponden al gestor responsable. Pendientes los límites de Supervisión y Cliente–Usuario. [Matriz](ACCESS-MATRIX.md) |

## Asistencia Legal Automovilística

El primer tramo, de recepción al turnado de Cabina, está descrito en el [recorrido y campos de Cabina](CABINA-ASISTENCIA.md).

| Fuente operativa | Requisito confirmado | Pendiente de validación |
| --- | --- | --- |
| Procedimiento, alcance y recepción | Cabina identifica la cuenta, abre el expediente y registra los datos del evento. | Campos exigibles por cuenta y manejo de alertas. |
| Procedimiento, búsqueda, asignación y monitoreo de contacto | Buscar abogado por cobertura y disponibilidad, registrar aceptación, salida, llegada y contacto. La asignación de abogado conserva el seguimiento en Cabina hasta el turnado. | Hito inicial del objetivo condicionado de arribo de 60 minutos y excepciones. |
| Procedimiento, monitoreo de la persona detenida | Cabina registra el seguimiento con el abogado cada 4 horas. Pasadas 24 horas, cada 8 horas o según instrucción del abogado y coordinador, hasta la liberación. | Anclaje de plazos, tratamiento de datos incompletos y escalaciones. |
| Procedimiento, asignación para cita | Enlazar abogado y usuario, entregar el asunto a Coordinación y cambiar el expediente de Cabina a Trámite. | Reglas de turnado presencial, evidencias de cierre y rol de visto bueno. |

## Índice de las demás hojas

| Hoja | Área y referencias iniciales | Pendiente |
| --- | --- | --- |
| VIDEO 1 DETALLE EXPEDIENTE | Filas 2–29. Búsqueda, alta en cabina, detalle, coberturas, subservicios y PDF. | Estructura de programas, ejemplo de cobertura y formato PDF. |
| PLANTILLA 2 | Filas 3–19. Captura y reutilización de datos de conductor, vehículo y ajustador; detención, liberación y audiencias. | Formatos de póliza y siniestro por cuenta. |
| PLANTILLA 3 | Filas 4–26. Alertas, hechos, daños, delitos y participantes repetibles. | Criterios de alertas, destinatarios y significado de límites. |
| VIDEO 2 PROVEEDOR | Filas 1–7. Registro y asignación de abogados por cobertura, horario, prioridad y tiempos de contacto. | Municipios, criterios de prioridad y excepciones. |
| MONITOREO | Filas 6–24. Personas, domicilio, recuperación de daños, pagos y facturación. | Reglas de parcialidades y responsabilidades. |
| SEGUIMIENTO LEGAL | Filas 1–174. Búsqueda operativa, supervisión, actuaciones, llamadas, fianzas, cauciones, recuperaciones, pagos, cierre y diligencias. | Transiciones, soportes, vistos buenos y tabuladores. |
| DEFENSA Y REC CIVIL | Filas 8–63. Siniestro, demanda, actuaciones, tercero, vehículo y expedientes. | Portafolio posterior. |
| MEDIACIÓN | Filas 8–38. Siniestro, personas, vehículos, asignación, documentos, conciliación, identificación, registro y cierre. | Alta, folio y consulta en el primer incremento. Seguimiento posterior pendiente. |
| APODERADO LEGAL | Hoja vacía. | Pendiente de definición. |
| ROBO | Hoja vacía. | Pendiente de definición. |
| LOCALIZACIÓN DE VEHÍCULO ROBADO | Hoja vacía. | Pendiente de definición. |
| COBRANZA JUDICIAL | Hoja vacía. | Pendiente de definición. |
| CONDUSEF | Hoja vacía. | Pendiente de definición y de diferenciar recorridos de los meses 3 y 5. |

## Requisitos transversales

| ID | Fuente | Aceptación prevista |
| --- | --- | --- |
| TR-01 | Contrato A.1–A.2 y A.5, cotización §5 | Gestoría verifica reintentos, revisión concurrente y separación por cuenta en la captura inicial. El manifiesto PWA y sus iconos se prueban con Playwright. Pendientes la instalación en dispositivos físicos, trazabilidad funcional, tareas, fotos a PDF y controles de completitud. |
| TR-02 | Contrato A.3, cotización §§3 y 5 | Verificar recepción, asignación, monitoreo y cierre de Asistencia Legal. Revisiones cada 4 horas y luego cada 8 después de 24 horas o conforme a instrucción registrada. Medir por separado arribo condicionado y activación crítica. |
| TR-03 | Contrato A.4 y A.6–A.8, cotización §§3, 5 y 7 | Verificar ampliaciones, API versionada, intercambio, exportación y validación por cuenta. Entregar guías, diseños, inventario y capacitación. |
| TR-04 | Contrato §9 y anexos B y E, cotización §§3 y 7 | Registrar arranque, versión, evidencia, aceptación expresa y transferencia. |
| TR-05 | Contrato §§8, 12–13 y anexos C y D, cotización §§6 y 8 | Verificar separación de ambientes, permisos, protección de datos, operación, capacidad y restauración con parámetros aprobados. |
