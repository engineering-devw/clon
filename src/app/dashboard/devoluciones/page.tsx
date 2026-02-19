"use client";
import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { 
  Search, AlertCircle, Loader2, Save, Undo2, ArrowDownCircle
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function DevolucionesPage() {
  const supabase = createClient();
  const [tipoDevolucion, setTipoDevolucion] = useState<"cliente" | "proveedor">("cliente");
  const [ticketSearch, setTicketSearch] = useState("");
  const [ventaEncontrada, setVentaEncontrada] = useState<any>(null);
  const [compraEncontrada, setCompraEncontrada] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [activeSession, setActiveSession] = useState<any>(null);
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [qtyToReturn, setQtyToReturn] = useState(1);
  const [returnStatus, setReturnStatus] = useState<"reingreso_stock" | "dañado">("reingreso_stock");
  
  // --- NUEVOS ESTADOS PARA DEVOLUCIÓN MASIVA ---
  const [selectedItems, setSelectedItems] = useState<any[]>([]);
  const [isBulk, setIsBulk] = useState(false);

  // Métodos de reembolso
  const [returnMethod, setReturnMethod] = useState<"efectivo" | "transferencia" | "credito_cliente">("efectivo");
  const [reason, setReason] = useState("");

  const fetchSession = useCallback(async () => {
    const { data } = await supabase.from("sesiones_caja").select("*").eq("estado", "abierta").maybeSingle();
    setActiveSession(data);
  }, [supabase]);

  useEffect(() => { fetchSession(); }, [fetchSession]);

  useEffect(() => {
    if (selectedItem && ventaEncontrada && tipoDevolucion === "cliente") {
      if (ventaEncontrada.saldo_pendiente > 0) {
        setReturnMethod("credito_cliente");
      } 
      else if (ventaEncontrada.pagos && ventaEncontrada.pagos.length > 0) {
        const metodoOriginal = ventaEncontrada.pagos[0].metodo_pago;
        setReturnMethod(metodoOriginal === 'efectivo' ? 'efectivo' : 'transferencia');
      }
    }
  }, [selectedItem, ventaEncontrada, tipoDevolucion]);

  const buscarFactura = async () => {
    if (!ticketSearch) return;
    setLoading(true);
    try {
      if (tipoDevolucion === "cliente") {
        const { data, error } = await supabase
          .from("ventas")
          .select("*, clientes(nombre), venta_items(*), pagos(metodo_pago)")
          .eq("consecutivo", parseInt(ticketSearch))
          .single();
        if (error) throw new Error("Factura no localizada.");
        setVentaEncontrada(data);
        setCompraEncontrada(null);
      } else {
        const { data, error } = await supabase
          .from("compras")
          .select("*, proveedores(nombre), compra_items(*, productos(nombre))")
          .eq("numero_factura_proveedor", ticketSearch)
          .single();
        if (error) throw new Error("Compra no localizada.");
        setCompraEncontrada(data);
        setVentaEncontrada(null);
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  // --- CÁLCULO DINÁMICO DEL MONTO TOTAL (INTEGRADO) ---
  const montoTotalDevolucion = isBulk 
    ? selectedItems.reduce((acc, item) => {
        const precio = tipoDevolucion === "cliente" ? item.precio_unitario : item.precio_costo_unitario;
        return acc + (precio * item.cantidad);
      }, 0)
    : (selectedItem 
        ? (tipoDevolucion === "cliente" ? selectedItem.precio_unitario : selectedItem.precio_costo_unitario) * qtyToReturn 
        : 0
      );

  // --- LÓGICA DE CÁLCULO PARA PROVEEDOR (USA EL MONTO DINÁMICO) ---
  let montoDescontarDeuda = 0;
  let montoRegresaACaja = 0;

  if (tipoDevolucion === "proveedor" && compraEncontrada) {
    if (compraEncontrada.saldo_pendiente >= montoTotalDevolucion) {
      montoDescontarDeuda = montoTotalDevolucion;
      montoRegresaACaja = 0;
    } else {
      montoDescontarDeuda = compraEncontrada.saldo_pendiente;
      montoRegresaACaja = montoTotalDevolucion - compraEncontrada.saldo_pendiente;
    }
  }

  // ... (Busca la función confirmarDevolucion y reemplázala por esta)

  const confirmarDevolucion = async () => {
    if (!activeSession) return toast.error("SESIÓN DE CAJA CERRADA");
    if (!reason) return toast.error("ESCRIBA UN MOTIVO");

    setLoading(true);
    try {
      const itemsAProcesar = isBulk ? selectedItems : [selectedItem];

      if (tipoDevolucion === "cliente") {
        const inserts = itemsAProcesar.map(item => ({
          venta_id: ventaEncontrada.id,
          producto_id: item.producto_id,
          sesion_caja_id: activeSession.id,
          cantidad: isBulk ? item.cantidad : qtyToReturn,
          monto_devuelto: (item.precio_unitario * (isBulk ? item.cantidad : qtyToReturn)),
          metodo_pago: returnMethod,
          estado_producto: returnStatus,
          motivo: reason.toUpperCase()
        }));

        const { error: devError } = await supabase.from("devoluciones").insert(inserts);
        if (devError) throw devError;

        await supabase.from("ventas").update({
          estado: isBulk ? "devuelta" : ventaEncontrada.estado,
          saldo_pendiente: returnMethod === "credito_cliente" 
            ? Math.max(0, ventaEncontrada.saldo_pendiente - montoTotalDevolucion) 
            : ventaEncontrada.saldo_pendiente
        }).eq("id", ventaEncontrada.id);

      } else {
        // --- LÓGICA PROVEEDOR CORREGIDA ---
        const insertsProv = itemsAProcesar.map(item => {
          const totalItem = item.precio_costo_unitario * (isBulk ? item.cantidad : qtyToReturn);
          
          // Calculamos la proporción de este item respecto al total de la devolución
          // para repartir el descuento de deuda y el efectivo de forma justa
          const proporcion = totalItem / montoTotalDevolucion;
          const itemDescuentoDeuda = montoDescontarDeuda * proporcion;
          const itemRegresaCaja = montoRegresaACaja * proporcion;

          return {
            compra_id: compraEncontrada.id,
            producto_id: item.producto_id,
            sesion_caja_id: activeSession.id,
            cantidad: isBulk ? item.cantidad : qtyToReturn,
            monto_devuelto: totalItem,
            monto_descontado_deuda: itemDescuentoDeuda, 
            monto_a_favor_caja: itemRegresaCaja,
            metodo_pago: itemRegresaCaja > 0 ? returnMethod : 'transferencia',
            estado_producto: returnStatus,
            motivo: reason.toUpperCase()
          }
        });

        const { error } = await supabase.from("devoluciones_compras").insert(insertsProv);
        if (error) throw error;

        const { error: updErr } = await supabase
          .from("compras")
          .update({ 
            saldo_pendiente: Math.max(0, compraEncontrada.saldo_pendiente - montoDescontarDeuda),
          })  
          .eq("id", compraEncontrada.id);
        
        if (updErr) throw updErr;
      }

      toast.success(isBulk ? "DEVOLUCIÓN TOTAL REGISTRADA" : "DEVOLUCIÓN REGISTRADA");
      setQtyToReturn(1); setVentaEncontrada(null); setCompraEncontrada(null);
      setSelectedItem(null); setTicketSearch(""); setIsBulk(false); setSelectedItems([]);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-mono font-bold text-foreground tracking-tighter uppercase italic">
            {tipoDevolucion === 'cliente' ? 'Retorno de Ventas' : 'Devolución a Proveedores'}
          </h1>
        </div>
        <div className="flex bg-muted p-1 border border-border">
          <button 
            onClick={() => { setTipoDevolucion("cliente"); setVentaEncontrada(null); setCompraEncontrada(null); }}
            className={cn("px-4 py-1 text-[10px] font-mono font-bold uppercase", tipoDevolucion === "cliente" ? "bg-background shadow-sm" : "opacity-50")}
          >Clientes</button>
          <button 
            onClick={() => { setTipoDevolucion("proveedor"); setVentaEncontrada(null); setCompraEncontrada(null); }}
            className={cn("px-4 py-1 text-[10px] font-mono font-bold uppercase", tipoDevolucion === "proveedor" ? "bg-background shadow-sm" : "opacity-50")}
          >Proveedores</button>
        </div>
      </div>

      <div className="flex gap-2 max-w-md bg-muted/30 p-2 border border-border">
        <input 
          type="text" 
          placeholder={tipoDevolucion === 'cliente' ? "N° FACTURA ..." : "N° FACTURA PROVEEDOR..."}
          className="w-full pl-4 bg-background border border-border py-3 text-xs font-mono outline-none"
          value={ticketSearch}
          onChange={(e) => setTicketSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && buscarFactura()}
        />
        <button onClick={buscarFactura} className="bg-blue-600 text-white px-6 text-xs font-mono font-bold uppercase hover:bg-blue-500">
          {loading ? <Loader2 className="animate-spin" size={16}/> : 'Buscar'}
        </button>
      </div>

      {(ventaEncontrada || compraEncontrada) && (
        <div className="bg-muted/20 border border-border p-6 space-y-6 animate-in fade-in duration-300">
          <div className="flex justify-between border-b border-border pb-4">
            <div>
              <p className="text-[10px] font-mono text-muted-foreground uppercase">
                Documento: {ventaEncontrada ? `#${ventaEncontrada.consecutivo}` : compraEncontrada.numero_factura_proveedor}
              </p>
              <h2 className="text-lg font-mono font-bold uppercase text-blue-500">
                {ventaEncontrada ? ventaEncontrada.clientes?.nombre : compraEncontrada.proveedores?.nombre}
              </h2>
            </div>
            <div className="text-right flex flex-col items-end gap-2">
              <div>
                <p className="text-[10px] font-mono text-muted-foreground uppercase text-red-500">Saldo en Deuda</p>
                <p className="text-lg font-mono font-bold text-red-500">
                    ${(ventaEncontrada?.saldo_pendiente ?? compraEncontrada?.saldo_pendiente).toLocaleString()}
                </p>
              </div>
              <button 
                onClick={() => {
                    const items = ventaEncontrada ? ventaEncontrada.venta_items : compraEncontrada.compra_items;
                    setSelectedItems(items);
                    setIsBulk(true);
                    setSelectedItem(items[0]);
                    setQtyToReturn(1);
                }}
                className="bg-red-600 text-white px-4 py-1 text-[10px] font-mono font-bold uppercase hover:bg-red-700 transition-colors"
              >
                Devolver Todo el Documento
              </button>
            </div>
          </div>

          <table className="table-industrial">
            <thead>
              <tr><th>Producto</th><th>Cant. Orig</th><th>Costo/Precio</th><th>Acción</th></tr>
            </thead>
            <tbody>
              {(ventaEncontrada?.venta_items || compraEncontrada?.compra_items).map((item: any) => (
                <tr key={item.id}>
                  <td className="text-[10px] uppercase font-bold">{item.nombre_snapshot || item.productos?.nombre  || 'PRODUCTO SIN NOMBRE'}</td>
                  <td className="font-mono">{item.cantidad}</td>
                  <td className="font-mono">${(item.precio_unitario || item.precio_costo_unitario).toLocaleString()}</td>
                  <td>
                    <button 
                        onClick={() => {
                            setSelectedItem(item);
                            setIsBulk(false);
                            setSelectedItems([]);
                        }} 
                        className="bg-foreground text-background px-3 py-1 text-[10px] uppercase font-bold hover:bg-red-500 hover:text-white transition-colors"
                    >
                      Devolver
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedItem && (
        <div className="fixed inset-0 bg-slate-950/95 z-[70] flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-background border border-border w-full max-w-md p-8 space-y-6 shadow-2xl">
            <h2 className="text-sm font-mono font-bold uppercase text-red-500 border-b border-border pb-2 flex items-center gap-2">
              <Undo2 size={18} /> {isBulk ? 'DEVOLUCIÓN_TOTAL_DOCUMENTO' : (tipoDevolucion === 'cliente' ? 'Auditoría_Cliente' : 'Devolución_a_Proveedor')}
            </h2>

            {isBulk && (
                <div className="bg-red-500/10 border border-red-500/50 p-3 mb-4">
                    <p className="text-[10px] font-mono text-red-500 font-bold uppercase text-center">
                        MODO MASIVO: Se retornarán todos los productos de esta factura ({selectedItems.length} ítems).
                    </p>
                </div>
            )}

            <div className="space-y-4">
              {!isBulk ? (
                  <div>
                    <label className="text-[10px] font-mono text-muted-foreground uppercase font-bold">Cantidad a Retornar (Max: {selectedItem.cantidad})</label>
                    <input 
                      type="number" 
                      className="w-full text-2xl font-mono bg-muted p-2 mt-1 border border-border outline-none focus:border-blue-500"
                      value={qtyToReturn}
                      onChange={(e) => setQtyToReturn(Math.min(selectedItem.cantidad, Math.max(1, parseInt(e.target.value) || 1)))}
                    />
                  </div>
              ) : (
                <div className="bg-muted p-4 border border-border max-h-40 overflow-y-auto">
                    <p className="text-[10px] font-mono text-muted-foreground uppercase mb-2">Productos a procesar:</p>
                    <ul className="space-y-1">
                        {selectedItems.map((item, idx) => (
                            <li key={idx} className="text-[9px] font-mono uppercase flex justify-between border-b border-border/50 pb-1">
                                <span>{item.nombre_snapshot || item.productos?.nombre}</span>
                                <span className="font-bold text-blue-500">x{item.cantidad}</span>
                            </li>
                        ))}
                    </ul>
                </div>
              )}

              {tipoDevolucion === "proveedor" && (
                <div className="space-y-3 bg-blue-500/5 p-4 border border-blue-500/20">
                    <div className="flex justify-between items-center">
                        <span className="text-[10px] font-mono uppercase text-muted-foreground">Descontar de Deuda:</span>
                        <span className="text-xs font-mono font-bold text-yellow-600">-${montoDescontarDeuda.toLocaleString()}</span>
                    </div>
                    {montoRegresaACaja > 0 && (
                        <>
                            <div className="flex justify-between items-center border-t border-blue-500/10 pt-2">
                                <span className="text-[10px] font-mono uppercase text-muted-foreground italic">Excedente a devolver en físico:</span>
                                <span className="text-sm font-mono font-bold text-green-600">${montoRegresaACaja.toLocaleString()}</span>
                            </div>
                            <div>
                                <label className="text-[9px] font-mono text-muted-foreground uppercase font-bold">Medio por el cual recibes el excedente:</label>
                                <select 
                                    className="w-full p-2 mt-1 font-mono text-[10px] border border-border bg-background"
                                    value={returnMethod}
                                    onChange={(e: any) => setReturnMethod(e.target.value)}
                                >
                                    <option value="efectivo">EFECTIVO FÍSICO</option>
                                    <option value="transferencia">TRANSFERENCIA / BANCO</option>
                                </select>
                            </div>
                        </>
                    )}
                </div>
              )}

              {tipoDevolucion === "cliente" && (
                <div>
                  <p className="text-[9px] font-mono text-yellow-600 mb-1 uppercase font-bold italic">
                    Sugerencia: Venta realizada originalmente por {ventaEncontrada.saldo_pendiente > 0 ? 'CRÉDITO' : 'CONTADO'}
                  </p>
                    <label className="text-[10px] font-mono text-muted-foreground uppercase font-bold">Método de Reembolso</label>
                    <select 
                    className="w-full p-3 font-mono text-xs border border-border bg-muted"
                    value={returnMethod}
                    onChange={(e: any) => setReturnMethod(e.target.value)}
                    >
                    <option value="credito_cliente">CREDITO </option>
                    <option value="efectivo">EFECTIVO </option>
                    <option value="transferencia">TRANSFERENCIA </option>
                    </select>
                </div>
              )}

              <div>
                <label className="text-[10px] font-mono text-muted-foreground uppercase font-bold">Motivo Técnico</label>
                <textarea 
                  className="w-full bg-muted border border-border p-2 text-xs font-mono uppercase outline-none focus:border-blue-500"
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="EJ: PRODUCTO DEFECTUOSO..."
                />
              </div>
            </div>

            <div className="bg-slate-900 p-4 border-l-4 border-blue-500">
              <p className="text-[9px] font-mono text-slate-400 uppercase">Valor Total del Retorno</p>
              <p className="text-2xl font-mono font-bold text-white">${montoTotalDevolucion.toLocaleString()}</p>
            </div>

            <div className="flex gap-2 pt-4">
              <button 
                onClick={() => {
                    setSelectedItem(null);
                    setIsBulk(false);
                    setSelectedItems([]);
                }} 
                className="flex-1 border border-border py-3 font-mono text-[10px] uppercase hover:bg-muted"
              >
                Cancelar
              </button>
              <button onClick={confirmarDevolucion} disabled={loading} className="flex-1 bg-blue-600 text-white py-3 font-mono font-bold text-[10px] uppercase flex items-center justify-center gap-2">
                {loading ? <Loader2 className="animate-spin" size={14}/> : <Save size={14}/>} Confirmar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}