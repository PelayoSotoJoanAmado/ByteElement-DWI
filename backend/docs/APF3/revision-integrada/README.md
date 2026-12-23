# Revision del flujo completo con Angular y PostgreSQL

## Actualizacion de rendimiento (30/11/2026)

Se verificaron consultas sobre PostgreSQL 15.18 del InsForge nuevo, con los 10002 productos
restaurados. Esta revision de rendimiento es posterior a la aceptacion local del 16/11 descrita
mas abajo; no implica que se repitieran sus veinte escenarios de navegador.

### Cambios

- Productos consulta paginas de 20 filas y busca en toda la base. Antes descargaba 10000 fichas
  y paginaba en memoria, dejando fuera los productos posteriores al limite de esa descarga.
- ProductPicker sustituye los selectores limitados a los primeros 300 productos. Busca por SKU,
  marca, modelo, categoria o especificacion; espera 250 ms tras escribir y cancela consultas
  anteriores. Conserva una seleccion externa a la pagina actual. Se usa en Existencias,
  solicitudes de compra, movimientos, transferencias, conteos y politicas.
  Enter dentro de la busqueda no envia el formulario de la operacion; cada selector permite
  actualizar sus productos y el boton general actualiza los almacenes.
- Rotacion obtiene las aperturas y movimientos de toda la pagina por lotes: cuatro consultas,
  en lugar de dos consultas adicionales por fila. Conserva promedio ponderado por tiempo,
  saldo inicial, orden por fecha/ID y limite final exclusivo.
- Stock critico aplica filtros y paginacion en PostgreSQL; no carga un corte completo para
  devolver veinte filas. Conserva estados y datos historicos del corte.
- I07 agrega coincidencias en la base. I05/I10 filtran el corte antes de cargarlo y I05 limita
  los movimientos a los productos/almacenes observados. No cambian sus formulas ni denominadores.
- Solicitudes calcula las posibles duplicidades de una pagina en una sola consulta por lote,
  conservando la ventana de siete dias de cada solicitud. Una prueba compara la lista con
  las consultas individuales para fechas diferentes.
- Inicio cuenta productos y alertas mediante agregados. Las alertas cubren todas las politicas
  activas, no una muestra de las primeras tres paginas; cuentan pares producto/almacen.
- Reposicion carga producto/almacen junto con la pagina de politicas, evitando lecturas
  adicionales al preparar cada fila. El pool del backend reserva una conexion ociosa y admite
  cinco como maximo por defecto, configurable mediante DB_POOL_MIN/DB_POOL_MAX.

### Mediciones reales de lectura

| Consulta | Antes | Despues | Consultas SQL antes -> despues |
|---|---:|---:|---:|
| Catalogo para mostrar una pagina | 1285 ms, 10000 filas | 290 ms, 20 filas | 1 -> 2 (incluye total) |
| Rotacion, pagina de 20 filas | 4994 ms | 714 ms | 42 -> 4 |
| Stock critico, pagina de 20 filas | 3494 ms | 626 ms | 2 -> 3 (ahora pagina en SQL) |
| Solicitudes, pagina de 20 filas | 2644 ms | 497 ms | 22 -> 3 |

Medicion con ConsultasVolumenReadOnlyTest y estadisticas Hibernate: llamadas a los metodos de
servicio contra PostgreSQL remoto. No incluye serializacion HTTP ni renderizado del navegador,
no establece un SLA y los tiempos varian con red/carga; otras repeticiones del catalogo masivo
tardaron 6-8 segundos. La reduccion estructural es no transferir el catalogo completo y eliminar
consultas por fila. No se crearon usuarios, productos ni movimientos en la base compartida.
Evidencia resumida sin secretos: [rendimiento-20261130.json](evidencias/rendimiento-20261130.json).

### Validacion y prueba local

- 99 pruebas backend en H2: sin fallos. Incluyen busqueda mas alla de la primera pagina,
  inactivos, caracteres literales %/_, limites de pagina, rotacion con movimientos empatados,
  ventana de duplicidades y matriz de permisos de los tres endpoints nuevos.
