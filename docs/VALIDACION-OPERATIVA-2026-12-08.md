# Comentarios de validación operativa del 8 de diciembre de 2026

La prioridad de la sesión fue continuar Gestoría Vehicular y arrancar Mediación. La validación operativa involucra a las responsables de asistencia de Gestoría Vehicular y del área civil y gestión.

## Gestoría Vehicular

| Tema | Acuerdo operativo | Avance y decisiones |
| --- | --- | --- |
| Apartados | Separar datos del cliente, vehículo y trámite. | El buscador usa esos tres grupos, más una búsqueda general. La captura presenta los tres bloques por separado. |
| Búsqueda | Buscar por VIN o serie, cliente y otros datos disponibles. | La búsqueda admite coincidencias parciales por cliente, reportante, teléfono, correo, VIN, placa, marca, modelo, propietario, folio, entidad, municipio o trámite, según la visibilidad vigente. |
| Repetición de VIN | Mostrar cuántas veces se registró el VIN. | Los resultados muestran el número de expedientes a cargo del gestor con la misma serie. El alcance para administradores y clientes se confirmará con los perfiles. |
| Cliente | Distinguir persona moral y física. Elegir la moral del registro de clientes y completar el RFC. Capturar nombre y CURP para la física. | El alta pide tipo de cliente e identificación. La persona moral se captura con razón social y RFC manuales en este incremento. Quedan pendientes el registro de clientes, la selección con autocompletado, el ID y las reglas de coincidencia. |
| Teléfono y fechas | Capturar diez dígitos completos y evitar valores de relleno. Generar la fecha de apertura al registrar. | La API y el formulario comprueban los diez dígitos y rechazan números de un solo dígito repetido. La fecha de apertura se genera al crear el expediente y se muestra en la bandeja. |
| Vehículo y trámite | Elegir marca del catálogo. Admitir de uno a seis trámites y capturar estado y municipio. | Se mantienen de uno a seis trámites y se captura municipio o alcaldía en texto. Quedan los catálogos de marcas y municipios. |
| Documentos | Mantener documentos fuera del frente. Revisar rápido si se recibió la factura original y registrar observaciones. | La sección está plegada y la factura aparece primero, con la opción de guardar solo una observación. Los demás documentos se despliegan aparte. |
| Perfiles | El administrador ve todo. Cada cliente solo ve lo de su cuenta. | Se conserva la separación actual. Hay que confirmar el alcance del administrador, cómo se relacionan las empresas del catálogo con una cuenta de acceso y qué datos ve el cliente dentro de cada expediente. |
| Permanencia | Todo trámite permanece en el sistema seis meses. | Queda por definir desde qué fecha corren los seis meses y si al cumplirlos corresponde conservar, archivar o retirar de la vista operativa. |

## Directorios

Se pidió un padrón nacional de gestores con nombre del proveedor, RFC y teléfono, importable desde Excel. También se pidió un directorio de abogados con búsqueda. El primer archivo de gestores permitirá comprobar encabezados, duplicados, actualizaciones y datos incompletos. La búsqueda de abogados deberá aprovechar la información disponible de cobertura y disponibilidad cuando el directorio se incorpore. [Cabina](CABINA-ASISTENCIA.md)

## Mediación

La hoja `MEDIACIÓN` del Excel separa la apertura, las personas y vehículos involucrados, la asignación, la conciliación, el convenio, el registro y el cierre. El primer incremento incluye alta, búsqueda y consulta con permisos propios. Genera fecha de apertura y un folio provisional `MED-000001` por cuenta. Captura siniestro, asegurado, conductor, ubicación, vehículos, tercero, análisis y dictamen preliminar. Se consultan los expedientes por folio, siniestro o asegurado.

Para el siguiente incremento quedan la asignación de abogado, recepción de documentos, identificación de las partes, monto de daños, convenio, conciliación, registro y conclusión. Los campos que el Excel deja pendientes incluyen el tipo de juicio y el mecanismo de selección de abogado. [Excel de referencia](<fuentes/DESARROLLO SISTEMA V2.xlsx>)
