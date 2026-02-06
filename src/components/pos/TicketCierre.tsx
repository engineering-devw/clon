import React from "react";

interface TicketCierreProps {
  session: any;
  resumen: any;
  conteoFisico: { efectivo: number; transferencia: number };
  bancos: { banco: string; monto: number }[];
}

export const TicketCierre = React.forwardRef<HTMLDivElement, TicketCierreProps>(
  ({ session, resumen, conteoFisico, bancos }, ref) => {
    const totalEsperado = (session?.monto_apertura || 0) + resumen.efectivo_ventas + resumen.transferencia_ventas - (resumen.gastos_efectivo + resumen.gastos_transferencia);
    const totalContado = Number(conteoFisico.efectivo) + Number(conteoFisico.transferencia);
    const diferencia = totalContado - totalEsperado;

    return (
      <div ref={ref} className="p-4 w-[280px] bg-white text-black font-mono text-[10px] uppercase leading-tight">
        <div className="text-center border-b border-black pb-2 mb-2">
          <h1 className="text-sm font-bold">REPORTE_DE_ARQUEO</h1>
          <p>ESTADO: CAJA CERRADA</p>
        </div>

        <div className="mb-2 space-y-1">
          <p>ID_SESIÓN: {session?.id?.slice(0, 8)}</p>
          <p>APERTURA: {new Date(session?.fecha_apertura).toLocaleString()}</p>
          <p>CIERRE: {new Date().toLocaleString()}</p>
        </div>
        {/* Dentro del Ticket de Cierre */}
        <div className="flex justify-between text-red-700">
          <span>(-) DEVOLUCIONES:</span>
          <span>-${(resumen.devoluciones_efectivo + resumen.devoluciones_transferencia).toLocaleString()}</span>
        </div>
        {/* FLUJO DE EFECTIVO */}
        <div className="border-t border-black pt-2 mb-2">
          <p className="font-bold border-b border-black inline-block">01. FLUJO_EFECTIVO</p>
          <div className="flex justify-between mt-1"><span>(+) BASE APERTURA:</span><span>${Number(session?.monto_apertura).toLocaleString()}</span></div>
          <div className="flex justify-between"><span>(+) VENTAS EFECTIVO:</span><span>${Number(resumen.efectivo_ventas).toLocaleString()}</span></div>
          <div className="flex justify-between text-red-700"><span>(-) GASTOS EFECTIVO:</span><span>-${Number(resumen.gastos_efectivo).toLocaleString()}</span></div>
          <div className="flex justify-between font-bold border-t border-black mt-1 pt-1">
            <span>TOTAL ESPERADO:</span>
            <span>${(Number(session?.monto_apertura) + resumen.efectivo_ventas - resumen.gastos_efectivo).toLocaleString()}</span>
          </div>
        </div>

        {/* FLUJO DIGITAL */}
        <div className="border-t border-black pt-2 mb-2">
          <p className="font-bold border-b border-black inline-block">02. FLUJO_DIGITAL</p>
          <div className="flex justify-between mt-1"><span>(+) TRANSF. VENTAS:</span><span>${Number(resumen.transferencia_ventas).toLocaleString()}</span></div>
          <div className="flex justify-between text-red-700"><span>(-) GASTOS TRANSF:</span><span>-${Number(resumen.gastos_transferencia).toLocaleString()}</span></div>
          
          <p className="font-bold mt-2 mb-1 underline">DESGLOSE POR BANCO:</p>
          {bancos.map((b, i) => (
            <div key={i} className="flex justify-between pl-2">
              <span>- {b.banco || 'OTROS'}:</span>
              <span>${Number(b.monto).toLocaleString()}</span>
            </div>
          ))}
        </div>

        {/* AUDITORÍA DE CIERRE */}
        <div className="border-2 border-black p-2 mb-2 bg-gray-100">
          <p className="font-bold text-center border-b border-black mb-1">ARQUEO_FINAL</p>
          <div className="flex justify-between font-bold text-xs"><span>TOTAL SISTEMA:</span><span>${totalEsperado.toLocaleString()}</span></div>
          <div className="flex justify-between font-bold text-xs"><span>TOTAL CONTADO:</span><span>${totalContado.toLocaleString()}</span></div>
          <div className={`flex justify-between font-bold text-xs border-t border-black mt-1 pt-1 ${diferencia < 0 ? 'text-red-700' : 'text-green-700'}`}>
            <span>DIFERENCIA:</span>
            <span>${diferencia.toLocaleString()}</span>
          </div>
        </div>

        {/* OBSERVACIONES */}
        {session?.observaciones_cierre && (
          <div className="mb-4">
            <p className="font-bold">OBSERVACIONES:</p>
            <p className="italic">{session.observaciones_cierre}</p>
          </div>
        )}

        <div className="text-center text-[8px] mt-6 border-t border-black pt-2">
          <p>FIRMA DEL RESPONSABLE</p>
          <div className="h-10"></div>
          <p>__________________________</p>
          <p>CIERRE GENERADO POR OPTICA_SYS</p>
        </div>
      </div>
    );
  }
);

TicketCierre.displayName = "TicketCierre";