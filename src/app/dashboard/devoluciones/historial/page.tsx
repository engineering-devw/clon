"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { 
  Printer, Loader2, ChevronLeft, ChevronRight, FileText, Layers 
} from "lucide-react";
import { toast } from "sonner";
import { useReactToPrint } from "react-to-print";
import { TicketDevolucion } from "@/components/pos/TicketDevolucion";

const ITEMS_PER_PAGE = 10;

export default function HistorialDevoluciones() {
  const supabase = createClient();
  
  // Estados de datos y paginación
  const [devoluciones, setDevoluciones] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tipo, setTipo] = useState<"cliente" | "proveedor">("cliente");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  
  // Impresión
  const [printData, setPrintData] = useState<any>(null);
  const ticketRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({ contentRef: ticketRef });

  const fetchDevoluciones = useCallback(async () => {
    setLoading(true);
    try {
      const table = tipo === "cliente" ? "devoluciones" : "devoluciones_compras";
      const selectFields = tipo === "cliente" 
        ? "*, productos(nombre), ventas(consecutivo, clientes(nombre, numero_documento))"
        : "*, productos(nombre), compras(numero_factura_proveedor, proveedores(nombre, nit))";

      // Traemos los datos (Para agrupar correctamente en el cliente traemos una cantidad mayor)
      const { data, error } = await supabase
        .from(table)
        .select(selectFields)
        .order("creado_at", { ascending: false });

      if (error) throw error;

      // --- LÓGICA DE AGRUPAMIENTO PARA DEVOLUCIONES MASIVAS ---
      // Agrupamos por ID de Factura y Fecha (truncada al segundo)
      const agrupados = (data || []).reduce((acc: any[], current: any) => {
        const refId = tipo === "cliente" ? current.venta_id : current.compra_id;
        // Truncamos la fecha al segundo para identificar items procesados en el mismo bloque
        const fechaKey = new Date(current.creado_at).toISOString().split('.')[0]; 
        const key = `${refId}-${fechaKey}`;

        const existe = acc.find(item => item.groupKey === key);

        if (existe) {
          existe.items.push(current);
          existe.monto_total_grupo += current.monto_devuelto;
          existe.cantidad_total_grupo += current.cantidad;
        } else {
          acc.push({
            ...current,
            groupKey: key,
            items: [current], // Lista de todos los productos del grupo
            monto_total_grupo: current.monto_devuelto,
            cantidad_total_grupo: current.cantidad
          });
        }
        return acc;
      }, []);

      // Paginación manual sobre los grupos resultantes
      const from = (currentPage - 1) * ITEMS_PER_PAGE;
      const to = from + ITEMS_PER_PAGE;
      
      setDevoluciones(agrupados.slice(from, to));
      setTotalCount(agrupados.length);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [tipo, currentPage, supabase]);

  useEffect(() => { 
    fetchDevoluciones(); 
  }, [fetchDevoluciones]);

  const cambiarTipo = (nuevoTipo: "cliente" | "proveedor") => {
    setTipo(nuevoTipo);
    setCurrentPage(1);
  };

  const prepararImpresion = (item: any) => {
    setPrintData(item);
    setTimeout(() => {
        handlePrint();
    }, 500);
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex justify-between items-center border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-mono font-bold uppercase italic tracking-tighter">Historial devoluciones</h1>
          <p className="text-[10px] font-mono text-muted-foreground uppercase">devoluciones generadas: {totalCount}</p>
        </div>
        <div className="flex bg-muted p-1 border border-border">
          <button onClick={() => cambiarTipo("cliente")} className={`px-4 py-1 text-[10px] font-mono font-bold uppercase ${tipo === "cliente" ? "bg-background shadow-sm text-green-600" : "opacity-50"}`}>Clientes</button>
          <button onClick={() => cambiarTipo("proveedor")} className={`px-4 py-1 text-[10px] font-mono font-bold uppercase ${tipo === "proveedor" ? "bg-background shadow-sm text-green-600" : "opacity-50"}`}>Proveedores</button>
        </div>
      </div>

      {/* TABLA INDUSTRIAL */}
      <div className="border border-border bg-background overflow-hidden">
        <table className="table-industrial w-full">
          <thead>
            <tr>
              <th>Fecha/Hora</th>
              <th>Ref. Factura</th>
              <th>Entidad</th>
              <th>Descripción_Devolución</th>
              <th>Items</th>
              <th>Total_Nota</th>
              <th className="text-right">Acción</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="text-center py-20"><Loader2 className="animate-spin mx-auto text-green-600" /></td></tr>
            ) : devoluciones.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-20 text-muted-foreground font-mono text-xs uppercase">No hay registros</td></tr>
            ) : devoluciones.map((dev) => (
              <tr key={dev.groupKey} className="hover:bg-muted/50 transition-colors">
                <td className="text-[10px]">{new Date(dev.creado_at).toLocaleString()}</td>
                <td className="font-bold text-grey-600">
                   #{tipo === "cliente" ? dev.ventas?.consecutivo?.toString().padStart(6, '0') : dev.compras?.numero_factura_proveedor}
                </td>
                <td className="uppercase text-[10px]">
                  {tipo === "cliente" ? dev.ventas?.clientes?.nombre : dev.compras?.proveedores?.nombre}
                </td>
                <td className="uppercase text-[10px]">
                  {dev.items.length > 1 ? (
                    <div className="flex items-center gap-2 text-grey-500 font-bold">
                      <Layers size={12} />
                      <span>{dev.items.length} PRODUCTOS </span>
                    </div>
                  ) : (
                    <span className="text-muted-foreground">{dev.productos?.nombre}</span>
                  )}
                </td>
                <td className="font-mono text-[10px] font-bold">{dev.cantidad_total_grupo}</td>
                <td className="font-mono font-bold text-red-500">${dev.monto_total_grupo.toLocaleString()}</td>
                <td className="text-right">
                  <button 
                    onClick={() => prepararImpresion(dev)} 
                    className="p-2 border border-border hover:bg-green-600 hover:text-slate-950 transition-colors" 
                    title="Imprimir Nota Crédito"
                  >
                    <Printer size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* PAGINACIÓN */}
      <div className="flex justify-between items-center font-mono text-[10px] text-muted-foreground uppercase">
        <span>Mostrando página {currentPage} de {Math.ceil(totalCount / ITEMS_PER_PAGE) || 1}</span>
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

      {/* COMPONENTE DE IMPRESIÓN OCULTO */}
      <div className="hidden">
        <TicketDevolucion 
            ref={ticketRef} 
            data={printData} 
            tipo={tipo} 
        />
      </div>
    </div>
  );
}