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

La validación de Windows en CI cubre instalación, lint, tipos, compilación y pruebas unitarias. La instalación nativa y el flujo completo con PostgreSQL quedan por comprobar en un equipo Windows. En este incremento aún estaban pendientes el procedimiento operativo y `R360_Tecnologias.docx`. La [matriz](REQUIREMENTS.md) detalla el avance y las [incógnitas](OPEN-QUESTIONS.md) identifican las decisiones funcionales y de AWS que requieren respuesta.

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

### Prototipo de referencia «sistem 2»

El usuario confirmó que el archivo entregado corresponde a «sistem 2». La revisión estática del código identificó un tablero de expedientes, búsqueda, alta, detalle, historial, tareas y directorios. La API de demostración también incluye asignaciones, transiciones, notas, revisión documental y movimientos económicos.

Se usará el Excel como fuente de los flujos y «sistem 2» como referencia para la navegación y los componentes. El primer candidato para Gestoría es el tablero de consulta conectado al alta y la corrección existentes. Cualquier listado nuevo requiere autorización y filtrado por cuenta en el servidor. Las reglas especializadas de ambos módulos se trazan al Excel y al procedimiento operativo correspondiente.

El prototipo incluye un manifiesto web, almacenamiento local e identidad de demostración. R360 mantiene su integración con PostgreSQL y OIDC. Quedan por verificar el inicio de sesión real con Cognito y la instalación en dispositivos físicos desde el entorno AWS autorizado.

### Recepción de fuentes y bandeja de Gestoría

Se compararon ambas copias del Excel. La versión recibida añade reasignación en `GESTORIA!C25`. El procedimiento de Asistencia ya está disponible y confirma que asignar abogado no transfiere el seguimiento de Cabina. El Markdown de trabajo sirve como referencia de diseño para responsabilidad operativa e historial. [Trazabilidad](REQUIREMENTS.md)

La vista autenticada de Gestoría lista 20 capturas por página, ordenadas por fecha de apertura, y abre el detalle con la consulta ya protegida. El listado devuelve datos mínimos de la cuenta autorizada. Los expedientes que aún no tienen captura quedan fuera. La ficha conserva la corrección por revisión concurrente.

Pasaron el lint, la comprobación de tipos, 9 pruebas unitarias, 2 pruebas de integración sobre PostgreSQL y 6 pruebas Playwright en escritorio y móvil emulado. Una comprobación adicional con un emisor OIDC local en Chromium verificó alta, apertura desde la bandeja, corrección y actualización del resumen. La compilación de ambos servicios usó el cliente Prisma ya generado porque el servidor de binarios respondió HTTP 403. Este incremento no cambia el esquema. Quedan pendientes Cognito real, el despliegue en AWS y las reglas de asignación, transiciones y cierre.

### Toma y devolución de expedientes de Gestoría

Las capturas nuevas y las existentes sin responsable aparecen en una bandeja común por cuenta. Los gestores con permisos de consulta y corrección pueden ver un resumen sin el nombre del cliente y tomar una captura. Una vez asignada, el detalle y la edición se limitan al responsable. Devolverla con motivo permite que otro gestor la tome. Cada cambio se registra en PostgreSQL con actor, acción y fecha. La revisión evita que una solicitud antigua vuelva a tomar o modifique la captura después de un cambio de responsable.

La migración se aplicó en PostgreSQL local y una segunda ejecución confirmó que no quedaban migraciones pendientes. La prueba de integración verificó toma concurrente, aislamiento, corrección y devolución con historial. En Chromium se comprobó el recorrido de alta, toma, corrección y devolución usando OIDC local. La responsabilidad se asigna al expediente durante la captura editable. Quedan pendientes las reglas por etapa, el rescate por Supervisión y el despliegue en AWS.

### Candidato para primera publicación

Se preparó un candidato consolidado sobre la bandeja de Gestoría. El contenedor de migración ejecuta Prisma como una tarea separada antes de arrancar la API. La [guía de producción](../infra/PRODUCCION.md) documenta promoción, verificación y recuperación.

El documento público de descubrimiento del grupo Cognito de validación respondió y anuncia el flujo de código. Falta comprobar el inicio de sesión contra el dominio definitivo. Codex no dispone de identidad AWS y el entorno denegó la conexión con STS. No hay despliegue de este candidato en AWS verificado. El alcance funcional sigue siendo la captura inicial de Gestoría, no la operación completa de ambos módulos.

