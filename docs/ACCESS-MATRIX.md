# Perfiles y acceso por expediente

La conversación de definición distingue perfiles de operación, aseguradoras, usuarios finales y abogados. El usuario confirmó que «módulo 1» se refiere a Asistencia Legal Automovilística.

## Reglas indicadas para el módulo de cabina y abogados

| Perfil o actor | Consulta | Operaciones indicadas |
| --- | --- | --- |
| Administrador | Consulta según el alcance de administración, pendiente de definir por cuenta o plataforma. | Perfil de superusuario. Alcance entre cuentas y acciones reservadas por confirmar. |
| Supervisor | Participa del principio general de consulta con alcance autorizado. | Acciones específicas por confirmar. |
| Gestor / Cabina | Consulta los expedientes necesarios para operar el proceso autorizado. | Crea solicitudes o expedientes, corrige información y aporta seguimiento durante la gestión. Confirmar cambios sensibles, reasignación y cierre. |
| Cliente / Aseguradora | Consulta las solicitudes y expedientes que le corresponden. | Puede presentar solicitudes con perfiles de su organización o mediante API. El alcance del acceso por aseguradora debe comprobarse en ambos canales. |
| Usuario final | Consulta su propio proceso y la información que se le puede mostrar. | Consulta de avance. Confirmar qué datos son visibles y cómo se acredita el vínculo con el expediente. |
| Abogado | Consulta expedientes en los que participa. | Registra actuaciones, observaciones y reportes. Puede avanzar el proceso cuando corresponda. Confirmar asignación y transiciones habilitadas. |

La aplicación debe combinar acción permitida y alcance del expediente. La membresía de una cuenta habilita únicamente las operaciones que se le asignen. Para aseguradoras, usuarios finales y abogados se comprobará además el vínculo correspondiente antes de exponer información. Una identidad de API operará dentro del alcance autorizado de la aseguradora.

## Aplicación inicial a Gestoría Vehicular

La hoja GESTORIA enumera Administrador, Supervisor, Gestor y Cliente - Usuario. El usuario confirmó que el Gestor puede crear, consultar y corregir expedientes de Gestoría. También puede crear y administrar nuevos trámites y llevar varios a la vez. Las filas A25 y A67:A71 contemplan la asignación de gestor y el módulo de permisos. Se implementaron permisos internos independientes de creación, consulta y corrección por cuenta para los campos disponibles de la captura inicial. La separación entre aseguradora y usuario final, el acceso por expediente y el perfil Abogado requieren confirmar su aplicación a Gestoría. Los permisos que amplían el alcance se incorporarán después de validar esa matriz.

Las capturas nuevas de Gestoría ingresan a la bandeja común de la cuenta. Las membresías activas de consulta y corrección pueden ver un resumen operativo y tomar expedientes disponibles. El detalle y la corrección quedan reservados al gestor que tomó el expediente. El responsable puede devolverlo con motivo para que otro gestor lo tome. La toma y la devolución registran actor y hora. Esta política aplica a la captura editable actual. Los permisos de otras etapas y la intervención de supervisión se definirán por acción.

Para la ronda de pruebas se prevén identidades separadas bajo el nombre Rob por perfil. Se usarán datos sintéticos. La creación de cuentas de prueba depende de conectar el proveedor de identidad y aprobar sus asignaciones. El correo real de recepción se configurará al invitar a los usuarios.

## Seguimiento en validación

| Permisos en la membresía | Alcance |
| --- | --- |
| Consulta y edición | El gestor responsable verifica documentos, avanza el trámite, registra movimientos y carga o descarga archivos. |
| Consulta y revisión, `VEHICLE_CAPTURE_REVIEW` | Permite revisar solicitudes pendientes de la misma cuenta y descargar archivos de resultado mientras tienen un trámite en revisión. Facturas y depósitos conservan el alcance del responsable. Cancelar fuera de revisión exige además ser responsable con edición. |
| Consulta y cierre, `VEHICLE_CAPTURE_CLOSE` | El gestor responsable puede concluir o reabrir con motivo. Se comprueban el estado y la revisión vigentes. |

Las membresías actuales conservan sus permisos. Para probar el recorrido completo se habilitan las acciones de revisión y cierre expresamente en las identidades sintéticas correspondientes.
