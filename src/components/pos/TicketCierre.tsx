import React from "react";

interface TicketCierreProps {
  session: any;
  resumen: any;
  conteoFisico: {
    efectivo: number;
    transferencia: number;
  };
}

export const TicketCierre = React.forwardRef<HTMLDivElement, TicketCierreProps>(
  ({ session, resumen, conteoFisico }, ref) => {
    const line = "--------------------------------";

    // Cálculos para secciones (ajustados para contabilidad precisa: sin doble conteo, impactos reales en caja)
    const creditoVentas = Number(resumen?.ventas?.credito?.monto || 0);
    const efectivoVentas = Number(resumen?.ventas?.efectivo?.monto || 0);
    const transferenciaVentas = Number(resumen?.ventas?.transferencia?.monto || 0);
    const totalVentasBrutas = Number(resumen?.ventas?.total_ventas_brutas || 0);

    const creditoDevoluciones = Number(resumen?.devoluciones?.credito_cliente?.monto || 0);
    const efectivoDevoluciones = Number(resumen?.devoluciones?.efectivo?.monto || 0);
    const transferenciaDevoluciones = Number(resumen?.devoluciones?.transferencia?.monto || 0);
    const totalDevoluciones = Number(resumen?.devoluciones?.total_devoluciones_reales || 0);

    const ventasNetas = totalVentasBrutas - totalDevoluciones;

    const efectivoRecibos = Number(resumen?.recibos_caja?.efectivo?.monto || 0);
    const transferenciaRecibos = Number(resumen?.recibos_caja?.transferencia?.monto || 0);
    const totalRecibos = Number(resumen?.recibos_caja?.total_recibos || 0);

    const totalEgresos = Number(resumen?.egresos?.total_gastos || 0);

    const efectivoCompras = Number(resumen?.compras?.efectivo?.monto || 0);
    const transferenciaCompras = Number(resumen?.compras?.transferencia?.monto || 0);
    const creditoCompras = Number(resumen?.compras?.credito?.monto || 0);
    const totalCompras = Number(resumen?.compras?.total_compras || 0);

    const efectivoDevCompras = Number(resumen?.devoluciones_compras?.efectivo?.monto || 0);
    const transferenciaDevCompras = Number(resumen?.devoluciones_compras?.transferencia?.monto || 0);
    const creditoDevCompras = Number(resumen?.devoluciones_compras?.credito_proveedor?.monto || 0);
    const totalDevCompras = Number(resumen?.devoluciones_compras?.total_devoluciones_reales || 0);

    const efectivoEsperado = Number(resumen?.arqueo?.efectivo_esperado || 0);
    const bancosEsperado = Number(resumen?.arqueo?.bancos_esperado || 0);

    const diferenciaEfectivo = conteoFisico.efectivo - efectivoEsperado;
    const diferenciaBancos = conteoFisico.transferencia - bancosEsperado;

    const cantidadFacturas = Number(resumen?.ventas?.total_facturas || 0);

    const totalDevolucionesClientes = Number(resumen?.devoluciones?.total_devoluciones_reales || 0);
    const totalDevolucionesProveedores = Number(resumen?.devoluciones_compras?.total_devoluciones_reales || 0);
    const totalSalidas = totalEgresos + totalDevolucionesClientes - totalDevolucionesProveedores; // Contablemente: Egresos + Dev Clientes (salida) - Dev Proveedores (entrada)

    // IVA (base y valor, asumiendo 0% en imágenes, pero calculado)
    const baseIva = totalVentasBrutas - Number(resumen?.iva?.total_iva || 0);
    const valorIva = Number(resumen?.iva?.total_iva || 0);

    return (
      <div
        ref={ref}
        className="p-5 w-[280px] bg-white text-black font-mono text-[10px] uppercase leading-tight"
      >
        {/* ENCABEZADO */}
        <div className="text-center space-y-1">
          <h1 className="text-sm font-bold">SOLUCIONES OPTICAS ESPECIALI ZADAS SAS</h1>
          <p>NIT: 901364095</p>
          <p className="font-bold text-xs mt-2 border-y border-black py-1">
            CIERRE DE CAJA
          </p>
          <div className="mt-4 space-y-1 text-[9px]">
            <div className="flex justify-between">
              <span>DESDE:</span>
              <span>{new Date(session?.fecha_apertura).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' })} {new Date(session?.fecha_apertura).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
            <div className="flex justify-between">
              <span>HASTA:</span>
              <span>{new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' })} {new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
            <div className="flex justify-between font-bold">
              <span>CANTIDAD FACTURAS:</span>
              <span>{cantidadFacturas}</span>
            </div>
            <div className="flex justify-between text-[8px]">
              <span>IMPRESA:</span>
              <span>{new Date().toLocaleDateString('es-ES')} {new Date().toLocaleTimeString('es-ES')}</span>
            </div>
          </div>
        </div>

        <p className="my-2">{line}</p>

        {/* VENTAS - Desglose completo: Crédito, Efectivo, Transferencia */}
        <div className="mt-3">
          <p className="font-bold text-center border-b border-black pb-1">VENTAS</p>
          <div className="mt-2 space-y-1">
            <div className="flex justify-between text-[9px]">
              <span>CREDITO ({resumen?.ventas?.credito?.cantidad || 0})</span>
              <span>${creditoVentas.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-[9px]">
              <span>EFECTIVO ({resumen?.ventas?.efectivo?.cantidad || 0})</span>
              <span>${efectivoVentas.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-[9px]">
              <span>TRANSFERENCIA ({resumen?.ventas?.transferencia?.cantidad || 0})</span>
              <span>${transferenciaVentas.toLocaleString()}</span>
            </div>
            <div className="flex justify-between font-bold border-t border-black pt-1">
              <span>TOTAL VENTAS</span>
              <span>${totalVentasBrutas.toLocaleString()}</span>
            </div>
          </div>
        </div>

        <p className="my-2">{line}</p>

        {/* DEVOLUCIONES (Clientes) - Desglose completo: Efectivo, Transferencia, Crédito */}
        <div className="mt-3">
          <p className="font-bold text-center border-b border-black pb-1">DEVOLUCIONES</p>
          <div className="mt-2 space-y-1">
            <div className="flex justify-between text-[9px]">
              <span>EFECTIVO ({resumen?.devoluciones?.efectivo?.cantidad || 0})</span>
              <span>${efectivoDevoluciones.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-[9px]">
              <span>TRANSFERENCIA ({resumen?.devoluciones?.transferencia?.cantidad || 0})</span>
              <span>${transferenciaDevoluciones.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-[9px]">
              <span>CREDITO ({resumen?.devoluciones?.credito_cliente?.cantidad || 0})</span>
              <span>${creditoDevoluciones.toLocaleString()}</span>
            </div>
            <div className="flex justify-between font-bold border-t border-black pt-1">
              <span>TOTAL DEVOLUCIONES</span>
              <span>${totalDevoluciones.toLocaleString()}</span>
            </div>
          </div>
        </div>

        <p className="my-2">{line}</p>

        {/* VENTAS NETAS */}
        <div className="flex justify-between font-bold text-[11px]">
          <span>VENTAS NETAS:</span>
          <span>${ventasNetas.toLocaleString()}</span>
        </div>

        <p className="my-2">{line}</p>

        {/* RECIBOS DE CAJA - Desglose completo: Efectivo, Transferencia (global para todos bancos) */}
        <div className="mt-3">
          <p className="font-bold text-center border-b border-black pb-1">RECIBOS DE CAJA</p>
          <div className="mt-2 space-y-1">
            <div className="flex justify-between text-[9px]">
              <span>EFECTIVO ({resumen?.recibos_caja?.efectivo?.cantidad || 0})</span>
              <span>${efectivoRecibos.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-[9px]">
              <span>TRANSFERENCIA ({resumen?.recibos_caja?.transferencia?.cantidad || 0})</span>
              <span>${transferenciaRecibos.toLocaleString()}</span>
            </div>
            {resumen?.recibos_caja?.detalle_bancos?.length > 0 && (
              <div className="border-t border-gray-400 pt-2">
                <p className="text-[8px] font-bold mb-1">DETALLE TRANSFERENCIAS:</p>
                {resumen.recibos_caja.detalle_bancos.map((banco: any, idx: number) => (
                  <div key={idx} className="flex justify-between text-[8px] ml-2">
                    <span>{banco.banco?.toUpperCase()}:</span>
                    <span>${Number(banco.monto).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-between font-bold border-t border-black pt-1">
              <span>TOTAL RECIBOS</span>
              <span>${totalRecibos.toLocaleString()}</span>
            </div>
          </div>
        </div>

        <p className="my-2">{line}</p>

        {/* COMP. DE EGRESO - Total general de egresos (gastos) */}
        <div className="flex justify-between font-bold text-[11px]">
          <span>COMP. DE EGRESO</span>
          <span>${totalEgresos.toLocaleString()}</span>
        </div>

        <p className="my-2">{line}</p>

        {/* FACTURAS DE COMPRA - Desglose completo: Efectivo, Transferencia, Crédito */}
        <div className="mt-3">
          <p className="font-bold text-center border-b border-black pb-1">FACTURAS DE COMPRA</p>
          <div className="mt-2 space-y-1">
            <div className="flex justify-between text-[9px]">
              <span>EFECTIVO ({resumen?.compras?.efectivo?.cantidad || 0})</span>
              <span>${efectivoCompras.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-[9px]">
              <span>TRANSFERENCIA ({resumen?.compras?.transferencia?.cantidad || 0})</span>
              <span>${transferenciaCompras.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-[9px]">
              <span>CREDITO ({resumen?.compras?.credito?.cantidad || 0})</span>
              <span>${creditoCompras.toLocaleString()}</span>
            </div>
            <div className="flex justify-between font-bold border-t border-black pt-1">
              <span>TOTAL COMPRAS</span>
              <span>${totalCompras.toLocaleString()}</span>
            </div>
          </div>
        </div>

        <p className="my-2">{line}</p>

        {/* DEV. COMPRAS - Desglose completo: Efectivo, Transferencia, Crédito (con + para entradas) */}
        <div className="mt-3">
          <p className="font-bold text-center border-b border-black pb-1">DEV. COMPRAS</p>
          <div className="mt-2 space-y-1">
            <div className="flex justify-between text-[9px]">
              <span>EFECTIVO ({resumen?.devoluciones_compras?.efectivo?.cantidad || 0})</span>
              <span>+${efectivoDevCompras.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-[9px]">
              <span>TRANSFERENCIA ({resumen?.devoluciones_compras?.transferencia?.cantidad || 0})</span>
              <span>+${transferenciaDevCompras.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-[9px]">
              <span>CREDITO ({resumen?.devoluciones_compras?.credito_proveedor?.cantidad || 0})</span>
              <span>+${creditoDevCompras.toLocaleString()} (ajuste deuda)</span>
            </div>
            <div className="flex justify-between font-bold border-t border-black pt-1">
              <span>TOTAL DEV. COMPRAS</span>
              <span>+${totalDevCompras.toLocaleString()}</span>
            </div>
          </div>
        </div>

        <p className="my-2">{line}</p>

        {/* TOTAL SALIDAS - Contablemente ajustado */}
        <div className="flex justify-between font-bold text-[11px]">
          <span>TOTAL SALIDAS:</span>
          <span>-${totalSalidas.toLocaleString()}</span>
        </div>

        
        <p className="my-2">{line}</p>

        {/* ARQUEO DE CAJA */}
        <div className="mt-3 bg-gray-100 p-2">
          <p className="font-bold text-center text-[11px] mb-2">ARQUEO DE CAJA</p>
          <div className="space-y-2">
            <div>
              <div className="flex justify-between text-[9px] font-bold">
                <span>EFECTIVO:</span>
              </div>
              <div className="flex justify-between text-[8px] ml-2">
                <span>ESPERADO:</span>
                <span>${efectivoEsperado.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[8px] ml-2">
                <span>CONTADO:</span>
                <span>${conteoFisico.efectivo.toLocaleString()}</span>
              </div>
              <div className={`flex justify-between text-[8px] ml-2 font-bold ${diferenciaEfectivo !== 0 ? 'text-red-600' : ''}`}>
                <span>DIFERENCIA:</span>
                <span>{diferenciaEfectivo >= 0 ? '+' : ''}${diferenciaEfectivo.toLocaleString()}</span>
              </div>
            </div>

            <div className="border-t border-gray-400 pt-2">
              <div className="flex justify-between text-[9px] font-bold">
                <span>BANCOS / TRANSFERENCIAS:</span>
              </div>
              <div className="flex justify-between text-[8px] ml-2">
                <span>ESPERADO:</span>
                <span>${bancosEsperado.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[8px] ml-2">
                <span>CONFIRMADO:</span>
                <span>${conteoFisico.transferencia.toLocaleString()}</span>
              </div>
              <div className={`flex justify-between text-[8px] ml-2 font-bold ${diferenciaBancos !== 0 ? 'text-red-600' : ''}`}>
                <span>DIFERENCIA:</span>
                <span>{diferenciaBancos >= 0 ? '+' : ''}${diferenciaBancos.toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>

        {/* PIE DE PÁGINA */}
        <div className="mt-6 text-center space-y-3 border-t-2 border-black pt-4">
          <p className="text-[8px]">_______________________________</p>
          <p className="text-[8px] font-bold">FIRMA RESPONSABLE</p>
          <p className="text-[8px] mt-4">SISTEMA POS v2025</p>
          <p className="text-[7px] text-gray-600">www.epsiloncolombia.com</p>
        </div>
      </div>
    );
  }
);

TicketCierre.displayName = "TicketCierre";