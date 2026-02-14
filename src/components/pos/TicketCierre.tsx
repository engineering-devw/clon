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
  ({ session, resumen }, ref) => {
    const line = "--------------------------------";
    const v = resumen?.ventas || {};
    const r = resumen?.recibos_caja || {};
    const d = resumen?.devoluciones || {};
    const a = resumen?.arqueo || {};
    const c = resumen?.compras || {};
    const dp =resumen?.dev_prov || {};
    const eg = resumen?.egresos || {};
    const net = resumen?.resumen_neto || {};
    const totalNeto = Number(net.credito || 0) + Number(net.transferencia || 0) + Number(net.efectivo || 0);
    

    return (
      <div ref={ref} className="p-5 w-[280px] bg-white text-black font-mono text-[10px] uppercase leading-tight">
        {/* ENCABEZADO */}
        <div className="text-center space-y-1">
          <h1 className="text-sm font-bold">VISORIUM</h1>
          <p>NIT: 1193542399-0</p>
          <p className="font-bold text-xs mt-2 border-y border-black py-1">CIERRE DE CAJA</p>
          <div className="mt-4 space-y-1 text-[9px]">
            <div className="flex justify-between"><span>DESDE:</span><span>{new Date(session?.fecha_apertura).toLocaleString()}</span></div>
            <div className="flex justify-between"><span>HASTA:</span><span>{new Date().toLocaleString()}</span></div>
            <div className="flex justify-between font-bold"><span>CANTIDAD FACTURAS:</span><span>{v.total_facturas || 0}</span></div>
          </div>
        </div>

        <p className="my-2">{line}</p>

        {/* SECCIÓN VENTAS (BLOQUE ÚNICO PASO 1) */}
        <div className="mt-3">
          <p className="font-bold text-center border-b border-black pb-1 uppercase">VENTAS</p>
          <div className="mt-2 space-y-2 text-[9px]">
            <div className="flex justify-between">
              <span>CRÉDITO </span>
              <span>${Number(v.credito?.monto || 0).toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>TRANSFERENCIA  ({v.transferencia?.cantidad || 0})</span>
              <span>${Number(v.transferencia?.monto || 0).toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>EFECTIVO ({v.efectivo?.cantidad || 0})</span>
              <span>${Number(v.efectivo?.monto || 0).toLocaleString()}</span>
            </div>
            
            <p className="my-1 border-t border-dotted border-black"></p>
            
            <div className="flex justify-between font-bold text-[11px] pt-1">
              <span>TOTAL VENTAS</span>
              <span>${Number(v.total_ventas_brutas || 0).toLocaleString()}</span>
            </div>
          </div>
        </div>
        <p className="my-2 border-t border-black"></p>
        {/* SECCIÓN RECIBOS DE CAJA (PASO 2) */}
        <div className="mt-3">
          <p className="font-bold text-center border-b border-black pb-1 uppercase">RECIBOS DE CAJA</p>
          <div className="mt-2 space-y-1 text-[9px]">
            <div className="flex justify-between">
              <span>EFECTIVO ({r.efectivo?.cantidad || 0})</span>
              <span>${Number(r.efectivo?.monto || 0).toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>TRANSFERENCIA ({r.transferencia?.cantidad || 0})</span>
              <span>${Number(r.transferencia?.monto || 0).toLocaleString()}</span>
            </div>
            {/* Detalle por banco en recibos */}
            {r.detalle_bancos?.map((b: any, idx: number) => (
              <div key={idx} className="flex justify-between text-[8px] pl-2 italic">
                <span>- {b.banco}:</span>
                <span>${Number(b.monto).toLocaleString()}</span>
              </div>
            ))}
            <div className="flex justify-between font-bold border-t border-black pt-1 mt-1">
              <span>TOTAL RECIBOS</span>
              <span>${Number(r.total_recibos || 0).toLocaleString()}</span>
            </div>
          </div>
        </div>
        <p className="my-2 border-t border-black"></p>

        {/* SECCIÓN DEVOLUCIONES (PASO 3) */}
        <div className="mt-3">
          <p className="font-bold text-center border-b border-black pb-1 uppercase">DEVOLUCIONES A CLIENTE</p>
          <div className="mt-2 space-y-1 text-[9px]">
            <div className="flex justify-between">
              <span>CRÉDITO ({d.credito?.cantidad || 0})</span>
              <span>${Number(d.credito?.monto || 0).toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>TRANSFERENCIA ({d.transferencia?.cantidad || 0})</span>
              <span>${Number(d.transferencia?.monto || 0).toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>EFECTIVO ({d.efectivo?.cantidad || 0})</span>
              <span>${Number(d.efectivo?.monto || 0).toLocaleString()}</span>
            </div>
            
            <div className="flex justify-between font-bold border-t border-black pt-1 mt-1">
              {/* Solo suma transferencia + efectivo */}
              <span>TOTAL DEVOLUCIONES</span>
              <span>${Number(d.total_devoluciones || 0).toLocaleString()}</span>
            </div>
          </div>
        </div>
        <p className="my-2 border-t border-black"></p>

        {/* SECCIÓN FACTURAS DE COMPRA (PASO 4) */}
        <div className="mt-3">
          <p className="font-bold text-center border-b border-black pb-1 uppercase">FACTURAS DE COMPRAS</p>
          <div className="mt-2 space-y-1 text-[9px]">
            <div className="flex justify-between">
              <span>CRÉDITO</span>
              <span>${Number(c.credito?.monto || 0).toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>TRANSFERENCIA ({c.transferencia?.cantidad || 0})</span>
              <span>${Number(c.transferencia?.monto || 0).toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>EFECTIVO ({c.efectivo?.cantidad || 0})</span>
              <span>${Number(c.efectivo?.monto || 0).toLocaleString()}</span>
            </div>
            
            <div className="flex justify-between font-bold border-t border-black pt-1 mt-1">
              <span>TOTAL COMPRAS</span>
              <span>${Number(c.total_compras || 0).toLocaleString()}</span>
            </div>
          </div>
        </div>
        <p className="my-2 border-t border-black"></p>
         {/* NUEVA SECCIÓN: DEVOLUCIONES A PROVEEDOR */}
        <div className="mt-3">
          <p className="font-bold text-center border-b border-black pb-1 uppercase">DEVOLUCIONES A PROVEEDOR</p>
          <p className="text-[7px] text-center italic mb-1">(DINERO RECUPERADO / DEUDA SALDADA)</p>
          <div className="mt-2 space-y-1 text-[9px]">
            <div className="flex justify-between">
              <span>CRÉDITO (Aju. Deuda)</span>
              <span>${Number(dp.credito?.monto || 0).toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>TRANSFERENCIA (Entra)</span>
              <span>${Number(dp.transferencia?.monto || 0).toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>EFECTIVO (Entra)</span>
              <span>${Number(dp.efectivo?.monto || 0).toLocaleString()}</span>
            </div>
            
            <div className="flex justify-between font-bold border-t border-black pt-1 mt-1">
              <span>TOTAL RECUPERADO</span>
              <span>${Number(dp.total || 0).toLocaleString()}</span>
            </div>
          </div>
        </div>

        <p className="my-2 border-t border-black"></p>


        {/* SECCIÓN COMPROBANTES DE EGRESO (PASO 5) */}
        <div className="mt-3">
          <p className="font-bold text-center border-b border-black pb-1 uppercase">COMP. DE EGRESOS</p>
          <div className="mt-2 space-y-1 text-[9px]">
            <div className="flex justify-between">
              <span>TRANSFERENCIA</span>
              <span>${Number(eg.transferencia?.monto || 0).toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>EFECTIVO</span>
              <span>${Number(eg.efectivo?.monto || 0).toLocaleString()}</span>
            </div>
            
            <div className="flex justify-between font-bold border-t border-black pt-1 mt-1">
              <span>TOTAL COMP. EGRESOS</span>
              <span>${Number(eg.total_egresos || 0).toLocaleString()}</span>
            </div>
          </div>
        </div>

        <p className="my-2 border-t border-black"></p>
        {/* SECCIÓN RESUMEN (CONSOLIDADO NETO) */}
        <div className="mt-3">
          <p className="font-bold text-center border-b border-black pb-1 uppercase">RESUMEN</p>
          <div className="mt-2 space-y-1 text-[9px]">
            <div className="flex justify-between">
              <span>CRÉDITOS:</span>
              <span className={Number(net.credito) < 0 ? "text-red-600" : ""}>
                ${Number(net.credito || 0).toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between">
              <span>TRANSFERENCIA:</span>
              <span className={Number(net.transferencia) < 0 ? "text-red-600" : ""}>
                ${Number(net.transferencia || 0).toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between">
              <span>EFECTIVO:</span>
              <span className={Number(net.efectivo) < 0 ? "text-red-600" : ""}>
                ${Number(net.efectivo || 0).toLocaleString()}
              </span>
            </div>
            
            <div className="flex justify-between font-bold border-t border-black pt-1 mt-1 text-[10px]">
              <span>BALANCE TOTAL:</span>
              <span>${totalNeto.toLocaleString()}</span>
            </div>
          </div>
        </div>

        <p className="my-2 border-t border-black"></p>


        {/* BALANCE FINAL DE CAJA */}
        {/* ARQUEO FISICO */}
        <div className="mt-3 bg-gray-100 p-2 border border-black">
            <p className="font-bold text-center border-b border-black pb-1 uppercase">ARQUEO DE CAJA</p>
            <div className="flex justify-between text-[10px] font-bold">
                <span>EFECTIVO ESPERADO:</span>
                <span>${Number(resumen?.arqueo?.efectivo_esperado || 0).toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-[10px] font-bold">
                <span>BANCOS ESPERADO:</span>
                <span>${Number(resumen?.arqueo?.bancos_esperado || 0).toLocaleString()}</span>
            </div>
        </div>

        {/* PIE DE TICKET */}
        <div className="mt-10 text-center space-y-2">
          <p className="text-[8px]">_______________________________</p>
          <p className="text-[8px] font-bold">FIRMA RESPONSABLE</p>
          <p className="text-[8px] mt-2">VISORIUM</p>
        </div>
      </div>
    );
  }
);

TicketCierre.displayName = "TicketCierre";