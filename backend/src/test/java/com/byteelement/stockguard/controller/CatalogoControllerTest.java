package com.byteelement.stockguard.controller;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.byteelement.stockguard.dto.*;
import com.byteelement.stockguard.entity.*;
import com.byteelement.stockguard.service.*;
import java.util.NoSuchElementException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

class CatalogoControllerTest {
  MockMvc mvc;
  ProductoService productos;
  AlmacenService almacenes;
  PoliticaStockService politicas;

  @BeforeEach
  void preparar() {
    productos = mock(ProductoService.class);
    almacenes = mock(AlmacenService.class);
    politicas = mock(PoliticaStockService.class);
    mvc =
        MockMvcBuilders.standaloneSetup(
                new ProductoController(productos),
                new AlmacenController(almacenes),
                new PoliticaStockController(politicas))
            .setControllerAdvice(new ApiExceptionHandler())
            .build();
  }

  @Test
  void crearAlmacenDevuelve201YLocation() throws Exception {
    var almacen = new Almacen("A04", "Nuevo");
    ReflectionTestUtils.setField(almacen, "id", 4L);
    when(almacenes.crear(any())).thenReturn(almacen);
    mvc.perform(
            post("/api/v1/almacenes")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"codigo\":\"A04\",\"nombre\":\"Nuevo\"}"))
        .andExpect(status().isCreated())
        .andExpect(header().string("Location", "/api/v1/almacenes/4"))
        .andExpect(jsonPath("$.activo").value(true));
  }

  @Test
  void almacenSinNombreNoLlegaAlServicio() throws Exception {
    mvc.perform(
            post("/api/v1/almacenes")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"codigo\":\"A04\",\"nombre\":\" \"}"))
        .andExpect(status().isBadRequest());
    verifyNoInteractions(almacenes);
  }

  @Test
  void politicaConMinimoNegativoNoLlegaAlServicio() throws Exception {
    mvc.perform(
            put("/api/v1/productos/1/almacenes/2/politica-stock")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"minimo\":-1,\"maximo\":10}"))
        .andExpect(status().isBadRequest());
    verifyNoInteractions(politicas);
  }

  @Test
  void politicaSinMaximoNoLlegaAlServicio() throws Exception {
    mvc.perform(
            put("/api/v1/productos/1/almacenes/2/politica-stock")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"minimo\":0}"))
        .andExpect(status().isBadRequest());
    verifyNoInteractions(politicas);
  }

  @Test
  void politicaValidaRetornaLimites() throws Exception {
    when(politicas.guardar(eq(1L), eq(2L), any()))
        .thenReturn(new PoliticaStockResponse(3L, 1L, 2L, 0, 10));
    mvc.perform(
            put("/api/v1/productos/1/almacenes/2/politica-stock")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"minimo\":0,\"maximo\":10}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.maximo").value(10));
  }

  @Test
  void productoInexistenteAlDesactivarDevuelve404() throws Exception {
    when(productos.desactivar(99L)).thenThrow(new NoSuchElementException("Producto no encontrado"));
    mvc.perform(patch("/api/v1/productos/99/desactivar")).andExpect(status().isNotFound());
  }

  @Test
  void busquedaPaginadaDevuelveTotalesYRespetaFiltroDeInactivos() throws Exception {
    when(productos.buscar("ULTIMO", false, 2, 20))
        .thenReturn(
            new org.springframework.data.domain.PageImpl<>(
                java.util.List.of(), org.springframework.data.domain.PageRequest.of(2, 20), 137));
    mvc.perform(
            get("/api/v1/productos/pagina")
                .param("q", "ULTIMO")
                .param("activo", "false")
                .param("pagina", "2"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.totalElements").value(137));
    verify(productos).buscar("ULTIMO", false, 2, 20);
  }

  @Test
  void busquedaRechazaPaginasMasivas() throws Exception {
    mvc.perform(get("/api/v1/productos/pagina").param("tamanio", "10000"))
        .andExpect(status().isBadRequest());
    verifyNoInteractions(productos);
  }
}