- Benchmark PostgreSQL de solo lectura: ejecutado aparte, de forma optativa. Su clase se omite
  intencionalmente en la suite normal. No exportar TEST_DB_* a una terminal de pruebas generales
  con la base compartida: el ejecutor usado limita la ejecucion a esa clase y pasa las variables
  solo al proceso hijo; bootstrap esta deshabilitado.
  Para reproducir con Python 3 y dependencias Maven ya descargadas, desde la raiz:
  `python backend/docs/APF3/medir_consultas.py lectura`. Lee el archivo privado de conexion;
  no imprimirlo ni pegar sus valores en comandos compartidos. El registro queda ignorado en
  `backend/target/rendimiento/`. La prueba incluye una lectura masiva de comparacion y no
  representa una operacion habitual del frontend.
- 106 pruebas Angular en 14 archivos: sin fallos; build de produccion correcto. Incluyen busqueda
  con pausa, cancelacion, seleccion fuera de pagina, Enter sin envio accidental y formularios
  de los cinco roles.
- Las comprobaciones se realizaron localmente antes de publicar; las credenciales reales
  permanecen fuera del repositorio.

Para comprobarlo en el equipo, reiniciar **backend y frontend** con la misma revision:

1. Productos: buscar un SKU especifico y avanzar de pagina. El total debe abarcar toda la base;
   en Network cada solicitud /productos/pagina pide tamanio=20, nunca 10000.
2. Existencias: buscar por texto un producto lejano del catalogo, seleccionarlo y consultar su
   almacen. Escribir otro filtro no debe reemplazar ni perder el producto ya seleccionado.
3. Compras/Almacen/Supervisor: repetir la busqueda en sus formularios. Las operaciones nuevas
   solo ofrecen productos activos; la consulta historica admite inactivos.
4. Reportes: comparar SKU, almacen y periodo antes/despues. Los resultados y sus fechas deben
   coincidir; pagina siguiente no debe repetir ni omitir filas.
5. Inicio de Administrador: los contadores muestran agregados completos. Consulta Comercial
   conserva sus cinco pestañas y no obtiene acceso a compras, reposicion ni indicadores.

Los integrantes deben configurar sus credenciales PostgreSQL privadas usando la plantilla
actualizada al host nuevo: [guia de inicio](../../../../docs/GUIA-INICIO.md). No se cambia el informe
funcional ni las formulas; registrar en Capitulo III la paginacion/busqueda, la evidencia de
rendimiento y las condiciones de medicion. Los Word/PDF originales no se editaron.

## Revision original del 16/11/2026

Fecha: 16 de noviembre de 2026. Rama front, base de trabajo 4ef548c.
Esta revision ejecuta la interfaz integrada con el backend real. Complementa las evidencias
anteriores de backend y reemplaza el pendiente general de recorridos locales F01-F05 del
informe de integracion Angular. No acredita un despliegue cloud ni todos los casos posibles.

## Resultado comprobado

| Verificacion | Resultado | Evidencia |
|---|---|---|
| Backend en H2 modo PostgreSQL | 94 pruebas, sin fallos, errores u omitidas | [resultado-h2.json](evidencias/resultado-h2.json) |
| Backend en PostgreSQL 18.1 | 94 pruebas, sin fallos, errores u omitidas | [resultado-postgresql.json](evidencias/resultado-postgresql.json) |
| Autorizacion | 49 contratos protegidos; todos los grupos aprobados | seguridad[] de los reportes |
| Angular con Node 24.22.1 | 97 pruebas en 12 archivos, todas aprobadas | [angular-tests.log](evidencias/angular-tests.log) |
| Angular produccion | Compilacion correcta | [angular-build.log](evidencias/angular-build.log) |
| Chromium + Angular + Spring + PostgreSQL | 20 grupos de escenarios aprobados, sin errores JavaScript no controlados | [navegador.json](evidencias/navegador.json) |
| Migracion de una copia real V7 -> V8 | Seis cuentas y datos conservados | [migracion-copia.json](evidencias/migracion-copia.json) |
| Base original byteelement | Consultas de solo lectura; sigue en V7, sin cambios en cuentas o conteos | [base-original.json](evidencias/base-original.json) |

