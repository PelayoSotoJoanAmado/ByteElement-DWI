# Video de Consulta Comercial — aproximadamente 5 minutos

Este recorrido demuestra cómo responder una consulta de disponibilidad utilizando las cinco
pestañas del rol. El pedido del cliente es hipotético; los productos, almacenes y registros
indicados abajo se consultaron en la base de demostración de InsForge el **17/11/2026**.
No se crearon ni modificaron operaciones de inventario para preparar este guion.

## 1. Preparación antes de grabar

1. Inicia sesión con tu cuenta de **Consulta Comercial** y comienza la grabación dentro del panel.
   No grabes contraseñas, archivos de configuración ni la tabla de credenciales del README.
2. Comprueba que aparecen Productos, Almacenes, Existencias, Movimientos y Reportes de inventario.
3. Ten a mano el SKU **`MBD-ASU-00005`**. En Existencias debes seleccionar el producto en la lista;
   en Movimientos y Reportes puedes escribir o pegar el SKU.
4. Ensaya los filtros una vez. El catálogo tiene 10 002 productos al momento de la consulta:
   prepara la selección del producto para no consumir el video recorriendo la lista.
5. Pide a tus compañeros que no cambien este producto mientras grabas. Si los saldos cambian,
   explica los que efectivamente muestre el sistema; no repitas cifras antiguas.
6. Usa los períodos de cada pantalla que se indican abajo. Las fechas son de Lima y Hasta incluye
   el día completo. No necesitas activar el modo demo ni cargar nuevos datos para este recorrido.

## 2. Datos comprobados para tu demostración

Producto ID **5**, SKU **MBD-ASU-00005**, marca **ASUS**, categoría **Placas Madre (Motherboard)**.
Modelo registrado: **ROG Strix B650-A Gaming WiFi Mini-ITX**. Está activo y marcado como crítico.
El nombre y las características corresponden a la ficha de prueba registrada; este video no valida
especificaciones comerciales del fabricante.

| Código | Nombre actual del almacén | ID interno | Saldo actual / saldo del último corte |
|---|---|---:|---:|
| A01 | Tienda Principal - Miraflores | 1 | 17 |
| A02 | Depósito Central - Ate Vitarte | 2 | 17 |
| A03 | Centro de Despacho y Logística - Callao | 3 | 17 |
| A04 | Almacén Ecommerce y Envíos Express | 7 | 0 |

El saldo actual se verificó en Existencia para A01–A03: 17 en cada uno, 51 en total. A04 no tiene
fila de existencia para este producto; la consulta de saldo devuelve cero y el último corte también
registra cero. **A04 tiene ID 7**, por eso algunas tablas mostrarán 7 en la columna Almacén.

Movimientos del producto en **A01**, con fechas de Lima:

| ID | Fecha y hora | Tipo | Cantidad | Saldo resultante | Referencia registrada en el motivo |
|---:|---|---|---:|---:|---|
| 13 | 22/10/2026 17:55:20 | ENTRADA | 100 | 100 | OC-2026-00005 / GP-001005 |
| 30013 | 12/11/2026 17:55:20 | SALIDA | 83 | 17 | F001-005005 |

La referencia de factura es texto del motivo de un movimiento de prueba. **No demuestra que el
sistema emita facturas**, ni que la fila sea una venta comercial real. El balance verificable es
**100 − 83 = 17**.

Último corte consultado: **17/11/2026 16:39:14, hora de Lima**
(`2fab1cc1-cfe5-4df4-92c5-b199184e87f3`). Para este SKU contiene:

- A01, A02 y A03: cantidad 17, mínimo 10, máximo 60 → **NORMAL**.
- A04: cantidad 0, mínimo y máximo sin configurar → **QUIEBRE**, porque el clasificador prioriza
  la cantidad cero. No afirmes que A04 tiene una política definida.

Para Rotación, filtrando este SKU y **A01**, del **01/11/2026 al 17/11/2026** inclusive:

- Consumo: **83** unidades, correspondiente a SALIDA dentro del período.
- Stock promedio esperado: **74,3519**.
- Rotación esperada: **1,1163**, aproximadamente **1,12 veces**.

Los dos últimos valores se recalcularon desde los movimientos usando la fórmula implementada
en ReporteService; no son una captura de una respuesta del frontend. El promedio pondera el
tiempo que permaneció cada saldo. Si cambias el período, los resultados también cambian.

## 3. Guion hablado y acciones, por tiempos

