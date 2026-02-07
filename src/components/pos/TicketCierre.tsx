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

    // Cálculos basados en la nueva estructura
    const efectivoEntrante = Number(resumen?.ingresos_reales?.efectivo?.monto || 0);
    const transferenciaEntrante = Number(resumen?.ingresos_reales?.transferencia?.monto || 0);
    const totalEntrante = Number(resumen?.ingresos_reales?.total_entrante || 0);

    const totalEgresosGastosCompras = Number(resumen?.egresos?.total_gastos_compras || 0);
    const totalDevolucionesReales = Number(resumen?.devoluciones?.total_devoluciones_reales || 0);
    const totalSalidas = totalEgresosGastosCompras + totalDevolucionesReales;

    const efectivoEsperado = Number(resumen?.arqueo?.efectivo_esperado || 0);
    const bancosEsperado = Number(resumen?.arqueo?.bancos_esperado || 0);

    const diferenciaEfectivo = conteoFisico.efectivo - efectivoEsperado;
    const diferenciaBancos = conteoFisico.transferencia - bancosEsperado;

    // Info complementaria (no afecta arqueo)
    const totalVentasBrutas = Number(resumen?.ventas?.total_ventas_brutas || 0);
    const totalPendiente = Number(resumen?.ventas?.total_pendiente || 0);
    const cantidadFacturas = Number(resumen?.ventas?.total_facturas || 0);

    return (
      <div
        ref={ref}
        className="p-5 w-[280px] bg-white text-black font-mono text-[10px] uppercase leading-tight"
      >
        {/* ENCABEZADO */}
        <div className="text-center space-y-1">
          <h1 className="text-sm font-bold">OPTICA VISION</h1>
          <p>NIT: 900.123.456-7</p>
          <p className="font-bold text-xs mt-2 border-y border-black py-1">
            CIERRE DE CAJA
          </p>
        </div>

        {/* INFORMACIÓN DE SESIÓN */}
        <div className="mt-4 space-y-1 text-[9px]">
          <div className="flex justify-between">
            <span>APERTURA:</span>
            <span>
              {new Date(session?.fecha_apertura).toLocaleDateString("es-ES", {
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
              })}{" "}
              {new Date(session?.fecha_apertura).toLocaleTimeString("es-ES", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>
          <div className="flex justify-between">
            <span>CIERRE:</span>
            <span>
              {new Date().toLocaleDateString("es-ES", {
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
              })}{" "}
              {new Date().toLocaleTimeString("es-ES", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>
          <div className="flex justify-between font-bold">
            <span>CANTIDAD FACTURAS:</span>
            <span>{cantidadFacturas}</span>
          </div>
          <div className="flex justify-between text-[8px]">
            <span>IMPRESA:</span>
            <span>
              {new Date().toLocaleDateString("es-ES")}{" "}
              {new Date().toLocaleTimeString("es-ES")}
            </span>
          </div>
        </div>

        <p className="my-2">{line}</p>

        {/* INGRESOS REALES (lo que entró a caja) */}
        <div className="mt-3">
          <p className="font-bold text-center border-b border-black pb-1">
            INGRESOS REALES
          </p>
          <div className="mt-2 space-y-1">
            <div className="flex justify-between text-[9px]">
              <span>EFECTIVO</span>
              <span>${efectivoEntrante.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-[9px]">
              <span>TRANSFERENCIAS</span>
              <span>${transferenciaEntrante.toLocaleString()}</span>
            </div>
            <div className="flex justify-between font-bold border-t border-black pt-1">
              <span>TOTAL INGRESOS:</span>
              <span>${totalEntrante.toLocaleString()}</span>
            </div>
          </div>
        </div>

        <p className="my-2">{line}</p>

        {/* EGRESOS (GASTOS + COMPRAS) */}
        <div className="mt-3">
          <p className="font-bold text-center border-b border-black pb-1">
            EGRESOS (GASTOS + COMPRAS)
          </p>
          <div className="mt-2 space-y-1">
            <div className="flex justify-between font-bold text-[9px]">
              <span>TOTAL EGRESOS:</span>
              <span>-${totalEgresosGastosCompras.toLocaleString()}</span>
            </div>
          </div>
        </div>

        <p className="my-2">{line}</p>

        {/* DEVOLUCIONES */}
        <div className="mt-3">
          <p className="font-bold text-center border-b border-black pb-1">DEVOLUCIONES</p>
          <div className="mt-2 space-y-1">
            <div className="flex justify-between text-[9px]">
              <span>POR EFECTIVO ({resumen?.devoluciones?.efectivo?.cantidad || 0})</span>
              <span>-${Number(resumen?.devoluciones?.efectivo?.monto || 0).toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-[9px]">
              <span>POR TRANSFERENCIA ({resumen?.devoluciones?.transferencia?.cantidad || 0})</span>
              <span>-${Number(resumen?.devoluciones?.transferencia?.monto || 0).toLocaleString()}</span>
            </div>
            <div className="flex justify-between font-bold border-t border-black pt-1">
              <span>TOTAL DEVOLUCIONES:</span>
              <span>-${totalDevolucionesReales.toLocaleString()}</span>
            </div>
          </div>
        </div>

        <p className="my-2">{line}</p>

        {/* TOTAL SALIDAS */}
        <div className="bg-gray-100 p-2 my-2">
          <div className="flex justify-between font-bold text-[11px]">
            <span>TOTAL SALIDAS (EGRESOS + DEVOLUCIONES):</span>
            <span>-${totalSalidas.toLocaleString()}</span>
          </div>
        </div>

        <p className="my-2">{line}</p>

        {/* INFORMACIÓN COMPLEMENTARIA */}
        <div className="mt-3 text-[9px] space-y-1">
          <div className="flex justify-between">
            <span>TOTAL VENTAS BRUTAS:</span>
            <span>${totalVentasBrutas.toLocaleString()}</span>
          </div>
          <div className="flex justify-between">
            <span>DEUDA PENDIENTE CLIENTES:</span>
            <span>${totalPendiente.toLocaleString()}</span>
          </div>
        </div>

        <p className="my-2 border-t-2 border-black">{line}</p>

        {/* ARQUEO DE CAJA */}
        <div className="mt-3 bg-gray-100 p-2">
          <p className="font-bold text-center text-[11px] mb-2">ARQUEO DE CAJA</p>

          <div className="space-y-2">
            <div>
              <div className="flex justify-between text-[9px] font-bold">
                <span>EFECTIVO:</span>
              </div>
              <div className="flex justify-between text-[8px] ml-2">
                <span>Esperado:</span>
                <span>${efectivoEsperado.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[8px] ml-2">
                <span>Contado:</span>
                <span>${conteoFisico.efectivo.toLocaleString()}</span>
              </div>
              <div className={`flex justify-between text-[8px] ml-2 font-bold ${diferenciaEfectivo !== 0 ? 'text-red-600' : ''}`}>
                <span>Diferencia:</span>
                <span>{diferenciaEfectivo >= 0 ? '+' : ''}${Math.abs(diferenciaEfectivo).toLocaleString()}</span>
              </div>
            </div>

            <div className="border-t border-gray-400 pt-2">
              <div className="flex justify-between text-[9px] font-bold">
                <span>BANCOS / TRANSFERENCIAS:</span>
              </div>
              <div className="flex justify-between text-[8px] ml-2">
                <span>Esperado:</span>
                <span>${bancosEsperado.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[8px] ml-2">
                <span>Confirmado:</span>
                <span>${conteoFisico.transferencia.toLocaleString()}</span>
              </div>
              <div className={`flex justify-between text-[8px] ml-2 font-bold ${diferenciaBancos !== 0 ? 'text-red-600' : ''}`}>
                <span>Diferencia:</span>
                <span>{diferenciaBancos >= 0 ? '+' : ''}${Math.abs(diferenciaBancos).toLocaleString()}</span>
              </div>
            </div>

            {resumen?.ingresos_reales?.transferencia?.detalle_bancos?.length > 0 && (
              <div className="border-t border-gray-400 pt-2">
                <p className="text-[8px] font-bold mb-1">DETALLE BANCOS:</p>
                {resumen.ingresos_reales.transferencia.detalle_bancos.map((banco: any, idx: number) => (
                  <div key={idx} className="flex justify-between text-[8px] ml-2">
                    <span>{banco.banco?.toUpperCase()}:</span>
                    <span>${Number(banco.monto).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* PIE DE PÁGINA */}
        <div className="mt-6 text-center space-y-3 border-t-2 border-black pt-4">
          <p className="text-[8px]">_______________________________</p>
          <p className="text-[8px] font-bold">FIRMA RESPONSABLE</p>
          <p className="text-[8px] mt-4">SISTEMA POS v2025</p>
          <p className="text-[7px] text-gray-600">www.opticavision.com</p>
        </div>
      </div>
    );
  }
);

TicketCierre.displayName = "TicketCierre";