En la suite PostgreSQL, UsuarioMigrationTest y PerfilProduccionIntegrationTest mantienen sus
escenarios H2. Principal, demo e instalacion usan tres bases PostgreSQL de pruebas distintas.
Los reportes registran commit base, cambios locales y huella de las fuentes. Se agregaron dos
pruebas: rechazo de un JWT firmado anterior a V8 sin uid/ver y proteccion al reutilizar un nombre
que ahora corresponde a otra cuenta. No fue necesario modificar permisos ni codigo productivo.

La prueba de navegador usa formularios/botones reales. Las comprobaciones complementarias
leen API/SQL y reenvian una recepcion con la misma clave para verificar idempotencia. No se
simularon respuestas del servidor. El runner observa copias de las respuestas fetch sin modificar
su contenido. Script reproducible y limites en [frontend/e2e](../../../../frontend/e2e/README.md).

## Que ocurre con la base que ya tienes

Se consulto localhost:5432/byteelement con transacciones de solo lectura. Estado observado:

| Dato | Cantidad |
|---|---:|
| Cuentas activas | 6 |
| Productos | 22 |
| Almacenes | 6 |
| Registros de existencia | 17 |
| Movimientos | 32 |
| Conteos fisicos | 9 |
| Solicitudes / ordenes de compra | 0 / 0 |

Las cuentas son administrador, demo-administrador, demo-almacen, demo-compras, demo-supervisor
y demo-consulta_comercial. Cubren los cinco roles; hay dos administradores. No es una base vacia.
Sus passwords no se publican. El nombre demo no cambia los permisos ni significa que haya que
activar el perfil demo para utilizarlas: son filas persistidas y siguen existiendo al reiniciar.

El ensayo se hizo con pg_dump/pg_restore hacia una base separada del puerto 55432. Al iniciar
el backend sobre esa copia, Flyway aplico V8; nombres, hashes, roles, estados y conteos quedaron
iguales. El administrador existente pudo iniciar sesion. Se dejaron vacios los cinco secretos de
bootstrap en ese arranque para verificar que no son necesarios en una instalacion ya provisionada.

En tu proximo arranque normal contra byteelement, Flyway aplicara V8. No debes borrar la base,
recrear usuarios ni activar local,demo. Conserva una copia de respaldo antes de actualizarla.
V8 no obliga retroactivamente a cambiar claves existentes: las cuentas nuevas y los resets si
exigen ese cambio. Para las actuales, Mi cuenta permite cambiar su password voluntariamente.
Los JWT anteriores dejan de servir: iniciar sesion de nuevo. Cambiar el archivo de configuracion
no restablece passwords que ya estan guardados en la base.

## Dos condiciones de tu entorno

1. En la primera revision el Node global era 24.13.0 y Angular lo rechazaba. El usuario ya lo
   actualizo a Node 26.13.1 / npm 11.20.0. La CLI lo acepta y se repitieron las 97 pruebas y el
   build correctamente; evidencia en node26-tests.log y node26-build.log. La prueba integrada
   anterior uso Node 24.22.1. Las versiones admitidas estan en frontend/package.json.
2. Abrir http://localhost:4200. Ese es el origen CORS predeterminado. Usar 127.0.0.1:4200
   produce un origen distinto y fue rechazado con 403. Para otro origen, configurarlo
   explicitamente mediante CORS_ORIGINS y reiniciar el backend.

No se cambio la instalacion global de Node ni la configuracion privada del usuario. Para instalar
dependencias en el entorno de revision se usaron los certificados de confianza de Windows;
no se desactivo TLS. Los servidores temporales se detienen al terminar la revision.

## Flujo para explicar en la exposicion

```mermaid
flowchart TD
    A[Administrador: cuentas, productos y almacenes] --> B[Supervisor: politica minimo/maximo]
    B --> C[Compras: consulta reposicion y envia solicitud]
    C --> D[Supervisor: revisa similitudes y aprueba o rechaza]
    D --> E[Compras: emite orden aprobada]
    E --> F[Almacen: recibe parcial o completamente]
    F --> G[Consulta comercial: comprueba disponibilidad]
    F --> H[Almacen: registra conteo fisico]
    H --> I[Supervisor: confirma ajuste vigente]
    I --> J[Supervisor: genera corte y consulta indicadores]
```

