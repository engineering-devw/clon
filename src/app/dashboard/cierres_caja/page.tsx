"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { 
  ChevronLeft, ChevronRight, 
  Printer, Loader2, Calendar, 
  RotateCcw
} from "lucide-react";
import { toast } from "sonner";
import { useReactToPrint } from "react-to-print";
import { TicketCierre } from "@/components/pos/TicketCierre";

const ITEMS_PER_PAGE = 10;

export default function HistorialCajaPage() {
  const supabase = createClient();
  const [sesiones, setSesiones] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [fecha, setFecha] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const [printData, setPrintData] = useState<any>(null);
  const ticketRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({ contentRef: ticketRef });

  const fetchSesiones = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("sesiones_caja")
        .select("*", { count: "exact" })
        .eq("estado", "cerrada");

      // --- FILTRO POR FECHA AJUSTADO A COLOMBIA (GMT-5) ---
      if (fecha) {
        // Definimos el inicio del día en hora local y lo convertimos a ISO (UTC)
        // Para Colombia, 00:00:00 local es 05:00:00 UTC
        const start = new Date(`${fecha}T00:00:00`);
        const end = new Date(`${fecha}T23:59:59`);

        query = query
          .gte("fecha_cierre", start.toISOString())
          .lte("fecha_cierre", end.toISOString());
      }

      const from = (currentPage - 1) * ITEMS_PER_PAGE;
      const { data, count, error } = await query
        .range(from, from + ITEMS_PER_PAGE - 1)
        .order("fecha_cierre", { ascending: false });

      if (error) throw error;
      setSesiones(data || []);
      setTotalCount(count || 0);
    } catch (error: any) {
      toast.error("Error: " + error.message);
    } finally {
      setLoading(false);
    }
  }, [currentPage, fecha, supabase]);

  useEffect(() => { fetchSesiones(); }, [fetchSesiones]);

  const preparePrint = async (sesion: any) => {
    try {
      const { data: resumenData, error } = await supabase
        .rpc('obtener_resumen_completo_caja', { p_sesion_id: sesion.id });

      if (error) throw error;

      setPrintData({
        session: sesion,
        resumen: resumenData,
        conteoFisico: {
          efectivo: sesion.monto_cierre_efectivo || 0,
          transferencia: sesion.monto_cierre_transferencia || 0
        }
      });

      setTimeout(() => { handlePrint(); }, 500);
    } catch (err: any) {
      toast.error("Error al preparar ticket");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-mono font-bold text-foreground tracking-tighter uppercase italic">Historial Cierres DE CAJA</h1>
          <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">Auditoría de Sesiones Finalizadas</p>
        </div>
        <button onClick={() => { setFecha(""); setCurrentPage(1); }} className="p-2 border border-border hover:bg-muted flex items-center gap-2 font-mono text-[10px]">
          <RotateCcw size={16} /> RECARGAR
        </button>
      </div>

      <div className="max-w-xs bg-muted/30 p-4 border border-border space-y-2">
        <label className="text-[9px] font-mono text-muted-foreground uppercase font-bold">Buscar por Fecha:</label>
        <div className="flex items-center gap-2 px-3 py-2 bg-background border border-border">
          <Calendar size={14} className="text-muted-foreground" />
          <input 
            type="date" 
            className="w-full bg-transparent text-[10px] font-mono outline-none"
            value={fecha}
            onChange={(e) => { setFecha(e.target.value); setCurrentPage(1); }}
          />
        </div>
      </div>

      <div className="border border-border bg-background">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-border bg-muted/50 font-mono text-[10px] uppercase">
              <th className="p-4 border-r border-border">Apertura Sesión</th>
              <th className="p-4 border-r border-border">Cierre Sesión</th>
              <th className="p-4 text-right">Acción</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={3} className="text-center py-20"><Loader2 className="animate-spin mx-auto" /></td></tr>
            ) : sesiones.length === 0 ? (
              <tr><td colSpan={3} className="text-center py-20 text-muted-foreground font-mono text-xs uppercase">Sin registros en esta fecha</td></tr>
            ) : (
              sesiones.map((s) => (
                <tr key={s.id} className="hover:bg-muted/30 border-b border-border transition-colors">
                  <td className="p-4 text-[11px] font-mono">
                    <span className="block font-bold">{new Date(s.fecha_apertura).toLocaleDateString()}</span>
                    <span className="text-[9px] text-muted-foreground">{new Date(s.fecha_apertura).toLocaleTimeString()}</span>
                  </td>
                  <td className="p-4 text-[11px] font-mono">
                    <span className="block font-bold text-blue-600">{new Date(s.fecha_cierre).toLocaleDateString()}</span>
                    <span className="text-[9px] text-muted-foreground">{new Date(s.fecha_cierre).toLocaleTimeString()}</span>
                  </td>
                  <td className="p-4 text-right">
                    <button 
                      onClick={() => preparePrint(s)}
                      className="p-2 hover:bg-green-600 hover:text-slate-950 transition-colors border border-border"
                      title="Imprimir Ticket de Cierre"
                    >
                      <Printer size={16} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex justify-between items-center font-mono text-[10px] text-muted-foreground">
        <span>SESIONES: {totalCount}</span>
        <div className="flex gap-2">
          <button disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)} className="p-2 border border-border hover:bg-muted disabled:opacity-20"><ChevronLeft size={16} /></button>
          <div className="px-4 flex items-center border border-border bg-muted">PÁG {currentPage}</div>
          <button disabled={currentPage * ITEMS_PER_PAGE >= totalCount} onClick={() => setCurrentPage(p => p + 1)} className="p-2 border border-border hover:bg-muted disabled:opacity-20"><ChevronRight size={16} /></button>
        </div>
      </div>

      <div className="hidden">
        {printData && (
          <TicketCierre 
            ref={ticketRef}
            session={printData.session}
            resumen={printData.resumen}
            conteoFisico={printData.conteoFisico}
          />
        )}
      </div>
    </div>
  );
}