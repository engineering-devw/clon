"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { 
  Search, Filter, ChevronLeft, ChevronRight, 
  Printer, Loader2, Calendar, User, CreditCard, 
  Banknote, Layers, ArrowUpRight, PlusCircle, X, TrendingUp, DollarSign 
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useReactToPrint } from "react-to-print";
import { TicketPOS } from "@/components/pos/TicketPOS";

const ITEMS_PER_PAGE = 10;

export default function HistorialVentasPage() {
  const supabase = createClient();
  
  // Estados de Datos
  const [ventas, setVentas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  
  // Filtros
  const [search, setSearch] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [currentPage, setCurrentPage] = useState(1);
  const [filtroFecha, setFiltroFecha] = useState("");

  // Estados para Re-impresión
  const [printData, setPrintData] = useState<any>(null);
  const ticketRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({ contentRef: ticketRef });

  // Estados para Abono
  const [showAbonoModal, setShowAbonoModal] = useState(false);
  const [selectedVentaParaAbono, setSelectedVentaParaAbono] = useState<any>(null);
  const [montoAbono, setMontoAbono] = useState(0);
  const [metodoAbono, setMetodoAbono] = useState<"efectivo" | "transferencia">("efectivo");
  const [activeSession, setActiveSession] = useState<any>(null);

  const [totalVentas, setTotalVentas] = useState(0);
  const [gananciaReal, setGananciaReal] = useState(0);


  // --- CARGAR VENTAS ---
  const fetchVentas = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Consultamos a la VISTA en lugar de la tabla directa
      // Esto permite buscar por nombre de cliente y número de factura fácilmente
      let query = supabase
        .from("vista_ventas_historial")
        .select(`
          *,
          pagos(monto, metodo_pago, banco_destino)
        `, { count: "exact" });

      // 2. Filtro por fecha
      if (filtroFecha) {
        const inicioLocal = new Date(`${filtroFecha}T00:00:00`);
        const finLocal = new Date(`${filtroFecha}T23:59:59`);
        query = query.gte("creado_at", inicioLocal.toISOString()).lte("creado_at", finLocal.toISOString());
      }

      // 3. Filtro de búsqueda (Funciona para Nombre, Cédula o # Factura)
      if (search) {
        const term = `%${search}%`;
        // 'factura_numero' es el consecutivo convertido a texto en la vista SQL
        query = query.or(`factura_numero.ilike.${term},cliente_nombre.ilike.${term},cliente_documento.ilike.${term}`);
      }

      // 4. Filtro por Estado
      if (filtroEstado !== "todos") {
        query = query.eq("estado", filtroEstado);
      }

      // 5. Paginación
      const from = (currentPage - 1) * ITEMS_PER_PAGE;
      const to = from + ITEMS_PER_PAGE - 1;

      const { data, count, error } = await query
        .range(from, to)
        .order("creado_at", { ascending: false });

      if (error) throw error;

      // --- EL AJUSTE IMPORTANTE AQUÍ ---
      // Re-estructuramos los datos para que el HTML (v.clientes.nombre) siga funcionando
      const ventasFormateadas = (data || []).map((v) => ({
        ...v,
        clientes: {
          nombre: v.cliente_nombre,
          numero_documento: v.cliente_documento
        }
      }));

      setVentas(ventasFormateadas);
      setTotalCount(count || 0);

      await calcularTotalesYGanancia();

    } catch (error: any) {
      console.error("Error completo:", error);
      toast.error("Error al cargar historial: " + error.message);
    } finally {
      setLoading(false);
    }
  }, [currentPage, search, filtroEstado, filtroFecha, supabase]);
  const calcularTotalesYGanancia = async () => {
    try {
      // Construir query similar a fetchVentas pero sin paginación
      let queryTotales = supabase
        .from("vista_ventas_historial")
        .select("id, total_venta, estado");

      if (filtroFecha) {
        const inicioLocal = new Date(`${filtroFecha}T00:00:00`);
        const finLocal = new Date(`${filtroFecha}T23:59:59`);
        queryTotales = queryTotales.gte("creado_at", inicioLocal.toISOString()).lte("creado_at", finLocal.toISOString());
      }

      if (search) {
        const term = `%${search}%`;
        queryTotales = queryTotales.or(`factura_numero.ilike.${term},cliente_nombre.ilike.${term},cliente_documento.ilike.${term}`);
      }

      if (filtroEstado !== "todos") {
        queryTotales = queryTotales.eq("estado", filtroEstado);
      }

      const { data: ventasData, error: errorVentas } = await queryTotales;
      
      if (errorVentas) throw errorVentas;

      // Sumar total de ventas (excluyendo anuladas)
      const total = ventasData
        ?.filter(v => v.estado !== 'anulada')
        .reduce((acc, v) => acc + v.total_venta, 0) || 0;
      
      setTotalVentas(total);

      // Para calcular ganancia, necesitamos los items de TODAS las ventas filtradas
      const ventaIds = ventasData?.map(v => v.id) || [];
      
      if (ventaIds.length > 0) {
        const { data: itemsData, error: errorItems } = await supabase
          .from("venta_items")
          .select("precio_unitario, precio_costo_snapshot, cantidad")
          .in("venta_id", ventaIds);

        if (errorItems) throw errorItems;

        // Ganancia = (Precio Venta - Precio Costo) * Cantidad
        const ganancia = itemsData?.reduce((acc, item) => {
          const gananciaPorItem = (item.precio_unitario - item.precio_costo_snapshot) * item.cantidad;
          return acc + gananciaPorItem;
        }, 0) || 0;

        setGananciaReal(ganancia);
      } else {
        setGananciaReal(0);
      }

    } catch (error: any) {
      console.error("Error al calcular totales:", error);
    }
  };
  useEffect(() => { fetchVentas(); }, [fetchVentas]);

