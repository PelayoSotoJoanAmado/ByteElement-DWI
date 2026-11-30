package com.byteelement.stockguard.integration;

import com.byteelement.stockguard.service.*;
import jakarta.persistence.EntityManagerFactory;
import java.time.Instant;
import java.util.function.Supplier;
import org.hibernate.SessionFactory;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

/** Opt-in: uses TEST_DB_* and never seeds or edits the shared database. */
@EnabledIfEnvironmentVariable(named = "STOCKGUARD_PERFORMANCE", matches = "1")
@SpringBootTest(
    properties = {
      "stockguard.bootstrap.enabled=false",
      "spring.jpa.properties.hibernate.generate_statistics=true",
      "logging.level.org.hibernate.stat=OFF",
      "logging.level.org.hibernate.engine.internal.StatisticalLoggingSessionEventListener=OFF"
    })
@Transactional(readOnly = true)
class ConsultasVolumenReadOnlyTest {
  @Autowired ProductoService productos;
  @Autowired ReporteService reportes;
  @Autowired ReposicionService reposicion;
  @Autowired EntityManagerFactory emf;
  @Autowired jakarta.persistence.EntityManager em;
  @Autowired ComprasService compras;

  private void medir(String nombre, Supplier<?> consulta) {
    em.clear();
    var stats = emf.unwrap(SessionFactory.class).getStatistics();
    stats.clear();
    long start = System.nanoTime();
    Object result = consulta.get();
    int filas =
        result instanceof org.springframework.data.domain.Page<?> p
            ? p.getNumberOfElements()
            : result instanceof java.util.List<?> l ? l.size() : 1;
    System.out.printf(
        "PERF %s filas=%d ms=%.1f sql=%d%n",
        nombre, filas, (System.nanoTime() - start) / 1e6, stats.getPrepareStatementCount());
  }

  @Test
  void consultasDeLectura() {
    Instant desde = Instant.parse("2026-11-01T05:00:00Z"),
        hasta = Instant.parse("2026-12-01T05:00:00Z");
    medir("catalogo-legado-10000", () -> productos.listar(0, 10000));
    medir("catalogo-pagina-20", () -> productos.buscar("", null, 0, 20));
    medir("catalogo-busqueda", () -> productos.buscar("MBD-ASU-00005", null, 0, 20));
    medir("reposicion-20", () -> reposicion.listar(null, null, 0, 20));
    medir("rotacion-20", () -> reportes.rotacion(null, null, desde, hasta, 0, 20));
    medir("stock-critico-20", () -> reportes.stockCritico(null, null, desde, hasta, 0, 20));
    medir("solicitudes-20", () -> compras.listarSolicitudes(null, null, null, desde, hasta, 0, 20));
    medir("ordenes-20", () -> compras.listarOrdenes(null, null, null, desde, hasta, 0, 20));
    medir(
        "conteos-I07-filtrado", () -> reportes.indicador("I07", desde, hasta, "MBD-ASU-00005", 1L));
    medir(
        "quiebre-I05-filtrado", () -> reportes.indicador("I05", desde, hasta, "MBD-ASU-00005", 1L));
    medir("resumen-productos", () -> productos.activos());
    medir("resumen-alertas", () -> reposicion.alertas());
  }
}
