# Estado del desarrollo

## Sprint 00 · 30 de noviembre de 2026

La fundación incluye el monorepositorio, la portada, NestJS modular, PostgreSQL, la primera migración, los contratos compartidos, las pruebas iniciales y el flujo de GitHub Actions. Los documentos comerciales y contractuales existentes se conservaron.

| Verificación | Resultado en Codex Cloud |
| --- | --- |
| Instalación con lockfile y dependencias pares | Correcta con Node.js 24 y pnpm 11.25.0. |
| Lint, comprobación de tipos y compilación | Correctas. Next.js y NestJS compilaron. |
| PostgreSQL 17 en Docker Compose | Contenedor saludable. La migración inicial se aplicó y quedó registrada en `_prisma_migrations`. Una segunda aplicación no tuvo cambios y el historial quedó sincronizado. |
| Desarrollo y recuperación | `pnpm dev` inició ambos servicios. Al detener PostgreSQL, la API devolvió HTTP 503 y la portada mostró la indisponibilidad. Tras reanudar PostgreSQL, ambos recuperaron el estado conectado. |
| Vitest | 6 pruebas aprobadas, incluidas respuestas inválidas y fallo de red. |
| Playwright | 2 pruebas aprobadas con Chromium del sistema, con perfiles de escritorio y móvil. Verificaron HTTP 200, el documento OpenAPI y el estado de conexión en la portada contra la API y PostgreSQL reales. |

Codex Cloud devolvió HTTP 403 para la descarga del motor nativo de Prisma. Se generó el cliente con el generador empaquetado y se verificaron el SQL, la aplicación y el historial con el motor oficial WebAssembly de la misma revisión. GitHub Actions verificó también `prisma migrate deploy` y `prisma migrate status` con el motor nativo en la [primera ejecución del PR](https://github.com/RaylexGames/CRM_R360/actions/runs/46500122375). La descarga del Chromium de Playwright también devolvió HTTP 403. Las pruebas se ejecutaron con el Chromium instalado en el entorno.

## Pendiente

Definición funcional de los dos servicios prioritarios, autenticación y autorización multicliente, PWA instalable y preparación de AWS. [Backlog](BACKLOG.md)

## Mes 1 · Primer incremento de Gestoría Vehicular

Se conservó el Excel original de 14 hojas y se registró su trazabilidad. La aplicación tiene un servicio interno para alta y consulta de expedientes de Gestoría por cuenta. Las validaciones de teléfono, VIN y trámites derivan de `GESTORIA`; se integrarán con el formulario y el guardado del recorrido. Se añadieron una guía nativa de Windows y una propuesta separada de AWS para validación y producción.

| Verificación local | Resultado |
| --- | --- |
| Excel | Comparación binaria idéntica con el archivo entregado y 14 hojas inventariadas. |
| PostgreSQL 17 | Segunda migración aplicada con el motor WebAssembly oficial de Prisma. La reaplicación quedó sin cambios. |
| Calidad y compilación | Lint, tipos y compilación de Next.js y NestJS correctos. |
| Pruebas | 9 unitarias, 1 integración PostgreSQL y 2 Playwright. La integración comprobó alta y consulta en la misma cuenta, ausencia del registro en otra y rechazo de cuenta inexistente. |

La validación de Windows en CI cubre instalación, lint, tipos, compilación y pruebas unitarias. La instalación nativa y el flujo completo con PostgreSQL quedan por comprobar en un equipo Windows. El procedimiento operativo y `R360_Tecnologias.docx` están pendientes. La [matriz](REQUIREMENTS.md) detalla el avance y las [incógnitas](OPEN-QUESTIONS.md) identifican las decisiones funcionales y de AWS que requieren respuesta.

## Mes 1 · Captura inicial

El servicio interno valida y persiste una primera captura de persona física junto con el expediente. Se comprobó el aislamiento por cuenta y que una captura inválida no crea un expediente. La revisión del formulario se activa por configuración y valida en el navegador con datos ficticios. La integración del formulario con el guardado depende de autenticar al usuario y verificar su membresía y permiso.

La [publicación privada](../infra/VALIDACION.md) requiere identificar dominio y DNS, confirmar audiencia y autorizar el presupuesto y accesos AWS.

Pasaron lint, tipos, compilación, 9 pruebas unitarias, 1 prueba de integración con PostgreSQL y 4 de navegador en perfiles de escritorio y móvil. La migración se aplicó y su segunda ejecución quedó sin cambios mediante el motor oficial WebAssembly de Prisma.

### Reintentos de la captura de Gestoría

El guardado interno acepta una clave por intento y cuenta. Repetir la misma solicitud recupera el expediente original, incluso ante dos altas concurrentes. Una clave usada con datos distintos devuelve conflicto. El formulario requerirá autenticación, membresía y permiso para invocar el guardado.

### Permisos de la captura

Se agregaron membresías por cuenta y permisos independientes para crear y consultar. La hoja GESTORIA enumera Administrador, Supervisor, Gestor y Cliente - Usuario en A68:A71. La asignación de acciones a esos perfiles y el inicio de sesión siguen pendientes.

### Corrección de capturas

El usuario confirmó el alcance de los módulos y que el Gestor de Gestoría puede crear, consultar y corregir. El servicio interno valida el permiso de corrección por cuenta, usa la revisión para proteger ediciones simultáneas y conserva los reintentos del alta. Inicio de sesión y edición desde la web pendientes.

### API de captura autenticada

Las operaciones de creación, consulta y corrección están expuestas mediante REST protegido. La configuración OIDC está desactivada por defecto. La integración local utiliza tokens de acceso firmados y prueba las solicitudes HTTP contra PostgreSQL. El inicio de sesión y la conexión de la web con estas rutas quedan pendientes de configurar el proveedor de identidad.

### Inicio de sesión y guardado desde la web

Se conectó la interfaz de Gestoría a la API protegida. Con autenticación habilitada, la interfaz permite iniciar sesión, guardar, consultar por identificador, corregir y cerrar sesión. Una prueba local en Chromium con un emisor OIDC de prueba por HTTPS verificó PKCE, cookie HttpOnly, rechazo de escrituras de otro origen y persistencia de la corrección en PostgreSQL. La revisión sin guardado sigue disponible por configuración. Para habilitar el recorrido en la vista privada quedan por configurar el proveedor real y la membresía de Rob (Gestor).

### Instalación PWA y preparación para validación

Se añadió un manifiesto con modo independiente, iconos de escritorio y Android e icono de acceso directo para Apple. La imagen Docker de la web incluye los archivos públicos. Playwright comprueba que la página enlaza el manifiesto y que sus iconos responden en configuraciones de escritorio y móvil. La instalación en dispositivos físicos y en el dominio final se verificará con HTTPS en el ambiente autorizado.

El alcance funcional disponible para prueba sigue siendo la captura inicial de Gestoría, con autenticación probada contra un proveedor local. Para una entrega funcional de los dos módulos faltan las reglas y recorridos pendientes trazados en la matriz, el inicio de sesión contra Cognito en la vista privada, la implementación y verificación de Asistencia Legal y la publicación autorizada en AWS.

### Datos de Gestoría del Excel

La captura incorpora reportante, correo, tipo de pago de derechos, observaciones, marca, modelo, año y propietario según la hoja GESTORIA (filas 11–16 y 28–34). Estos campos son opcionales en la captura inicial. Las dos filas que repiten «Nombre del propietario» se representan con un campo, pendiente de confirmar si expresan conceptos distintos. Se conserva la compatibilidad de reintentos para expedientes creados antes del cambio.
