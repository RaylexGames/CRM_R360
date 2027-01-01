# Campos por etapa de Gestoría Vehicular

Referencia operativa del CRM Legal R360. Los rangos pertenecen a la hoja `GESTORIA` de [DESARROLLO SISTEMA V2.xlsx](<fuentes/DESARROLLO SISTEMA V2.xlsx>). La versión recibida añade «REASIGNACIÓN» en `C25`. Esta matriz acompaña el flujo funcional y describe qué captura cada persona y qué completa el sistema. [Trazabilidad del proyecto](REQUIREMENTS.md)

La ficha muestra el responsable, el estado y la siguiente acción de cada trámite. En **Datos del expediente** se revisan y completan los datos de la solicitud. En **Documentos** se registra lo recibido y se adjuntan archivos. En **Seguimiento** se actualizan los estados de cada trámite, se registran pagos y se concluye el expediente. Se puede volver a cualquiera de las pestañas durante la gestión.

## Alta de solicitud

| Campo | Fuente | Captura y regla | Disponible en esta entrega |
| --- | --- | --- | --- |
| Reporte o folio | A4:B4, A17 | Se genera al guardar. Formato `GV-2026-0000001`. El mismo intento recupera el mismo folio. Se adopta un consecutivo por cuenta y año, con corte en Ciudad de México. | Sí |
| Fecha de apertura | A14:C14 | El sistema registra la fecha. La bandeja la muestra en horario de Ciudad de México. | Sí |
| Tipo de cliente, nombre, ID, RFC, CURP | A5:C10 | Persona física por captura manual. Persona moral desde catálogo con ID y RFC autocompletados. La hoja prevé ID generado y campo CURP habilitado para persona física. | El alta distingue persona física (nombre y CURP) y moral (razón social y RFC manuales). Los expedientes anteriores pueden clasificarse desde su ficha. Pendientes los ID y el catálogo con autocompletado. |
| Persona que reporta, teléfono, correo | A11:D13 | El teléfono de 10 dígitos es requerido en la captura inicial. Nombre y correo de quien reporta se habilitan bajo datos de contacto. | Sí |
| Tipo de pago de derechos y observación | A15:C16 y revisión operativa del 11 de diciembre | Campo opcional con cliente corporativo, fondo, usuario o financiado. Observación libre en la misma sección. | Sí |
| Número y tipos de trámites | A20:C21, A75:A86 y revisión operativa del 11 de diciembre | Seleccionar directamente de 1 a 6. El listado incluye Certificación de tenencias, Servicio a domicilio y Pago de multas o infracciones. | Sí |
| Estado y municipio | A23:B24, C75:C106 | Seleccionar un estado entre las 32 entidades. El municipio se elige de un catálogo dependiente del estado. | Estado disponible. Municipio pendiente. |
| Serie o VIN y placa | A28:B29 | Serie o VIN requerido. Placa opcional. | Sí |
| Marca, modelo, año y propietario | A30:B34 | Campos opcionales desplegables. Año de cuatro dígitos. Las dos filas de propietario se representan con un campo hasta confirmar su significado. | Sí |

La captura se organiza en **Alta de expediente**, **Datos del vehículo** y **Trámites solicitados**. Se puede abrir cada apartado en cualquier orden. Si falta un dato obligatorio, el formulario abre el apartado correspondiente. Después de guardar, cualquier usuario con permisos de toma puede continuar desde **Tomar la solicitud guardada**.

## Bandeja, asignación y corrección

| Campo o control | Fuente | Captura y regla | Disponible en esta entrega |
| --- | --- | --- | --- |
| Folio, fecha, entidad y trámites | A4, A14, A17, A20:C23 y revisión operativa del 11 de diciembre | Buscar por texto, folio o identificador y filtrar por fecha de apertura en Ciudad de México. Filtrar todos, propios o disponibles. La bandeja común muestra el resumen operativo. El gestor responsable ve el nombre del cliente. | Sí |
| Gestor asignado | A25:C25 | El gestor autorizado toma una solicitud de la bandeja común. La solicitud sale de **Disponibles** y aparece en **Mis expedientes** del responsable. **Todos** combina los propios con los disponibles para ese gestor. El sistema registra responsable, acción y hora. | Sí |
| Liberación y reasignación | A25:C25, A59:C60 | **Liberar expediente** advierte que otro gestor podrá tomarlo y exige un motivo y confirmación. El expediente vuelve a **Disponibles** con los datos, documentos y avances guardados. **Historial de asignación** muestra fecha, acción y motivo, e indica si el movimiento fue propio o de otro gestor. | Liberación y nueva toma disponibles. Pendientes transferencia directa y rescate por Supervisión. |
| Datos del expediente | A7:A16, A20:A24, A28:A34 | El responsable corrige los campos ya habilitados. La revisión detecta cambios simultáneos y protege contra el guardado de una ficha desactualizada. | Sí |

## Recepción documental

Las nueve filas admiten `Original`, `Copia` o `Sin entregar` y observaciones. `Por registrar` representa una fila pendiente de captura. El gestor a cargo guarda la lista por expediente y el sistema registra cuándo se actualizó. Las notas de identificación y tenencia son exigibles al registrar un original o una copia.

En **Archivos adjuntos**, dentro de **Documentos**, se pueden subir PDF, JPG o PNG privados de hasta 5 MB por archivo. Cada archivo tiene una categoría. La lista registra la recepción del documento y se guarda de forma independiente.

