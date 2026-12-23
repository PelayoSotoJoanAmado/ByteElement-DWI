package com.byteelement.stockguard.integration;

import static org.junit.jupiter.api.Assertions.*;

import com.byteelement.stockguard.entity.*;
import com.byteelement.stockguard.repository.*;
import com.byteelement.stockguard.service.*;
import jakarta.persistence.EntityManager;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import org.hibernate.SessionFactory;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest(
    properties = {
      "spring.jpa.properties.hibernate.generate_statistics=true",
      "logging.level.org.hibernate.engine.internal.StatisticalLoggingSessionEventListener=OFF"
    })
@Transactional
class ConsultasPaginadasIntegrationTest {
  @Autowired ProductoRepository productos;
  @Autowired AlmacenRepository almacenes;
  @Autowired UsuarioRepository usuarios;
  @Autowired MovimientoRepository movimientos;
  @Autowired ProductoService catalogo;
  @Autowired ReporteService reportes;
  @Autowired EntityManager em;

  @Test
  void buscaEnTodoElCatalogoYPaginaSinOmitirLosUltimosProductos() {
    String prefijo = "BUS-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
    for (int i = 0; i < 137; i++) {
      var p =
          new Producto(
              prefijo + "-" + i,
              "RAM",
              "Marca",
              "Modelo " + i,
              i == 136 ? "Kit 100%_literal" : "Detalle",
              false);
      if (i % 11 == 0) p.desactivar();
      productos.save(p);
    }
    em.flush();
    em.clear();
    var primera = catalogo.buscar(prefijo, null, 0, 20);
    var ultima = catalogo.buscar(prefijo, null, 6, 20);
    assertEquals(137, primera.getTotalElements());
    assertEquals(20, primera.getNumberOfElements());
    assertEquals(17, ultima.getNumberOfElements());
    assertEquals(1, catalogo.buscar(prefijo + "-136", true, 0, 20).getTotalElements());
    assertEquals(13, catalogo.buscar(prefijo, false, 0, 20).getTotalElements());
    assertEquals(1, catalogo.buscar("100%_literal", null, 0, 20).getTotalElements());
    assertTrue(catalogo.buscar(prefijo, null, 99, 20).isEmpty());
    assertEquals(137, catalogo.buscar(prefijo, null, 99, 20).getTotalElements());
  }

  @Test
  void rotacionUsaCuatroConsultasParaVeinteFilasYPreservaSaldosEmpatados() {
    String id = UUID.randomUUID().toString().substring(0, 8).toUpperCase();
    var producto =
        productos.save(new Producto("ROT-" + id, "RAM", "Marca", "Modelo", "Detalle", false));
    var usuario = usuarios.findAll().getFirst();
    Instant desde = Instant.parse("2100-01-01T00:00:00Z"), hasta = desde.plusSeconds(100);
    for (int i = 0; i < 20; i++) {
      var a = almacenes.save(new Almacen("R" + id + i, "Almacen " + i));
      movimientos.save(
          new MovimientoPersistido(
              producto,
              a,
              TipoMovimiento.ENTRADA,
              10,
              usuario,
              desde.minusSeconds(1),
              "Inicial",
              10,
              "INICIAL"));
      movimientos.save(
          new MovimientoPersistido(
              producto,
              a,
              TipoMovimiento.SALIDA,
              4,
              usuario,
              desde.plusSeconds(10),
              "Consumo",
              6,
              "SALIDA"));
      movimientos.save(
          new MovimientoPersistido(
              producto,
              a,
              TipoMovimiento.AJUSTE_ENTRADA,
              2,
              usuario,
              desde.plusSeconds(10),
              "Ajuste",
              8,
              "AJUSTE"));
      movimientos.save(
          new MovimientoPersistido(
              producto,
              a,
              TipoMovimiento.SALIDA,
              1,
              usuario,
              hasta,
              "Fuera del periodo",
              7,
              "FIN"));
    }
    em.flush();
    em.clear();
    var stats = em.getEntityManagerFactory().unwrap(SessionFactory.class).getStatistics();
    stats.clear();
    var resultado = reportes.rotacion(producto.getSku(), null, desde, hasta, 0, 20);
    assertEquals(20, resultado.getNumberOfElements());
    assertEquals(20, resultado.getTotalElements());
    assertEquals(4, stats.getPrepareStatementCount(), "No debe haber consultas por cada fila");
    for (var fila : resultado.getContent()) {
      assertEquals(4L, fila.get("consumo"));
      assertEquals(new BigDecimal("8.2000"), fila.get("stockPromedio"));
      assertEquals(new BigDecimal("0.4878"), fila.get("rotacion"));
    }
  }
}
