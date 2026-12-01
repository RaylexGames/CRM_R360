# Infraestructura en AWS México Central

La plantilla [servidor.yaml](servidor.yaml) crea una pila independiente por ambiente. Incluye una EC2 con IPv4 estática, administración mediante Systems Manager y un RDS PostgreSQL cifrado en subredes privadas. La base acepta conexiones del grupo de seguridad de la EC2. El servidor recibe tráfico web en 80 y 443. La plantilla conserva una instantánea al eliminar la base y activa la protección de borrado en producción.

## Validación en la consola

1. En AWS CloudFormation cambia la región a **México (Central)**. Selecciona **Crear pila → Con recursos nuevos (estándar)** y carga `servidor.yaml`.
2. Pon el nombre **r360-validacion** y mantén `Environment=validacion`. La plantilla usa una EC2 `t3.small`, un disco gp3 de 30 GiB y un RDS PostgreSQL `db.t4g.micro` Single-AZ con 20 GiB gp3. PostgreSQL usa la versión 17.11 por defecto.
3. Conserva el rol de ejecución de CloudFormation que corresponda a la cuenta. En la revisión final, reconoce la creación del rol de Systems Manager adjunto a la EC2 y envía la pila.
4. Cuando el estado sea **CREATE_COMPLETE**, usa la pestaña **Salidas** para localizar `ServerId`, `PublicIp`, `DatabaseIdentifier` y `DatabaseEndpoint`. Conecta a la EC2 mediante **Systems Manager → Session Manager** con un usuario autorizado de AWS.
5. Instala Docker y Compose con el [script para Amazon Linux 2023](preparar-servidor.sh). Ejecútalo con `sudo bash preparar-servidor.sh` desde la sesión de Systems Manager. Después ejecuta el [procedimiento de despliegue](../servidor/README.md) con las imágenes del candidato revisado. Configura la base con usuarios separados para operación y migración. AWS Secrets Manager guarda las credenciales de administración de la base. Obtén sus valores únicamente en AWS.
6. Configura el registro A de `validacion.r360legal.mx`, el callback de Cognito y verifica el recorrido completo con datos sintéticos. La promoción a producción usa la [guía de lanzamiento](../PRODUCCION.md).

## Reintento tras la reversión de la pila

Si la primera creación termina en `ROLLBACK_COMPLETE`, usa una pila nueva con el nombre `r360-validacion-02` y carga la plantilla actualizada. RDS rechazó los siete días de retención en el plan gratuito. La plantilla usa cero días de respaldos automáticos para la validación con datos sintéticos y siete para producción. Comprueba los eventos y recursos de la primera pila para verificar la reversión. El nuevo aprovisionamiento queda sujeto a los límites efectivos de la cuenta. [Estados de CloudFormation](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/view-stack-events.html) · [Retención de RDS](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.BackupRetention.html)

## Control de costos

El responsable del proyecto comunicó la aprobación de México Central y del presupuesto de MXN 2,000 mensuales. La proyección contempla 160 horas por mes de EC2 y RDS de validación. La pila inicia ambos servicios al crearlos. Hasta contar con un horario automatizado, detener EC2 y RDS de validación al terminar cada sesión. Verificar el estado de RDS antes de dejarlo inactivo por varios días, pues AWS reinicia automáticamente una instancia detenida después de siete días. El disco, la IPv4 reservada y los respaldos pueden seguir generando cargos. [Detener RDS temporalmente](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_StopInstance.html)