Cada persona entra con su propia cuenta. Una cuenta nueva cambia primero su clave temporal;
despues entra a su area. Administrador no solicita ni aprueba compras como superusuario.
La separacion se verifico con guards y con rechazos reales del servidor.

Ejemplo ejecutado con un producto sintetico exclusivo:

1. Administrador crea el producto; Supervisor configura minimo 5 y maximo 20.
2. Almacen registra entrada 10 y salida 3: quedan 7. Salida 999 se rechaza con 409 y conserva 7.
3. Almacen transfiere 2: quedan 5 en origen y 2 en destino. Ambos movimientos comparten referencia.
4. Compras solicita 10 unidades, S/6000, urgente con motivo. Otra solicitud similar genera
   advertencia; Supervisor confirma la duplicidad y queda rechazada con relacion al original.
5. Aprobar S/6000 sin justificacion devuelve 400. Con justificacion se aprueba y registra fecha/actor.
6. Compras emite la orden. Almacen recibe 4 y despues 6: quedan 15 en el origen. Repetir la
   primera recepcion con su misma clave no suma stock. Intentar recibir 7 cuando faltan 6
   se bloquea en la interfaz sin enviar la escritura.
7. Un conteo queda obsoleto tras una entrada adicional y su confirmacion devuelve 409, conservando
   saldo 16. Un conteo nuevo de 13 se confirma y ajusta a 13. Otro conteo registra coincidencia.
8. Supervisor genera un corte; filtra SKU, almacen y periodo. Consulta comercial ve stock 13
   y no puede abrir compras ni administrar usuarios.

En un segundo producto se recibieron 3 de 10 y se cancelaron las 7 pendientes: lo recibido
se conservo, y otra recepcion sobre la orden cancelada devolvio 409.

Tambien se probaron ediciones simultaneas con 409, renombrado y revocacion, reset temporal,
historial sin claves, desactivacion/reactivacion y cambio voluntario desde Mi cuenta.

## Indicadores observados en el escenario filtrado

| Indicador | Numerador | Denominador | Resultado |
|---|---:|---:|---:|
| I05 | 1 producto con quiebre en el periodo | 1 producto critico | 100% |
| I06 | 1 orden urgente | 1 orden | 100% |
| I07 | 1 conteo coincidente | 3 conteos | 33.33% |
| I08 | Segundos reales de envio a aprobacion | 1 aprobacion | Ver JSON; dias redondeados |
| I09 | 1 solicitud duplicada confirmada | 2 solicitudes | 50% |
| I10 | 0 productos sobre maximo | 1 producto critico | 0% |

I05 marca quiebre porque el producto estuvo en cero antes de su primera entrada, aunque el
saldo final sea positivo. Los conteos no coincidentes u obsoletos no se convierten en aciertos
despues de ajustar el saldo. Una aprobacion de pocos segundos puede mostrar 0 dias por el
redondeo a cuatro decimales de dia; Ver calculo conserva numerador/denominador y la unidad correspondiente.
Son controles sinteticos de calculo, no resultados de mejora real del negocio.

![Indicadores consultados desde Angular](evidencias/indicadores.png)

## Arranque en tu entorno habitual

Despues del respaldo, con PostgreSQL encendido y backend/application-local.properties apuntando
a tu base, abrir una terminal nueva sin variables heredadas de prod/demo ni SPRING_DATASOURCE_*
de pruebas. Desde backend:

```powershell
.\mvnw.cmd spring-boot:run
```

El perfil predeterminado ya es local. En otra terminal, con Node compatible, desde frontend:

```powershell
npm ci
npm start
```

Abrir http://localhost:4200 e iniciar con las cuentas existentes y sus claves vigentes.
No se incorpora InsForge en esta revision. Pruebas de volumen, restauracion y rendimiento del
13/11 conservan su fecha: no se repitieron los 10000 productos ni un benchmark cloud.

Para el informe: registrar esta aceptacion integrada local en Capitulo III y su version/evidencia;
mantener las condiciones de despliegue y volumen separadas. No cambiar RF, roles o formulas
solo por haber validado pantallas. Los Word/PDF originales no se modificaron automaticamente.
