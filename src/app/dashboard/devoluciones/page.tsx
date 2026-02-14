"use client";
import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  Search, RotateCcw, Package, AlertTriangle,
  Loader2, X, CheckCircle2, AlertCircle, Banknote, CreditCard, RefreshCcw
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
  const [returnMethod, setReturnMethod] = useState<"efectivo" | "transferencia" | "credito_cliente">("efectivo");
  const [reason, setReason] = useState("");

  const fetchSession = useCallback(async () => {
    const { data } = await supabase.from("sesiones_caja").select("*").eq("estado", "abierta").single();
    setActiveSession(data);
  }, [supabase]);

  useEffect(() => { fetchSession(); }, [fetchSession]);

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

        if (error) throw new Error("Factura no localizada.");
        setVentaEncontrada(data);
        setCompraEncontrada(null);
      } else {
        const { data, error } = await supabase
          .from("compras")
          .select("*, proveedores(nombre), compra_items(*)")
          .eq("numero_factura_proveedor", ticketSearch)
          .single();
        
        if (error) throw new Error("Factura de compra no localizada.");
        setCompraEncontrada(data);
        setVentaEncontrada(null);
      }
    } catch (err: any) {
      toast.error(err.message);
      setVentaEncontrada(null);
    } finally {
      setLoading(false);
    }
  };

  const precioUnitario = tipoDevolucion === "cliente" ? selectedItem?.precio_unitario : selectedItem?.precio_costo_unitario;
  const montoAReembolsar = selectedItem ? precioUnitario * qtyToReturn : 0;

  useEffect(() => {
    if (selectedItem && ventaEncontrada) {
      if (ventaEncontrada.saldo_pendiente > 0) {
        setReturnMethod("credito_cliente");
      } else {
        setReturnMethod("efectivo");
      }
    }
  }, [selectedItem, ventaEncontrada]);

  const confirmarDevolucion = async () => {
    if (!activeSession) return toast.error("CERRADO: No hay sesión de caja abierta.");
    if (!reason) return toast.error("REQUERIDO: Escriba el motivo.");

    setLoading(true);
    try {
      if (tipoDevolucion === "cliente") {
        const { error: devError } = await supabase.from("devoluciones").insert({
          venta_id: ventaEncontrada.id,
          producto_id: selectedItem.producto_id,
          sesion_caja_id: activeSession.id,
          cantidad: qtyToReturn,
          monto_devuelto: montoAReembolsar,
          metodo_pago: returnMethod,
          estado_producto: returnStatus,
          motivo: reason.toUpperCase()
        });
        if (devError) throw devError;

        if (returnMethod === "credito_cliente") {
          const { error: updError } = await supabase
            .from("ventas")
            .update({
              saldo_pendiente: Math.max(0, ventaEncontrada.saldo_pendiente - montoAReembolsar),
            })
            .eq("id", ventaEncontrada.id);
          if (updError) throw updError;
        }

        toast.success("DEVOLUCIÓN PROCESADA");
      } else {
        const { error } = await supabase.from("devoluciones_compras").insert({
          compra_id: compraEncontrada.id,
          producto_id: selectedItem.producto_id,
          sesion_caja_id: activeSession.id,
          cantidad: qtyToReturn,
          monto_devuelto: montoAReembolsar,
          metodo_pago: returnMethod,
          estado_producto: returnStatus,
          motivo: reason.toUpperCase()
        });
        if (error) throw error;
        toast.success("DEVOLUCIÓN A PROVEEDOR REGISTRADA");
      }

      setVentaEncontrada(null);
      setSelectedItem(null);
      setTicketSearch("");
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
          <h1 className="text-2xl font-mono font-bold text-foreground tracking-tighter uppercase">Gestión_de_Devoluciones</h1>
        </div>
      </div>

      <div className="flex gap-2 max-w-md bg-muted/30 p-2 border border-border">
        <input 
          type="text" 
          placeholder="NÚMERO DE FACTURA..."
          className="w-full pl-4 bg-background border border-border py-3 text-xs font-mono outline-none"
          value={ticketSearch}
          onChange={(e) => setTicketSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && buscarFactura()}
        />
        <button onClick={buscarFactura} className="bg-foreground text-background px-6 text-xs font-mono font-bold uppercase">Buscar</button>
      </div>

      {ventaEncontrada && (
        <div className="bg-muted/20 border border-border p-6 space-y-6">
          <div className="flex justify-between border-b border-border pb-4">
            <div>
              <p className="text-[10px] font-mono text-muted-foreground uppercase">Factura #{ventaEncontrada.consecutivo}</p>
              <h2 className="text-lg font-mono font-bold uppercase">{ventaEncontrada.clientes?.nombre}</h2>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-mono text-muted-foreground uppercase text-red-500">Saldo Pendiente</p>
              <p className="text-lg font-mono font-bold text-red-500">${ventaEncontrada.saldo_pendiente.toLocaleString()}</p>
            </div>
          </div>

          <table className="table-industrial">
            <thead>
              <tr><th>Producto</th><th>Cant</th><th>Subtotal</th><th>Acción</th></tr>
            </thead>
            <tbody>
              {ventaEncontrada.venta_items.map((item: any) => (
                <tr key={item.id}>
                  <td className="text-[10px] uppercase font-bold">{item.nombre_snapshot}</td>
                  <td>{item.cantidad}</td>
                  <td>${item.subtotal.toLocaleString()}</td>
                  <td>
                    <button onClick={() => setSelectedItem(item)} className="bg-red-500 text-white px-3 py-1 text-[10px] uppercase font-bold">Devolver</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedItem && (
        <div className="fixed inset-0 bg-slate-950/95 z-[70] flex items-center justify-center p-4">
          <div className="bg-background border border-border w-full max-w-md p-8 space-y-6">
            <h2 className="text-sm font-mono font-bold uppercase text-red-500 border-b border-border pb-2 flex items-center gap-2">
              <AlertCircle size={18} /> Auditoría_de_Retorno
            </h2>

            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-mono text-muted-foreground uppercase font-bold">Cantidad a Devolver (Máx: {selectedItem.cantidad})</label>
                <input 
                  type="number" 
                  className="w-full text-2xl font-mono bg-muted p-2 mt-1"
                  value={qtyToReturn}
                  onChange={(e) => setQtyToReturn(Math.min(selectedItem.cantidad, Math.max(1, parseInt(e.target.value) || 1)))}
                />
              </div>

              <div>
                <label className="text-[10px] font-mono text-muted-foreground uppercase font-bold">Método de Reembolso</label>
                <select 
                  className={cn(
                    "w-full p-3 font-mono text-xs border-2",
                    returnMethod === 'credito_cliente' ? "border-yellow-600 bg-yellow-600/10" : "border-border"
                  )}
                  value={returnMethod}
                  onChange={(e: any) => setReturnMethod(e.target.value)}
                >
                  <option value="credito_cliente">CREDITO (RESTAR DE LA DEUDA)</option>
                  <option value="efectivo">EFECTIVO (RESTAR DE CAJA)</option>
                  <option value="transferencia">TRANSFERENCIA (RESTAR DE BANCOS)</option>
                </select>
                {returnMethod === 'credito_cliente' && (
                  <p className="text-[9px] font-mono text-yellow-600 mt-1 uppercase font-bold italic">
                    * ESTA OPCIÓN REDUCIRÁ EL SALDO PENDIENTE DEL CLIENTE.
                  </p>
                )}
              </div>

              <div>
                <label className="text-[10px] font-mono text-muted-foreground uppercase font-bold">Motivo</label>
                <textarea 
                  className="w-full bg-muted border border-border p-2 text-xs font-mono uppercase"
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="MOTIVO TÉCNICO..."
                />
              </div>
            </div>

            <div className="bg-slate-900 p-4 border-l-4 border-red-500">
              <p className="text-[9px] font-mono text-slate-400 uppercase">Total a Reembolsar / Ajustar</p>
              <p className="text-2xl font-mono font-bold text-white">${montoAReembolsar.toLocaleString()}</p>
            </div>

            <div className="flex gap-2 pt-4">
              <button onClick={() => setSelectedItem(null)} className="flex-1 border border-border py-3 font-mono text-[10px] uppercase">Cancelar</button>
              <button onClick={confirmarDevolucion} className="flex-1 bg-red-600 text-white py-3 font-mono font-bold text-[10px] uppercase">Confirmar Devolución</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}