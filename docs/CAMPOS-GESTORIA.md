# Campos por etapa de Gestoría Vehicular

Referencia operativa del CRM Legal R360. Los rangos pertenecen a la hoja `GESTORIA` de [DESARROLLO SISTEMA V2.xlsx](<fuentes/DESARROLLO SISTEMA V2.xlsx>). La versión recibida añade «REASIGNACIÓN» en `C25`. Esta matriz acompaña el flujo funcional y describe qué captura cada persona y qué completa el sistema. [Trazabilidad del proyecto](REQUIREMENTS.md)

## Alta de solicitud

| Campo | Fuente | Captura y regla | Disponible en esta entrega |
| --- | --- | --- | --- |
| Reporte o folio | A4:B4, A17 | Se genera al guardar. Formato `GV-2026-0000001`. El mismo intento recupera el mismo folio. Se adopta un consecutivo por cuenta y año, con corte en Ciudad de México. | Sí |
| Fecha de apertura | A14:C14 | El sistema registra la fecha. La bandeja la muestra en horario de Ciudad de México. | Sí |
| Tipo de cliente, nombre, ID, RFC, CURP | A5:C10 | Persona física por captura manual. Persona moral desde catálogo con ID y RFC autocompletados. La hoja prevé ID generado y campo CURP habilitado para persona física. | Nombre manual. Pendientes el selector, los identificadores y el catálogo corporativo. |
| Persona que reporta, teléfono, correo | A11:D13 | El teléfono de 10 dígitos es requerido en la captura inicial. Nombre y correo de quien reporta se habilitan bajo datos de contacto. | Sí |
| Tipo de pago de derechos y observación | A15:C16 | Campo opcional de catálogo con cliente corporativo, fondo o usuario. Observación libre en la misma sección. | Sí |
| Número y tipos de trámites | A20:C21, A75:A86 | Seleccionar directamente de 1 a 6 entre los 12 tipos. La selección determina la cantidad y se conserva en el expediente. | Sí |
| Estado y municipio | A23:B24, C75:C106 | Seleccionar un estado entre las 32 entidades. El municipio se elige de un catálogo dependiente del estado. | Estado disponible. Municipio pendiente. |
| Serie o VIN y placa | A28:B29 | Serie o VIN requerido. Placa opcional. | Sí |
| Marca, modelo, año y propietario | A30:B34 | Campos opcionales desplegables. Año de cuatro dígitos. Las dos filas de propietario se representan con un campo hasta confirmar su significado. | Sí |

La captura rápida pide nombre del cliente, teléfono, serie o VIN, entidad y al menos un trámite. El resto queda a la vista cuando el operador expande la sección correspondiente. Puede volver a la bandeja y retomar el borrador mientras siga en la misma página.

## Bandeja, asignación y corrección

| Campo o control | Fuente | Captura y regla | Disponible en esta entrega |
| --- | --- | --- | --- |
| Folio, fecha, entidad y trámites | A4, A14, A17, A20:C23 | Buscar por folio exacto o identificador existente. Filtrar todos, propios o disponibles. En la bandeja común se muestra el resumen operativo. El gestor responsable ve el nombre del cliente. | Sí |
| Gestor asignado | A25:C25 | El gestor autorizado toma una solicitud de la bandeja común. El sistema registra responsable, acción y hora. Un solo gestor puede tomarla. | Sí |
| Devolución y reasignación | A25:C25, A59:C60 | La devolución exige motivo y vuelve a publicar la solicitud. Otro gestor puede tomarla. La ficha del responsable muestra fecha, acción y motivo, e indica si el movimiento fue propio o de otro gestor. | Devolución y nueva toma disponibles. Pendientes transferencia directa y rescate por Supervisión. |
| Datos del expediente | A7:A16, A20:A24, A28:A34 | El responsable corrige los campos ya habilitados. La revisión detecta cambios simultáneos y protege contra el guardado de una ficha desactualizada. | Sí |

## Recepción documental

Las nueve filas admiten `Original`, `Copia` o `Sin entregar` y observaciones. `Por registrar` representa una fila pendiente de captura. El gestor a cargo guarda la lista por expediente y el sistema registra cuándo se actualizó. Las notas de identificación y tenencia son exigibles al registrar un original o una copia.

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
| Adjuntos, comprobante de depósito y expediente completo | A62:A65 | Cargar archivos, vincular el comprobante de depósito y verificar expediente completo según requisitos aprobados. | Pendiente. |

## Seguimiento, pagos y cierre

| Campo o control | Fuente | Captura y regla operativa | Disponibilidad |
| --- | --- | --- | --- |
| Estatus del trámite | A48:B48, E75:E84 | La hoja enumera Recibido, Documentación completa, Documentación Incompleta, En proceso, Pagado, En revisión, Listo, Entregado, Cancelado y Facturado. Antes de habilitar cambios se necesita acordar transiciones, evidencias y permisos. | Catálogo en código. El cambio de estatus y su historial quedan pendientes. |
| Costos gubernamentales, honorarios, anticipos y saldo | A51:C55 | Registrar importes y fechas de pago. Saldo sujeto a la base de cálculo y alcance por expediente o por trámite. | Pendiente de reglas de captura y cálculo. |
| Método, fecha, factura y comprobante de depósito | A56:C58, A65 | Datos y evidencia del pago de derechos y de la facturación. | Pendiente de formato, permisos y carga de archivos. |
| Fecha, usuario y movimiento del historial | A59:C60 | Cada operación de seguimiento tendrá historial. La toma y la devolución ya guardan actor, fecha, acción y motivo cuando aplica. | Historial de asignación disponible para el gestor a cargo. Pendientes los demás eventos y la identificación nominal. |
| Expediente completo y concluido | A63:A64 | Verificar documentación y requisitos de los trámites, registrar conclusión y conservar evidencia de entrega. | Pendiente de criterios y autoridad de cierre. |
| Perfiles | A67:A71 | La hoja prevé Administrador, Supervisor, Gestor y Cliente–Usuario. La captura operativa usa permisos de alta, consulta y edición acotados a la cuenta y a su gestor responsable. | Permisos de captura disponibles. Pendientes los alcances de supervisión y de cliente. [Matriz de acceso](ACCESS-MATRIX.md) |

## Prueba de aceptación operativa

1. En un usuario de pruebas, abrir **Nueva solicitud** y guardar un caso ficticio con los campos obligatorios. Anotar el folio que confirma la aplicación.
2. Buscar por folio en **Disponibles**. Verificar que el resumen muestre fecha, entidad y trámites. Tomar el expediente.
3. Consultar **Mis expedientes** y corregir un dato. En **Documentos**, registrar una factura original, una identificación en copia con observación y tenencia sin entregar. Volver a abrir el expediente para comprobar que se conservaron.
4. Devolver el expediente con motivo y verificar que reaparezca en **Disponibles**. Con otro gestor autorizado, tomarlo y consultar la toma y la devolución en **Asignación e historial**.
