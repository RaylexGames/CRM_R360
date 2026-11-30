# Desarrollo nativo en Windows

Instala Git, [Node.js 24 LTS](https://nodejs.org/en/download), PowerShell 7 y [PostgreSQL 17 para Windows](https://www.postgresql.org/download/windows/). En el instalador de PostgreSQL activa el servidor y las herramientas de línea de comandos. Conserva el puerto 5432 si está disponible y elige una contraseña para el administrador local.

En una terminal PowerShell abierta en el repositorio:

```powershell
npm install --global pnpm@11.25.0
pnpm install --frozen-lockfile
Copy-Item .env.example .env
Copy-Item apps/web/.env.example apps/web/.env.local
```

En `psql` crea un rol de desarrollo y una base bajo su propiedad:

```powershell
& 'C:\Program Files\PostgreSQL\17\bin\psql.exe' -h 127.0.0.1 -U postgres -d postgres
```

```sql
CREATE ROLE r360 LOGIN;
\password r360
CREATE DATABASE r360 OWNER r360;
\quit
```

Edita `.env` y asigna `DATABASE_URL=postgresql://r360:<contraseña>@127.0.0.1:5432/r360`. Codifica caracteres especiales de la contraseña para uso en URL. `POSTGRES_PASSWORD` está reservado para el flujo opcional con Compose.

```powershell
pnpm db:migrate
pnpm db:status
pnpm dev
```

Abre [la web](http://127.0.0.1:3000) y comprueba [la salud de la API](http://127.0.0.1:3001/api/v1/health). Para verificar en PowerShell, detén los servidores de desarrollo con Ctrl+C y deja PostgreSQL en ejecución.

```powershell
pnpm lint
pnpm typecheck
pnpm build
pnpm test
pnpm test:integration
pnpm exec playwright install chromium
pnpm test:e2e
```

Si usas una base de datos local exclusiva para generar nuevas migraciones con `pnpm --filter @r360/database exec prisma migrate dev --name nombre`, Prisma también necesita una base sombra. Puedes crear una base sombra dedicada y configurarla en Prisma, o conceder `CREATEDB` al rol exclusivo de desarrollo. Para aplicar migraciones existentes basta con `pnpm db:migrate`.
