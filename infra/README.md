# Infraestructura

El entorno local usa `compose.yaml` en la raíz para ejecutar PostgreSQL 17 con un volumen persistente y un puerto accesible desde loopback. Next.js y NestJS se ejecutan con Node.js en el host. CI usa un servicio PostgreSQL temporal.

AWS es la infraestructura aprobada para el proyecto. La configuración de servicios y el presupuesto quedan sujetos a aprobación.

## Propuesta de validación y producción

El contrato toma como referencia 30–50 usuarios, hasta 10 simultáneos y 100 GB de archivos. Se propone partir de ese volumen para dimensionar y ajustar con mediciones de la validación.

| Servicio | Uso y decisión por aprobar |
| --- | --- |
| ECS Fargate y ECR | Empaquetar web y API en imágenes trazables. Desplegar los mismos digests en validación y producción con servicios separados. Dimensionar con pruebas. |
| ALB, ACM y DNS | HTTPS en el balanceador y enrutamiento. Next.js comunica con la API por red privada. La exposición de integraciones REST se aprobará por separado. |
| RDS PostgreSQL | Instancia privada cifrada por ambiente. Validación puede usar una instancia pequeña de una zona. La topología productiva depende del RTO/RPO y costo aprobados. |
| S3 | Buckets privados separados, cifrado, ciclo de vida y acceso por cuenta autorizado desde la API. |
| IAM y Secrets Manager | Roles separados por ambiente y función. Identidad federada para despliegue y secretos independientes de la aplicación y las migraciones. |
| CloudWatch | Logs sin datos de expedientes, métricas y alertas de salud, capacidad y respaldos. Definir retención y responsables. |
| Red | VPC con subredes privadas para base de datos y servicios. Comparar NAT y endpoints privados según disponibilidad y costo. |

### Información y costo antes de configurar

La persona responsable de AWS debe confirmar titularidad y facturación, región autorizada y presupuesto, y habilitar acceso federado con MFA mediante IAM Identity Center. Para estimar, se requiere acordar la cantidad de tareas y horas por ambiente, tamaños y réplicas de RDS, almacenamiento, transferencia, retención y objetivos de recuperación. Estos factores determinan los cargos de cómputo, almacenamiento y respaldos, red, solicitudes y observabilidad. La cotización conserva la referencia mensual de AWS de **MXN 4,000–6,500**. La estimación para aprobar se emitirá con la región, dimensiones y tarifas vigentes antes de habilitar recursos facturables. [Cotización](../docs/cotizaciones/Cotizacion_R360.md) · [AWS Pricing Calculator](https://calculator.aws/)

La secuencia propuesta es confirmar presupuesto y permisos, definir infraestructura como código, desplegar validación con datos sintéticos, comprobar migración, salud, carga y restauración, y promover los mismos artefactos a producción tras la aprobación.

La secuencia para promover los artefactos revisados y probar la primera versión se registra en la [guía de producción](PRODUCCION.md).

Para evaluar un primer despliegue sin Fargate ni balanceador, se preparó una [configuración de servidor Linux](servidor/README.md) con EC2 y RDS privado para los datos en México Central. La región y el costo siguen por aprobar.
