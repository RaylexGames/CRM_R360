# Prueba de los tres módulos en Validación

Usa expedientes y archivos de prueba. En Session Manager, el modo `desplegar` instala la revisión indicada y aplica la migración. El modo `operacion SUB` agrega los permisos de este recorrido a una membresía activa de Validación y conserva sus permisos actuales. Para una prueba con perfiles separados, asigna solo los permisos correspondientes y usa cuentas distintas.

| Módulo | Permisos para el recorrido |
| --- | --- |
| Gestoría Vehicular | `VEHICLE_CAPTURE_CREATE`, `VEHICLE_CAPTURE_READ`, `VEHICLE_CAPTURE_EDIT`, `VEHICLE_CAPTURE_REVIEW`, `VEHICLE_CAPTURE_CLOSE` |
| Asistencia Legal Automovilística | `AUTOMOTIVE_ASSISTANCE_READ` para consulta, `AUTOMOTIVE_ASSISTANCE_CREATE` y `AUTOMOTIVE_ASSISTANCE_OPERATE` para Cabina, `AUTOMOTIVE_ASSISTANCE_COORDINATE` para Trámite y `AUTOMOTIVE_ASSISTANCE_APPROVE` para el visto bueno |
| Mediación | `MEDIATION_CREATE` para apertura, `MEDIATION_READ` para consulta y `MEDIATION_OPERATE` para seguimiento y conclusión |

## Gestoría Vehicular

1. Abre y toma un expediente con dos trámites. En cada trámite confirma documentos, prepara el resultado y envíalo a revisión con su evidencia. Comprueba que el otro trámite conserva su estado.
2. Aprueba el resultado desde la bandeja de revisión y registra la entrega con su evidencia. También puedes cancelar un trámite con el permiso de revisión y un motivo.
3. En Seguimiento, registra por separado la entrega de derechos, la factura del cliente y los honorarios del proveedor. Actualiza importes comprobados y devueltos, o registra el pago de una factura desde **Actualizar un registro**. El saldo de cada entrega es el importe entregado menos el comprobado y el devuelto. El total de una factura es el subtotal más el IVA. El historial guarda cada cambio.
4. Concluye cuando todos los trámites estén entregados o cancelados. Los perfiles con permiso de cierre pueden reabrir el expediente.

## Asistencia Legal Automovilística

1. Cabina da de alta el siniestro, asigna a un abogado, confirma aceptación y registra el contacto. La ruta presencial incluye salida y arribo. Si hay detención activa, registra su seguimiento y liberación antes de turnar.
2. Turna a Coordinación con el nombre del responsable y la constancia de entrega. Coordinación registra las actuaciones, adjunta el soporte y envía la conclusión a visto bueno.
3. Con permiso de aprobación, revisa la constancia y aprueba para concluir, o devuelve el expediente a Coordinación con observaciones. Al concluir se conservan la bitácora y los adjuntos.

## Mediación

1. Abre el expediente, asigna al abogado y registra los documentos recibidos.
2. Registra la conciliación, la verificación de identidad y los datos legales disponibles. Si no hubo convenio, captura el motivo y cierra por esa vía.
3. Con convenio, registra el envío y visto bueno del cliente, monto y forma de pago. Adjunta el convenio firmado y registra la firma.
4. Registra la referencia y constancia del TSJ, o deja asentado por qué el registro no aplica. Registra la entrega al cliente y la conclusión. El expediente queda disponible para consulta.

Las constancias de Asistencia y Mediación admiten PDF, JPG y PNG de hasta 5 MB, con 30 archivos por expediente. Los registros del TSJ, firmas, pagos y vistos buenos son capturas del equipo sobre hechos ocurridos fuera del sistema. La asignación usa nombres capturados por el operador mientras se incorpora el directorio.

Fuentes funcionales. [Operación de Cabina](CABINA-ASISTENCIA.md) · [Comentarios de validación](VALIDACION-OPERATIVA-2026-12-08.md)
