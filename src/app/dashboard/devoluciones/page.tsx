"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { 
  Search, RotateCcw, Package, AlertTriangle, 
  Loader2, X, CheckCircle2, AlertCircle, ArrowLeft 
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function DevolucionesPage() {
  const supabase = createClient();
  
  // Nuevo: Tipo de devolución
  const [tipoDevolucion, setTipoDevolucion] = useState<"cliente" | "proveedor">("cliente");
  
  // Estados de Búsqueda (adaptado para ambos tipos)
  const [ticketSearch, setTicketSearch] = useState("");
  const [ventaEncontrada, setVentaEncontrada] = useState<any>(null); // Para clientes
  const [compraEncontrada, setCompraEncontrada] = useState<any>(null); // Para proveedores
  const [loading, setLoading] = useState(false);
  const [activeSession, setActiveSession] = useState<any>(null);

  // Estados del Modal de Procesamiento (adaptado para ambos)
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [qtyToReturn, setQtyToReturn] = useState(1);
  const [returnStatus, setReturnStatus] = useState<"reingreso_stock" | "dañado">("reingreso_stock");
  const [returnMethod, setReturnMethod] = useState<"efectivo" | "transferencia">("efectivo");
  const [reason, setReason] = useState("");

  // Cargar sesión activa al entrar
  const fetchSession = useCallback(async () => {
    const { data } = await supabase
      .from("sesiones_caja")
      .select("*")
      .eq("estado", "abierta")
      .single();
    setActiveSession(data);
  }, [supabase]);

  useEffect(() => {
    fetchSession();
  }, [fetchSession]);

  const buscarFactura = async () => {
    if (!ticketSearch) return;
    setLoading(true);
    try {
      if (tipoDevolucion === "cliente") {
        const { data, error } = await supabase
          .from("ventas")
          .select("*, clientes(nombre), venta_items(*)")
          .eq("consecutivo", parseInt(ticketSearch))
          .single();
        
        if (error) throw new Error("Factura no localizada en el sistema.");
        setVentaEncontrada(data);
        setCompraEncontrada(null);
      } else { // proveedor
        const { data, error } = await supabase
          .from("compras")
          .select("*, proveedores(nombre), compra_items(*)")
          .eq("numero_factura_proveedor", ticketSearch) // Asumiendo que usas 'numero_factura_proveedor' para buscar
          .single();
        
        if (error) throw new Error("Factura de compra no localizada.");
        setCompraEncontrada(data);
        setVentaEncontrada(null);
      }
    } catch (err: any) {
      toast.error(err.message);
      setVentaEncontrada(null);
      setCompraEncontrada(null);
    } finally {
      setLoading(false);
    }
  };

  const precioUnitario =
  tipoDevolucion === "cliente"
    ? selectedItem?.precio_unitario
    : selectedItem?.precio_costo_unitario;

  const montoAReembolsar =
    selectedItem ? precioUnitario * qtyToReturn : 0;

  const confirmarDevolucion = async () => {
    if (!activeSession) return toast.error("OPERACIÓN BLOQUEADA: No hay una sesión de caja abierta.");
    if (!reason) return toast.error("CAMPO REQUERIDO: Escriba el motivo de la devolución.");

    setLoading(true);
    try {

      let error;

      if (tipoDevolucion === "cliente") {
        ({ error } = await supabase.from("devoluciones").insert({
          venta_id: ventaEncontrada.id,
          producto_id: selectedItem.producto_id,
          sesion_caja_id: activeSession.id,
          cantidad: qtyToReturn,
          monto_devuelto: montoAReembolsar,
          metodo_pago: returnMethod,
          estado_producto: returnStatus,
          motivo: reason.toUpperCase()
        }));
      } else { // proveedor
        ({ error } = await supabase.from("devoluciones_compras").insert({
          compra_id: compraEncontrada.id,
          producto_id: selectedItem.producto_id,
          sesion_caja_id: activeSession.id,
          cantidad: qtyToReturn,
          monto_devuelto: montoAReembolsar,
          metodo_pago: returnMethod,
          estado_producto: returnStatus,
          motivo: reason.toUpperCase()
        }));
      }

      if (error) throw error;

      toast.success("DEVOLUCIÓN REGISTRADA: Inventario y Caja sincronizados.");
      
      // Limpiar estados y refrescar buscador
      setVentaEncontrada(null);
      setCompraEncontrada(null);
      setSelectedItem(null);
      setReason("");
      setTicketSearch("");
    } catch (err: any) {
      toast.error("Error al procesar: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex justify-between items-center border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-mono font-bold text-foreground tracking-tighter uppercase">Gestión_de_Devoluciones</h1>
          <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest font-bold text-green-600">
            {activeSession ? `Caja_Activa: ${activeSession.id.slice(0,8)}` : "Caja_Cerrada - Solo_Lectura"}
          </p>
        </div>
      </div>

      {/* SELECTOR DE TIPO */}
      <div className="flex gap-2 max-w-md">
        <select
          className="bg-background border border-border p-2 text-xs font-mono uppercase"
          value={tipoDevolucion}
          onChange={(e) => setTipoDevolucion(e.target.value as "cliente" | "proveedor")}
        >
          <option value="cliente">Devolución a Cliente</option>
          <option value="proveedor">Devolución a Proveedor</option>
        </select>
      </div>

      {/* BUSCADOR */}
      <div className="flex gap-2 max-w-md bg-muted/30 p-2 border border-border">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
          <input 
            type="text"  // Cambiado a text para manejar números de factura proveedor (puede ser string)
            placeholder={tipoDevolucion === "cliente" ? "DIGITE NÚMERO DE FACTURA..." : "DIGITE NÚMERO FACTURA PROVEEDOR..."}
            className="w-full pl-10 bg-background border border-border py-3 text-xs font-mono outline-none focus:border-green-600 transition-colors"
            value={ticketSearch}
            onChange={(e) => setTicketSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && buscarFactura()}
          />
        </div>
        <button 
          onClick={buscarFactura}
          disabled={loading}
          className="bg-foreground text-background px-6 text-xs font-mono font-bold uppercase hover:bg-slate-200 transition-colors disabled:opacity-50"
        >
          {loading ? <Loader2 className="animate-spin" size={16}/> : "Ejecutar_Busqueda"}
        </button>
      </div>

      {/* RESULTADO PARA CLIENTE */}
      {ventaEncontrada && tipoDevolucion === "cliente" && (
        <div className="bg-muted/20 border border-border p-8 space-y-8 animate-in fade-in slide-in-from-top-4 duration-500">
          <div className="flex justify-between items-end border-b border-border pb-4">
            <div>
              <span className="text-[10px] font-mono text-muted-foreground uppercase">Factura_Origen</span>
              <h2 className="text-xl font-mono font-bold text-green-600 tracking-tighter">#{ventaEncontrada.consecutivo.toString().padStart(6, '0')}</h2>
              <p className="text-xs font-mono font-bold uppercase mt-1">{ventaEncontrada.clientes?.nombre}</p>
            </div>
            <div className="text-right">
              <p className="text-xs font-mono text-muted-foreground uppercase">Monto Total Facturado</p>
              <p className="text-xl font-mono font-bold">${ventaEncontrada.total_venta.toLocaleString()}</p>
              <p className="text-[9px] font-mono text-muted-foreground uppercase mt-1">{new Date(ventaEncontrada.creado_at).toLocaleString()}</p>
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-[10px] font-mono font-bold text-foreground uppercase flex items-center gap-2">
              <Package size={14} /> Desglose_de_Artículos
            </h3>
            <div className="border border-border bg-background overflow-hidden">
              <table className="table-industrial">
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Cant_Vendida</th>
                    <th>Precio_Unitario</th>
                    <th>Subtotal</th>
                    <th className="text-right">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {ventaEncontrada.venta_items.map((item: any) => (
                    <tr key={item.id} className="hover:bg-muted/50 transition-colors">
                      <td className="text-[10px] uppercase font-bold text-foreground">
                        {item.nombre_snapshot || "ARTÍCULO SIN NOMBRE"}
                      </td>
                      <td className="font-mono text-xs">{item.cantidad} UND</td>
                      <td className="font-mono text-xs">${item.precio_unitario.toLocaleString()}</td>
                      <td className="font-mono text-xs">${item.subtotal.toLocaleString()}</td>
                      <td className="text-right">
                        <button 
                          onClick={() => {
                            setSelectedItem(item);
                            setQtyToReturn(1);
                          }}
                          className="bg-red-600/10 text-red-600 border border-red-600/20 px-4 py-1.5 text-[9px] font-mono font-bold uppercase hover:bg-red-600 hover:text-white transition-all ml-auto flex items-center gap-2"
                        >
                          <RotateCcw size={12} /> Procesar_Devolución
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-yellow-500/10 border border-yellow-500/30 p-4 flex gap-4 items-center">
            <AlertTriangle size={24} className="text-yellow-500 shrink-0" />
            <div>
              <p className="text-[10px] font-mono text-yellow-600 font-bold uppercase tracking-widest">Protocolo de Seguridad</p>
              <p className="text-[9px] font-mono text-yellow-700/80 uppercase leading-tight mt-1">
                La ejecución de una devolución es irreversible. Verifique físicamente el estado de la montura antes de confirmar el reingreso al stock.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* RESULTADO PARA PROVEEDOR */}
      {compraEncontrada && tipoDevolucion === "proveedor" && (
        <div className="bg-muted/20 border border-border p-8 space-y-8 animate-in fade-in slide-in-from-top-4 duration-500">
          <div className="flex justify-between items-end border-b border-border pb-4">
            <div>
              <span className="text-[10px] font-mono text-muted-foreground uppercase">Factura_Compra_Origen</span>
              <h2 className="text-xl font-mono font-bold text-green-600 tracking-tighter">#{compraEncontrada.numero_factura_proveedor}</h2>
              <p className="text-xs font-mono font-bold uppercase mt-1">{compraEncontrada.proveedores?.nombre}</p>
            </div>
            <div className="text-right">
              <p className="text-xs font-mono text-muted-foreground uppercase">Monto Total Facturado</p>
              <p className="text-xl font-mono font-bold">${compraEncontrada.total_compra.toLocaleString()}</p>
              <p className="text-[9px] font-mono text-muted-foreground uppercase mt-1">{new Date(compraEncontrada.creado_at).toLocaleString()}</p>
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-[10px] font-mono font-bold text-foreground uppercase flex items-center gap-2">
              <Package size={14} /> Desglose_de_Artículos
            </h3>
            <div className="border border-border bg-background overflow-hidden">
              <table className="table-industrial">
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Cant_Comprada</th>
                    <th>Precio_Unitario</th>
                    <th>Subtotal</th>
                    <th className="text-right">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {compraEncontrada.compra_items.map((item: any) => (
                    <tr key={item.id} className="hover:bg-muted/50 transition-colors">
                      <td className="text-[10px] uppercase font-bold text-foreground">
                        {item.nombre_snapshot || "ARTÍCULO SIN NOMBRE"}
                      </td>
                      <td className="font-mono text-xs">{item.cantidad} UND</td>
                      <td className="font-mono text-xs">${item.precio_costo_unitario.toLocaleString()}</td>
                      <td className="font-mono text-xs">${item.subtotal.toLocaleString()}</td>
                      <td className="text-right">
                        <button 
                          onClick={() => {
                            setSelectedItem(item);
                            setQtyToReturn(1);
                          }}
                          className="bg-red-600/10 text-red-600 border border-red-600/20 px-4 py-1.5 text-[9px] font-mono font-bold uppercase hover:bg-red-600 hover:text-white transition-all ml-auto flex items-center gap-2"
                        >
                          <RotateCcw size={12} /> Procesar_Devolución
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-yellow-500/10 border border-yellow-500/30 p-4 flex gap-4 items-center">
            <AlertTriangle size={24} className="text-yellow-500 shrink-0" />
            <div>
              <p className="text-[10px] font-mono text-yellow-600 font-bold uppercase tracking-widest">Protocolo de Seguridad</p>
              <p className="text-[9px] font-mono text-yellow-700/80 uppercase leading-tight mt-1">
                La ejecución de una devolución es irreversible. Verifique físicamente el estado de la mercancía antes de confirmar el reingreso al stock.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE PROCESAMIENTO INDUSTRIAL */}
      {selectedItem && (
        <div className="fixed inset-0 bg-slate-950/95 backdrop-blur-md z-[70] flex items-center justify-center p-4">
          <div className="bg-background border border-border w-full max-w-md p-8 shadow-2xl space-y-8 animate-in zoom-in-95 duration-200">
            
            <div className="flex justify-between items-center border-b border-border pb-4">
              <div>
                <h2 className="text-sm font-mono font-bold uppercase text-red-500 tracking-tighter flex items-center gap-2">
                  <AlertCircle size={18} /> Auditoría_de_Retorno
                </h2>
                <p className="text-[10px] font-mono text-muted-foreground uppercase truncate w-64">{selectedItem.nombre_snapshot}</p>
              </div>
              <button onClick={() => setSelectedItem(null)} className="text-slate-500 hover:text-foreground"><X size={24}/></button>
            </div>

            <div className="space-y-6">
              {/* CANTIDAD */}
              <div className="space-y-2">
                <label className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest font-bold">Cantidad a Devolver (Máx: {selectedItem.cantidad})</label>
                <div className="flex gap-2">
                  <input 
                    type="number" 
                    min="1" 
                    max={selectedItem.cantidad}
                    className="flex-1 text-3xl font-mono bg-muted/20 border-2 border-border focus:border-red-500 outline-none p-2 text-center"
                    value={qtyToReturn}
                    onChange={(e) => setQtyToReturn(Math.min(selectedItem.cantidad, Math.max(1, parseInt(e.target.value) || 1)))}
                  />
                </div>
              </div>

              {/* ESTADO PRODUCTO */}
              <div className="space-y-2">
                <label className="text-[10px] font-mono text-muted-foreground uppercase font-bold">Condición de la Mercancía</label>
                <div className="grid grid-cols-2 gap-2">
                  <button 
                    onClick={() => setReturnStatus("reingreso_stock")}
                    className={cn(
                      "py-3 border font-mono text-[9px] uppercase font-bold flex flex-col items-center gap-1 transition-all", 
                      returnStatus === "reingreso_stock" ? "bg-green-600 border-green-700 text-slate-950" : "border-border text-muted-foreground"
                    )}
                  >
                    <CheckCircle2 size={14}/> Buen_Estado
                  </button>
                  <button 
                    onClick={() => setReturnStatus("dañado")}
                    className={cn(
                      "py-3 border font-mono text-[9px] uppercase font-bold flex flex-col items-center gap-1 transition-all", 
                      returnStatus === "dañado" ? "bg-red-600 border-red-700 text-white" : "border-border text-muted-foreground"
                    )}
                  >
                    <AlertTriangle size={14}/> Producto_Dañado
                  </button>
                </div>
              </div>

              {/* MÉTODO REEMBOLSO */}
              <div className="space-y-2">
                <label className="text-[10px] font-mono text-muted-foreground uppercase font-bold">Método de Reembolso</label>
                <select 
                  className="w-full bg-background border border-border p-3 font-mono text-xs outline-none focus:border-blue-500"
                  value={returnMethod}
                  onChange={(e: any) => setReturnMethod(e.target.value)}
                >
                  <option value="efectivo">EFECTIVO (RESTAR DE CAJA FÍSICA)</option>
                  <option value="transferencia">TRANSFERENCIA (RESTAR DE BANCOS)</option>
                </select>
              </div>

              {/* MOTIVO */}
              <div className="space-y-2">
                <label className="text-[10px] font-mono text-muted-foreground uppercase font-bold">Motivo del Retorno</label>
                <textarea 
                  className="w-full bg-muted/20 border border-border p-3 text-xs font-mono uppercase outline-none focus:border-red-500"
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="DIGITE LA JUSTIFICACIÓN TÉCNICA..."
                />
              </div>
            </div>

            {/* CÁLCULO FINANCIERO */}
            <div className="bg-slate-900 border-l-4 border-red-500 p-4 flex justify-between items-center">
              <div>
                <p className="text-[9px] font-mono text-slate-400 uppercase">Total Reembolso</p>
                <p className="text-2xl font-mono font-bold text-white tracking-tighter">
                  ${montoAReembolsar.toLocaleString()}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[9px] font-mono text-slate-400 uppercase">Impacto Inventario</p>
                <p className={cn("text-xs font-mono font-bold", returnStatus === 'reingreso_stock' ? "text-green-500" : "text-red-500")}>
                  {returnStatus === 'reingreso_stock' ? `+${qtyToReturn} UNIDADES` : "BAJA DIRECTA"}
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <button 
                onClick={() => setSelectedItem(null)}
                className="flex-1 border border-border py-4 font-mono font-bold text-[10px] uppercase hover:bg-muted transition-all"
              >
                Abortar_Operación
              </button>
              <button 
                onClick={confirmarDevolucion}
                disabled={loading}
                className="flex-1 bg-red-600 text-white py-4 font-mono font-bold text-[10px] uppercase hover:bg-red-500 transition-all flex items-center justify-center gap-2 shadow-lg"
              >
                {loading ? <Loader2 className="animate-spin" size={14}/> : <CheckCircle2 size={14} />}
                Confirmar_Devolución
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}