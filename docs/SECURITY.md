# Seguridad

La API pública actual expone salud y, cuando se habilita, OpenAPI. El servicio interno de Gestoría crea y consulta expedientes por identificador de cuenta. La prueba de integración verifica que una cuenta distinta no obtiene el expediente y que PostgreSQL rechaza una cuenta inexistente.

Antes de publicar endpoints de negocio, el servidor debe autenticar al usuario, comprobar membresía y permiso por acción y derivar de ellos el contexto de cuenta. El filtro de datos debe llegar a PostgreSQL, y el acceso a documentos debe comprobar cuenta y permiso antes de generar enlaces de corta duración. Equipos de desarrollo y ambientes de validación usan datos sintéticos. Los secretos se cargan desde el entorno local o un gestor de secretos en AWS.

El Anexo C guía cifrado, accesos, tratamiento y retención. Los parámetros operativos y responsables se completarán conforme al Anexo D. [Contrato](contratos/Contrato_R360.md)

El punto de entrada interno de Gestoría verifica una membresía activa y exige permisos independientes para crear o consultar. Rechaza identidades de otro emisor y cuentas sin membresía. El proveedor de inicio de sesión deberá validar el token y obtener la identidad en el servidor antes de llamar a este servicio.

### API protegida de Gestoría

Las rutas de capturas se habilitan al definir `OIDC_ISSUER`, `OIDC_JWKS_URL` y `OIDC_API_AUDIENCE` juntas. Sin esa configuración el servicio devuelve 503 en las rutas de negocio. El guard verifica la firma RS256 con JWKS por HTTPS, emisor, audiencia de la API, vencimiento y sujeto. Acepta JWT de acceso marcados como `at+jwt` o tokens Cognito con `token_use=access` y audiencia de recurso válida. Los tokens de inicio de sesión por sí solos no autorizan la API.

La API extrae el emisor y el sujeto del token verificado. La cuenta que se indica en la ruta se coteja con las membresías activas en PostgreSQL. Crear, consultar y corregir requieren permisos independientes. El proveedor web debe emitir tokens para la audiencia de esta API y mantenerlos en una sesión de servidor. La selección y configuración del proveedor y las cuentas de prueba siguen pendientes.

### Sesión web de Gestoría

Next.js usa el flujo de código de autorización OIDC con PKCE, estado y nonce. La web guarda un token de acceso de vida corta cifrado en una cookie HttpOnly, Secure para HTTPS y SameSite=Lax. El proveedor debe emitir el token para la audiencia de la API y admitir el indicador de recurso OIDC. La clave de sesión se genera fuera de Git y se configura en el entorno. Cerrar sesión elimina la sesión local de R360.

El navegador llama a Next.js por el mismo origen. Next.js verifica el origen para escrituras y reenvía el token a la API privada. Durante la validación, la web usa un identificador de cuenta configurado en el servidor. La API sigue comprobando membresía y permisos en cada operación. El selector multicuenta y la administración de altas de usuarios requieren un incremento separado.