// --- LÓGICA DE RE-IMPRESIÓN ---
const preparePrint = async (venta: any) => {
  try {
    toast.info("Preparando documento...");
    
    // Obtenemos los items de esa venta específica
    const { data: items, error } = await supabase
      .from("venta_items")
      .select("*")
      .eq("venta_id", venta.id);

    if (error) return toast.error("No se pudieron cargar los detalles");

    // Calculamos desgloses de pagos para el ticket
    const efectivo = venta.pagos?.filter((p: any) =>
      p.metodo_pago === 'efectivo').reduce((acc: number, p: any) => acc + p.monto, 0) || 0;
    const transferencia = venta.pagos?.filter((p: any) =>
      p.metodo_pago === 'transferencia').reduce((acc: number, p: any) => acc + p.monto, 0) || 0;
    const banco = venta.pagos?.find((p: any) =>
      p.metodo_pago === 'transferencia')?.banco_destino;
    
    // Mapeamos los datos para que el TicketPOS los entienda
    const infoTicket = {
      venta: {
        ...venta,
        descuento_global: venta.descuento_global || 0,
        observaciones: venta.observaciones || ""
      },
      items: items.map(item => ({
        nombre: item.nombre_snapshot, // Usamos el nombre guardado
        cantidad: item.cantidad,
        precio_venta: item.precio_venta_original, // Reconstrucción del precio
        precio_unitario: item.precio_unitario,
        descuento_porc: item.descuento_porc
      })),
      cliente: {
        nombre: venta.clientes?.nombre,
        numero_documento: venta.clientes?.numero_documento,
        telefono: venta.cliente_telefono || "", 
        direccion: venta.cliente_direccion || ""
      },
      pagos: { efectivo, transferencia, banco },
      cambio: 0
    };
    

    setPrintData(infoTicket);

    setTimeout(() => {
      handlePrint();
    }, 500);
  } catch (err: any) {
    toast.error("Error al preparar ticket: " + err.message);
  }
};

