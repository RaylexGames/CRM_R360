# Publicación de R360 en un servidor Linux

Esta configuración es candidata para EC2 en México Central. También funciona como base para un servidor Linux equivalente en una región aprobada. Consume las tres imágenes del lanzamiento revisado y una base PostgreSQL externa. Caddy termina HTTPS y es el único servicio que publica puertos. Cada entorno usa su propio dominio, base, cliente Cognito y secretos.

## Antes del primer despliegue

- Cotizar en México Central (`mx-central-1`) una EC2 Linux `t3.medium` x86-64 de 4 GiB con 30 GiB gp3 y una IPv4 pública. Usar como referencia inicial una base RDS PostgreSQL `db.t4g.micro` de una zona con 20 GiB gp3, cifrada y privada. Ajustar con pruebas de carga antes de operar con datos reales. Incluir EBS, IPv4, respaldos, tráfico, Cognito, ambiente de validación e impuestos. Confirmar la región y el costo total con el cliente. [AWS Pricing Calculator](https://calculator.aws/)
- Preparar una IP estática y permitir 80 y 443. Limitar la administración a acceso autorizado. Mantener RDS en subredes privadas y limitar el acceso al grupo de seguridad de la EC2.
- Configurar en Akky un registro A del subdominio hacia la IP del servidor y conservar los registros de correo. Registrar el callback exacto `https://<dominio>/auth/callback` en el cliente de Cognito de ese entorno.
- Para Cognito, registrar un servidor de recursos con el identificador de `R360_OIDC_API_AUDIENCE` y crear el scope `gestoria`. Habilitar `openid` y el scope completo `<identificador>/gestoria` en el cliente de aplicación. Establecer ese scope en `R360_OIDC_COGNITO_SCOPE`. La web lo solicita mediante PKCE y la API verifica la firma, el emisor, `token_use`, el identificador del cliente y el scope antes de consultar la membresía. [Servidores de recursos de Cognito](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools-define-resource-servers.html)
- Copiar `.env.example` a `.env` en el servidor con acceso limitado al operador de despliegue. Guardar allí la configuración del entorno y establecer las referencias de las imágenes por digest. Instalar en la ruta `R360_POSTGRES_CA_FILE` el paquete CA de RDS para México Central y asegurar que los contenedores puedan leerlo. La conexión debe verificar el certificado y el nombre del servidor PostgreSQL.
- Usar `sslmode=verify-full&sslrootcert=/run/r360/postgres-ca.pem` en la URL de la API y `sslmode=require&sslaccept=strict` en la URL de migración. Compose entrega el paquete CA completo al motor nativo de Prisma mediante `SSL_CERT_FILE`.

## Instalar o actualizar

Ejecutar desde este directorio con Docker Compose v2 en el servidor. Para actualizar, confirmar primero que el respaldo se puede restaurar y registrar los digests que están en uso.

```sh
docker compose --env-file .env --profile migration config --quiet
docker compose --env-file .env --profile migration pull
docker compose --env-file .env run --rm migrate
docker compose --env-file .env up -d --wait
```

Antes de abrir el acceso, comprobar por HTTPS la portada, el manifiesto, la sesión real de Cognito y el recorrido de Gestoría con datos sintéticos. Registrar el resultado y seguir la [guía de producción](../PRODUCCION.md) para la promoción y recuperación. La PWA de esta versión usa una cuenta de Gestoría configurada por entorno.

## Actualizar validación con Gestoría y Cabina

El [script de validación](desplegar-validacion-cabina.sh) despliega la revisión `c2448a7` en la EC2 existente de `validacion.r360legal.mx`. Detecta el proyecto Compose por las etiquetas de sus contenedores, valida el entorno activo y comprueba el archivo fuente antes de compilar. Aplica las migraciones después de probar la restauración de un respaldo de RDS en PostgreSQL aislado. Si falla la verificación de los nuevos contenedores, restaura las imágenes anteriores. Las migraciones aditivas aplicadas quedan registradas en RDS.

Ejecutar el script como administrador desde Session Manager. Para que el despliegue continúe si se cierra la sesión, ejecutar el script mediante una unidad transitoria de systemd y seguir su salida en el diario. El resultado exitoso muestra **GESTORÍA Y CABINA PUBLICADAS EN VALIDACIÓN**, la revisión y la ruta privada del respaldo.

Para habilitar Cabina en la membresía activa de una persona de prueba, ejecutar el mismo script con `acceso SUB`. El `sub` se copia de los atributos del usuario en el grupo de Cognito de validación. El script agrega los tres permisos del módulo a esa membresía y conserva los permisos presentes. Refrescar `/asistencia` con esa cuenta y comprobar la bandeja.

## Dar de alta a un cliente de prueba

Crear el usuario con su correo en el grupo de Cognito que usa la web de validación. Copiar el atributo `sub` del usuario recién creado y ejecutar el script con `alta-cliente SUB` desde Session Manager. La membresía queda activa en la cuenta del ambiente con los ocho permisos actuales de Gestoría y Cabina. El script deja intacta una membresía existente y reconoce como completado el reintento de un alta con los ocho permisos activos.
