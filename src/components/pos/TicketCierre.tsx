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
    
    // Cálculos
    const totalVentasBrutas = 
      Number(resumen.ventas.credito.monto) + 
      Number(resumen.ventas.efectivo.monto) + 
      Number(resumen.ventas.transferencia.monto);
    
    const totalDevoluciones = 
      Number(resumen.devoluciones.efectivo.monto) + 
      Number(resumen.devoluciones.transferencia.monto) + 
      Number(resumen.devoluciones.credito.monto);
    
    const ventasNetas = totalVentasBrutas - totalDevoluciones;
    
    const totalRecibos = 
      Number(resumen.ventas.efectivo.monto) + 
      Number(resumen.ventas.transferencia.monto) +
      Number(resumen.recibos_caja.efectivo.monto);
    
    const totalCompras = 
      Number(resumen.compras.efectivo.monto) + 
      Number(resumen.compras.transferencia.monto);
    
    // Arqueo
    const efectivoEsperado = Number(resumen.arqueo.efectivo_esperado);
    const bancosEsperado = Number(resumen.arqueo.bancos_esperado);
    const diferenciaEfectivo = conteoFisico.efectivo - efectivoEsperado;
    const diferenciaBancos = conteoFisico.transferencia - bancosEsperado;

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
            <span>{new Date(session?.fecha_apertura).toLocaleDateString('es-ES', {
              day: '2-digit', month: '2-digit', year: 'numeric'
            })} {new Date(session?.fecha_apertura).toLocaleTimeString('es-ES', {
              hour: '2-digit', minute: '2-digit'
            })}</span>
          </div>
          <div className="flex justify-between">
            <span>CIERRE:</span>
            <span>{new Date().toLocaleDateString('es-ES', {
              day: '2-digit', month: '2-digit', year: 'numeric'
            })} {new Date().toLocaleTimeString('es-ES', {
              hour: '2-digit', minute: '2-digit'
            })}</span>
          </div>
          <div className="flex justify-between font-bold">
            <span>CANTIDAD FACTURAS:</span>
            <span>{resumen.ventas.total_facturas}</span>
          </div>
          <div className="flex justify-between text-[8px]">
            <span>IMPRESA:</span>
            <span>{new Date().toLocaleDateString('es-ES')} {new Date().toLocaleTimeString('es-ES')}</span>
          </div>
        </div>

        <p className="my-2">{line}</p>

        {/* VENTAS */}
        <div className="mt-3">
          <p className="font-bold text-center border-b border-black pb-1">VENTAS</p>
          <div className="mt-2 space-y-1">
            <div className="flex justify-between text-[9px]">
              <span>A CREDITO/ABONO ({resumen.ventas.credito.cantidad})</span>
              <span>${Number(resumen.ventas.credito.monto).toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-[9px]">
              <span>EFECTIVO ({resumen.ventas.efectivo.cantidad})</span>
              <span>${Number(resumen.ventas.efectivo.monto).toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-[9px]">
              <span>TRANSFERENCIA ({resumen.ventas.transferencia.cantidad})</span>
              <span>${Number(resumen.ventas.transferencia.monto).toLocaleString()}</span>
            </div>
            <div className="flex justify-between font-bold border-t border-black pt-1">
              <span>TOTAL VENTAS:</span>
              <span>${totalVentasBrutas.toLocaleString()}</span>
            </div>
          </div>
        </div>

        <p className="my-2">{line}</p>

        {/* DEVOLUCIONES */}
        <div className="mt-3">
          <p className="font-bold text-center border-b border-black pb-1">DEVOLUCIONES</p>
          <div className="mt-2 space-y-1">
            <div className="flex justify-between text-[9px]">
              <span>POR EFECTIVO ({resumen.devoluciones.efectivo.cantidad})</span>
              <span>-${Number(resumen.devoluciones.efectivo.monto).toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-[9px]">
              <span>POR TRANSFERENCIA ({resumen.devoluciones.transferencia.cantidad})</span>
              <span>-${Number(resumen.devoluciones.transferencia.monto).toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-[9px]">
              <span>POR ABONO/CREDITO ({resumen.devoluciones.credito.cantidad})</span>
              <span>-${Number(resumen.devoluciones.credito.monto).toLocaleString()}</span>
            </div>
            <div className="flex justify-between font-bold border-t border-black pt-1">
              <span>TOTAL DEVOLUCIONES:</span>
              <span>-${totalDevoluciones.toLocaleString()}</span>
            </div>
          </div>
        </div>

        <p className="my-2">{line}</p>

        {/* VENTAS NETAS */}
        <div className="bg-gray-100 p-2 my-2">
          <div className="flex justify-between font-bold text-[11px]">
            <span>VENTAS NETAS:</span>
            <span>${ventasNetas.toLocaleString()}</span>
          </div>
        </div>

        <p className="my-2">{line}</p>

        {/* RECIBOS DE CAJA */}
        <div className="mt-3">
          <p className="font-bold text-center border-b border-black pb-1">RECIBOS DE CAJA</p>
          <div className="mt-2 space-y-1">
            <div className="flex justify-between text-[9px]">
              <span>EFECTIVO ({resumen.recibos_caja.efectivo.cantidad + resumen.ventas.efectivo.cantidad})</span>
              <span>${(Number(resumen.recibos_caja.efectivo.monto) + Number(resumen.ventas.efectivo.monto)).toLocaleString()}</span>
            </div>
            {resumen.recibos_caja.bancos && resumen.recibos_caja.bancos.length > 0 && 
              resumen.recibos_caja.bancos.map((banco: any, idx: number) => (
                <div key={idx} className="flex justify-between text-[9px]">
                  <span>{banco.banco?.toUpperCase()} ({banco.cantidad})</span>
                  <span>${Number(banco.monto).toLocaleString()}</span>
                </div>
              ))
            }
            <div className="flex justify-between font-bold border-t border-black pt-1">
              <span>TOTAL RECIBOS:</span>
              <span>${totalRecibos.toLocaleString()}</span>
            </div>
          </div>
        </div>

        <p className="my-2">{line}</p>

        {/* COMP. DE EGRESO */}
        <div className="mt-3">
          <p className="font-bold text-center border-b border-black pb-1">COMP. DE EGRESO</p>
          <div className="mt-2">
            <div className="flex justify-between font-bold">
              <span>TOTAL EGRESOS:</span>
              <span>-${Number(resumen.egresos.total).toLocaleString()}</span>
            </div>
          </div>
        </div>

        <p className="my-2">{line}</p>

        {/* FACTURAS DE COMPRA */}
        <div className="mt-3">
          <p className="font-bold text-center border-b border-black pb-1">FACTURAS DE COMPRA</p>
          <div className="mt-2 space-y-1">
            <div className="flex justify-between text-[9px]">
              <span>POR EFECTIVO ({resumen.compras.efectivo.cantidad})</span>
              <span>-${Number(resumen.compras.efectivo.monto).toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-[9px]">
              <span>POR TRANSFERENCIA ({resumen.compras.transferencia.cantidad})</span>
              <span>-${Number(resumen.compras.transferencia.monto).toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-[9px]">
              <span>POR ABONO/CREDITO ({resumen.compras.credito.cantidad})</span>
              <span>${Number(resumen.compras.credito.monto).toLocaleString()}</span>
            </div>
            <div className="flex justify-between font-bold border-t border-black pt-1">
              <span>TOTAL COMPRAS:</span>
              <span>-${totalCompras.toLocaleString()}</span>
            </div>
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
                <span>{diferenciaEfectivo >= 0 ? '+' : ''}${diferenciaEfectivo.toLocaleString()}</span>
              </div>
            </div>

            <div className="border-t border-gray-400 pt-2">
              <div className="flex justify-between text-[9px] font-bold">
                <span>BANCOS:</span>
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
                <span>{diferenciaBancos >= 0 ? '+' : ''}${diferenciaBancos.toLocaleString()}</span>
              </div>
            </div>

            {resumen.recibos_caja.bancos && resumen.recibos_caja.bancos.length > 0 && (
              <div className="border-t border-gray-400 pt-2">
                <p className="text-[8px] font-bold mb-1">DETALLE BANCOS:</p>
                {resumen.recibos_caja.bancos.map((banco: any, idx: number) => (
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
