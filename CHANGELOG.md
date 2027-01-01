# Historial de cambios

## Operación de Gestoría, Asistencia Legal y Mediación

- Gestoría registra entrega y comprobación de derechos, factura del cliente y honorarios del proveedor. Conserva el historial de comprobaciones y pagos.
- Asistencia incorpora actuaciones de Coordinación, constancias y un cierre sujeto a visto bueno, con devolución para correcciones.
- Mediación registra asignación, conciliación, visto bueno, firma, registro ante el TSJ cuando aplica, entrega y conclusión. Incluye cierre sin convenio. [Recorrido de validación](docs/OPERACION-TRES-MODULOS.md)

## Identificación del cliente en Gestoría

- El alta distingue persona física con nombre y CURP y persona moral con razón social y RFC. El formulario y la API validan el formato de la identificación.
- Los expedientes anteriores se pueden corregir y clasificar desde su ficha. Las bandejas no incluyen la CURP ni el RFC.

## Validación operativa · 8 de diciembre de 2026

- Gestoría amplía la búsqueda por cliente, vehículo y trámite, muestra el conteo de VIN de expedientes propios y permite capturar municipio. La factura queda al inicio de los documentos bajo una sección plegable.
- Mediación incorpora apertura, búsqueda y consulta de expedientes con permisos por cuenta.

## Mes 1 · Inicio de sesión después de salir

- R360 limpia las cookies de sesión y de inicio pendiente al salir. Cada inicio de sesión explícito pide autenticarse de nuevo en Cognito.

## Mes 1 · Cabina de Asistencia Legal Automovilística

- El panel abre el módulo de Cabina para las membresías autorizadas. Cabina captura siniestros, genera folios, consulta la bandeja y registra asignación, contacto, seguimiento de detenciones y entrega a Coordinación.
- El expediente queda en trámite después del turnado. Los movimientos se registran con fecha e identidad y se controlan mediante la revisión del expediente.

## Mes 1 · Ficha operativa de Gestoría

- La ficha organiza el trabajo en Datos del expediente, Documentos y Seguimiento. Documentos combina el registro de recepción con la carga de archivos, que también se pueden vincular a trámites y pagos en Seguimiento.
- Liberar expediente requiere motivo y confirmación. El historial de asignación se consulta por separado.

## Mes 1 · Permisos de toma de expedientes

- La migración concede al rol de la API el permiso para generar identificadores en el historial de asignación. CI comprueba el permiso con el rol restringido.

## Mes 1 · Panel modular de R360

- Inicio con navegación compartida, catálogo de sistemas y acceso a Gestoría Vehicular.
- Búsqueda por folio, contadores y expedientes recientes para el perfil autorizado, con acceso directo al alta y a las bandejas.
- Inicio de sesión desde el panel o desde la ruta del módulo. Asistencia Legal Automovilística se muestra como módulo en planeación.

## Mes 1 · Seguimiento, evidencias y conclusión de Gestoría

- Estados e historial por trámite. Bandeja de revisión con permiso de cuenta y evidencia accesible durante la revisión.
- Archivos privados de expediente, registro de movimientos y saldo informado, con referencia y comprobante.
- Entrega con evidencia, conclusión y reapertura con motivo e historial.

## Mes 1 · Operación diaria de Gestoría

- Alta rápida con datos opcionales desplegables y folio automático por cuenta y año. Búsqueda por folio y filtros para expedientes propios y disponibles.
- Ficha con corrección, recepción de los nueve documentos del Excel e historial de toma y devolución.
- Matriz de campos por etapa con referencias de la hoja GESTORIA y prueba de aceptación operativa.

## Mes 1 · Preparación de servidor

- Configuración de Docker Compose para un servidor con HTTPS y PostgreSQL externo.
- Configuración de TLS para el motor nativo de Prisma con el paquete CA de RDS.
- Registro del paso y código de error de inicio de sesión en el servidor web.
- Canje del código de Cognito según el flujo documentado con PKCE y registro de una referencia para identificar códigos repetidos.
- Autorización de Gestoría con un scope de recursos Cognito y verificación del cliente que recibió el token.
- Ambiente de validación publicado por HTTPS en AWS México Central. Inicio de sesión real y acceso a la bandeja de Gestoría confirmados desde otro equipo.

## Mes 1 · Toma y devolución de expedientes

- Bandeja común de nuevas capturas por cuenta. Toma exclusiva y devolución con motivo e historial.
- Acceso al detalle y a la corrección por responsable en la etapa de captura.

## Mes 1 · Bandeja de Gestoría

- Consulta paginada de expedientes con sesión, permiso de lectura y filtro por cuenta.
- Comparación de las dos copias del Excel y trazabilidad del procedimiento jurídico recibido.

## Mes 1 · Captura inicial de Gestoría

- Formulario de revisión de persona física con las validaciones del catálogo Gestoría.
- Persistencia interna de expediente y detalle en PostgreSQL por cuenta.
- Guía para preparar una publicación privada con dominio y HTTPS.

## Mes 1 · Base de Gestoría Vehicular

- Original del Excel, matriz de trazabilidad de 14 hojas e incógnitas por prioridad.
- Núcleo de expedientes por cuenta, módulo interno de Gestoría y validaciones de captura derivadas del Excel.
- Guía nativa para Windows y propuesta de infraestructura AWS.

## Sprint 00 · Fundación tecnológica

- Monorepositorio TypeScript con web Next.js, API NestJS y paquetes de base de datos, contratos e interfaz.
- PostgreSQL 17 con Compose y primera migración Prisma para cuentas.
- Endpoint versionado de salud, Swagger y portada con consulta real desde Next.js.
- Scripts de calidad, pruebas Vitest y Playwright, y flujo CI para Pull Requests.
- Guías de instalación y continuidad técnica.
