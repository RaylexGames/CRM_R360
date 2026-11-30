# CRM Legal R360

- Lee `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `docs/BACKLOG.md`, `docs/DECISIONS.md` y `docs/STATUS.md` antes de cambiar arquitectura o alcance.
- Conserva íntegros los documentos de cotización y contrato. Distingue los requisitos confirmados, las propuestas técnicas y las validaciones pendientes.
- Trabaja en ramas revisables con Pull Request. Actualiza el estado y el changelog con verificaciones efectivamente ejecutadas y las limitaciones observadas.
- Usa Node.js 24 y pnpm con el lockfile versionado. Verifica lint, tipos, compilación y las pruebas pertinentes. Usa PostgreSQL real para comprobar migraciones y flujos de integración.
- Mantén NestJS modular, REST versionada y contratos compartidos en `packages/shared`. Usa datos sintéticos y mantén secretos en el entorno.
- En funcionalidades vinculadas a cuentas, deriva el contexto de una identidad autenticada y una membresía autorizada. Aplica el alcance en consultas, relaciones y archivos, y prueba el acceso cruzado.
- Durante la fundación evita Redis, MongoDB, Kubernetes, GraphQL, WhatsApp e IA. Cualquier ampliación comercial requiere control de cambios.
