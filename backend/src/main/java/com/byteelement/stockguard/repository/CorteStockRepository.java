package com.byteelement.stockguard.repository;

import com.byteelement.stockguard.entity.CorteStock;
import com.byteelement.stockguard.dto.LoteCorteStockResponse;
import java.time.Instant;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Page;
import org.springframework.data.jpa.repository.*;

public interface CorteStockRepository extends JpaRepository<CorteStock, Long> {
  @Query(value = "select c from CorteStock c where c.lote=:lote order by c.id",
      countQuery = "select count(c) from CorteStock c where c.lote=:lote")
  Page<CorteStock> paginaLote(String lote, Pageable pagina);

  @Query(
      value = """
          select new com.byteelement.stockguard.dto.LoteCorteStockResponse(
            c.lote, c.fecha, c.autor, count(c))
          from CorteStock c where c.lote like concat('%', :lote, '%')
          group by c.lote, c.fecha, c.autor order by c.fecha desc, c.lote desc
          """,
      countQuery = "select count(distinct c.lote) from CorteStock c where c.lote like concat('%', :lote, '%')")
  Page<LoteCorteStockResponse> listarLotes(String lote, Pageable pagina);

  @Query("select c from CorteStock c where c.fecha<:hasta order by c.fecha desc,c.id desc")
  List<CorteStock> ultimo(Instant hasta, Pageable pagina);

  @Query("select c from CorteStock c where c.lote=:lote" + " order by c.id")
  List<CorteStock> lote(String lote);
}
