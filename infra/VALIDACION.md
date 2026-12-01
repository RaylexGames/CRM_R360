# Primera publicación de CRM Legal R360

Propuesta inicial: un subdominio de validación con HTTPS y acceso restringido. El ambiente conserva la misma base de código que producción y usa una base de datos separada con datos sintéticos.

| Momento | Qué se necesita | Qué permite hacer |
| --- | --- | --- |
| Definir publicación | Dominio exacto, proveedor DNS, subdominio disponible y audiencia. Se propone `validacion.<dominio>`. | Identificar el destino y preservar los registros del sitio y correo existentes. |
| Dimensionar | Titular responsable de AWS, región aprobada, horario del ambiente y presupuesto mensual autorizado. | Estimar cómputo, RDS, balanceador y red, almacenamiento y monitoreo. La referencia de la cotización es MXN 4,000–6,500 mensuales para AWS. La configuración de validación requiere una estimación propia. |
| Autorizar acceso | Identidad federada AWS con MFA y rol de despliegue de alcance limitado. Confirmar quién puede administrar DNS. Invitar mediante los mecanismos del proveedor. | Preparar y validar infraestructura sin compartir credenciales por chat. |
| Habilitar acceso al producto | Definir quién revisa y qué puede hacer. Confirmar proveedor de identidad y responsables para habilitar capturistas y supervisores. | Proteger el ambiente y derivar la cuenta y permisos antes de conectar el guardado. |
| Activar dominio | Tras aprobación de recursos, validar ACM con el registro que emita AWS y apuntar el subdominio al balanceador. | Verificar TLS, acceso restringido, conectividad y recuperación. |

La ruta `/gestoria` se habilita con `R360_CAPTURE_REVIEW=true` para validar el formulario con datos ficticios. El servicio interno de NestJS persiste una captura válida y el expediente juntos en PostgreSQL. El guardado desde el navegador depende de identidad autenticada, membresía y permiso.

La publicación requiere aprobación antes de cambiar DNS o crear recursos facturables. Producción queda sujeta a la validación del flujo, aislamiento, seguridad, respaldos y capacidad conforme a los anexos comerciales.
