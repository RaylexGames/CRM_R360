# Modelo de datos

| Entidad | Persistencia | Relación |
| --- | --- | --- |
| Cuenta | `tenants` con identificador UUID y slug único. | Una cuenta tiene muchos expedientes. |
| Expediente | `cases` con clave primaria `(tenant_id, id)`, tipo de servicio y fecha de alta técnica. | La cuenta es obligatoria y PostgreSQL restringe su borrado si hay expedientes. |
| Tipo de servicio | Enum `CaseService` con `VEHICLE_MANAGEMENT`. | Identifica las reglas aplicables al expediente. |

El UUID del expediente es una clave interna. El folio operativo de Gestoría se incorporará cuando se valide la regla del consecutivo. Los bloques del Excel para cliente, vehículo, trámites, documentos y movimientos económicos serán especificaciones para las próximas migraciones. Las relaciones de negocio de una cuenta deberán usar el identificador de cuenta y la clave del registro cuando corresponda.

La primera captura de persona física se guarda en `vehicle_management_captures`, con una fila por clave `(tenant_id, case_id)`. Contiene nombre, teléfono de reporte, VIN, placa opcional, entidad y selección de trámites. Un alta interna escribe expediente y detalle en una operación anidada de Prisma. El alcance excluye temporalmente catálogos de clientes, folios operativos e historial por trámite.

El alta interna de una captura recibe un UUID generado antes del primer intento de guardado. La clave primaria de expediente `(tenant_id, id)` permite reutilizar ese UUID dentro de la cuenta. Un reintento con la misma captura normalizada devuelve el expediente existente. Si cambia la captura o el identificador corresponde a un expediente sin ese detalle, el servicio devuelve un conflicto. El UUID es interno. El folio `GV-AÑO-CONSECUTIVO` sigue sujeto a las reglas de negocio acordadas.

`tenant_memberships` vincula una identidad autenticada (emisor y sujeto del proveedor) con una cuenta. Cada membresía tiene un estado activo y permisos explícitos para crear y consultar capturas. Una membresía nueva sin permisos no autoriza operaciones. Las asignaciones a perfiles de negocio se definirán con la matriz de permisos antes del alta de usuarios.

Cada captura tiene una revisión numérica que empieza en cero. La corrección aumenta la revisión solo si coincide con la que leyó el usuario. La huella de la solicitud de alta queda separada de la versión editable. Permite repetir el alta original después de una corrección sin duplicar el expediente ni mostrar a quien solo puede crear la versión corregida.
