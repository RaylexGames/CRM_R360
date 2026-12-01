# Decisiones técnicas

## Adoptadas en Sprint 00

- **Monolito modular con REST versionada.** Separa capacidades desde NestJS y permite añadir módulos dentro del mismo servidor.
- **Node.js 24 LTS y pnpm 11.** Una versión de Node por línea LTS y un lockfile compartido permiten reproducir el entorno local y CI. Prisma, su cliente y su adaptador se mantienen alineados.
- **PostgreSQL 17 y Prisma 7.** Las migraciones SQL quedan bajo control de versiones. La tabla inicial reserva la identidad de cuenta sin fijar el modelo jurídico antes de definir los recorridos.
- **Comprobación de disponibilidad de extremo a extremo.** Next.js consulta la API desde el servidor y la API verifica PostgreSQL. El navegador consume el mismo origen de la web y la URL interna queda en el servidor.
- **Compose para desarrollo y PostgreSQL como servicio en CI.** Ambos verifican el mismo proveedor de base de datos con datos sintéticos.

## Adoptadas para el mes 1

- **Gestoría primero.** Su recorrido debe estar implementado y verificado para iniciar Asistencia Legal.
- **Windows nativo.** PowerShell y PostgreSQL 17 son el flujo local para el equipo. Compose sigue disponible de forma opcional y se evaluará el empaquetado en contenedores para AWS.
- **Expedientes por cuenta.** El UUID interno y la clave compuesta permiten iniciar la persistencia antes de validar el folio operativo. Se centralizan las operaciones compartidas en `CaseModule`.
- **AWS desde el inicio.** Validación y producción tendrán recursos separados y ejecutarán el mismo código. El aprovisionamiento depende de autorización.

- **Responsabilidad de captura en Gestoría.** La solicitud nace en la bandeja común de su cuenta. Un gestor autorizado toma la captura mediante una actualización condicional en PostgreSQL. Mientras la tenga a su cargo, puede consultarla y corregirla. Para entregarla a otro gestor, puede devolverla a la bandeja con motivo. Los cambios de responsable se guardan junto con el evento de auditoría y avanzan la revisión de la captura. Se usa responsabilidad por expediente en este incremento.

## Propuestas por validar

- Evaluar PostgreSQL Row-Level Security como capa adicional una vez definidos identidad, roles de conexión, transacciones y procesos administrativos.
- Definir autenticación, sesiones y permisos antes de abrir rutas con datos de negocio.
- Diseñar la instalación PWA y la entrega de avisos sin persistir expedientes o documentos sensibles en cachés del navegador.