### Preparación de servidor en México Central

Se preparó la configuración de servidor Linux para evaluar EC2 con RDS PostgreSQL privado en México Central. Docker Compose validó la configuración con valores sintéticos. Caddy validó el proxy HTTPS y solo el proxy publica puertos. Durante la sesión no se aprovisionaron recursos, no se modificó DNS y no se verificó una publicación en AWS. Quedan pendientes el cálculo completo, la aprobación del cliente y la prueba con el dominio y Cognito reales. [Guía de servidor](../infra/servidor/README.md)

### Preparación de infraestructura en México Central

El responsable del proyecto comunicó la aprobación del cliente para la región y el presupuesto mensual de MXN 2,000. La plantilla de CloudFormation para EC2 y PostgreSQL en RDS privado se verificó localmente con cfn-lint para `mx-central-1`. Falta ejecutarla en la cuenta de AWS, donde se comprobarán disponibilidad, permisos y creación efectiva. El entorno de trabajo carece de una identidad de despliegue AWS y la conexión a STS está bloqueada. [Preparación de la pila](../infra/aws/README.md)

AWS revirtió el primer intento de creación de `r360-validacion` porque RDS rechazó siete días de retención en el plan gratuito. La plantilla corregida usa cero días de respaldo automático en validación con datos sintéticos y conserva siete días para producción. La segunda pila, `r360-validacion-02`, terminó en `CREATE_COMPLETE`. El operador construyó las tres imágenes `99290d1` en EC2, comprobó la conexión de `psql` a RDS con `verify-full` y creó los usuarios `r360_migrate` y `r360_api`.

Se aplicó el SQL de las siete migraciones del candidato sobre PostgreSQL 17 local y se verificó que el usuario de la API pueda consultar cuentas, actualizar capturas y agregar eventos de asignación con permisos limitados. En AWS, `prisma migrate deploy` aplicó las siete migraciones, el usuario de la API comprobó acceso cifrado a las capturas y Gestoría cargó por HTTPS en el navegador del operador.

El sitio de validación llegó a Cognito y el operador completó el cambio inicial de contraseña. Cognito aceptó el secreto del cliente corregido durante una comprobación con un código ficticio. El diagnóstico desplegado en EC2 mostró `invalid_grant` durante el retorno real.

Se ajustó el canje del código al flujo documentado por Cognito y se conservó la vinculación de audiencia en la solicitud de autorización. El registro incluye una referencia HMAC para correlacionar intentos del mismo código. Pasaron el análisis estático, la compilación y una prueba con un proveedor simulado que comprobó el canje con PKCE, la sesión y la correlación de un código repetido. Falta verificar el ajuste con un inicio de sesión real en AWS.

La prueba directa con Cognito en México Central devolvió HTTP 200 en el flujo con PKCE al omitir `resource` y `invalid_grant` al enviar ese parámetro. Se añadió el modo Cognito por scope de recursos. La API exige firma, emisor, vencimiento, tipo de token de acceso, identificador del cliente y coincidencia exacta del scope. Si el token también declara audiencia, esta debe corresponder a la API. Los permisos por cuenta siguen sujetos a la membresía.

Pasaron el lint, la compilación de API y web, la validación de Compose, tres pruebas de integración con PostgreSQL 17 y una prueba de inicio de sesión con Cognito simulado.

### Hito alcanzado · Ambiente de pruebas e inicio de sesión · 2 de diciembre de 2026

