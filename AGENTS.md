# CRM Legal R360

- Lee `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `docs/BACKLOG.md`, `docs/DECISIONS.md` y `docs/STATUS.md` antes de cambiar arquitectura o alcance.
- Conserva íntegros los documentos de cotización y contrato. Distingue los requisitos confirmados, las propuestas técnicas y las validaciones pendientes.
- Trabaja en ramas revisables con Pull Request. Actualiza el estado y el changelog con verificaciones efectivamente ejecutadas y las limitaciones observadas.
- Usa Node.js 24 y pnpm con el lockfile versionado. Verifica lint, tipos, compilación y las pruebas pertinentes. Usa PostgreSQL real para comprobar migraciones y flujos de integración.
- Mantén NestJS modular, REST versionada y contratos compartidos en `packages/shared`. Usa datos sintéticos y mantén secretos en el entorno.
- En funcionalidades vinculadas a cuentas, deriva el contexto de una identidad autenticada y una membresía autorizada. Aplica el alcance en consultas, relaciones y archivos, y prueba el acceso cruzado.
- Durante la fundación evita Redis, MongoDB, Kubernetes, GraphQL, WhatsApp e IA. Cualquier ampliación comercial requiere control de cambios.
- El código forma parte del producto comercial. Durante el primer mes, completa y verifica Gestoría Vehicular antes de desarrollar Asistencia Legal Automovilística. El objetivo interno de mes 1 y el hito contractual de 45 días se registran por separado.
- Traza requisitos al Excel, al procedimiento operativo o a los documentos comerciales. Conserva las fuentes originales, registra incógnitas en `docs/OPEN-QUESTIONS.md` y deja pendientes las reglas de negocio que requieran acuerdo.
- Mantén la instalación nativa con PowerShell y PostgreSQL en Windows. Docker es opcional para desarrollo. Las herramientas de Codex y ChatGPT son internas al desarrollo.
- Diseña la operación en AWS con validación y producción separadas. Solicita autorización para costos, seguridad, permisos, alcance o reglas de negocio que requieran una decisión de las partes.