// --- LÓGICA DE ABONO ---
const handleAbonarVenta = async () => {
  if (montoAbono <= 0 || montoAbono > selectedVentaParaAbono.saldo_pendiente) {
    return toast.error("MONTO INVÁLIDO");
  }

  try {
    // 1. Insertar el pago como abono
    const { error: pagoErr } = await supabase.from("pagos").insert({
      venta_id: selectedVentaParaAbono.id,
      sesion_caja_id: activeSession.id,
      monto: montoAbono,
      metodo_pago: metodoAbono,
      tipo_pago: 'abono',
      creado_at: new Date().toISOString()
    });

    if (pagoErr) throw pagoErr;

    // 2. Actualizar saldo pendiente en la venta
    const nuevoSaldo = selectedVentaParaAbono.saldo_pendiente - montoAbono;
    const nuevoEstado = nuevoSaldo === 0 ? 'pagada' : 'abono_parcial';

    const { error: updateErr } = await supabase
      .from("ventas")
      .update({
        monto_pagado: selectedVentaParaAbono.monto_pagado + montoAbono,
        saldo_pendiente: nuevoSaldo,
        estado: nuevoEstado
      })
      .eq("id", selectedVentaParaAbono.id);

    if (updateErr) throw updateErr;

    toast.success("ABONO REGISTRADO EXITOSAMENTE");
    setShowAbonoModal(false);
    setMontoAbono(0);
    fetchVentas(); // Refrescar tabla
  } catch (err: any) {
    toast.error(err.message);
  }
};

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex justify-between items-center border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-mono font-bold text-foreground tracking-tighter uppercase"> Historial de Ventas</h1>
          <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">Registros encontrados: {totalCount}</p>
        </div>
        <button onClick={() => fetchVentas()} className="p-2 border border-border hover:bg-muted"><RotateCcw size={16} /></button>
      </div>

      {/*  CAJITAS DE TOTALES - VERSIÓN COMPACTA */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Total de Ventas */}
        <div className="bg-gradient-to-br from-green-500/10 to-green-600/5 border border-green-500/20 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[9px] font-mono text-green-600/70 uppercase tracking-widest mb-1">Total Ventas</p>
              <p className="text-xl font-mono font-bold text-green-600">
                ${totalVentas.toLocaleString()}
              </p>
            </div>
            <div className="p-2 bg-green-500/10 border border-green-500/20">
              <DollarSign className="text-green-600" size={18} />
            </div>
          </div>
        </div>

        {/* Ganancia Real */}
        <div className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 border border-blue-500/20 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[9px] font-mono text-blue-600/70 uppercase tracking-widest mb-1">Ganancia Real</p>
              <p className="text-xl font-mono font-bold text-blue-600">
                ${gananciaReal.toLocaleString()}
              </p>
              <p className="text-[8px] font-mono text-blue-600/50 mt-0.5">
                {totalVentas > 0 ? `${((gananciaReal / totalVentas) * 100).toFixed(1)}% margen` : '0% margen'}
              </p>
            </div>
            <div className="p-2 bg-blue-500/10 border border-blue-500/20">
              <TrendingUp className="text-blue-600" size={18} />
            </div>
          </div>
        </div>
      </div>

      {/* BARRA DE FILTROS INDUSTRIAL */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-muted/30 p-4 border border-border">
        <div className="md:col-span-2 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
          <input 
            type="text" 
            placeholder="BUSCAR POR CLIENTE/CÉDULA O # FACT..." 
            className="w-full pl-10 bg-background border border-border py-2 text-xs font-mono"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
          />
        </div>
        
        <select 
          className="bg-background border border-border py-2 text-[10px] font-mono uppercase"
          value={filtroEstado}
          onChange={(e) => { setFiltroEstado(e.target.value); setCurrentPage(1); }}
        >
          <option value="todos">TODOS LOS ESTADOS</option>
          <option value="pagada">PAGADAS </option>
          <option value="abono_parcial">A CREDITO / DEUDAS</option>
          <option value ="devuelta">DEVOLUCIONES</option>
          
        </select>

        <div className="flex items-center gap-2 px-3 py-1 bg-background border border-border">
          <Calendar size={14} className="text-muted-foreground" />
          <input 
            type="date" 
            className="bg-transparent text-[10px] font-mono uppercase outline-none w-full cursor-pointer"
            value={filtroFecha}
            onChange={(e) => {
              setFiltroFecha(e.target.value);
              setCurrentPage(1); // Reiniciar a página 1 al filtrar
            }}
          />
          {filtroFecha && (
            <button 
              onClick={() => setFiltroFecha("")} 
              className="text-red-500 hover:bg-red-500/10 p-1"
            >
              <X size={12} />
            </button>
          )}
        </div>
      </div>

      {/* TABLA DE VENTAS */}
      <div className="border border-border bg-background overflow-hidden">
        <table className="table-industrial">
          <thead>
            <tr>
              <th>Factura</th>
              <th>Fecha/Hora</th>
              <th>Cliente</th>
              <th>Método_Pago</th>
              <th>Total</th>
              <th>Saldo</th>
              <th>Estado</th>
              <th className="text-right">Acción</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} className="text-center py-20"><Loader2 className="animate-spin mx-auto text-green-600" /></td></tr>
            ) : ventas.length === 0 ? (
              <tr><td colSpan={8} className="text-center py-20 text-muted-foreground font-mono text-xs">NO SE ENCONTRARON REGISTROS</td></tr>
            ) : (
              ventas.map((v) => {
                const tieneEfectivo = v.pagos.some((p: any) => p.metodo_pago === 'efectivo');
                const tieneTransf = v.pagos.some((p: any) => p.metodo_pago === 'transferencia');
                
                return (
                  <tr key={v.id} className="hover:bg-muted/50 transition-colors">
                    <td className="font-bold text-green-600">#{v.consecutivo.toString().padStart(6, '0')}</td>
                    <td className="text-[10px]">{new Date(v.creado_at).toLocaleString()}</td>
                    <td className="uppercase">
                        <div className="flex flex-col">
                            <span className="font-bold text-[10px]">{v.clientes?.nombre}</span>
                            <span className="text-[9px] text-muted-foreground">{v.clientes?.numero_documento}</span>
                        </div>
                    </td>
                    <td>
                      <div className="flex gap-1">
                        <span title="Efectivo">{tieneEfectivo && <Banknote size={14} className="text-green-500" />}</span>
                        <span title="Transferencia">{tieneTransf && <CreditCard size={14} className="text-blue-500" />}</span>
                        {tieneEfectivo && tieneTransf && <span className="text-[9px] font-mono text-slate-500 underline decoration-dotted">MIXTO</span>}
                      </div>
                    </td>
                    <td className="font-mono font-bold">${v.total_venta.toLocaleString()}</td>
                    <td className={cn("font-mono", v.saldo_pendiente > 0 ? "text-red-500 font-bold" : "text-muted-foreground")}>
                      ${v.saldo_pendiente.toLocaleString()}
                    </td>
                    <td>
                      <span className={cn(
                        "text-[9px] px-2 py-0.5 font-bold uppercase",
                        v.estado === 'pagada' ? "bg-green-500/10 text-green-500" : 
                        v.estado === 'abono_parcial' ? "bg-yellow-500/10 text-yellow-500" : 
                        v.estado === 'devuelta' ? "bg-blue-500/10 text-blue-500" : "bg-red-500/10 text-red-500"
                      )}>
                        {v.estado === 'abono_parcial' ? 'CON DEUDA' : v.estado}
                      </span>
                    </td>
                    <td className="text-right">
                      <button 
                        onClick={() => preparePrint(v)}
                        className="p-2 hover:bg-green-600 hover:text-slate-950 transition-colors border border-border"
                        title="Re-imprimir Factura"
                      >
                        <Printer size={14} />
                      </button>
                      {v.estado === 'abono_parcial' && (
                        <button 
                          onClick={async () => {
                            const { data } = await supabase.from("sesiones_caja").select("*").eq("estado", "abierta").maybeSingle();
                            if (!data) return toast.error("ABRA CAJA PARA ABONAR");
                            setActiveSession(data);
                            setSelectedVentaParaAbono(v);
                            setMontoAbono(v.saldo_pendiente); // Sugerir saldo completo
                            setShowAbonoModal(true);
                          }}
                          className="p-2 hover:bg-yellow-600 hover:text-slate-950 transition-colors border border-border ml-2"
                          title="Registrar Abono"
                        >
                          <PlusCircle size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* PAGINACIÓN */}
      <div className="flex justify-between items-center font-mono text-[10px] text-muted-foreground uppercase">
        <span>Mostrando {ventas.length} de {totalCount} facturas</span>
        <div className="flex gap-2">
          <button disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)} className="p-2 border border-border hover:bg-muted disabled:opacity-20"><ChevronLeft size={16} /></button>
          <div className="px-4 flex items-center border border-border bg-muted">PÁGINA {currentPage}</div>
          <button disabled={currentPage * ITEMS_PER_PAGE >= totalCount} onClick={() => setCurrentPage(p => p + 1)} className="p-2 border border-border hover:bg-muted disabled:opacity-20"><ChevronRight size={16} /></button>
        </div>
      </div>

      {/* TICKET INVISIBLE PARA RE-IMPRESIÓN */}
      <div className="hidden">
        {printData && (
          <TicketPOS 
            ref={ticketRef}
            venta={printData.venta}
            items={printData.items}
            pagos={printData.pagos}
            cliente={printData.cliente}
            cambio={printData.cambio}
          />
        )}
      </div>

      {/* MODAL PARA ABONAR */}
      {showAbonoModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={(e) => { e.preventDefault(); handleAbonarVenta(); }} className="bg-background border border-border w-full max-w-sm p-6 space-y-6">
            <h2 className="text-sm font-mono font-bold uppercase border-b border-border pb-2">Registrar Abono</h2>
            <div className="space-y-2">
              <label className="text-[10px] font-mono text-muted-foreground uppercase">Monto a Abonar</label>
              <input 
                type="number" 
                required 
                autoFocus 
                placeholder="0.00" 
                className="w-full text-2xl font-mono text-green-600"
                value={montoAbono}
                onChange={(e) => setMontoAbono(parseFloat(e.target.value) || 0)}
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-mono text-muted-foreground uppercase">Método de Pago</label>
              <select 
                className="w-full bg-background border border-border p-2 text-xs font-mono"
                value={metodoAbono}
                onChange={(e: any) => setMetodoAbono(e.target.value)}
              >
                <option value="efectivo">EFECTIVO</option>
                <option value="transferencia">TRANSFERENCIA</option>
              </select>
            </div>
            <button type="submit" className="w-full bg-green-600 text-slate-950 py-3 font-mono font-bold text-xs uppercase">Confirmar Abono</button>
            <button type="button" onClick={() => setShowAbonoModal(false)} className="w-full text-[10px] font-mono text-slate-500 uppercase">Cancelar</button>
          </form>
        </div>
      )}
    </div>
  );
}

// Icono auxiliar no importado
function RotateCcw({ size }: { size: number }) {
    return <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
}