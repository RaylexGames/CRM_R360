# Primera publicación de CRM Legal R360

Propuesta inicial: un subdominio de validación con HTTPS y acceso restringido. El ambiente conserva la misma base de código que producción y usa una base de datos separada con datos sintéticos.

| Momento | Qué se necesita | Qué permite hacer |
| --- | --- | --- |
| Definir publicación | `r360legal.mx` y DNS en Akky, confirmados. Se propone `validacion.r360legal.mx` para dos revisores. | Identificar el destino y preservar los registros del sitio y correo existentes. |
| Dimensionar | Cuenta AWS creada, México (Central) seleccionada y alerta de gasto creada. Pendiente aprobar horario y presupuesto. | Estimar cómputo, RDS, balanceador y red, almacenamiento y monitoreo. La referencia de la cotización es MXN 4,000–6,500 mensuales para AWS. La configuración de validación requiere una estimación propia. |
| Autorizar acceso | Identidad federada AWS con MFA y rol de despliegue de alcance limitado. Confirmar quién puede administrar DNS. Invitar mediante los mecanismos del proveedor. | Preparar y validar infraestructura sin compartir credenciales por chat. |
| Habilitar acceso al producto | Definir quién revisa y qué puede hacer. Confirmar proveedor de identidad y responsables para habilitar capturistas y supervisores. | Proteger el ambiente y derivar la cuenta y permisos antes de conectar el guardado. |
| Activar dominio | Tras aprobación de recursos, validar ACM con el registro que emita AWS y apuntar el subdominio al balanceador. | Verificar TLS, acceso restringido, conectividad y recuperación. |

La ruta `/gestoria` se habilita con `R360_CAPTURE_REVIEW=true` para validar el formulario con datos ficticios. El servicio interno de NestJS persiste una captura válida y el expediente juntos en PostgreSQL. El guardado desde el navegador depende de identidad autenticada, membresía y permiso.

La publicación requiere aprobación antes de cambiar DNS o crear recursos facturables. Producción queda sujeta a la validación del flujo, aislamiento, seguridad, respaldos y capacidad conforme a los anexos comerciales.

## Estimación de validación en México (Central)

Escenario para dos revisores y datos sintéticos. Una tarea ECS Fargate Linux x86 con ambos contenedores, 0,5 vCPU y 1 GiB, una base RDS PostgreSQL `db.t4g.micro` de una zona con 20 GB y un ALB HTTPS en dos zonas. La API escucha en loopback dentro de la tarea. El ALB solo dirige tráfico a Next.js y requiere autenticación antes de habilitar la revisión. RDS utiliza subredes privadas y acceso desde el grupo de seguridad de la tarea.

El cálculo supone 730 horas al mes y tráfico bajo. Para esta estimación, la tarea tiene salida pública con entrada restringida al grupo del ALB. Las dos IPv4 del ALB y la de la tarea están presupuestadas. Una red privada con NAT o endpoints se cotizará si se elige esa topología. Akky conserva la zona DNS y sus registros de correo. Para el sitio bastarán los registros de validación de ACM y un CNAME para el subdominio cuando existan los destinos.

| Concepto | Supuesto | USD al mes |
| --- | --- | ---: |
| ECS Fargate | 730 h × (0,5 × 0,0425 USD/vCPU-h + 1 × 0,004667 USD/GB-h) | 18,92 |
| RDS PostgreSQL | 730 h × 0,017 USD/h, sin almacenamiento | 12,41 |
| ALB y capacidad | 730 h × 0,023625 USD/h + 0,25 LCU promedio × 730 h × 0,0084 USD | 18,78 |
| IPv4 públicas | 3 × 730 h × 0,005 USD/h | 10,95 |
| Base calculada | Antes de almacenamiento, transferencia, imágenes, logs y secretos | 61,06 |
| **Estimado de planeación** | Incluye margen para consumos menores de validación | **70–85** |

Montos antes de impuestos y créditos. El margen es una previsión, no una tarifa ni un límite de consumo. Verificar en AWS Pricing Calculator la región, el almacenamiento, los respaldos, la transferencia, la autenticación y la retención antes de desplegar. La base es de una zona y el tamaño de la tarea se ajustará si las pruebas lo requieren. Producción requiere dimensionamiento y presupuesto propios.

Tarifas de referencia regional consultadas en los catálogos de [Fargate](https://instances.usage.ai/fargate?region=mx-central-1), [RDS](https://instances.usage.ai/aws/rds/region/mx-central-1) y [ALB](https://cloudcostdb.com/aws/networking/load-balancers/), que reproducen datos del AWS Price List. La tarifa IPv4 se comprobó en [AWS VPC Pricing](https://aws.amazon.com/vpc/pricing/). [AWS Pricing Calculator](https://calculator.aws/)

## Empaquetado y comprobación local

Desde la raíz, con Docker y PostgreSQL migrado:

```bash
docker build --target api -f infra/Dockerfile -t r360-api:validation .
docker build --target web -f infra/Dockerfile -t r360-web:validation .
bash infra/check-images.sh
```

La comprobación usa red host en Linux y requiere exportar `DATABASE_URL` de una base de pruebas. Las imágenes se ejecutan sin privilegios de root. La web recibe `API_BASE_URL` al ejecutar y la API recibe `DATABASE_URL` mediante un secreto del entorno. Para una publicación se requiere aplicar la migración como paso separado con acceso a la base, desplegar las dos imágenes en un mismo grupo de red ECS y verificar HTTPS y acceso restringido.