Gestoría Vehicular quedó disponible por HTTPS en el ambiente de validación de AWS México Central. La web y la API ejecutan la versión `316fad9` y el cliente de Cognito tiene habilitado el scope de Gestoría. El operador confirmó desde otro equipo que pudo iniciar sesión con su cuenta de prueba y que se mostraron el formulario y la bandeja autorizada. La bandeja respondió sin expedientes. [R360 Validación](https://validacion.r360legal.mx/gestoria)

La siguiente comprobación en AWS es guardar una captura ficticia, volver a consultarla y verificar su toma desde la bandeja común.

### Alta rápida, bandeja y recepción documental

La vista autenticada separa el alta, la bandeja y el detalle. Al guardar se asigna un folio por cuenta y año con corte en Ciudad de México. La migración asigna folios a las capturas existentes según su fecha de apertura. La bandeja se puede filtrar por disponibilidad y buscar por folio o UUID. El gestor responsable registra cómo recibió cada documento y puede seguir la toma y devolución. [Campos por etapa y prueba operativa](CAMPOS-GESTORIA.md)

Se verificaron localmente el recorrido con dos gestores en Chromium de escritorio y móvil, el acceso mediante la API protegida y la persistencia en PostgreSQL 17. La prueba de actualización cubrió el cambio de año de Ciudad de México y la creación desde el rol existente de la API sin permisos sobre el contador. El entorno local devolvió HTTP 403 al descargar el motor nativo de Prisma. Se generó el cliente con el generador empaquetado y se ejecutó la migración en PostgreSQL. Falta aplicar esta versión y realizar la comprobación con Cognito real en AWS.

### Seguimiento, evidencias y conclusión

El candidato permite que cada trámite avance por separado. El gestor carga evidencias privadas, registra importes y comprobantes y envía a revisión. La revisión tiene su propia bandeja. La entrega exige evidencia y la conclusión exige que todos los trámites estén entregados o cancelados. Se puede reabrir con motivo y conservar el historial. La verificación documental y el saldo informado son manuales. [Campos y pasos de aceptación](CAMPOS-GESTORIA.md)

Pasaron lint, tipos, compilación, 9 pruebas unitarias, 3 de integración con PostgreSQL 17 y 6 Playwright. El recorrido autenticado adicional se verificó en Chromium de escritorio y móvil con dos identidades de prueba y API real. Se probaron los SQL de migración y la escritura y lectura desde el rol limitado de la API. El cambio queda pendiente de desplegar y verificar con Cognito real en AWS.

### Panel modular de sistemas

El panel toma del prototipo compartido el menú lateral, las tarjetas de sistemas y el resumen operativo. Gestoría Vehicular abre desde el panel y conserva su URL directa. Asistencia Legal Automovilística y el portafolio previsto aparecen como referencia de los servicios por habilitar. Los contadores, el alta rápida y los expedientes recientes de Gestoría se presentan según los permisos vigentes.

Pasaron lint, tipos, compilación, 9 pruebas unitarias, 3 de integración con PostgreSQL 17 y 8 Playwright. En la comprobación autenticada se verificaron el alta desde el panel, la búsqueda por folio, las bandejas, la visibilidad por perfil y el cierre de sesión. Se verificó con un proveedor OIDC local el retorno al panel y a Gestoría. Queda pendiente publicar la versión en el ambiente AWS.

El operador confirmó en AWS que el panel carga, permite crear expedientes y muestra las capturas en la bandeja común. Reportó un error al tomar un expediente. En PostgreSQL 17 se reprodujo que la toma se revierte cuando el rol `r360_api` puede insertar eventos pero carece de permiso sobre la secuencia del historial. Con la migración de permisos, la prueba creó el evento y conservó la asignación. Queda por verificar la toma en AWS.

## Mes 1 · Ficha operativa de Gestoría

Documentos permite registrar la recepción y adjuntar archivos desde la misma pestaña. Seguimiento permite vincular archivos a estados y pagos. El historial de asignación se puede abrir desde la ficha, y **Liberar expediente** exige un motivo y confirmación. La [matriz de campos](CAMPOS-GESTORIA.md) describe las reglas pendientes de confirmar con el cliente.

Pasaron lint, tipos, compilación, 9 pruebas unitarias y 3 de integración con PostgreSQL 17. En Chromium, con dos gestores ficticios y tamaños de escritorio y móvil, se comprobó la salida de **Disponibles**, la cancelación y confirmación de la liberación, la nueva toma con documentos y archivos conservados, y el recorrido hasta revisión, pago, entrega y conclusión. El cambio está probado localmente y pendiente de publicación en AWS.

## Mes 1 · Cabina de Asistencia Legal Automovilística

El módulo de Cabina abre desde el panel con una membresía autorizada. Registra siniestros y folios, asignación manual, contacto o cita, salida y arribo para atención presencial, notas de detención y entrega a Coordinación. La [guía de Cabina](CABINA-ASISTENCIA.md) recoge los campos, permisos y decisiones pendientes.

Pasaron lint, tipos, compilación, 9 pruebas unitarias, 4 de integración con PostgreSQL 17 y 8 de Playwright. La integración verificó los recorridos presencial y por cita, reintentos de alta, actualización concurrente y aislamiento de cuentas. Un recorrido autenticado adicional en Chromium de escritorio y móvil comprobó el alta, la búsqueda por póliza, el turnado y la consulta con PostgreSQL bajo el rol limitado `r360_api`. Se aplicaron los SQL versionados en PostgreSQL 17 y se generó el cliente Prisma con su generador empaquetado debido al HTTP 403 de la descarga del motor nativo.

La publicación en AWS y la habilitación de la membresía de prueba están pendientes. El directorio, los recordatorios y las actuaciones de Coordinación hasta el cierre aún se desarrollarán.

## Cierre de sesión y nueva autenticación

Cerrar sesión limpia las cookies de sesión y de inicio pendiente de R360. Al pulsar Iniciar sesión, la web pide una autenticación nueva mediante `prompt=login` en el inicio administrado de Cognito.

Pasaron lint, compilación de Next.js con tipos y 11 pruebas unitarias. Chromium, con un proveedor OIDC simulado y PostgreSQL 17, comprobó el cierre, el rechazo de una consulta sin sesión y la solicitud de autenticación nueva aunque el navegador todavía conservaba la sesión del proveedor. La comprobación con el Cognito de AWS queda para la publicación en validación.

## Validación operativa · 8 de diciembre de 2026

Gestoría amplía el buscador por datos de cliente, vehículo y trámite. La búsqueda y el conteo de VIN para datos del expediente usan el alcance del gestor asignado. Se añadió municipio en texto, validación de teléfono y consulta plegable de documentos con recepción rápida de factura, incluyendo la opción de guardar una observación. La fecha automática de apertura y el límite de uno a seis trámites siguen en operación.

Mediación abre y consulta expedientes con los campos iniciales de la hoja de referencia. Usa un folio provisional por cuenta y los permisos `MEDIATION_CREATE` y `MEDIATION_READ`. Quedan pendientes la configuración de perfiles de cliente y administrador, los catálogos, la importación de gestores, el directorio de abogados y el tratamiento de expedientes al cumplir seis meses. [Comentarios de validación](VALIDACION-OPERATIVA-2026-12-08.md)

Pasaron lint, tipos, compilaciones de Next.js y NestJS, 11 pruebas unitarias y 5 de integración con PostgreSQL 17. Chromium verificó el alta de Mediación en escritorio, la consulta en móvil y los resultados de VIN y el checklist de factura en Gestoría. Quedan por aplicar las migraciones y asignar los permisos de Mediación en validación.

## Gestoría · Tipo e identificación del cliente

El alta solicita tipo de cliente. La persona física se registra con nombre y CURP. La persona moral se registra con razón social y RFC manuales mientras se prepara el catálogo. El formulario y la API validan el formato. El gestor responsable puede clasificar un expediente anterior desde su ficha. La bandeja conserva su resumen sin identificadores fiscales.

Pasaron lint, tipos, compilación de web y API, 12 pruebas unitarias, 5 de integración y 8 de navegador en escritorio y móvil emulado. La integración verificó correcciones, reintentos y privacidad de la bandeja. PostgreSQL 17 aplicó el SQL versionado en una base nueva y en una base con un expediente anterior a la migración. La descarga local del motor nativo de Prisma respondió HTTP 403. Queda pendiente desplegar en AWS.

## Candidato de operación de los tres módulos

Gestoría conserva la toma, el avance independiente de cada trámite, la revisión, la entrega y el cierre. Incorpora comprobación de derechos y seguimiento del pago de facturas del cliente y del proveedor. Asistencia llega desde Cabina hasta el cierre con constancias y visto bueno de Coordinación. Mediación registra el recorrido con convenio hasta la entrega, y el cierre sin convenio con motivo.

Pasaron lint, comprobación de tipos y compilación, 12 pruebas unitarias, 5 de integración con PostgreSQL 17 y 8 de navegador. Las pruebas autenticadas recorrieron Asistencia y Mediación hasta el cierre con cargas y descargas sintéticas. PostgreSQL conservó una apertura anterior a la migración y permitió la escritura al rol de API con los permisos nuevos. La revisión en AWS y los perfiles operativos de producción quedan pendientes. [Recorrido de validación](OPERACION-TRES-MODULOS.md)