Lee únicamente los párrafos entre comillas. Las acciones son indicaciones para ti. Los tiempos
incluyen navegación y pausas breves; ensaya con cronómetro para ajustar tu velocidad. El texto
hablado tiene aproximadamente 500 palabras: a 120–130 palabras por minuto, deja entre 50 y 70
segundos para clics y lectura de resultados dentro de los cinco minutos.

### 0:00–0:30 · Presentación y alcance

**Pantalla:** panel de Consulta Comercial, dejando visible el menú.

> «Hola, soy [tu nombre] y voy a demostrar el rol de Consulta Comercial en StockGuard MYPE.
> Su objetivo es consultar disponibilidad para responder a los clientes con información del
> inventario. Recorreré las cinco pestañas mediante un caso: un cliente pregunta por una placa
> ASUS y necesita saber si podemos atender un pedido de veinte unidades.»

### 0:30–1:05 · Identificar el producto

**Acción:** Productos → buscar `MBD-ASU-00005` → abrir su detalle. Señala SKU, marca, modelo,
estado activo y marca de crítico. Cierra el detalle antes de continuar.

> «Primero identifico el producto por su SKU, MBD-ASU-00005. Este código evita confundirlo con
> otras placas de la misma marca. La ficha permite revisar el modelo, las características y
> si el producto está activo. También está marcado como crítico: eso indica que debe tener
> seguimiento en los reportes; no significa, por sí solo, que ya se haya agotado.»

### 1:05–1:25 · Ubicar los almacenes

**Acción:** Almacenes → mostrar A01, A02, A03 y A04. Señala sus nombres, sin abrir cuatro detalles.

> «Aquí identifico las ubicaciones: Miraflores, Ate, Callao y ecommerce. El inventario se controla
> por producto y almacén. Tener unidades en otra sede no implica tenerlas disponibles aquí.»

### 1:25–2:15 · Comprobar disponibilidad

**Acción:** Existencias → seleccionar `MBD-ASU-00005` y A01 → Consultar: **17**.
Cambiar a A02 → Consultar: **17**. Cambiar a A04 → Consultar: **0**.

> «En Existencias selecciono la placa y A01. La consulta muestra diecisiete unidades. Por tanto,
> un pedido hipotético de veinte no se podría atender completo desde esa tienda. Consulto
> ahora A02 y también encuentro diecisiete. Eso permite comunicar una alternativa y coordinar
> con Almacén, sin prometer un traslado que todavía no se ha realizado. Finalmente, A04 muestra
> cero: desde ecommerce no hay disponibilidad registrada para este producto. Estas consultas
> solo leen el saldo; no reservan unidades ni descuentan inventario.»

### 2:15–3:10 · Explicar de dónde viene el saldo

**Acción:** Movimientos → SKU `MBD-ASU-00005` → A01 → Desde **01/10/2026**, Hasta **17/11/2026**
→ Consultar. Señala ENTRADA 100 y SALIDA 83. Abre el detalle de la salida para mostrar el motivo.

> «Para comprobar de dónde salen esas diecisiete unidades, reviso Movimientos. Filtro el mismo
> SKU, el almacén A01 y un período que incluya octubre y noviembre. Se registra una entrada
> de cien unidades y una salida de ochenta y tres. El saldo resultante es diecisiete, igual
> al que vimos en Existencias. El detalle conserva la fecha, el responsable y el motivo del
> movimiento. Esto permite explicar el inventario con registros trazables. Desde mi rol puedo
> consultar ese historial, pero no registrar una salida ni corregir las cantidades.»

### 3:10–3:50 · Interpretar la rotación

**Acción:** Reportes de inventario → Rotación de inventario → mismo SKU → A01 → Desde
**01/11/2026**, Hasta **17/11/2026** → Consultar. Señala las tres columnas del resultado.

> «En Reportes consulto la rotación para noviembre. El consumo del período es ochenta y tres
> unidades, y la rotación relaciona ese consumo con el stock promedio: consumo dividido entre
> stock promedio. El promedio considera cuánto tiempo permaneció cada saldo. Por eso no se
> calcula dividiendo entre las diecisiete unidades actuales. Este reporte ayuda a observar
> cómo se mueve el producto y complementa la consulta de disponibilidad.»

### 3:50–4:40 · Diferenciar producto crítico y estado del stock

**Acción:** cambiar Reporte a **Stock crítico** → conservar SKU y fechas de noviembre → Almacén
**Todos los almacenes** → Consultar. Mostrar las cuatro filas y la Fecha del corte.

