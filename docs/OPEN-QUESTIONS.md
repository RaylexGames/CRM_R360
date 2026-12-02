# Incógnitas y decisiones pendientes

| Prioridad e impacto | Pregunta | Trabajo que depende de la respuesta |
| --- | --- | --- |
| Alta · Gestoría | ¿El consecutivo de `GV-AÑO-CONSECUTIVO` es global o por cuenta? ¿Qué zona horaria define el cambio de año y qué debe ocurrir al reintentar el guardado? | Generar folios únicos y estables. |
| Alta · Gestoría | ¿Pueden dos trámites del mismo expediente tener gestores distintos? ¿Qué documentos y pagos se cruzan por trámite? ¿Qué requisitos exactos cambian por cuenta, entidad y tipo? | El candidato conserva un gestor por expediente, estados por trámite y archivos y pagos por expediente. La lista de requisitos y bloqueos automáticos depende de estas respuestas. |
| Alta · Gestoría | ¿Qué etapas permiten toma, devolución o edición? ¿Cómo recupera Supervisión los expedientes de un gestor ausente o inactivo y quién puede cerrar un trámite? ¿Qué puede hacer el Supervisor y cuál es el alcance de un Administrador entre cuentas? | Autenticación, membresías y permisos por acción. |
| Alta · Gestoría | ¿De dónde provienen los catálogos de municipios, clientes y gestores? ¿Cómo se mantienen sus altas y bajas? | Validación geográfica y carga de catálogos. La lista aportada se conserva tal como figura en el Excel. |
| Media · Gestoría | ¿Las dos filas de propietario representan el mismo dato? ¿Cómo se aplican los anticipos y se concilian pagos y facturas? ¿Cuál es la fórmula de saldo? | El candidato captura movimientos y saldo informado. Automatizar cálculo, conciliación o emisión depende de estas respuestas. |
| Alta · Asistencia | Validar la visibilidad del usuario final y las transiciones del abogado asignado. | Permisos por expediente, historial y seguimiento. [Matriz](ACCESS-MATRIX.md) |
| Alta · Asistencia | Con el procedimiento ya recibido, confirmar el hito inicial del objetivo de arribo, el anclaje de los seguimientos de detención, las excepciones de turnado presencial y las evidencias y responsables del cierre. | Diseño verificable de la segunda prioridad. El Excel menciona WhatsApp como canal y la decisión vigente excluye su integración. |
| Alta · Infraestructura | Entregar `R360_Tecnologias.docx` y aprobar cuenta responsable, región, presupuesto, retención, RPO/RTO y alcance de validación. | Estimación reproducible y despliegue AWS. |

Las dos copias del Excel difieren en `GESTORIA`, `SEGUIMIENTO LEGAL`, `PLANTILLA 2`, `PLANTILLA 3`, `VIDEO 1 DETALLE EXPEDIENTE` y `VIDEO 2 PROVEEDOR`. Confirmar cuál se usará como referencia definitiva para Asistencia antes de resolver diferencias de campos y formatos. [Fuentes](REQUIREMENTS.md)
