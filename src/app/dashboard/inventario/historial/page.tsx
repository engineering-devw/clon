"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { 
  Search, Filter, ChevronLeft, ChevronRight, 
  Loader2, History, ArrowUpRight, ArrowDownRight, Info, Trash2, PackagePlus
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const ITEMS_PER_PAGE = 15;

export default function HistorialInventarioPage() {
  const supabase = createClient();
  
  // Estados
  const [movimientos, setMovimientos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  
  // Filtros
  const [search, setSearch] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("todos");
  const [currentPage, setCurrentPage] = useState(1);

  const fetchHistorial = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("historial_inventario")
        .select("*", { count: "exact" });

      if (search) {
        query = query.or(`nombre_producto.ilike.%${search}%,sku_afectado.ilike.%${search}%`);
      }

      if (filtroTipo !== "todos") {
        query = query.eq("tipo_movimiento", filtroTipo);
      }

      const from = (currentPage - 1) * ITEMS_PER_PAGE;
      const to = from + ITEMS_PER_PAGE - 1;

      const { data, count, error } = await query
        .range(from, to)
        .order("creado_at", { ascending: false });

      if (error) throw error;
      setMovimientos(data || []);
      setTotalCount(count || 0);
    } catch (error: any) {
      toast.error("Error al cargar historial: " + error.message);
    } finally {
      setLoading(false);
    }
  }, [currentPage, search, filtroTipo, supabase]);

  useEffect(() => { fetchHistorial(); }, [fetchHistorial]);

  // Función para renderizar el badge de tipo de movimiento
  const renderBadge = (tipo: string) => {
    const styles: any = {
      'CREACION': 'bg-green-500/10 text-green-500 border-green-500/20',
      'EDICION': 'bg-blue-500/10 text-blue-500 border-blue-500/20',
      'AJUSTE_STOCK': 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
      'ELIMINACION': 'bg-red-500/10 text-red-500 border-red-500/20',
    };
    const icons: any = {
      'CREACION': <PackagePlus size={12} />,
      'EDICION': <Info size={12} />,
      'AJUSTE_STOCK': <History size={12} />,
      'ELIMINACION': <Trash2 size={12} />,
    };

    return (
      <span className={cn("flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[9px] font-bold uppercase tracking-wider", styles[tipo])}>
        {icons[tipo]} {tipo.replace('_', ' ')}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex justify-between items-center border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-mono font-bold text-foreground tracking-tighter uppercase italic flex items-center gap-3">
            <History className="text-green-600" /> Auditoría de Inventario
          </h1>
          <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">Rastreo de movimientos y ajustes</p>
        </div>
        <div className="text-right">
            <p className="text-[10px] font-mono text-muted-foreground uppercase">Registros: {totalCount}</p>
        </div>
      </div>

      {/* BARRA DE FILTROS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-muted/30 p-4 border border-border">
        <div className="md:col-span-2 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
          <input 
            type="text" 
            placeholder="BUSCAR POR SKU O NOMBRE DE PRODUCTO..." 
            className="w-full pl-10 bg-background border border-border py-2 text-xs font-mono"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
          />
        </div>
        
        <select 
          className="bg-background border border-border py-2 text-[10px] font-mono uppercase"
          value={filtroTipo}
          onChange={(e) => { setFiltroTipo(e.target.value); setCurrentPage(1); }}
        >
          <option value="todos">TODOS LOS MOVIMIENTOS</option>
          <option value="CREACION">SOLO CREACIONES</option>
          <option value="EDICION">SOLO EDICIONES</option>
          <option value="AJUSTE_STOCK">AJUSTES DE STOCK</option>
          <option value="ELIMINACION">ELIMINACIONES</option>
        </select>
      </div>

      {/* TABLA DE AUDITORÍA */}
      <div className="border border-border bg-background overflow-hidden">
        <table className="table-industrial">
          <thead>
            <tr>
              <th>Fecha/Hora</th>
              <th>SKU</th>
              <th>Producto</th>
              <th>Movimiento</th>
              <th className="text-center">Stock_Ant</th>
              <th className="text-center">Cambio</th>
              <th className="text-center">Stock_Nuevo</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="text-center py-20"><Loader2 className="animate-spin mx-auto text-green-600" /></td></tr>
            ) : movimientos.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-20 text-muted-foreground font-mono text-xs uppercase">No hay registros de movimientos</td></tr>
            ) : (
              movimientos.map((m) => (
                <tr key={m.id} className="hover:bg-muted/50 transition-colors">
                  <td className="text-[10px] text-muted-foreground">
                    {new Date(m.creado_at).toLocaleString()}
                  </td>
                  <td className="font-bold text-green-600 font-mono text-xs">{m.sku_afectado}</td>
                  <td className="uppercase font-bold text-[10px] max-w-[200px] truncate" title={m.nombre_producto}>
                    {m.nombre_producto}
                  </td>
                  <td>{renderBadge(m.tipo_movimiento)}</td>
                  <td className="text-center font-mono text-muted-foreground">{m.stock_anterior}</td>
                  <td className="text-center font-mono">
                    <span className={cn(
                        "flex items-center justify-center gap-1 font-bold",
                        m.cantidad_cambio > 0 ? "text-green-500" : m.cantidad_cambio < 0 ? "text-red-500" : "text-blue-500"
                    )}>
                        {m.cantidad_cambio > 0 ? <ArrowUpRight size={12}/> : m.cantidad_cambio < 0 ? <ArrowDownRight size={12}/> : null}
                        {m.cantidad_cambio > 0 ? `+${m.cantidad_cambio}` : m.cantidad_cambio}
                    </span>
                  </td>
                  <td className="text-center font-mono font-bold bg-muted/30">{m.stock_nuevo}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* PAGINACIÓN */}
      <div className="flex justify-between items-center font-mono text-[10px] text-muted-foreground uppercase">
        <span>Página {currentPage} de {Math.ceil(totalCount / ITEMS_PER_PAGE) || 1}</span>
        <div className="flex gap-2">
          <button 
            disabled={currentPage === 1} 
            onClick={() => setCurrentPage(p => p - 1)} 
            className="p-2 border border-border hover:bg-muted disabled:opacity-20"
          >
            <ChevronLeft size={16} />
          </button>
          <div className="px-4 flex items-center border border-border bg-muted">
            PÁGINA {currentPage}
          </div>
          <button 
            disabled={currentPage * ITEMS_PER_PAGE >= totalCount} 
            onClick={() => setCurrentPage(p => p + 1)} 
            className="p-2 border border-border hover:bg-muted disabled:opacity-20"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}