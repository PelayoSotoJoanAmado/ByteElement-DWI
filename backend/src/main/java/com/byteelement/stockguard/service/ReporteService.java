package com.byteelement.stockguard.service;

import com.byteelement.stockguard.dto.*;
import com.byteelement.stockguard.entity.*;
import com.byteelement.stockguard.repository.*;
import com.byteelement.stockguard.seguridad.ActorActual;
import java.math.*;
import java.time.Instant;
import java.util.*;
import org.springframework.data.domain.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class ReporteService {
  private final ProductoRepository productos;
  private final AlmacenRepository almacenes;
  private final ExistenciaRepository existencias;
  private final MovimientoRepository movimientos;
  private final PoliticaStockRepository politicas;
  private final CorteStockRepository cortes;
  private final ConteoRepository conteos;
  private final ActorActual actor;
  private final jakarta.persistence.EntityManager em;
  private final SolicitudCompraRepository solicitudes;
  private final OrdenCompraRepository ordenes;

  public ReporteService(
      ProductoRepository p,
      AlmacenRepository a,
      ExistenciaRepository e,
      MovimientoRepository m,
      PoliticaStockRepository ps,
      CorteStockRepository c,
      ConteoRepository co,
      ActorActual actor,
      SolicitudCompraRepository solicitudes,
      OrdenCompraRepository ordenes,
      jakarta.persistence.EntityManager em) {
    productos = p;
    almacenes = a;
    existencias = e;
    movimientos = m;
    politicas = ps;
    cortes = c;
    conteos = co;
    this.actor = actor;
    this.em = em;
    this.solicitudes = solicitudes;
    this.ordenes = ordenes;
  }

  // Fotografiar catálogo activo, todos sus almacenes activos (también saldos cero) y límites
  // actuales.
  @Transactional
  public List<CorteStockResponse> crearCorte() {
    return obtenerCorte(insertarCorte().lote());
  }

  @Transactional
  public LoteCorteStockResponse crearCorteResumen() {
    return insertarCorte();
  }

  private LoteCorteStockResponse insertarCorte() {
    // Mantener el mismo orden de bloqueo que las operaciones de inventario.
    var ps = productos.bloquearTodos();
    var as = almacenes.bloquearTodos();
    if (ps.stream().noneMatch(Producto::isActivo) || as.stream().noneMatch(Almacen::isActivo))
      throw new IllegalArgumentException("Se necesita al menos un producto y un almacén activos para generar un corte.");
    String lote = UUID.randomUUID().toString();
    Instant fecha = Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
    Usuario usuario = actor.usuario();
    // Una sola inserción evita un viaje a la BD por cada par producto/almacén.
    em.flush();
    int registros = em.createNativeQuery("""
        insert into corte_stock
          (lote, fecha, autor, usuario_id, producto_id, almacen_id, sku, critico, cantidad, minimo, maximo)
        select :lote, :fecha, :autor, :usuarioId, p.id, a.id, p.sku, p.critico,
          coalesce(e.cantidad, 0), pol.minimo, pol.maximo
        from producto p cross join almacen a
        left join existencia e on e.producto_id = p.id and e.almacen_id = a.id
        left join politica_stock pol on pol.producto_id = p.id and pol.almacen_id = a.id
        where p.activo = true and a.activo = true
        order by p.id, a.id
        """)
        .setParameter("lote", lote)
        .setParameter("fecha", fecha)
        .setParameter("autor", usuario.getUsername())
        .setParameter("usuarioId", usuario.getId())
        .executeUpdate();
    return new LoteCorteStockResponse(lote, fecha, usuario.getUsername(), registros);
  }

  public Page<LoteCorteStockResponse> listarLotes(String lote, int pagina, int tamanio) {
    return cortes.listarLotes(lote.toLowerCase(Locale.ROOT), PageRequest.of(pagina, tamanio));
  }

  public List<CorteStockResponse> obtenerCorte(String lote) {
    return cortes.lote(lote).stream().map(CorteStockResponse::desde).toList();
  }

  public Page<CorteStockResponse> obtenerCortePaginado(String lote, int pagina, int tamanio) {
    return cortes.paginaLote(lote, PageRequest.of(pagina, tamanio)).map(CorteStockResponse::desde);
  }

  private List<CorteStock> ultimoCorte(Instant hasta) {
    var ultimo = cortes.ultimo(hasta, PageRequest.of(0, 1));
    return ultimo.isEmpty() ? List.of() : cortes.lote(ultimo.getFirst().getLote());
  }

  private static String par(Long p, Long a) {
    return p + ":" + a;
  }

  private long saldoAntes(Long p, Long a, Instant hasta) {
    var ultimo = movimientos.ultimo(p, a, hasta, PageRequest.of(0, 1));
    return ultimo.isEmpty() ? 0L : ultimo.getFirst().getSaldoResultante();
  }

  public IndicadorResponse indicador(
      String codigo, Instant desde, Instant hasta, String sku, Long almacenId) {
    Periodo.validar(desde, hasta);
    String skuNormal = sku == null ? null : sku.trim().toUpperCase(Locale.ROOT);
    long n = 0, d = 0;
    String nombre, lote = null;
    if (codigo.equals("I06") || codigo.equals("I09")) {
      Object[] fila =
          (codigo.equals("I06")
                  ? ordenes.urgencias(desde, hasta, skuNormal, almacenId)
                  : solicitudes.duplicidades(desde, hasta, skuNormal, almacenId))
              .getFirst();
      d = ((Number) fila[0]).longValue();
      n = ((Number) fila[1]).longValue();
      nombre = codigo.equals("I06") ? "Compras urgentes" : "Solicitudes duplicadas confirmadas";
    } else if (codigo.equals("I08")) {
      var tiempos = solicitudes.tiempos(desde, hasta, skuNormal, almacenId);
      BigDecimal segundos = BigDecimal.ZERO;
      for (var t : tiempos) {
        var duracion = java.time.Duration.between((Instant) t[0], (Instant) t[1]);
        if (duracion.isNegative())
          throw new IllegalArgumentException("Fechas de aprobacion inconsistentes");
        segundos =
            segundos.add(
                BigDecimal.valueOf(duracion.getSeconds())
                    .add(BigDecimal.valueOf(duracion.getNano(), 9)));
      }
      d = tiempos.size();
      var valor =
          d == 0
              ? null
              : segundos.divide(
                  BigDecimal.valueOf(d).multiply(BigDecimal.valueOf(86400)),
                  4,
                  RoundingMode.HALF_UP);
      return new IndicadorResponse(
          codigo,
          "Tiempo promedio de aprobacion",
          "dias",
          segundos.longValue(),
          d,
          valor,
          d == 0,
          desde,
          hasta,
          null);
    } else if (codigo.equals("I07")) {
      var fila =
          em.createQuery(
                  "select count(c),coalesce(sum(case when c.saldoCorte=c.cantidadFisica then 1 else"
                      + " 0 end),0) from Conteo c where c.fechaCorte>=:desde and"
                      + " c.fechaCorte<:hasta and (:sku is null or c.producto.sku=:sku) and (:a is"
                      + " null or c.almacen.id=:a)",
                  Object[].class)
              .setParameter("desde", desde)
              .setParameter("hasta", hasta)
              .setParameter("sku", skuNormal)
              .setParameter("a", almacenId)
              .getSingleResult();
      d = ((Number) fila[0]).longValue();
      n = ((Number) fila[1]).longValue();
      nombre = "Coincidencia de inventario";
    } else if (codigo.equals("I05") || codigo.equals("I10")) {
      var meta = cortes.ultimo(hasta, PageRequest.of(0, 1));
      boolean corteValido = !meta.isEmpty() && !meta.getFirst().getFecha().isBefore(desde);
      if (corteValido) lote = meta.getFirst().getLote();
      List<CorteStock> observados =
          corteValido
              ? em.createQuery(
                      "select c from CorteStock c where c.lote=:lote and c.critico=true and (:sku"
                          + " is null or c.sku=:sku) and (:a is null or c.almacen.id=:a)",
                      CorteStock.class)
                  .setParameter("lote", lote)
                  .setParameter("sku", skuNormal)
                  .setParameter("a", almacenId)
                  .getResultList()
              : List.of();
      d = observados.stream().map(CorteStock::getProductoId).distinct().count();
      Set<Long> afectados = new HashSet<>();
      if (codigo.equals("I05")) {
        Set<String> pares = new HashSet<>();
        Map<String, Long> iniciales = new HashMap<>();
        Set<Long> productosObservados = new HashSet<>(), almacenesObservados = new HashSet<>();
        for (var c : observados) {
          productosObservados.add(c.getProductoId());
          almacenesObservados.add(c.getAlmacenId());
        }
        if (!observados.isEmpty())
          for (var m : movimientos.aperturas(productosObservados, almacenesObservados, desde))
            iniciales.put(
                par(((Number) m[0]).longValue(), ((Number) m[1]).longValue()),
                ((Number) m[2]).longValue());
        for (var c : observados) {
          pares.add(par(c.getProductoId(), c.getAlmacenId()));
          if (iniciales.getOrDefault(par(c.getProductoId(), c.getAlmacenId()), 0L) == 0)
            afectados.add(c.getProductoId());
        }
        for (var m :
            observados.isEmpty()
                ? List.<MovimientoPersistido>of()
                : movimientos.periodoPares(
                    productosObservados, almacenesObservados, desde, hasta)) {
          if (m.getSaldoResultante() == 0
              && pares.contains(par(m.getProducto().getId(), m.getAlmacen().getId())))
            afectados.add(m.getProducto().getId());
        }
        nombre = "Quiebre en el período";
      } else {
        // Un máximo faltante no equivale a cero: no se acepta como medición completa.
        if (observados.stream().anyMatch(c -> c.getMaximo() == null))
          throw new IllegalArgumentException(
              "I10 requiere política para cada par crítico del corte");
        for (var c : observados)
          if (c.getCantidad() > c.getMaximo()) afectados.add(c.getProductoId());
        nombre = "Productos sobre el máximo al corte";
      }
      n = afectados.size();
    } else
      throw new IllegalArgumentException("APF2 implementa I05, I07 e I10; código no disponible");
    BigDecimal valor =
        d == 0
            ? null
            : BigDecimal.valueOf(n)
                .multiply(BigDecimal.valueOf(100))
                .divide(BigDecimal.valueOf(d), 2, RoundingMode.HALF_UP);
    return new IndicadorResponse(codigo, nombre, "%", n, d, valor, d == 0, desde, hasta, lote);
  }

  public Page<Map<String, Object>> stockCritico(
      String sku, Long almacenId, Instant desde, Instant hasta, int pagina, int tamanio) {
    Periodo.validar(desde, hasta);
    var page = PageRequest.of(pagina, tamanio);
    var ultimo = cortes.ultimo(hasta, PageRequest.of(0, 1));
    if (ultimo.isEmpty() || ultimo.getFirst().getFecha().isBefore(desde)) return Page.empty(page);
    String filtro =
        " from CorteStock c where c.lote=:lote and c.critico=true and (:sku is null or c.sku=:sku)"
            + " and (:a is null or c.almacen.id=:a)";
    String normal = sku == null ? null : sku.trim().toUpperCase(Locale.ROOT);
    String lote = ultimo.getFirst().getLote();
    long total =
        em.createQuery("select count(c)" + filtro, Long.class)
            .setParameter("lote", lote)
            .setParameter("sku", normal)
            .setParameter("a", almacenId)
            .getSingleResult();
    var lista =
        em
            .createQuery("select c" + filtro + " order by c.id", CorteStock.class)
            .setParameter("lote", lote)
            .setParameter("sku", normal)
            .setParameter("a", almacenId)
            .setFirstResult(Math.toIntExact(page.getOffset()))
            .setMaxResults(tamanio)
            .getResultList()
            .stream()
            .map(
                c -> {
                  Map<String, Object> r = new LinkedHashMap<>();
                  r.put("productoId", c.getProductoId());
                  r.put("sku", c.getSku());
                  r.put("almacenId", c.getAlmacenId());
                  r.put("cantidad", c.getCantidad());
                  r.put("minimo", c.getMinimo());
                  r.put("maximo", c.getMaximo());
                  r.put(
                      "estado",
                      c.getCantidad() == 0
                          ? "QUIEBRE"
                          : c.getMinimo() == null
                              ? "SIN_POLITICA"
                              : c.getCantidad() < c.getMinimo()
                                  ? "BAJO_MINIMO"
                                  : c.getCantidad() > c.getMaximo() ? "SOBRE_MAXIMO" : "NORMAL");
                  r.put("fechaCorte", c.getFecha());
                  r.put("lote", c.getLote());
                  return r;
                })
            .toList();
    return new PageImpl<>(lista, page, total);
  }

  public Page<Map<String, Object>> rotacion(
      String sku, Long almacenId, Instant desde, Instant hasta, int pagina, int tamanio) {
    Periodo.validar(desde, hasta);
    String filtro =
        " from MovimientoPersistido m where m.fecha<:hasta and (:sku is null or"
            + " m.producto.sku=:sku) and (:a is null or m.almacen.id=:a)";
    String normal = sku == null ? null : sku.trim().toUpperCase(Locale.ROOT);
    var page = PageRequest.of(pagina, tamanio);
    long total =
        em.createQuery(
                "select count(distinct concat(cast(m.producto.id as string),':',cast(m.almacen.id"
                    + " as string)))"
                    + filtro,
                Long.class)
            .setParameter("hasta", hasta)
            .setParameter("sku", normal)
            .setParameter("a", almacenId)
            .getSingleResult();
    var pares =
        em.createQuery(
                "select m.producto.id,m.almacen.id,m.producto.sku"
                    + filtro
                    + " group by m.producto.id,m.almacen.id,m.producto.sku order by"
                    + " m.producto.id,m.almacen.id",
                Object[].class)
            .setParameter("hasta", hasta)
            .setParameter("sku", normal)
            .setParameter("a", almacenId)
            .setFirstResult(Math.toIntExact(page.getOffset()))
            .setMaxResults(tamanio)
            .getResultList();
    if (pares.isEmpty()) return new PageImpl<>(List.of(), page, total);
    Set<Long> productosPagina = new HashSet<>(), almacenesPagina = new HashSet<>();
    for (var par : pares) {
      productosPagina.add(((Number) par[0]).longValue());
      almacenesPagina.add(((Number) par[1]).longValue());
    }
    Map<String, Long> iniciales = new HashMap<>();
    for (var fila : movimientos.aperturas(productosPagina, almacenesPagina, desde))
      iniciales.put(
          par(((Number) fila[0]).longValue(), ((Number) fila[1]).longValue()),
          ((Number) fila[2]).longValue());
    Map<String, List<MovimientoPersistido>> historiales = new HashMap<>();
    for (var m : movimientos.periodoPares(productosPagina, almacenesPagina, desde, hasta))
      historiales
          .computeIfAbsent(
              par(m.getProducto().getId(), m.getAlmacen().getId()), k -> new ArrayList<>())
          .add(m);
    List<Map<String, Object>> lista = new ArrayList<>();
    for (var par : pares) {
      long p = ((Number) par[0]).longValue(), a = ((Number) par[1]).longValue();
      var historial = historiales.getOrDefault(par(p, a), List.of());
      long saldo = iniciales.getOrDefault(par(p, a), 0L), consumo = 0;
      Instant inicio = desde;
      double area = 0;
      for (var x : historial) {
        area += saldo * segundos(inicio, x.getFecha());
        inicio = x.getFecha();
        saldo = x.getSaldoResultante();
        if (x.getTipo() == TipoMovimiento.SALIDA) consumo = Math.addExact(consumo, x.getCantidad());
      }
      area += saldo * segundos(inicio, hasta);
      double promedio = area / segundos(desde, hasta);
      Map<String, Object> r = new LinkedHashMap<>();
      r.put("productoId", p);
      r.put("sku", par[2]);
      r.put("almacenId", a);
      r.put("consumo", consumo);
      r.put("stockPromedio", BigDecimal.valueOf(promedio).setScale(4, RoundingMode.HALF_UP));
      r.put(
          "rotacion",
          promedio == 0
              ? null
              : BigDecimal.valueOf(consumo / promedio).setScale(4, RoundingMode.HALF_UP));
      r.put("desde", desde);
      r.put("hasta", hasta);
      lista.add(r);
    }
    return new PageImpl<>(lista, page, total);
  }

  private static double segundos(Instant a, Instant b) {
    var d = java.time.Duration.between(a, b);
    return d.getSeconds() + d.getNano() / 1e9;
  }

  private <T> Page<T> paginar(List<T> lista, int pagina, int tamanio) {
    var page = PageRequest.of(pagina, tamanio);
    long offset = page.getOffset();
    List<T> contenido =
        offset >= lista.size()
            ? List.of()
            : lista.subList((int) offset, Math.min(lista.size(), (int) offset + tamanio));
    return new PageImpl<>(contenido, page, lista.size());
  }
}