> «Cambio a Stock crítico y consulto todas las sedes. Para esta placa, A01, A02 y A03 tienen
> diecisiete unidades, con mínimo diez y máximo sesenta: su estado es normal. En A04 aparece
> quiebre porque el corte registra cero unidades; además, allí no hay límites configurados.
> Esto no significa que toda la empresa se haya quedado sin el producto. También observo la
> fecha del corte: este reporte representa una fotografía guardada del inventario. Para
> responder por la disponibilidad actual, vuelvo siempre a Existencias.»

### 4:40–5:00 · Cierre y relación con el equipo

**Pantalla:** resultado del reporte y menú de Consulta Comercial.

> «Así, Consulta Comercial aporta información para atender al cliente sin modificar las
> operaciones. Almacén registra los movimientos, Compras gestiona las solicitudes y Supervisor
> realiza las aprobaciones. Mi participación consiste en consultar y explicar disponibilidad,
> historial y reportes, manteniendo la separación de responsabilidades del sistema.»

## 4. Chuleta de clics

| Pantalla | Producto / SKU | Almacén | Desde → Hasta | Qué señalar |
|---|---|---|---|---|
| Productos | Buscar MBD-ASU-00005 | — | — | Ficha, activo, crítico |
| Almacenes | — | Ver lista | — | Nombres de las cuatro ubicaciones |
| Existencias | Seleccionar MBD-ASU-00005 | A01 → A02 → A04 | No aplica | 17 → 17 → 0 |
| Movimientos | MBD-ASU-00005 | A01 | 01/10/2026 → 17/11/2026 | Entrada 100; salida 83; saldo 17 |
| Reportes: Rotación | MBD-ASU-00005 | A01 | 01/11/2026 → 17/11/2026 | Consumo 83; promedio; rotación |
| Reportes: Stock crítico | MBD-ASU-00005 | Todos los almacenes | 01/11/2026 → 17/11/2026 | Tres NORMAL; A04/ID 7 en QUIEBRE; fecha del corte |

## 5. Si algo cambia durante el ensayo

- **Solo aparece la salida en Movimientos:** amplía Desde a 01/10/2026. La entrada es del 22/10.
- **Stock crítico aparece vacío:** comprueba que el rango incluya el corte del 17/11 y que el SKU
  siga marcado como crítico. Si falta un corte, coordina previamente con Supervisor; tu rol no lo crea.
- **Las cantidades son diferentes:** vuelve a revisar el historial y adapta el relato. El guion
  describe los registros consultados el 17/11; no congela la base del equipo.
- **La rotación difiere:** comprueba SKU, A01 y ambas fechas. Lee lo que muestre el reporte.
  No presentes el saldo actual como el promedio ni llames ventas facturadas a todas las salidas.
- **La aplicación muestra un error de conexión:** resuélvanlo antes de grabar. La consulta directa
  PostgreSQL respondió «too many clients» durante la preparación; se obtuvieron los datos por
  la consulta SQL de InsForge. Esto no acredita por sí solo que el frontend esté conectado sin errores.
- **Te falta tiempo:** señala el motivo del movimiento y explica cantidad frente a saldo resultante.
  En reportes puedes añadir: «La rotación esperada con estos filtros es aproximadamente 1,12 veces».
- **Te pasas de cinco minutos:** omite leer el nombre completo del modelo y la lista de ubicaciones.
  Conserva el caso del pedido, el balance 100 − 83 y la diferencia entre corte y saldo actual.

No necesitas explicar SQL, contraseñas, el arranque del servidor o fórmulas de I05–I10 para llenar
tu parte. Consulta Comercial no tiene la pestaña Indicadores. Sus reportes apoyan la interpretación
operativa; el dashboard y la medición formal corresponden al recorrido de Supervisor/Administrador.

## 6. Documentación relacionada y alcance de la comprobación

- [Guía general de uso](GUIA-USO-SISTEMA.md).
- [Indicadores y trazabilidad](GUIA-INDICADORES-Y-TRAZABILIDAD.md).
- [Pestañas autorizadas por rol](../frontend/src/app/core/auth/role-navigation.ts).
- [Columnas y reportes de la interfaz](../frontend/src/app/pages/admin/queries/query.config.ts).
- [Cálculo y clasificación de reportes](../backend/src/main/java/com/byteelement/stockguard/service/ReporteService.java).

Se contrastaron registros mediante consultas SELECT a la base del proyecto Web-Integrado y se
revisaron los formularios y permisos en el código actual. No se validó una sesión del navegador
de Consulta Comercial ni se modificaron credenciales. Realiza el ensayo en tu aplicación antes
de grabar. El cambio de exposición a video no requiere cambiar las reglas funcionales del informe;
si incorporas esta evidencia, identifica rol, SKU, filtros, fecha y resultado observado.
