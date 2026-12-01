package com.byteelement.stockguard.dto;

import java.time.Instant;

public record LoteCorteStockResponse(String lote, Instant fecha, String autor, long registros) {}
