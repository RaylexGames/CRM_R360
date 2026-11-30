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
