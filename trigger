CREATE OR REPLACE FUNCTION obtener_resumen_caja(p_sesion_id UUID)
RETURNS TABLE (
  efectivo_ventas DECIMAL,
  transferencia_ventas DECIMAL,
  gastos_efectivo DECIMAL,
  gastos_transferencia DECIMAL,
  devoluciones_efectivo DECIMAL,
  devoluciones_transferencia DECIMAL
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    -- Ventas en efectivo
    COALESCE((SELECT SUM(monto) FROM pagos WHERE sesion_caja_id = p_sesion_id AND metodo_pago = 'efectivo'), 0)::DECIMAL,
    
    -- Ventas en transferencia
    COALESCE((SELECT SUM(monto) FROM pagos WHERE sesion_caja_id = p_sesion_id AND metodo_pago = 'transferencia'), 0)::DECIMAL,
    
    -- GASTOS/SALIDAS en efectivo: gastos + compra_mercancia + devoluciones
    (COALESCE((SELECT SUM(monto) FROM gastos_devoluciones WHERE sesion_caja_id = p_sesion_id AND metodo_pago = 'efectivo' AND tipo IN ('gasto', 'compra_mercancia')), 0) +
     COALESCE((SELECT SUM(monto_devuelto) FROM devoluciones WHERE sesion_caja_id = p_sesion_id AND metodo_pago = 'efectivo'), 0))::DECIMAL,
    
    -- GASTOS/SALIDAS en transferencia: gastos + compra_mercancia + devoluciones
    (COALESCE((SELECT SUM(monto) FROM gastos_devoluciones WHERE sesion_caja_id = p_sesion_id AND metodo_pago = 'transferencia' AND tipo IN ('gasto', 'compra_mercancia')), 0) +
     COALESCE((SELECT SUM(monto_devuelto) FROM devoluciones WHERE sesion_caja_id = p_sesion_id AND metodo_pago = 'transferencia'), 0))::DECIMAL,
    
    -- Devoluciones en efectivo (para referencia separada si la necesitas)
    COALESCE((SELECT SUM(monto_devuelto) FROM devoluciones WHERE sesion_caja_id = p_sesion_id AND metodo_pago = 'efectivo'), 0)::DECIMAL,
    
    -- Devoluciones en transferencia (para referencia separada si la necesitas)
    COALESCE((SELECT SUM(monto_devuelto) FROM devoluciones WHERE sesion_caja_id = p_sesion_id AND metodo_pago = 'transferencia'), 0)::DECIMAL;
END;
$$ LANGUAGE plpgsql;
