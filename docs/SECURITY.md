# Seguridad

La API pública actual expone salud y, cuando se habilita, OpenAPI. El servicio interno de Gestoría crea y consulta expedientes por identificador de cuenta. La prueba de integración verifica que una cuenta distinta no obtiene el expediente y que PostgreSQL rechaza una cuenta inexistente.

Antes de publicar endpoints de negocio, el servidor debe autenticar al usuario, comprobar membresía y permiso por acción y derivar de ellos el contexto de cuenta. El filtro de datos debe llegar a PostgreSQL, y el acceso a documentos debe comprobar cuenta y permiso antes de generar enlaces de corta duración. Equipos de desarrollo y ambientes de validación usan datos sintéticos. Los secretos se cargan desde el entorno local o un gestor de secretos en AWS.

El Anexo C guía cifrado, accesos, tratamiento y retención. Los parámetros operativos y responsables se completarán conforme al Anexo D. [Contrato](contratos/Contrato_R360.md)

El punto de entrada interno de Gestoría verifica una membresía activa y exige permisos independientes para crear o consultar. Rechaza identidades de otro emisor y cuentas sin membresía. El proveedor de inicio de sesión deberá validar el token y obtener la identidad en el servidor antes de llamar a este servicio.
