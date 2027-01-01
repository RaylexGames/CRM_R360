# Cabina de Asistencia Legal Automovilística

El personal de Cabina recibe el siniestro, registra la asignación del abogado y da seguimiento hasta entregar el expediente a Coordinación. La aplicación muestra el módulo en **Sistemas** y en la navegación cuando la cuenta y la membresía autorizan el acceso. La ruta del módulo es `/asistencia`.

## Recorrido

1. **Recepción.** Captura cuenta o programa, siniestro, asegurado, tipo de atención, entidad, descripción y situación de detención. Cabina puede añadir póliza, teléfonos, conductor, ajustador, vehículo y referencias. El sistema asigna folio y fecha al guardar. La bandeja busca por coincidencia exacta de folio, siniestro o póliza.
2. **Asignación.** Una vez elegido el abogado según el directorio que maneje Cabina, registra el nombre y confirma la aceptación cuando la comunique. Cabina sigue a cargo del expediente.
3. **Contacto.** Para atención presencial registra salida y arribo, y confirma el contacto con el usuario. Para contacto o cita registra el enlace después de la aceptación. La bitácora guarda la fecha de cada registro y la identidad de quien lo realizó.
4. **Detención.** Si Cabina confirma una detención, registra seguimientos manuales y su liberación con nota. Un expediente con detención activa se conserva en Cabina. Los intervalos de cuatro y ocho horas se documentan en el procedimiento. Queda pendiente acordar desde qué momento se calculan y cómo se registran las excepciones.
5. **Turnado.** Después de confirmar el contacto, Cabina registra el nombre del coordinador y la constancia de entrega. El expediente queda **En trámite** y conserva la consulta de sus datos y bitácora. Coordinación recibe el expediente para el seguimiento legal.
6. **Seguimiento legal.** Coordinación registra actuaciones y adjunta las constancias. Para solicitar el cierre, registra el tipo, motivo y fecha de conclusión y selecciona una constancia del expediente.
7. **Visto bueno.** El perfil de aprobación revisa la propuesta y puede concluir el expediente o devolverlo a Coordinación con observaciones. La devolución conserva la propuesta y sus constancias en la bitácora.

## Campos y fuentes

| Punto | Captura disponible | Fuente |
| --- | --- | --- |
| Recepción | Cuenta o programa, siniestro, póliza, asegurado, teléfono, tipo de atención y descripción. Folio numérico a partir de 200001 por cuenta como convención del candidato. | Procedimiento, apertura del expediente. `VIDEO 1 DETALLE EXPEDIENTE` filas 3–8 y 17–24. |
| Ubicación, personas y vehículo | Entidad, municipio o alcaldía, referencias, conductor, ajustador, sus teléfonos, vehículo y placas. Los datos por confirmar pueden incorporarse a la nota del movimiento correspondiente. | Procedimiento, apertura. `PLANTILLA 2` filas 8–19. |
| Asignación y contacto | Nombre del abogado, confirmación de aceptación, salida, arribo, contacto y notas. | Procedimiento, búsqueda y monitoreo del contacto. `VIDEO 2 PROVEEDOR` filas 3–7. |
| Detención | Situación declarada, lugar y autoridad cuando se conoce, notas sucesivas y liberación. | Procedimiento, monitoreo de la persona detenida. `PLANTILLA 2` filas 10–12. |
| Turnado | Coordinador y constancia de entrega, fecha, actor y cambio a En trámite. | Procedimiento, asignación para cita y alcance de Cabina. |
| Coordinación y cierre | Actuaciones, fecha legal, tipo y motivo de conclusión, constancias, envío a revisión, devolución y visto bueno. | Hoja `SEGUIMIENTO LEGAL`, filas 139–156. |

Los campos exigibles por cuenta, las alertas, el directorio con cobertura y disponibilidad, la métrica condicionada de arribo, las excepciones del turnado presencial y los catálogos de conclusión requieren validación con operación. El turnado de este candidato registra una entrega confirmada por Cabina. [Matriz de trazabilidad](REQUIREMENTS.md)

## Permisos de la cuenta

| Permiso | Acceso |
| --- | --- |
| `AUTOMOTIVE_ASSISTANCE_CREATE` | Alta y recibo con folio. |
| `AUTOMOTIVE_ASSISTANCE_READ` | Bandeja, datos y bitácora de la cuenta. |
| `AUTOMOTIVE_ASSISTANCE_OPERATE` junto con consulta | Asignación, movimientos de Cabina y turnado. |
| `AUTOMOTIVE_ASSISTANCE_COORDINATE` junto con consulta | Actuaciones, constancias y envío a visto bueno. |
| `AUTOMOTIVE_ASSISTANCE_APPROVE` junto con consulta | Devolución o aprobación del cierre. |

Para validar en AWS se aplica la migración y se asignan estos permisos explícitamente a la membresía de prueba. La sesión existente de R360 sirve como identidad del operador. El registro de un abogado o coordinador en un movimiento conserva su nombre declarado por Cabina. Sus accesos por expediente se definen en la matriz de perfiles. [Matriz de acceso](ACCESS-MATRIX.md)
