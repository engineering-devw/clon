"use client";
import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  Wallet, PlusCircle, MinusCircle, Lock, Unlock,
  ArrowDownCircle, ArrowUpCircle, Loader2, X, Receipt, AlertTriangle, RefreshCw
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { TicketCierre } from "@/components/pos/TicketCierre";
import { useReactToPrint } from "react-to-print";
import { useRef } from "react";

export default function CajaPage() {
  const supabase = createClient();
  const ticketCierreRef = useRef<HTMLDivElement>(null);
  const [ticketData, setTicketData] = useState<any>(null);
  const [bancosBreakdown, setBancosBreakdown] = useState<any[]>([]);

  const handlePrintCierre = useReactToPrint({
    contentRef: ticketCierreRef,
    documentTitle: "Arqueo_Caja",
  });

  // Estados de Sesión
  const [activeSession, setActiveSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // ESTADO ACTUALIZADO para la nueva estructura de la RPC
  const [resumen, setResumen] = useState<any>({
    ventas: {
      credito: { cantidad: 0, monto: 0 },
      efectivo: { cantidad: 0, monto: 0 },
      transferencia: { cantidad: 0, monto: 0 },
      total_ventas_brutas: 0,
      total_facturas: 0
    },
    devoluciones: {
      efectivo: { cantidad: 0, monto: 0 },
      transferencia: { cantidad: 0, monto: 0 },
      credito_cliente: { cantidad: 0, monto: 0 },
      total_devoluciones_reales: 0
    },
    recibos_caja: {
      efectivo: { cantidad: 0, monto: 0 },
      transferencia: { cantidad: 0, monto: 0 },
      detalle_bancos: [],
      total_recibos: 0
    },
    egresos: {
      efectivo: { monto: 0},
      transferencia: { monto: 0},
      total_egresos: 0
    },
    compras: {
      efectivo: { cantidad: 0, monto: 0 },
      transferencia: { cantidad: 0, monto: 0 },
      credito: { cantidad: 0, monto: 0 },
      total_compras: 0,
      total_pendiente: 0
    },
    arqueo: {
      efectivo_esperado: 0,
      bancos_esperado: 0
    }
  });

  const [movimientos, setMovimientos] = useState<any[]>([]);

  // Estados de Modales
  const [showOpenModal, setShowOpenModal] = useState(false);
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);

  // --- CARGAR DATOS ACTUALIZADO ---
  const fetchCajaData = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Buscar sesión abierta
      const { data: session } = await supabase
        .from("sesiones_caja")
        .select("*")
        .eq("estado", "abierta")
        .maybeSingle();

      if (session) {
        setActiveSession(session);

        // 2. Obtener Resumen COMPLETO mediante la nueva RPC
        const { data: resumenData, error: rpcError } = await supabase
          .rpc('obtener_resumen_completo_caja', { p_sesion_id: session.id });

        if (rpcError) {
          console.error('Error RPC detallado:', rpcError);
          toast.error("Error al cargar resumen de caja");
        } else if (resumenData) {
          console.log('Resumen RPC:', resumenData); // Para debug
          setResumen(resumenData);

          // Extraer bancos
          if (resumenData.recibos_caja?.detalle_bancos) {
            setBancosBreakdown(resumenData.recibos_caja.detalle_bancos);
          }
        }

         // 3. Obtener últimos movimientos 
        const { data: pagos } = await supabase
          .from("pagos")
          .select("monto, metodo_pago, creado_at, tipo_pago, ventas!pagos_venta_id_fkey(consecutivo)")
          .eq("sesion_caja_id", session.id)
          .order("creado_at", { ascending: false });

        const { data: gastos } = await supabase
          .from("gastos_devoluciones")
          .select("monto, metodo_pago, creado_at, motivo, tipo")
          .eq("sesion_caja_id", session.id)
          .order("creado_at", { ascending: false });

        const { data: devoluciones } = await supabase
          .from("devoluciones")
          .select("monto_devuelto, metodo_pago, creado_at, motivo, ventas!devoluciones_venta_id_fkey(consecutivo)")
          .eq("sesion_caja_id", session.id)
          .order("creado_at", { ascending: false });

        const { data: comprasData } = await supabase
          .from("compras")
          .select("total_compra, metodo_pago, creado_at, numero_factura_proveedor")
          .eq("sesion_caja_id", session.id)
          .order("creado_at", { ascending: false });

        const { data: devolucionesCompras } = await supabase
          .from("devoluciones_compras")
          // Traemos el número de factura desde la tabla compras vinculada
          .select("monto_devuelto, metodo_pago, creado_at, motivo, compras!devoluciones_compras_compra_id_fkey(numero_factura_proveedor)")
          .eq("sesion_caja_id", session.id)
          .order("creado_at", { ascending: false });

        const combined = [
          ...(pagos || []).map(p => {
            const consecutivo = (p.ventas as any)?.consecutivo || (p.ventas as any)?.[0]?.consecutivo;
            return {
              ...p,
              categoria: 'INGRESO',
              monto: p.monto,
              motivo: `${p.tipo_pago === 'abono' ? 'ABONO' : 'VENTA'} FAC: #${consecutivo?.toString().padStart(6, '0') || 'S/N'}`
            };
          }),
            
          ...(gastos || []).map(g => ({ 
            ...g, 
            categoria: 'EGRESO', 
            monto: g.monto,
            motivo: g.motivo 
          })),
          ...(devoluciones || []).map(d => {
            const consecutivo = (d.ventas as any)?.consecutivo || (d.ventas as any)?.[0]?.consecutivo;
            return {
              ...d,
              categoria: 'EGRESO',
              tipo_pago: 'DEVOLUCION CLIENTE',
              monto: d.monto_devuelto,
              motivo: `DEV. FAC: #${consecutivo?.toString().padStart(6, '0') || 'S/N'}`
            };
          }),
          ...(comprasData || []).map(c => ({ 
            ...c, 
            categoria: 'EGRESO', 
            tipo_pago: 'COMPRA', 
            monto: c.total_compra,
            motivo: c.numero_factura_proveedor || 'COMPRA MERCANCÍA'
          })),
          ...(devolucionesCompras || []).map(dc => {
            // Extraemos el número de factura del proveedor (manejando objeto o arreglo)
            const facturaProv = (dc.compras as any)?.numero_factura_proveedor || (dc.compras as any)?.[0]?.numero_factura_proveedor;
            
            return { 
              ...dc, 
              categoria: 'INGRESO', 
              tipo_pago: 'DEVOLUCION PROVEEDOR', 
              monto: dc.monto_devuelto,
              motivo: `DEV. COMPRA: ${facturaProv || 'S/N'}`
            };
          })
        ].sort((a, b) => new Date(b.creado_at).getTime() - new Date(a.creado_at).getTime());

        setMovimientos(combined.slice(0, 10));
      } else {
        setActiveSession(null);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => { fetchCajaData(); }, [fetchCajaData]);

  // --- ACCIONES ---
  const handleOpenCaja = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const monto = new FormData(e.currentTarget).get("monto");
    const { error } = await supabase.from("sesiones_caja").insert({
      monto_apertura: parseFloat(monto as string),
      estado: "abierta"
    });
    if (error) toast.error(error.message);
    else {
      toast.success("CAJA ABIERTA");
      setShowOpenModal(false);
      fetchCajaData();
    }
  };

  const handleRegisterExpense = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const { error } = await supabase.from("gastos_devoluciones").insert({
      sesion_caja_id: activeSession.id,
      monto: parseFloat(formData.get("monto") as string),
      motivo: formData.get("motivo"),
      tipo: "gasto",
      metodo_pago: formData.get("metodo_pago")
    });
    if (error) toast.error(error.message);
    else {
      toast.success("GASTO REGISTRADO");
      setShowExpenseModal(false);
      fetchCajaData();
    }
  };
  

  const handleCloseCaja = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const contadoEfectivo = parseFloat(formData.get("efectivo") as string);
    const contadoTransf = parseFloat(formData.get("transferencia") as string);
    const obs = formData.get("obs") as string;

    // Cálculos de diferencia usando RPC para validación contable precisa
    const esperadoEfectivo = Number(resumen?.arqueo?.efectivo_esperado || 0);
    const esperadoTransferencia = Number(resumen?.arqueo?.bancos_esperado || 0);
    const diferenciaEfectivo = contadoEfectivo - esperadoEfectivo;
    const diferenciaTransferencia = contadoTransf - esperadoTransferencia;
    const diferenciaTotal = diferenciaEfectivo + diferenciaTransferencia;

    // Validaciones contables: Evitan errores comunes en POS (ej: conteo negativo o descuadres grandes)
    if (contadoEfectivo < 0 || contadoTransf < 0) {
      return toast.error("VALIDACIÓN CONTABLE: Montos contados no pueden ser negativos.");
    }
    if (Math.abs(diferenciaTotal) > 100000) { // Umbral ajustable: Alerta para diferencias extremas (posible error en devoluciones o pagos)
      return toast.warning("VALIDACIÓN CONTABLE: Diferencia extrema detectada. Verifica transacciones (incluyendo devoluciones a clientes/proveedores en efectivo/transferencia).");
    }

    const { error } = await supabase.from("sesiones_caja").update({
      estado: "cerrada",
      fecha_cierre: new Date().toISOString(),
      total_ventas_efectivo: resumen.recibos_caja.efectivo.monto,
      total_ventas_transferencia: resumen.recibos_caja.transferencia.monto,
      total_gastos: resumen.egresos.total_egresos,
      monto_cierre_efectivo: contadoEfectivo,
      monto_cierre_transferencia: contadoTransf,
      diferencia_arqueo: diferenciaTotal, // Registro contable de diferencia total
      observaciones_cierre: obs
    }).eq("id", activeSession.id);

    if (error) {
      toast.error(error.message);
    } else {
      // Preparar ticket y disparar (usa resumen completo para cuadre exacto)
      setTicketData({
        session: activeSession,
        resumen: resumen,
        conteoFisico: { efectivo: contadoEfectivo, transferencia: contadoTransf }
      });

      setTimeout(() => {
        handlePrintCierre();
        toast.success("CAJA CERRADA E INFORME IMPRESO");
        fetchCajaData();
        setShowCloseModal(false);
      }, 500);
    }
  };

  // Cálculos rápidos ACTUALIZADOS con la nueva estructura
  const saldoEsperadoEfectivo = resumen?.arqueo?.efectivo_esperado || 0;
  const saldoEsperadoTransferencia = resumen?.arqueo?.bancos_esperado || 0;

  const totalDineroRealEntrante = resumen?.recibos_caja?.total_recibos || 0;

  const totalVentasBrutas = resumen?.ventas?.total_ventas_brutas || 0;

  const totalEgresos = (resumen?.egresos?.total_egresos || 0) + (resumen?.devoluciones?.total_devoluciones || 0);

  if (loading) return <div className="flex h-96 items-center justify-center"><Loader2 className="animate-spin text-green-600" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-mono font-bold text-foreground tracking-tighter uppercase">Gestión de Caja</h1>
          <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">
            {activeSession ? `SESIÓN ACTIVA DESDE: ${new Date(activeSession.fecha_apertura).toLocaleString()}` : "NO HAY SESIÓN ABIERTA"}
          </p>
        </div>
        {!activeSession ? (
          <button onClick={() => setShowOpenModal(true)} className="bg-green-600 text-slate-950 px-6 py-2 font-mono font-bold text-xs flex items-center gap-2">
            <Unlock size={14} /> ABRIR NUEVA CAJA
          </button>
        ) : (
          <div className="flex gap-2">
            <button 
              onClick={fetchCajaData} 
              disabled={loading}
              className="bg-muted border border-border px-4 py-2 font-mono font-bold text-xs flex items-center gap-2 hover:bg-muted/80 transition-colors"
            >
              <RefreshCw className={cn("text-blue-500", loading && "animate-spin")} size={14} /> 
              {loading ? "ACTUALIZANDO..." : ""}
            </button>
            <button onClick={() => setShowExpenseModal(true)} className="bg-muted border border-border px-4 py-2 font-mono font-bold text-xs flex items-center gap-2 hover:bg-red-500/10 hover:text-red-500 transition-colors">
              <MinusCircle size={14} /> REGISTRAR GASTO
            </button>
            <button onClick={() => { setShowCloseModal(true); }} className="bg-slate-100 text-slate-950 px-6 py-2 font-mono font-bold text-xs flex items-center gap-2 hover:bg-white">
              <Lock size={14} /> CERRAR CAJA DIARIA
            </button>
          </div>
        )}
      </div>

      {activeSession && (
        <>
          {/* Dashboard de Caja */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-muted border border-border p-6">
              <span className="text-[10px] font-mono text-muted-foreground uppercase block mb-2">Apertura</span>
              <span className="text-xl font-mono font-bold text-foreground">${activeSession.monto_apertura.toLocaleString()}</span>
            </div>
            <div className="bg-muted border border-border p-6">
              <span className="text-[10px] font-mono text-muted-foreground uppercase block mb-2 text-green-500">Ventas Totales</span>
              <span className="text-xl font-mono font-bold text-green-500">+${totalVentasBrutas.toLocaleString()}</span>
            </div>
            <div className="bg-muted border border-border p-6">
              <span className="text-[10px] font-mono text-muted-foreground uppercase block mb-2 text-red-500">Gastos/Salidas</span>
              <span className="text-xl font-mono font-bold text-red-500">-${totalEgresos.toLocaleString()}</span>
            </div>
            <div className="bg-green-600 border border-green-700 p-6">
              <span className="text-[10px] font-mono text-slate-900 font-bold uppercase block mb-2">Efectivo en Caja</span>
              <span className="text-xl font-mono font-bold text-slate-950">${saldoEsperadoEfectivo.toLocaleString()}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Historial de Movimientos */}
            <div className="lg:col-span-2 border border-border bg-background overflow-hidden">
              <div className="bg-muted p-3 border-b border-border font-mono text-[10px] font-bold uppercase tracking-widest">Últimos_Movimientos</div>
              <table className="table-industrial">
                <thead>
                  <tr>
                    <th>Hora</th>
                    <th>Tipo</th>
                    <th>Motivo/Pago</th>
                    <th>Método</th>
                    <th className="text-right">Monto</th>
                  </tr>
                </thead>
                <tbody>
                  {movimientos.map((m, i) => (
                    <tr key={i}>
                      <td className="text-[10px]">{new Date(m.creado_at).toLocaleTimeString()}</td>
                      <td>
                        <span className={cn("text-[9px] px-2 py-0.5 font-bold", m.categoria === 'INGRESO' ? "bg-green-500/10 text-green-500" : "bg-red-500/10 text-red-500")}>
                          {m.categoria}
                        </span>
                      </td>
                      <td className="text-[10px] uppercase font-bold">{m.motivo || m.tipo_pago || 'VENTA'}</td>
                      <td className="text-[10px] uppercase">{m.metodo_pago}</td>
                      <td className={cn("text-right font-mono font-bold", m.categoria === 'INGRESO' ? "text-green-500" : "text-red-500")}>
                        {m.categoria === 'INGRESO' ? '+' : '-'}${m.monto.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Resumen por Banco */}
            <div className="border border-border bg-background p-6 space-y-4">
              <h3 className="text-xs font-mono font-bold uppercase border-b border-border pb-2">Distribución Bancaria</h3>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-mono text-muted-foreground uppercase tracking-tighter">Transferencias</span>
                  <span className="font-mono font-bold text-foreground">${saldoEsperadoTransferencia.toLocaleString()}</span>
                </div>
                <div className="bg-muted/50 p-4 border border-border">
                  <p className="text-[9px] font-mono text-muted-foreground mb-4 uppercase">Este saldo debe coincidir con la sumatoria de tus bancos (Nequi, Bancolombia, etc.)</p>
                  <div className="flex items-center gap-3 text-yellow-500">
                    <AlertTriangle size={16} />
                    <span className="text-[9px] font-mono font-bold uppercase tracking-widest">Revisar Bancos Antes de Cerrar CAJA</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* MODAL: APERTURA */}
      {showOpenModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={handleOpenCaja} className="bg-background border border-border w-full max-w-sm p-6 space-y-6">
            <h2 className="text-sm font-mono font-bold uppercase border-b border-border pb-2">Abrir Sesión De Caja</h2>
            <div className="space-y-2">
              <label className="text-[10px] font-mono text-muted-foreground uppercase">Monto Inicial (Base en Efectivo)</label>
              <input name="monto" type="number" step="1000" min="0" required autoFocus placeholder="0.00" className="w-full text-2xl font-mono text-green-600" />
            </div>
            <button type="submit" className="w-full bg-green-600 text-slate-950 py-3 font-mono font-bold text-xs uppercase">Iniciar Jornada</button>
            <button type="button" onClick={() => setShowOpenModal(false)} className="w-full text-[10px] font-mono text-slate-500 uppercase">Cancelar</button>
          </form>
        </div>
      )}

      {/* MODAL: GASTO (DEVENGOS) */}
      {showExpenseModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={handleRegisterExpense} className="bg-background border border-border w-full max-w-sm p-6 space-y-4">
            <h2 className="text-sm font-mono font-bold uppercase text-red-500">Registrar_Gasto_Caja</h2>
            <div className="space-y-1">
              <label className="text-[10px] font-mono text-muted-foreground uppercase">Motivo del Gasto</label>
              <input name="motivo" required placeholder="EJE: PAGO ALMUERZOS" className="w-full uppercase" />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-mono text-muted-foreground uppercase">Monto</label>
              <input name="monto" type="number" step="0.01" required placeholder="0.00" className="w-full font-mono text-red-500" />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-mono text-muted-foreground uppercase">Método de Pago</label>
              <select name="metodo_pago" className="w-full bg-background border border-border p-2">
                <option value="efectivo">EFECTIVO</option>
                <option value="transferencia">TRANSFERENCIA / BANCO</option>
              </select>
            </div>
            <button type="submit" className="w-full bg-red-600 text-white py-3 font-mono font-bold text-xs uppercase mt-4">Confirmar_Salida_Dinero</button>
            <button type="button" onClick={() => setShowExpenseModal(false)} className="w-full text-[10px] font-mono text-slate-500 uppercase">Cancelar</button>
          </form>
        </div>
      )}

      {/* MODAL: CIERRE (ARQUEO) */}
      {showCloseModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={handleCloseCaja} className="bg-background border border-border w-full max-w-md p-6 space-y-6">
            {/* CABECERA CON BOTÓN X */}
            <div className="flex justify-between items-center border-b border-border pb-2">
              <h2 className="text-sm font-mono font-bold uppercase">Arqueo_y_Cierre_de_Caja</h2>
              <button 
                type="button" 
                onClick={() => setShowCloseModal(false)} 
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 bg-muted/50 p-4 border border-border">
              <div>
                <span className="text-[9px] font-mono text-muted-foreground uppercase">Esperado Efectivo</span>
                <p className="font-mono font-bold">${saldoEsperadoEfectivo.toLocaleString()}</p>
              </div>
              <div>
                <span className="text-[9px] font-mono text-muted-foreground uppercase">Esperado Transf.</span>
                <p className="font-mono font-bold">${saldoEsperadoTransferencia.toLocaleString()}</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-mono text-green-500 font-bold uppercase">Contado Físico (Efectivo)</label>
                <input name="efectivo" type="number" required placeholder="CUENTA EL DINERO FÍSICO" className="w-full font-mono" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-mono text-blue-500 font-bold uppercase">Confirmado en Bancos</label>
                <input name="transferencia" type="number" required placeholder="REVISA TUS APPS BANCARIAS" className="w-full font-mono" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-mono text-muted-foreground uppercase">Observaciones del Cierre</label>
                <textarea name="obs" className="w-full bg-background border border-border p-2 text-xs font-mono" rows={2} placeholder="EJ: FALTARON 500 PESOS..."></textarea>
              </div>
            </div>

            <button type="submit" className="w-full bg-foreground text-background py-4 font-mono font-bold text-xs uppercase hover:bg-slate-200">
              Finalizar_Día_y_Cerrar_Caja
            </button>
          </form>
        </div>
      )}

      <div className="hidden">
        {ticketData && (
          <TicketCierre
            ref={ticketCierreRef}
            session={ticketData.session}
            resumen={ticketData.resumen}
            conteoFisico={ticketData.conteoFisico}
          />
        )}
      </div>
    </div>
  );
}