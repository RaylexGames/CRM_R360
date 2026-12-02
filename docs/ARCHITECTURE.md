# Arquitectura técnica

| Ubicación | Responsabilidad |
| --- | --- |
| `apps/web` | Next.js App Router, React y Tailwind. El panel consulta la API desde el servidor y valida el JSON con Zod. |
| `apps/api` | Monolito modular NestJS. API REST bajo `/api/v1` y Swagger configurable. |
| `packages/database` | Cliente Prisma con el adaptador PostgreSQL, modelo inicial y migraciones versionadas. |
| `packages/shared` | Contratos Zod y tipos TypeScript derivados. |
| `packages/ui` | Componentes compartidos con el patrón de shadcn/ui, empezando por el indicador de estado. |
| `infra` | Configuración de infraestructura conforme avance el proyecto. El Compose local está en la raíz. |

`HealthModule` consulta PostgreSQL mediante `DatabaseModule`. El health check comprueba que el usuario de la aplicación puede consultar la tabla `tenants` sin leer registros. Las respuestas de salud no se almacenan en caché ni incluyen resultados SQL o datos de cuentas.

Cada capacidad jurídica tendrá un módulo NestJS con sus controladores y servicios. Las capacidades transversales exportarán su interfaz de servicio a los módulos que la requieran.

## Aislamiento multicliente

`Tenant` representa la cuenta aislada. En los módulos que incorporen datos de negocio, las entidades y relaciones dependientes de una cuenta incluirán su identificador. Los servicios derivarán ese identificador de una identidad autenticada y una membresía autorizada. Para relaciones entre entidades de una cuenta se prevén claves compuestas que impidan asociaciones cruzadas, además del filtro de cuenta en consultas y operaciones de archivos. Sprint 00 crea la tabla inicial. La autenticación, las políticas de autorización y las pruebas de acceso cruzado se desarrollarán al incorporar los primeros datos sujetos a permisos.

## Núcleo de expedientes y módulos

`CaseModule` concentra el alta y consulta internas por cuenta. `VehicleManagementModule` aplica el tipo de servicio de Gestoría. La clave primaria compuesta restringe las búsquedas a la cuenta. El catálogo del Excel y las validaciones de captura viven en `packages/shared`. La API de negocio dependerá de identidad, permisos por acción y habilitación de servicio por cuenta. Cada módulo será responsable de sus reglas, con dependencias dirigidas al núcleo compartido. [Modelo de datos](DATA-MODEL.md)

## Panel de sistemas

El grupo `(workspace)` comparte la navegación entre el panel en `/` y Gestoría Vehicular en `/gestoria`. El catálogo de sistemas da nombre, descripción y ruta a los módulos habilitados. Cada módulo conserva sus pantallas, rutas de API y reglas de acceso.

La ficha de Gestoría obtiene los permisos, contadores y expedientes recientes a través de una consulta autenticada a la API. El servidor aplica los mismos criterios de cuenta y responsable que la bandeja. La búsqueda por folio abre una bandeja filtrada y la sesión se inicia tanto desde el panel como desde el módulo.

## Infraestructura AWS

AWS es la infraestructura del proyecto desde el inicio. Su habilitación requiere aprobación de cuenta, región, consumo y objetivos operativos. [Infraestructura](../infra/README.md)
