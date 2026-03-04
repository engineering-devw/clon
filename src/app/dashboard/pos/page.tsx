"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { 
  Search, ShoppingCart, UserPlus, Trash2, 
  CreditCard, Banknote, Percent, Plus, Minus, Loader2, Printer, X, 
  HandCoins, CheckCircle2, RotateCcw, Save
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useReactToPrint } from "react-to-print";
import { TicketPOS } from "@/components/pos/TicketPOS";

const BILLETES = [1000, 2000, 5000, 10000, 20000, 50000, 100000];

interface Product {
  id: string; sku: string; nombre: string; precio_costo: number; precio_venta: number; precio_mayorista: number; stock: number; tipo: string;
}
interface CartItem extends Product { cantidad: number; descuento_valor: number; }
interface Cliente { id: string; numero_documento: string; nombre: string; distribuidor: boolean; }

export default function POSPage() {
  const supabase = createClient();
  const ticketRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [lastSaleData, setLastSaleData] = useState<any>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCliente, setSelectedCliente] = useState<Cliente | null>(null);
  const [activeSession, setActiveSession] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showClienteModal, setShowClienteModal] = useState(false);
  const [descuentoGlobal, setDescuentoGlobal] = useState(0);

  const [activeIndex, setActiveIndex] = useState(-1);

  const [tipoOperacion, setTipoOperacion] = useState<"PAGO_TOTAL" | "ABONO">("PAGO_TOTAL");
  const [metodoPago, setMetodoPago] = useState<"EFECTIVO" | "TRANSFERENCIA" | "MIXTO">("EFECTIVO");
  const [montoEfectivo, setMontoEfectivo] = useState(0);
  const [montoTransferencia, setMontoTransferencia] = useState(0);
  const [bancoDestino, setBancoDestino] = useState("");

  const [clienteSearchQuery, setClienteSearchQuery] = useState("");
  const [clienteResults, setClienteResults] = useState<Cliente[]>([]);
  const [observaciones, setObservaciones] = useState("");

  const fetchDefaultCliente = useCallback(async () => {
    const { data: cli } = await supabase
     .from("clientes")
     .select("*")
     .eq("numero_documento", "222222222222")
     .single();
    if (cli) setSelectedCliente(cli as Cliente);
  }, [supabase]);

  useEffect(() => {
    const init = async () => {
      const { data: sess } = await supabase.from("sesiones_caja").select("*").eq("estado", "abierta").single();
      if (sess) setActiveSession(sess);
      fetchDefaultCliente();
    };
    init();
  }, [supabase, fetchDefaultCliente]);

  const searchProducts = async (term: string) => {
    if (term.length < 2) { setProducts([]); return; }
    const { data } = await supabase.from("productos").select("*").or(`nombre.ilike.%${term}%,sku.ilike.%${term}%`).limit(8);
    if (data) { setProducts(data); setActiveIndex(0); }
  };

  const addToCart = (product: Product) => {
    const precioAAplicar = selectedCliente?.distribuidor ? product.precio_mayorista : product.precio_venta;
    setCart(prev => {
        const itemEnCarrito = prev.find(item => item.id === product.id);
        const cantidadActual = itemEnCarrito ? itemEnCarrito.cantidad : 0;
        if (cantidadActual + 1 > product.stock) {
        toast.error(`STOCK AGOTADO: Solo quedan ${product.stock} unidades de este producto.`);
        return prev;
        }
        if (itemEnCarrito) {
        return prev.map(item => item.id === product.id ? { ...item, cantidad: item.cantidad + 1 } : item);
        }
        return [...prev, { ...product, precio_venta:precioAAplicar, cantidad: 1, descuento_valor: 0 }];
    });
    setSearchQuery("");
    setProducts([]);
    setActiveIndex(-1);
    searchInputRef.current?.focus();
  };

  const searchClientes = async (term: string) => {
    if (term.length < 3) { setClienteResults([]); return; }
    const { data } = await supabase.from("clientes").select("id, numero_documento, nombre, distribuidor").or(`nombre.ilike.%${term}%,numero_documento.ilike.%${term}%`).limit(5);
    if (data) setClienteResults(data);
   };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (products.length === 0) return;
    if (e.key === "ArrowDown") {
      setActiveIndex(prev => (prev < products.length - 1 ? prev + 1 : prev));
    } else if (e.key === "ArrowUp") {
      setActiveIndex(prev => (prev > 0 ? prev - 1 : prev));
    } else if (e.key === "Enter" && activeIndex !== -1) {
      addToCart(products[activeIndex]);
    }
  };

  const calculateTotal = () => {
    const sub = cart.reduce((acc, item) => {
      const totalItem = (item.precio_venta * item.cantidad) - (item.descuento_valor || 0 );
      return acc + totalItem;
    }, 0);
    const total = sub - (descuentoGlobal || 0);
    return Math.max(0, total);
  };

  const totalFinal = calculateTotal();
  const handlePrint = useReactToPrint({ contentRef: ticketRef, documentTitle: `Ticket_${new Date().getTime()}` });

