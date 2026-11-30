# Infraestructura

El entorno local usa `compose.yaml` en la raíz para ejecutar PostgreSQL 17 con un volumen persistente y un puerto accesible desde loopback. Next.js y NestJS se ejecutan con Node.js en el host. CI usa un servicio PostgreSQL temporal.

AWS queda previsto para producción. La selección de servicios y los parámetros operativos quedan sujetos a la definición del entorno y la aprobación correspondiente.