| Documento o control | Fuente | Dato que se captura | Disponible en esta entrega |
| --- | --- | --- | --- |
| Factura | A38:E38 | Forma de recepción y observación. | Sí |
| Carta factura | A39:E39 | Forma de recepción y observación. | Sí |
| Pedimento | A40:E40 | Forma de recepción y observación. | Sí |
| Identificación | A41:F41 | Forma de recepción y tipo de identificación entregada. | Sí |
| Comprobante de domicilio | A42:E42 | Forma de recepción y observación. | Sí |
| Tarjeta de circulación | A43:E43 | Forma de recepción y observación. | Sí |
| Pagos de tenencia | A44:F44 | Forma de recepción y años cubiertos cuando se entregan. | Sí |
| Contrato de venta o responsiva | A45:E45 | Forma de recepción y observación. | Sí |
| Otros | A46:E46 | Forma de recepción y observación. | Sí |
| Adjuntos, comprobante de depósito y expediente completo | A62:A65 | El responsable puede cargar y descargar PDF, JPG y PNG privados. Puede vincular un comprobante al registrar el pago. | Archivos disponibles. La verificación de completitud es manual por trámite mientras se acuerdan los requisitos. |

## Seguimiento, pagos y cierre

En **Evidencias y comprobantes** se consultan los mismos archivos del expediente. Después de subir un resultado o evidencia de entrega, se selecciona ese archivo al cambiar el estado del trámite. Los comprobantes de depósito y las facturas del servicio se pueden asociar a movimientos de **Pagos y facturación**.

| Campo o control | Fuente | Captura y regla operativa | Disponibilidad |
| --- | --- | --- | --- |
| Estatus del trámite | A48:B48, E75:E84 | Cada trámite inicia Recibido. Pasa por verificación documental, proceso, revisión y entrega. Se registra motivo y se exige archivo al enviar a revisión o entregar. Los hitos económicos van en Pagos y facturación. | Recorrido disponible en el candidato. Pendientes las reglas definitivas por cuenta, entidad y trámite. |
| Costos gubernamentales, honorarios, anticipos y saldo | A51:C55 | Registrar importes y fechas a nivel expediente. El último saldo informado se consulta en la misma sección. | Captura manual. Pendientes fórmula de saldo, conciliación y alcance por trámite. |
| Método, fecha, factura y comprobante de depósito | A56:C58, A65 | Registrar fecha, método y referencia según el concepto. Vincular el comprobante o la factura cuando aplique. | Registro de datos y archivos disponible. Emisión fiscal y conciliación pendientes de reglas. |
| Fecha, usuario y movimiento del historial | A59:C60 | Se registra identidad autenticada, fecha, cambio y motivo cuando corresponde. El expediente conserva el historial de asignación y el de seguimiento. | Disponible y paginado. Pendiente el nombre visible de otros actores. |
| Expediente completo y concluido | A63:A64 | La revisión documental se registra por trámite. El gestor autorizado concluye cuando todos están entregados o cancelados. Puede reabrir con motivo y devolver un trámite a gestión. | Implementado para validación. Condiciones financieras y documentales específicas pendientes de aprobación. |
| Perfiles | A67:A71 | El responsable gestiona y registra. El permiso de revisión habilita la cola de su cuenta y los archivos de resultado durante la revisión. El permiso de cierre se añade expresamente al gestor responsable. | Habilitación por membresía. Pendientes la administración de perfiles y el portal del cliente. [Matriz de acceso](ACCESS-MATRIX.md) |

## Prueba de aceptación operativa

1. En un usuario de pruebas, abrir **Nueva solicitud** y guardar un caso ficticio con los campos obligatorios. Anotar el folio que confirma la aplicación.
2. Buscar por folio en **Disponibles**. Verificar que el resumen muestre fecha, entidad y trámites. Tomar el expediente.
3. Comprobar que el caso salió de **Disponibles**. Abrirlo desde **Mis expedientes** y corregir un dato. En **Documentos**, registrar una factura original, una identificación en copia con observación y tenencia sin entregar. Adjuntar el PDF ficticio de la factura.
4. Abrir **Liberar expediente** y cancelar. Confirmar que el gestor conserva la asignación. Volver a abrir la acción, escribir un motivo y confirmar. Comprobar que reaparece en **Disponibles**. Con otro gestor autorizado, tomarlo, comprobar los documentos guardados y consultar el motivo en **Historial de asignación**.
5. En **Seguimiento**, guardar la verificación de documentos, avanzar un trámite a **En proceso** y subir un **Resultado para revisión** en **Evidencias y comprobantes**. Enviarlo a revisión vinculando el resultado.
6. Con una identidad de revisión, abrir **Por revisar**, descargar el resultado y marcar el trámite **Listo** o devolverlo con motivo. El gestor puede continuar después de volver a abrir el expediente.
7. Registrar un pago y su comprobante. Cargar y vincular evidencia de entrega para marcar el trámite **Entregado**. Si hay varios trámites, comprobar que sus estados avanzan por separado.
8. Con permiso de cierre, concluir cuando todos los trámites estén entregados o cancelados. Comprobar que puedan consultarse archivos e historial. Reabrir con motivo si hay que rectificar y elegir el trámite que vuelve a gestión.
