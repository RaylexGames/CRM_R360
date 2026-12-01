# Publicación inicial de R360

El candidato incluye la PWA y la captura editable de Gestoría Vehicular con bandeja común, toma exclusiva, corrección y devolución. Introducir expedientes reales exige completar y validar el recorrido habilitado con el equipo operativo. Las reglas de etapas posteriores, el rescate por Supervisión y Asistencia Legal requieren entregas adicionales.

## Entornos y acceso

- Mantener validación y producción separadas, con PostgreSQL, credenciales y clientes Cognito propios por ambiente. Usar datos sintéticos en validación.
- Proponer `app.r360legal.mx` para producción. Akky conserva la gestión DNS y el correo. Publicar solo los registros web y de validación de certificado que correspondan cuando estén disponibles los destinos.
- Configurar el callback HTTPS exacto `https://app.r360legal.mx/auth/callback` en el cliente de producción cuando se confirme el dominio. Validar el token de acceso real con la audiencia de la API y una membresía autorizada. Probar la sesión con un segundo gestor y una cuenta distinta.
- Usar un rol federado de despliegue y los roles separados de ejecución de AWS. Inyectar la conexión a PostgreSQL y los secretos de sesión y de Cognito desde el almacén de AWS. La tarea de migración requiere una identidad PostgreSQL con permisos sobre el esquema. La API usa una cuenta de base de datos con permisos de operación.
- Confirmar costos con la topología real antes de crear recursos. La [estimación de validación](VALIDACION.md) cubre un ambiente de pruebas y requiere un cálculo separado para producción.

## Preparar y promover la versión

El mismo commit revisado produce tres imágenes OCI. Etiquetar las tres con el SHA del commit y desplegarlas con sus digests.

| Imagen | Target del Dockerfile | Uso |
| --- | --- | --- |
| API | `api` | NestJS. Escucha en loopback dentro de la tarea. |
| Web | `web` | Next.js. Único destino del balanceador HTTPS. |
| Migración | `migrate` | Ejecuta `prisma migrate deploy` una vez como tarea privada con acceso a PostgreSQL. |

1. Compilar las imágenes y aprobar CI. Hacer primero el despliegue de validación con las imágenes que se promoverán.
2. Comprobar que el respaldo de PostgreSQL se pueda restaurar en un entorno aislado. Registrar el respaldo previo a la migración y los digests anteriores si ya existe un despliegue.
3. Ejecutar la tarea de migración con `DATABASE_URL` inyectada. Confirmar salida exitosa y luego actualizar las tareas de web y API. Mantener la API en red interna y Swagger desactivado en producción.
4. Por HTTPS, verificar portada y salud de la API, manifiesto e instalación en un móvil, sesión con Cognito, y el recorrido de alta, toma, corrección y devolución con datos sintéticos. Confirmar que las operaciones entre cuentas estén denegadas.
5. Ante un fallo de aplicación, restaurar los digests anteriores si son compatibles con el esquema. Si falla la migración, inspeccionar el estado antes de reintentar. La restauración de datos se coordina con el responsable por el impacto que tendría sobre las operaciones posteriores al respaldo.
