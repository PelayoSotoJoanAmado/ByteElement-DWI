package com.byteelement.stockguard.service;

import com.byteelement.stockguard.dto.CrearProductoRequest;
import com.byteelement.stockguard.entity.Producto;
import com.byteelement.stockguard.exception.SkuDuplicadoException;
import com.byteelement.stockguard.repository.ProductoRepository;
import java.util.List;
import java.util.Locale;
import java.util.NoSuchElementException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class ProductoService {

  private final ProductoRepository repository;

  public ProductoService(ProductoRepository repository) {
    this.repository = repository;
  }

  @Transactional
  public Producto crear(CrearProductoRequest request) {
    String sku = request.sku().trim().toUpperCase(Locale.ROOT);

    if (repository.existsBySku(sku)) {
      throw new SkuDuplicadoException(sku);
    }

    Producto producto =
        new Producto(
            sku,
            request.categoria().trim(),
            request.marca().trim(),
            request.modelo().trim(),
            request.especificacion().trim(),
            request.critico());

    return repository.saveAndFlush(producto);
  }

  @Transactional
  public Producto actualizar(Long id, CrearProductoRequest request) {
    Producto producto =
        repository
            .bloquear(id)
            .orElseThrow(() -> new NoSuchElementException("Producto no encontrado"));
    String sku = request.sku().trim().toUpperCase(Locale.ROOT);
    if (repository.existsBySkuAndIdNot(sku, id)) throw new SkuDuplicadoException(sku);
    producto.actualizar(
        sku,
        request.categoria().trim(),
        request.marca().trim(),
        request.modelo().trim(),
        request.especificacion().trim(),
        request.critico());
    return repository.saveAndFlush(producto);
  }

  @Transactional
  public Producto desactivar(Long id) {
    Producto producto =
        repository
            .bloquear(id)
            .orElseThrow(() -> new NoSuchElementException("Producto no encontrado"));
    producto.desactivar();
    return repository.saveAndFlush(producto);
  }

  public List<Producto> listar(int pagina, int tamanio) {
    return repository.listarPaginado(PageRequest.of(pagina, tamanio));
  }

  public Producto obtenerBloqueado(Long id) {
    return repository
        .bloquear(id)
        .orElseThrow(() -> new NoSuchElementException("Producto no encontrado"));
  }

  public Producto obtener(Long id) {
    return repository
        .findById(id)
        .orElseThrow(() -> new NoSuchElementException("Producto no encontrado"));
  }

  public long activos() {
    return repository.countByActivoTrue();
  }

  public Page<Producto> buscar(String busqueda, Boolean activo, int pagina, int tamanio) {
    String texto = busqueda == null ? "" : busqueda.strip().toLowerCase(Locale.ROOT);
    String patron = "%" + texto.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
    return repository.findAll(
        (root, query, cb) -> {
          var filtros = new java.util.ArrayList<jakarta.persistence.criteria.Predicate>();
          if (activo != null) filtros.add(cb.equal(root.get("activo"), activo));
          if (!texto.isEmpty()) {
            var campos = new java.util.ArrayList<jakarta.persistence.criteria.Predicate>();
            for (String campo : List.of("sku", "categoria", "marca", "modelo", "especificacion"))
              campos.add(cb.like(cb.lower(root.get(campo)), patron, '\\'));
            filtros.add(cb.or(campos.toArray(jakarta.persistence.criteria.Predicate[]::new)));
          }
          return cb.and(filtros.toArray(jakarta.persistence.criteria.Predicate[]::new));
        },
        PageRequest.of(pagina, tamanio, Sort.by("id")));
  }
}