const handleProcessSale = async () => {
  if (!activeSession) return toast.error("ABRA CAJA PRIMERO");
  
  const efectivoReal = Number(montoEfectivo) || 0;
  const transferenciaReal = Number(montoTransferencia) || 0;
  const dineroTotalRecibido = efectivoReal + transferenciaReal;
  
  if (tipoOperacion === "PAGO_TOTAL" && dineroTotalRecibido < totalFinal) {
    return toast.error("EL DINERO RECIBIDO ES MENOR AL TOTAL");
  }
  
  if ((metodoPago === "TRANSFERENCIA" || metodoPago === "MIXTO") && !bancoDestino) {
    return toast.error("SELECCIONE BANCO");
  }

  setLoading(true);
  try {
    let transferenciaAplicada = transferenciaReal;
    let efectivoAplicado = efectivoReal;
    
    if(dineroTotalRecibido > totalFinal){
      transferenciaAplicada = Math.min(transferenciaReal, totalFinal);
      efectivoAplicado = totalFinal - transferenciaAplicada;
    }
    const dineroRealmentePagado = efectivoAplicado + transferenciaAplicada;
    const saldoPendiente = Math.max(0, totalFinal - dineroRealmentePagado);
    // 1. Insertar la Venta (Cabecera)
    const { data: venta, error: vErr } = await supabase.from("ventas").insert({
      cliente_id: selectedCliente?.id,
      sesion_caja_id: activeSession.id,
      total_venta: totalFinal,
      monto_pagado: dineroRealmentePagado,
      saldo_pendiente: saldoPendiente,
      estado: saldoPendiente > 0 ? "abono_parcial" : "pagada",
      descuento_global: descuentoGlobal,
      observaciones: observaciones 
    }).select().single();

    if (vErr) throw vErr;

    // 2. Insertar los Items de la Venta
    const { error: itemsErr } = await supabase.from("venta_items").insert(
      cart.map(i => {
        const subtotalItem = (i.precio_venta * i.cantidad) - (i.descuento_valor || 0);
        return{
        venta_id: venta.id,
        producto_id: i.id,
        nombre_snapshot: i.nombre,
        cantidad: i.cantidad,
        precio_unitario: subtotalItem / i.cantidad,
        precio_costo_snapshot: i.precio_costo, // Usamos el precio de costo real para el margen
        descuento_porc: i.descuento_valor,
        subtotal: subtotalItem,
        precio_venta_original: i.precio_venta
      };
    }));

    if (itemsErr) throw itemsErr;

    // 3. Preparar e Insertar los Pagos (IMPORTANTE: tipo_pago siempre "venta")
    const pagosToInsert = [];

    if (efectivoReal > 0) {
      pagosToInsert.push({
        venta_id: venta.id,
        sesion_caja_id: activeSession.id,
        monto: efectivoAplicado,
        metodo_pago: "efectivo",
        tipo_pago: "venta" // Se queda como venta por ser el pago inicial
      });
    }

    if (transferenciaReal > 0) {
      pagosToInsert.push({
        venta_id: venta.id,
        sesion_caja_id: activeSession.id,
        monto: transferenciaAplicada,
        metodo_pago: "transferencia",
        banco_destino: bancoDestino,
        tipo_pago: "venta" // Se queda como venta por ser el pago inicial
      });
    }

    if (pagosToInsert.length > 0) {
      const { error: pErr } = await supabase.from("pagos").insert(pagosToInsert);
      if (pErr) throw pErr;
    }

    // 4. Preparar datos para el ticket físico de venta
    const infoTicket = {
      venta: { ...venta, descuento_global: descuentoGlobal, observaciones: observaciones },
      items: cart.map(i => ({ 
        ...i,
        descuento_valor: i.descuento_valor,
        precio_unitario: (i.precio_venta * i.cantidad - (i.descuento_valor | 0)) / i.cantidad  
      })),
      pagos: { 
        efectivo: efectivoReal, 
        transferencia: transferenciaReal, 
        banco: bancoDestino 
      },
      cliente: selectedCliente,
      cambio: Math.max(0, (efectivoReal + transferenciaReal) - totalFinal)
    };

    setLastSaleData(infoTicket);

    // 5. Finalizar UI
    setTimeout(() => {
      handlePrint();
      toast.success("VENTA FINALIZADA EXITOSAMENTE");
      setCart([]);
      setDescuentoGlobal(0);
      setObservaciones("");
      setShowPaymentModal(false);
      setMontoEfectivo(0);
      setMontoTransferencia(0);
      setBancoDestino("");
      fetchDefaultCliente();
      searchInputRef.current?.focus();
    }, 300);

  } catch (err: any) {
    console.error("Error en venta:", err);
    toast.error(err.message || "Error al procesar la venta");
  } finally {
    setLoading(false);
  }
};

  const handleCreateCliente = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const clienteData = Object.fromEntries(formData.entries());

    const { data, error } = await supabase.from("clientes").insert({
        numero_documento: clienteData.doc,
        nombre: (clienteData.nombre as string).toUpperCase(),
        telefono: clienteData.telefono,
        email: clienteData.email,
        direccion: clienteData.direccion,
        ciudad: clienteData.ciudad,
        regimen: clienteData.regimen,
        tipo_impuesto: clienteData.tipo_impuesto,
        distribuidor: clienteData.distribuidor === "on"
    }).select().single();
    
    if (error) { toast.error("Error al crear cliente: " + error.message); }
    else { setSelectedCliente(data); setShowClienteModal(false); toast.success("CLIENTE VINCULADO"); }
  };

  return (
    <>
      <div className="flex flex-col lg:flex-row gap-6 h-[calc(100vh-140px)]">
        <div className="flex-1 flex flex-col gap-4 overflow-hidden">
          <div className="bg-muted border border-border p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
              <input ref={searchInputRef} type="text" placeholder="BUSCAR PRODUCTO O SKU..." className="w-full pl-10 bg-background h-12 text-sm font-mono border-2 border-border focus:border-green-600 outline-none transition-all" value={searchQuery} onKeyDown={handleKeyDown} onChange={(e) => {setSearchQuery(e.target.value); searchProducts(e.target.value);}} />
              {products.length > 0 && (
                <div className="absolute top-full left-0 w-full bg-background border border-border z-50 shadow-2xl">
                  {products.map((p, index) => (
                    <button key={p.id} onClick={() => addToCart(p)} className={cn("w-full p-4 text-left border-b border-border flex justify-between items-center transition-colors", activeIndex === index ? "bg-green-600 text-white" : "hover:bg-muted bg-background text-foreground")}>
                      <div>
                        <p className={cn("text-xs font-mono font-bold uppercase", activeIndex === index ? "text-white" : "text-foreground")}>{p.nombre}</p>
                        <p className={cn("text-[10px] uppercase", activeIndex === index ? "text-green-100" : "text-muted-foreground")}>SKU: {p.sku} | STOCK: {p.stock}</p>
                      </div>
                      <span className="font-mono font-bold">${(selectedCliente?.distribuidor ? p.precio_mayorista : p.precio_venta).toLocaleString()}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex-1 border border-border bg-background overflow-y-auto">
            <table className="table-industrial">
              <thead><tr><th>Producto</th><th>Cant.</th><th>Desc $</th><th>Subtotal</th><th className="text-right">#</th></tr></thead>
              <tbody>{cart.map(item => (
                <tr key={item.id} className="hover:bg-muted/30">
                  <td className="text-[10px] uppercase font-bold">{item.nombre}</td>
                  <td><div className="flex items-center gap-2"><button onClick={() => addToCart(item)} disabled={item.cantidad >= item.stock} className={cn("p-1 border border-border transition-colors", item.cantidad >= item.stock? "opacity-20 cursor-not-allowed bg-red-500/10": "hover:bg-muted")} ><Plus size={12}/></button><span className="font-mono text-xs w-4 text-center">{item.cantidad}</span><button onClick={() => setCart(prev => prev.map(i => i.id === item.id ? {...i, cantidad: Math.max(1, i.cantidad - 1)} : i))} className="p-1 border border-border hover:bg-muted"><Minus size={12}/></button></div></td>
                  <td><input type="number" className="w-20 bg-muted border-none p-1 text-xs font-mono" value={item.descuento_valor || ""} placeholder="$0" onChange={(e) => { const val = parseFloat(e.target.value); setCart(prev => prev.map(i => i.id === item.id ? {...i, descuento_valor: val || 0} : i))}} /></td>
                  <td className="font-mono text-xs">${((item.precio_venta * item.cantidad) - (item.descuento_valor || 0 )).toLocaleString()}</td>
                  <td className="text-right"><button onClick={() => setCart(prev => prev.filter(i => i.id !== item.id))} className="text-red-500 p-2 hover:bg-red-500/10 transition-colors"><Trash2 size={16}/></button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </div>

        <div className="bg-muted border border-border p-6 space-y-4 w-full lg:w-80">
            <div className="space-y-3">
                <div className="flex justify-between items-center">
                    <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest font-bold">Identidad_Cliente</span>
                    <div className="flex gap-1">
                        <button onClick={fetchDefaultCliente} className="text-slate-500 hover:text-foreground p-1 border border-border transition-colors"><RotateCcw size={14}/></button>
                        <button onClick={() => setShowClienteModal(true)} className="text-green-600 hover:bg-green-600/10 p-1 border border-green-600/20 transition-colors"><UserPlus size={16}/></button>
                    </div>
                </div>
                <div className="bg-background border border-border p-3 border-l-4 border-l-green-600">
                    <p className="text-xs font-mono font-bold uppercase truncate">{selectedCliente?.nombre}</p>
                    <p className="text-[10px] font-mono text-slate-500">{selectedCliente?.numero_documento}</p>
                </div>
                <div className="relative">
                    <div className="flex items-center gap-2 bg-background border border-border px-2 focus-within:border-green-600 transition-colors">
                        <Search size={14} className="text-slate-500" />
                        <input type="text" placeholder="BUSCAR CLIENTE..." className="w-full bg-transparent py-2 text-[10px] font-mono outline-none" value={clienteSearchQuery} onChange={(e) => { setClienteSearchQuery(e.target.value); searchClientes(e.target.value); }} />
                    </div>
                    {clienteResults.length > 0 && (
                        <div className="absolute top-full left-0 w-full bg-background border border-border z-[70] shadow-2xl mt-1">
                            {clienteResults.map(cli => (
                                <button key={cli.id} onClick={() => { setSelectedCliente(cli); setClienteResults([]); setClienteSearchQuery(""); }} className="w-full p-3 text-left border-b border-border hover:bg-green-600 hover:text-white transition-colors group">
                                    <p className="text-[10px] font-mono font-bold uppercase">{cli.nombre}</p>
                                    <p className="text-[9px] font-mono opacity-70">{cli.numero_documento}</p>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
                <div className="space-y-2 pt-4 border-t border-border">
                  <label className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest font-bold">
                    Observaciones
                  </label>
                  <textarea
                    className="w-full bg-background border border-border p-2 text-xs font-mono resize-none"
                    rows={3}
                    placeholder="NOTAS ADICIONALES DE LA VENTA..."
                    value={observaciones}
                    onChange={(e) => setObservaciones(e.target.value)}
                  />
                </div>
            </div>   
          <div className="space-y-3 pt-4 border-t border-border">
            <div className="0flex justify-between text-xs font-mono text-muted-foreground uppercase"><span>Subtotal</span><span>${cart.reduce((acc, i) => acc + (i.precio_venta * i.cantidad), 0).toLocaleString()}</span></div>
            <div className="flex justify-between items-center text-xs font-mono uppercase"><span className="text-muted-foreground">Desc. Global ($) </span><input type="number" className="w-16 bg-background border border-border p-1 text-right font-mono" value={descuentoGlobal || ""} placeholder="$ 0" onChange={(e) => setDescuentoGlobal(parseFloat(e.target.value) || 0)} /></div>
            <div className="pt-4 flex flex-col gap-1 border-t border-border"><span className="text-[10px] font-mono font-bold text-green-600 uppercase">Total_a_Recaudar</span><span className="text-4xl font-mono font-bold text-foreground tracking-tighter">${totalFinal.toLocaleString()}</span></div>
          </div>
          <button disabled={cart.length === 0 || !activeSession} onClick={() => { setMontoEfectivo(totalFinal); setShowPaymentModal(true); }} className="w-full bg-green-600 hover:bg-green-500 text-slate-950 py-5 font-mono font-bold text-sm uppercase flex items-center justify-center gap-3 disabled:opacity-30"><HandCoins size={20} /> Proceder al Pago</button>
        </div>
      </div>

      {showClienteModal && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
            <div className="bg-background border border-border w-full max-w-2xl p-8 shadow-2xl space-y-6 overflow-y-auto max-h-[90vh]">
                <div className="flex justify-between items-center border-b border-border pb-4">
                    <div><h2 className="text-sm font-mono font-bold uppercase tracking-widest text-foreground">Expediente_Nuevo_Cliente</h2></div>
                    <button onClick={() => setShowClienteModal(false)}><X size={24}/></button>
                </div>
                <form onSubmit={handleCreateCliente} className="space-y-6">
                    <div className="space-y-4">
                        <h3 className="text-[10px] font-mono font-bold text-green-600 uppercase border-b border-green-600/20 pb-1">01. Identidad_Base</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1"><label className="text-[9px] font-mono text-muted-foreground uppercase">Documento / NIT</label><input name="doc" required placeholder="NÚMERO" className="w-full font-mono text-xs" autoFocus /></div>
                            <div className="space-y-1"><label className="text-[9px] font-mono text-muted-foreground uppercase">Nombre Completo</label><input name="nombre" required placeholder="NOMBRE" className="w-full font-mono text-xs uppercase" /></div>
                        </div>
                    </div>
                    <div className="space-y-4">
                        <h3 className="text-[10px] font-mono font-bold text-green-600 uppercase border-b border-green-600/20 pb-1">02. Contacto_y_Ubicación</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1"><label className="text-[9px] font-mono text-muted-foreground uppercase">Teléfono</label><input name="telefono" placeholder="300..." className="w-full font-mono text-xs" /></div>
                            <div className="space-y-1"><label className="text-[9px] font-mono text-muted-foreground uppercase">Email</label><input name="email" type="email" placeholder="EMAIL" className="w-full font-mono text-xs" /></div>
                            <div className="space-y-1 md:col-span-2"><label className="text-[9px] font-mono text-muted-foreground uppercase">Dirección</label><input name="direccion" placeholder="CRA..." className="w-full font-mono text-xs uppercase" /></div>
                            <div className="space-y-1"><label className="text-[9px] font-mono text-muted-foreground uppercase">Ciudad</label><input name="ciudad" className="w-full font-mono text-xs uppercase" /></div>
                        </div>
                    </div>
                    <div className="space-y-4">
                        <h3 className="text-[10px] font-mono font-bold text-green-600 uppercase border-b border-green-600/20 pb-1">03. Información_Fiscal</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1"><label className="text-[9px] font-mono text-muted-foreground uppercase">Régimen</label><select name="regimen" className="w-full font-mono text-[10px] bg-background border border-border p-2"><option value="simple">SIMPLE</option><option value="ordinario">ORDINARIO</option></select></div>
                            <div className="space-y-1"><label className="text-[9px] font-mono text-muted-foreground uppercase">Impuesto</label><select name="tipo_impuesto" className="w-full font-mono text-[10px] bg-background border border-border p-2"><option value="no responsable de iva">NO RESPONSABLE</option><option value="responsable de iva">RESPONSABLE</option></select></div>
                        </div>
                        <div className="flex items-center gap-2 pt-2">
                            <input type="checkbox" name="distribuidor" id="distribuidor" className="w-4 h-4 accent-green-600" />
                            <label htmlFor="distribuidor" className="text-[10px] font-mono text-foreground uppercase cursor-pointer text-slate-300">¿Es distribuidor mayorista?</label>
                        </div>
                    </div>
                    <div className="flex gap-3 pt-6 border-t border-border"><button type="button" onClick={() => setShowClienteModal(false)} className="flex-1 border border-border py-4 font-mono font-bold text-[10px] uppercase">Cancelar</button><button type="submit" className="flex-1 bg-green-600 text-slate-950 font-mono font-bold py-4 text-[10px] uppercase flex items-center justify-center gap-2"><Save size={14} /> Registrar_Cliente</button></div>
                </form>
            </div>
        </div>
      )}

      {showPaymentModal && (
        <div className="fixed inset-0 bg-slate-950/95 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-background border border-border w-full max-w-xl p-8 space-y-8 shadow-2xl">
            <div className="flex justify-between items-center border-b border-border pb-4"><h2 className="text-sm font-mono font-bold uppercase tracking-widest">Terminal de Cobro</h2><button onClick={() => setShowPaymentModal(false)}><X size={24}/></button></div>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => { setTipoOperacion("PAGO_TOTAL"); setMetodoPago("EFECTIVO"); setMontoEfectivo(totalFinal); setMontoTransferencia(0); }} className={cn("py-4 border font-mono text-[10px] uppercase", tipoOperacion === "PAGO_TOTAL" ? "border-green-600 bg-green-600/10 text-green-600" : "border-border text-slate-500")}><CheckCircle2 size={18} /> Pago Total</button>
              <button onClick={() => { setTipoOperacion("ABONO"); setMetodoPago("EFECTIVO"); setMontoEfectivo(0); setMontoTransferencia(0); }} className={cn("py-4 border font-mono text-[10px] uppercase", tipoOperacion === "ABONO" ? "border-yellow-600 bg-yellow-600/10 text-yellow-600" : "border-border text-slate-500")}><HandCoins size={18} /> CREDITO</button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {["EFECTIVO", "TRANSFERENCIA", "MIXTO"].map((m: any) => (
                <button key={m} onClick={() => { setMetodoPago(m); setMontoEfectivo(0); setMontoTransferencia(0); }} className={cn("py-2 border font-mono text-[9px] uppercase", metodoPago === m ? "bg-foreground text-background" : "hover:bg-muted")}>{m}</button>
              ))}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 bg-muted/20 p-6 border border-border">
              {(metodoPago === "EFECTIVO" || metodoPago === "MIXTO") && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center"><label className="text-[10px] font-mono text-green-600 font-bold uppercase">Efectivo Recibido</label><button onClick={() => setMontoEfectivo(0)}><RotateCcw size={14}/></button></div>
                  <input type="number" className="w-full text-3xl font-mono bg-background text-green-600 font-bold p-2 outline-none border-b-2 border-green-600" value={montoEfectivo || ""}  onChange={(e) => setMontoEfectivo(parseFloat(e.target.value) || 0)} autoFocus />
                  <div className="grid grid-cols-4 gap-1">{BILLETES.map(b => <button key={b} onClick={() => setMontoEfectivo(prev => prev + b)} className="bg-background border border-border py-2 text-[9px] font-mono hover:bg-green-600 hover:text-white transition-colors uppercase">+{(b/1000).toFixed(0)}k</button>)}</div>
                </div>
              )}
              {(metodoPago === "TRANSFERENCIA" || metodoPago === "MIXTO") && (
                <div className="space-y-4">
                  <label className="text-[10px] font-mono text-green-500 font-bold uppercase tracking-tighter">Transferencia</label>
                  <input type="number" step="1000" min="0" className="w-full text-3xl font-mono bg-background text-green-500 font-bold p-2 outline-none border-b-2 border-green-600" value={montoTransferencia || ""} onChange={(e) => setMontoTransferencia(parseFloat(e.target.value) || 0)} />
                  <select className="w-full font-mono text-[10px] p-3 bg-background border border-border" value={bancoDestino} onChange={(e) => setBancoDestino(e.target.value)}><option value="">-- BANCO --</option><option value="NEQUI">NEQUI</option><option value="BANCOLOMBIA">BANCOLOMBIA</option><option value="DAVIPLATA">DAVIPLATA</option><option value="BANCO DE BOGOTA">BANCO DE BOGOTA</option><option value="BBVA">BBVA</option><option value="BANCO DE OCCIDENTE">BANCO DE OCCIDENTE</option><option value="BANCO AGRARIO">BANCO AGRARIO</option><option value="BANCO POPULAR">BANCO POPULAR</option></select>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4 border-t border-border pt-6">
              <div className="bg-slate-900 p-4 border-l-4 border-green-600"><span className="text-[9px] font-mono text-slate-400 uppercase block tracking-widest">Total_Factura</span><span className="text-2xl font-mono font-bold text-white">${totalFinal.toLocaleString()}</span></div>
              <div className={cn("p-4 border-l-4", (montoEfectivo + montoTransferencia - totalFinal) >= 0 ? "bg-green-900/20 border-green-500" : "bg-red-900/20 border-red-500")}><span className="text-[9px] font-mono text-slate-400 uppercase block tracking-widest">Cambio_o_Diferencia</span><span className="text-2xl font-mono font-bold text-foreground">${Math.abs((montoEfectivo + montoTransferencia) - totalFinal).toLocaleString()}</span></div>
            </div>
            <button onClick={handleProcessSale} disabled={loading} className="w-full bg-green-600 hover:bg-green-500 text-slate-950 py-5 font-mono font-bold uppercase flex items-center justify-center gap-3 transition-all">{loading ? <Loader2 className="animate-spin" size={20} /> : <Printer size={20} />}Confirmar e Imprimir</button>
          </div>
        </div>
      )}

      <div className="hidden">
        {lastSaleData && <TicketPOS ref={ticketRef} venta={lastSaleData.venta} items={lastSaleData.items} pagos={lastSaleData.pagos} cliente={lastSaleData.cliente} cambio={lastSaleData.cambio} />}
      </div>
    </>
  );
}