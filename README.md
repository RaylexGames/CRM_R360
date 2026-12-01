# CRM Legal R360

## Documentación

- [Contrato en PDF](docs/contratos/Contrato_R360.pdf)
- [Contrato en Word](docs/contratos/Contrato_R360.docx)
- [Cotización en PDF](docs/cotizaciones/Cotizacion_R360.pdf)
- [Índice de documentos](docs/README.md)

## Desarrollo local

Requisitos: Node.js 24 LTS, pnpm 11.25.0 y PostgreSQL 17. En Windows sigue la [guía de PowerShell y PostgreSQL nativo](docs/WINDOWS.md). El recorrido siguiente usa Docker Compose v2 como alternativa opcional. Si utilizas Corepack, activa pnpm con `corepack enable pnpm` en tu instalación de Node.js.

```bash
pnpm install --frozen-lockfile
cp .env.example .env
cp apps/web/.env.example apps/web/.env.local
```

En `.env`, define una contraseña local en `POSTGRES_PASSWORD` y completa `DATABASE_URL` con el formato `postgresql://r360:<contraseña>@127.0.0.1:5432/r360`. Codifica los caracteres especiales de la contraseña en la URL. Si cambias el puerto de PostgreSQL, actualiza ambos valores. Si cambias `API_PORT`, ajusta también `API_BASE_URL` en `apps/web/.env.local`.

```bash
docker compose up -d --wait postgres
pnpm db:migrate
pnpm db:status
pnpm dev
```

Con PostgreSQL 17 instalado de forma nativa, crea un usuario y una base de datos de desarrollo con permisos para aplicar migraciones, apunta `DATABASE_URL` a esa instancia y omite Compose.

- [Aplicación](http://127.0.0.1:3000)
- [Health check](http://127.0.0.1:3001/api/v1/health)
- [Swagger UI](http://127.0.0.1:3001/docs) y [OpenAPI JSON](http://127.0.0.1:3001/docs-json), disponibles con `SWAGGER_ENABLED=true`.

La ruta de salud responde con HTTP 200 cuando la API puede consultar la tabla inicial de PostgreSQL. Devuelve HTTP 503 si la base de datos o el esquema no están disponibles. La portada vuelve a comprobar la conexión en cada carga. Las variables del proceso tienen prioridad sobre los archivos locales.

Para detener PostgreSQL, ejecuta `docker compose stop postgres`. El volumen conserva los datos y los parámetros de la inicialización original.

### Verificación

Detén los servidores de desarrollo antes de ejecutar Playwright y conserva PostgreSQL en ejecución con la migración aplicada.

```bash
pnpm lint
pnpm typecheck
pnpm build
pnpm test
pnpm test:integration
pnpm exec playwright install chromium
pnpm test:e2e
```

Playwright inicia la API y la web compiladas. En Linux, si faltan bibliotecas del sistema, usa `pnpm exec playwright install --with-deps chromium`. Si la descarga del navegador está restringida, puedes elegir un Chromium instalado con `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium pnpm test:e2e`. Los puertos predeterminados son 3000 y 3001. Puedes cambiarlos con `PLAYWRIGHT_WEB_PORT` y `API_PORT`.

### Continuidad

- [Producto](docs/PRODUCT.md)
- [Matriz de requisitos](docs/REQUIREMENTS.md)
- [Incógnitas](docs/OPEN-QUESTIONS.md)
- [Modelo de datos](docs/DATA-MODEL.md)
- [Seguridad](docs/SECURITY.md)
- [Propuesta AWS](infra/README.md)
- [Arquitectura](docs/ARCHITECTURE.md)
- [Decisiones](docs/DECISIONS.md)
- [Backlog](docs/BACKLOG.md)
- [Estado y evidencia](docs/STATUS.md)
- [Changelog](CHANGELOG.md)

### Revisar captura de Gestoría

Define `R360_CAPTURE_REVIEW=true` en `apps/web/.env.local` y reinicia la web. En `/gestoria` puedes validar la captura de persona física con datos ficticios. La prueba de integración comprueba el guardado interno en PostgreSQL. [Primera publicación y accesos requeridos](infra/VALIDACION.md)

### API protegida de Gestoría

Las rutas usan la base `/api/v1/cuentas/{tenantId}/gestoria/capturas` y requieren un token de acceso. `POST` recibe la captura y un UUID en `Idempotency-Key`. Conserva esa clave para reintentar el alta. `GET /{caseId}` consulta la captura y `PATCH /{caseId}` recibe `{ revision, capture }` para corregirla. Si la revisión quedó desactualizada, la API devuelve 409. Los ejemplos de variables están en `.env.example`. [Configuración y alcance de seguridad](docs/SECURITY.md)

### Activar el inicio de sesión de validación

Configura las variables OIDC en la API y activa `R360_WEB_AUTH=true` con las variables indicadas en `apps/web/.env.example`. Registra como callback del cliente OIDC la ruta `/auth/callback` bajo el origen configurado. Usa un cliente confidencial, código de autorización, PKCE y un token de acceso para la audiencia de la API. Genera `R360_WEB_SESSION_KEY` con 32 bytes aleatorios y mantén la clave y el secreto OIDC fuera del repositorio.

La identidad de prueba necesita en PostgreSQL una membresía activa para la cuenta de validación, vinculada al emisor y sujeto del proveedor. Con permisos de Gestor puede crear, consultar por identificador y corregir una captura. [Seguridad de la sesión](docs/SECURITY.md)

### Instalar R360 como PWA

Abre R360 desde su URL HTTPS. En Chrome o Edge de escritorio, usa el botón de instalación en la barra de direcciones o la opción de instalar desde el menú. En Chrome para Android, usa **Agregar a pantalla principal** o **Instalar aplicación**. En Safari para iPhone o iPad, abre **Compartir → Agregar a pantalla de inicio**. Las opciones dependen del navegador y de su versión.

La versión instalada usa la misma aplicación y requiere conexión. El manifiesto define la instalación y los iconos de R360. El proyecto no añade un service worker ni almacena expedientes para uso desconectado.
