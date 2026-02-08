"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { 
  ChevronLeft, ChevronRight, 
  Printer, Loader2, Calendar, 
  RotateCcw
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useReactToPrint } from "react-to-print";
import { TicketCierre } from "@/components/pos/TicketCierre";

const ITEMS_PER_PAGE = 10;

export default function HistorialCajaPage() {
  const supabase = createClient();
  
  // Estados de Datos
  const [sesiones, setSesiones] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  
  // Filtros
  const [fecha, setFecha] = useState("");
  const [mes, setMes] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  // Estados para Re-impresión
  const [printData, setPrintData] = useState<any>(null);
  const ticketRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({ contentRef: ticketRef });

  // --- CARGAR SESIONES DE CAJA ---
  const fetchSesiones = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("sesiones_caja")
        .select("*", { count: "exact" })
        .eq("estado", "cerrada");

      // --- FILTRO POR FECHA (MANEJO DE ZONA HORARIA LOCAL) ---
      if (fecha) {
        // Creamos la fecha en la zona horaria local del navegador (Colombia)
        const localStart = new Date(`${fecha}T00:00:00`);
        const localEnd = new Date(localStart);
        localEnd.setDate(localStart.getDate() + 1); // El inicio del día siguiente

        // Enviamos a Supabase en formato ISO (UTC)
        query = query
          .gte("fecha_cierre", localStart.toISOString())
          .lt("fecha_cierre", localEnd.toISOString());
      }

      // --- FILTRO POR MES (MANEJO DE ZONA HORARIA LOCAL) ---
      if (mes) {
        const [year, month] = mes.split('-').map(Number);
        // Mes en JS es 0-indexado (Enero = 0, Febrero = 1...)
        const localStartOfMonth = new Date(year, month - 1, 1, 0, 0, 0);
        const localEndOfMonth = new Date(year, month, 1, 0, 0, 0);

        query = query
          .gte("fecha_cierre", localStartOfMonth.toISOString())
          .lt("fecha_cierre", localEndOfMonth.toISOString());
      }

      const from = (currentPage - 1) * ITEMS_PER_PAGE;
      const to = from + ITEMS_PER_PAGE - 1;

      const { data, count, error } = await query
        .range(from, to)
        .order("fecha_cierre", { ascending: false });

      if (error) throw error;
      setSesiones(data || []);
      setTotalCount(count || 0);
    } catch (error: any) {
      console.error("Error completo:", error);
      toast.error("Error al cargar historial de caja: " + error.message);
    } finally {
      setLoading(false);
    }
  }, [currentPage, fecha, mes, supabase]);

  useEffect(() => { 
    fetchSesiones(); 
  }, [fetchSesiones]);

  // --- LÓGICA DE RE-IMPRESIÓN ---
  const preparePrint = async (sesion: any) => {
    try {
      toast.info("Preparando documento...");
      
      const { data: resumenData, error } = await supabase
        .rpc('obtener_resumen_completo_caja', { p_sesion_id: sesion.id });

      if (error) return toast.error("No se pudieron cargar los detalles");

      const conteoFisico = {
        efectivo: sesion.monto_cierre_efectivo || 0,
        transferencia: sesion.monto_cierre_transferencia || 0
      };

      setPrintData({
        session: sesion,
        resumen: resumenData,
        conteoFisico
      });

      setTimeout(() => {
        handlePrint();
      }, 500);
    } catch (err: any) {
      toast.error("Error al preparar ticket: " + err.message);
    }
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex justify-between items-center border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-mono font-bold text-foreground tracking-tighter uppercase">Historial_de_Caja</h1>
          <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">Registros encontrados: {totalCount}</p>
        </div>
        <button 
          onClick={() => {
            setFecha("");
            setMes("");
            setCurrentPage(1);
          }} 
          className="p-2 border border-border hover:bg-muted flex items-center gap-2 font-mono text-[10px]"
          title="Limpiar filtros"
        >
          <RotateCcw size={16} /> REINICIAR
        </button>
      </div>

      {/* BARRA DE FILTROS INDUSTRIAL */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-muted/30 p-4 border border-border">
        <div className="flex flex-col gap-1">
          <label className="text-[9px] font-mono text-muted-foreground uppercase">Filtrar por día exacto:</label>
          <div className="flex items-center gap-2 px-3 py-2 bg-background border border-border">
            <Calendar size={14} className="text-muted-foreground" />
            <input 
              type="date" 
              className="w-full bg-transparent text-[10px] font-mono outline-none"
              value={fecha}
              onChange={(e) => { 
                setFecha(e.target.value); 
                setMes(""); // Limpiamos el otro filtro para evitar conflictos
                setCurrentPage(1); 
              }}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[9px] font-mono text-muted-foreground uppercase">Filtrar por mes completo:</label>
          <div className="flex items-center gap-2 px-3 py-2 bg-background border border-border">
            <Calendar size={14} className="text-muted-foreground" />
            <input 
              type="month" 
              className="w-full bg-transparent text-[10px] font-mono outline-none"
              value={mes}
              onChange={(e) => { 
                setMes(e.target.value); 
                setFecha(""); // Limpiamos el otro filtro para evitar conflictos
                setCurrentPage(1); 
              }}
            />
          </div>
        </div>
      </div>

      {/* TABLA DE SESIONES DE CAJA */}
      <div className="border border-border bg-background overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-border bg-muted/50 font-mono text-[10px] uppercase">
              <th className="p-3 border-r border-border">Apertura</th>
              <th className="p-3 border-r border-border">Cierre</th>
              <th className="p-3 border-r border-border text-right">Ventas Efe.</th>
              <th className="p-3 border-r border-border text-right">Ventas Transf.</th>
              <th className="p-3 border-r border-border text-right">Gastos</th>
              <th className="p-3 border-r border-border text-right">Dif. Arqueo</th>
              <th className="p-3 border-r border-border">Observaciones</th>
              <th className="p-3 text-right">Acción</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} className="text-center py-20"><Loader2 className="animate-spin mx-auto text-primary" /></td></tr>
            ) : sesiones.length === 0 ? (
              <tr><td colSpan={8} className="text-center py-20 text-muted-foreground font-mono text-xs uppercase">NO SE ENCONTRARON REGISTROS PARA EL FILTRO SELECCIONADO</td></tr>
            ) : (
              sesiones.map((s) => (
                <tr key={s.id} className="hover:bg-muted/50 border-b border-border transition-colors">
                  <td className="p-3 text-[10px] font-mono">{new Date(s.fecha_apertura).toLocaleString()}</td>
                  <td className="p-3 text-[10px] font-mono">{new Date(s.fecha_cierre).toLocaleString()}</td>
                  <td className="p-3 font-mono text-xs text-right">${(s.total_ventas_efectivo || 0).toLocaleString()}</td>
                  <td className="p-3 font-mono text-xs text-right">${(s.total_ventas_transferencia || 0).toLocaleString()}</td>
                  <td className="p-3 font-mono text-xs text-red-500 text-right">-${(s.total_gastos || 0).toLocaleString()}</td>
                  <td className={cn("p-3 font-mono text-xs text-right", (s.diferencia_arqueo || 0) >= 0 ? "text-green-500" : "text-red-500")}>
                    ${(s.diferencia_arqueo || 0).toLocaleString()}
                  </td>
                  <td className="p-3 text-[10px] truncate max-w-[150px] font-mono italic text-muted-foreground">{s.observaciones_cierre || 'SIN_OBSERVACIONES'}</td>
                  <td className="p-3 text-right">
                    <button 
                      onClick={() => preparePrint(s)}
                      className="p-2 hover:bg-primary hover:text-primary-foreground transition-colors border border-border"
                      title="Re-imprimir Cierre"
                    >
                      <Printer size={14} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* PAGINACIÓN */}
      <div className="flex justify-between items-center font-mono text-[10px] text-muted-foreground uppercase">
        <span>Mostrando {sesiones.length} de {totalCount} registros</span>
        <div className="flex gap-2">
          <button 
            disabled={currentPage === 1} 
            onClick={() => setCurrentPage(p => p - 1)} 
            className="p-2 border border-border hover:bg-muted disabled:opacity-20 transition-opacity"
          >
            <ChevronLeft size={16} />
          </button>
          <div className="px-4 flex items-center border border-border bg-muted">PÁGINA {currentPage}</div>
          <button 
            disabled={currentPage * ITEMS_PER_PAGE >= totalCount} 
            onClick={() => setCurrentPage(p => p + 1)} 
            className="p-2 border border-border hover:bg-muted disabled:opacity-20 transition-opacity"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* TICKET INVISIBLE PARA RE-IMPRESIÓN */}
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