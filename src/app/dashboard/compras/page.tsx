"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { 
  Plus, Search, Truck, Upload, FileText, 
  ChevronLeft, ChevronRight,PlusCircle, CheckCircle, Loader2, X, Trash2, Save 
} from "lucide-react";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import { cn } from "@/lib/utils";

const ITEMS_PER_PAGE = 10;

export default function ComprasPage() {
  const supabase = createClient();
  const [metodoPago, setMetodoPago] = useState<"efectivo" | "transferencia" | "credito">("efectivo");
  const [montoAPagar, setMontoAPagar] = useState(0); // Lo que suelto de dinero hoy
  const [activeSession, setActiveSession] = useState<any>(null);
  const [metodoPagoAbono, setMetodoPagoAbono] = useState<"efectivo" | "transferencia">("efectivo"); 
  const [selectedCompraParaAbono, setSelectedCompraParaAbono] = useState<any>(null);
  const [montoAbonoManual, setMontoAbonoManual] = useState(0);
  const [metodoAbonoManual, setMetodoAbonoManual] = useState<"efectivo" | "transferencia">("efectivo");

  
  // Estados de Historial
  const [compras, setCompras] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);

  // Estados de Nueva Compra
  const [showModal, setShowModal] = useState(false);
  const [proveedores, setProveedores] = useState<any[]>([]);
  const [selectedProveedor, setSelectedProveedor] = useState("");
  const [numFactura, setNumFactura] = useState("");
  const [itemsCompra, setItemsCompra] = useState<any[]>([]);
  const [busquedaProd, setBusquedaProd] = useState("");
  const [resultadosProd, setResultadosProd] = useState<any[]>([]);

  // --- CARGAR HISTORIAL ---
  const fetchCompras = useCallback(async () => {
    setLoading(true);
    const from = (currentPage - 1) * ITEMS_PER_PAGE;
    const to = from + ITEMS_PER_PAGE - 1;

    const { data, count } = await supabase
      .from("compras")
      .select("*, proveedores(nombre)", { count: "exact" })
      .range(from, to)
      .order("creado_at", { ascending: false });

    setCompras(data || []);
    setTotalCount(count || 0);
    setLoading(false);
  }, [currentPage, supabase]);

  useEffect(() => { fetchCompras(); }, [fetchCompras]);

  // --- BUSCAR PROVEEDORES Y PRODUCTOS PARA EL MODAL ---
  const loadModalData = async () => {
    const { data: provs } = await supabase.from("proveedores").select("id, nombre").order("nombre");
    setProveedores(provs || []);
  };

  const buscarProducto = async (val: string) => {
    setBusquedaProd(val);
    if (val.length < 2) return setResultadosProd([]);
    const { data } = await supabase.from("productos").select("*").or(`nombre.ilike.%${val}%,sku.ilike.%${val}%`).limit(5);
    setResultadosProd(data || []);
  };

  // --- LÓGICA DE ITEMS ---
  const addItem = (prod: any) => {
    const exists = itemsCompra.find(i => i.producto_id === prod.id);
    if (exists) return toast.error("EL PRODUCTO YA ESTÁ EN LA LISTA");
    setItemsCompra([...itemsCompra, { 
      producto_id: prod.id, 
      sku: prod.sku, 
      nombre: prod.nombre, 
      cantidad: 1, 
      costo: prod.precio_costo 
    }]);
    setBusquedaProd("");
    setResultadosProd([]);
  };

  // --- CARGA MASIVA EXCEL (DENTRO DE LA COMPRA) ---
  const handleExcelCompra = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      const data = XLSX.utils.sheet_to_json(XLSX.read(evt.target?.result, { type: "binary" }).Sheets[XLSX.read(evt.target?.result, { type: "binary" }).SheetNames[0]]) as any[];
      
      toast.promise(async () => {
        for (const row of data) {
          const { data: p } = await supabase.from("productos").select("*").eq("sku", row.sku).single();
          if (p) {
            setItemsCompra(prev => [...prev, { 
              producto_id: p.id, sku: p.sku, nombre: p.nombre, 
              cantidad: row.cantidad, costo: row.costo 
            }]);
          }
        }
      }, { loading: 'Procesando Excel...', success: 'Items cargados', error: 'Error al procesar' });
    };
    reader.readAsBinaryString(file);
  };

  const abrirModalNuevaCompra = async () => {
    const { data, error } = await supabase
    .from("sesiones_caja")
    .select("*").eq("estado", "abierta").maybeSingle();
    console.log("Sesión detectada:", data);

    if ( error || !data){
        return toast.error("DEBE ABRIR CAJA PARA REGISTRAR COMPRAS");
    }    
    setActiveSession(data);
    loadModalData();
    setShowModal(true);
   };

  // --- GUARDAR COMPRA ---
  const guardarCompra = async () => {
    if (!selectedProveedor || itemsCompra.length === 0) return toast.error("DATOS INCOMPLETOS");
    if (!activeSession?.id) {
      return toast.error("ERROR: No se detectó una sesión de caja activa. Recargue la página.");
    }
    
    const totalFactura = itemsCompra.reduce((acc, i) => acc + (i.cantidad * i.costo), 0)
    const saldoDebiendo = totalFactura - montoAPagar;
    setLoading(true);

    try {
      // Determina metodo_pago real: Si crédito pero con abono >0, usa metodo del abono (para RPC conteo egreso)
      let metodoFinal = metodoPago;
      if (metodoPago === 'credito' && montoAPagar > 0) {
        metodoFinal = metodoPagoAbono; // Efectivo/trans del abono
      }
      
      // 1. Crear Cabecera
      const { data: compra, error: cErr } = await supabase.from("compras").insert({
        proveedor_id: selectedProveedor,
        numero_factura_proveedor: numFactura,
        total_compra: totalFactura,
        monto_pagado: montoAPagar,
        saldo_pendiente: saldoDebiendo,
        metodo_pago: metodoFinal, // Usar el corregido
        sesion_caja_id: activeSession.id
      }).select().single();

      if (cErr) throw cErr;

      // 2. Insertar Items (sin cambios)
      await supabase.from("compra_items").insert(
        itemsCompra.map(i => ({
          compra_id: compra.id,
          producto_id: i.producto_id,
          cantidad: i.cantidad,
          precio_costo_unitario: i.costo,
          subtotal: i.cantidad * i.costo
        }))
      );

      toast.success("COMPRA REGISTRADA Y STOCK ACTUALIZADO");
      setShowModal(false);
      setItemsCompra([]);
      setMontoAPagar(0);
      fetchCompras();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };
  
const handleRegistrarAbono = async () => {
  if (!activeSession) return toast.error("DEBE ABRIR CAJA PARA REGISTRAR SALIDAS");
  if (montoAbonoManual <= 0 || montoAbonoManual > selectedCompraParaAbono.saldo_pendiente) {
    return toast.error("MONTO INVÁLIDO");
  }

  setLoading(true);
  try {
    // 1. Actualizar la Compra (Restar saldo) – sin cambios
    const nuevoSaldo = selectedCompraParaAbono.saldo_pendiente - montoAbonoManual;
    const { error: cErr } = await supabase
      .from("compras")
      .update({ 
        saldo_pendiente: nuevoSaldo,
        monto_pagado: selectedCompraParaAbono.monto_pagado + montoAbonoManual 
      })
      .eq("id", selectedCompraParaAbono.id);

    if (cErr) throw cErr;

    // 2. NUEVO: Registrar como egreso en gastos_devoluciones
    const { error: egresoErr } = await supabase
      .from("gastos_devoluciones")
      .insert({
        sesion_caja_id: activeSession.id,
        monto: montoAbonoManual,
        motivo: `Abono a deuda pasada - Compra ID: ${selectedCompraParaAbono.id} - Factura: ${selectedCompraParaAbono.numero_factura_proveedor || 'N/A'} - Proveedor: ${selectedCompraParaAbono.proveedores?.nombre}`,
        tipo: 'compra_mercancia',  // O 'gasto' si prefieres no distinguir, pero 'compra_mercancia' es más preciso
        metodo_pago: metodoAbonoManual
      });

    if (egresoErr) throw egresoErr;

    toast.success("ABONO REGISTRADO Y DINERO DESCONTADO DE CAJA");
    setSelectedCompraParaAbono(null);
    setMontoAbonoManual(0);
    fetchCompras(); // Refrescar tabla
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
          <h1 className="text-2xl font-mono font-bold text-foreground tracking-tighter uppercase">Registro_de_Compras</h1>
          <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest text-blue-500 font-bold">Entrada de Mercancía y Abastecimiento</p>
        </div>
        <button onClick={abrirModalNuevaCompra} className="bg-blue-600 text-white px-6 py-2 font-mono font-bold text-xs flex items-center gap-2 hover:bg-blue-500 transition-colors">
          <Plus size={14} /> NUEVA_ENTRADA
        </button>
      </div>

      {/* TABLA HISTORIAL */}
      <div className="border border-border bg-background overflow-hidden">
        <table className="table-industrial">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Proveedor</th>
              <th>Factura Prov</th>
              <th>Inversión Total</th>
              <th>Saldo Pendiente</th>
              <th className="text-right">Acción</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="text-center py-10"><Loader2 className="animate-spin mx-auto text-blue-600" /></td></tr>
            ) : compras.map((c) => (
              <tr key={c.id} className="hover:bg-muted/50 transition-colors">
                <td className="text-[10px] font-mono">{new Date(c.creado_at).toLocaleString()}</td>
                <td className="uppercase font-bold text-[11px]">{c.proveedores?.nombre}</td>
                <td className="font-mono text-xs">{c.numero_factura_proveedor || 'N/A'}</td>
                <td className="font-mono font-bold text-blue-500">${c.total_compra.toLocaleString()}</td>
                <td className={cn("font-mono font-bold", c.saldo_pendiente > 0 ? "text-red-500" : "text-green-500")}>${c.saldo_pendiente.toLocaleString()}</td>
                <td className="text-right">
                    {c.saldo_pendiente > 0 ? (
                        <button 
                        onClick={() => {
                            // Antes de abrir, verificamos que la caja esté abierta
                          supabase.from("sesiones_caja").select("*").eq("estado", "abierta").maybeSingle().then(({data}) => {
                          if(!data) return toast.error("ABRA CAJA PARA PODER ABONAR");
                          setActiveSession(data);
                          setSelectedCompraParaAbono(c);
                          setMontoAbonoManual(c.saldo_pendiente); // Sugerir el total de la deuda
                          });
                        }}
                        className="bg-green-200 text-slate-950 px-3 py-1 text-[10px] font-mono font-bold uppercase hover:bg-yellow-500 transition-colors flex items-center gap-1 ml-auto"
                        >
                        <PlusCircle size={12} /> Registrar_Abono
                        </button>
                    ) : (
                        <div className="text-green-500 flex items-center justify-end gap-1 font-mono text-[9px] font-bold">
                        <CheckCircle size={12} /> PAGADA
                        </div>
                    )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* MODAL NUEVA COMPRA */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-background border border-border w-full max-w-4xl p-8 shadow-2xl space-y-6 animate-in zoom-in-95 duration-200 overflow-y-auto max-h-[90vh]">
            <div className="flex justify-between items-center border-b border-border pb-4">
              <h2 className="text-sm font-mono font-bold uppercase tracking-widest flex items-center gap-2">
                <Truck size={18} className="text-blue-500" /> Registrar_Entrada_de_Lote
              </h2>
              <button onClick={() => setShowModal(false)}><X size={24}/></button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="text-[9px] font-mono text-muted-foreground uppercase">Proveedor</label>
                <select className="w-full font-mono text-xs p-2 bg-muted/20 border border-border" value={selectedProveedor} onChange={(e) => setSelectedProveedor(e.target.value)}>
                  <option value="">-- SELECCIONE --</option>
                  {proveedores.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-mono text-muted-foreground uppercase"># Factura Proveedor</label>
                <input className="w-full font-mono text-xs p-2" placeholder="EJE: FAC-123" value={numFactura} onChange={(e) => setNumFactura(e.target.value)} />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-mono text-muted-foreground uppercase">Carga Rápida</label>
                <label className="w-full flex items-center justify-center gap-2 bg-muted border border-border p-2 text-[10px] font-mono cursor-pointer hover:bg-border transition-colors">
                  <Upload size={14}/> SUBIR EXCEL (.XLSX)
                  <input type="file" className="hidden" accept=".xlsx" onChange={handleExcelCompra} />
                </label>
              </div>
            </div>
          
            {/* BUSCADOR DE PRODUCTOS PARA AGREGAR MANUAL */}
            <div className="relative">
              <div className="flex items-center gap-2 bg-muted/20 border border-border px-3 focus-within:border-blue-500">
                <Search size={16} className="text-slate-500" />
                <input type="text" placeholder="BUSCAR PRODUCTO PARA AGREGAR A LA LISTA..." className="w-full bg-transparent py-3 text-xs font-mono outline-none" value={busquedaProd} onChange={(e) => buscarProducto(e.target.value)} />
              </div>
              {resultadosProd.length > 0 && (
                <div className="absolute top-full left-0 w-full bg-background border border-border z-[70] shadow-2xl">
                  {resultadosProd.map(p => (
                    <button key={p.id} onClick={() => addItem(p)} className="w-full p-3 text-left border-b border-border hover:bg-blue-600 hover:text-white flex justify-between font-mono text-xs">
                      <span>{p.nombre}</span>
                      <span className="font-bold">SKU: {p.sku}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* TABLA DE ITEMS DE COMPRA */}
            <div className="border border-border">
              <table className="table-industrial">
                <thead>
                  <tr className="bg-muted">
                    <th>Producto</th>
                    <th>Cantidad_Entrante</th>
                    <th>Costo_Unitario</th>
                    <th>Subtotal</th>
                    <th className="text-right">#</th>
                  </tr>
                </thead>
                <tbody>
                  {itemsCompra.map((item, idx) => (
                    <tr key={idx}>
                      <td className="text-[10px] uppercase font-bold">{item.nombre}</td>
                      <td className="w-32"><input type="number" className="w-full bg-background border border-border p-1 text-xs font-mono" value={item.cantidad} onChange={(e) => {
                        const val = parseInt(e.target.value) || 1;
                        setItemsCompra(itemsCompra.map((it, i) => i === idx ? {...it, cantidad: val} : it));
                      }} /></td>
                      <td className="w-32"><input type="number" className="w-full bg-background border border-border p-1 text-xs font-mono" value={item.costo} onChange={(e) => {
                        const val = parseFloat(e.target.value) || 0;
                        setItemsCompra(itemsCompra.map((it, i) => i === idx ? {...it, costo: val} : it));
                      }} /></td>
                      <td className="font-mono text-xs">${(item.cantidad * item.costo).toLocaleString()}</td>
                      <td className="text-right"><button onClick={() => setItemsCompra(itemsCompra.filter((_, i) => i !== idx))} className="text-red-500 hover:bg-red-500/10 p-1"><Trash2 size={14}/></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* SECCIÓN DE FINANZAS DE COMPRA */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 bg-blue-500/5 p-6 border border-blue-500/20">
                <div className="space-y-1">
                    <label className="text-[10px] font-mono text-muted-foreground uppercase">Forma de Pago</label>
                    <select 
                        className="w-full bg-background border border-border p-2 text-xs font-mono"
                        value={metodoPago}
                        onChange={(e: any) => {setMetodoPago(e.target.value);
                            if(e.target.value !== 'credito') setMontoAPagar(itemsCompra.reduce((acc, i) => acc + (i.cantidad * i.costo), 0));
                        }}
                    >
                        <option value="efectivo">CONTADO POR EFECTIVO</option>
                        <option value="transferencia">CONTADO POR TRANSFERENCIA</option>
                        <option value="credito">CRÉDITO / ABONO</option>
                    </select>
                </div>
                {/* Si es crédito, preguntar cómo paga el abono de hoy */}
                {metodoPago === 'credito' && (
                    <div className="space-y-1">
                        <label className="text-[10px] font-mono text-muted-foreground uppercase">Abonar con:</label>
                        <select 
                            className="w-full bg-background border border-border p-2 text-xs font-mono"
                            value={metodoPagoAbono}
                            onChange={(e: any) => setMetodoPagoAbono(e.target.value)}
                        >
                            <option value="efectivo">EFECTIVO FÍSICO</option>
                            <option value="transferencia">TRANSFERENCIA BANCARIA</option>
                        </select>
                    </div>
                )}


                <div className="space-y-1">
                    <label className="text-[10px] font-mono text-muted-foreground uppercase">Monto Pagado Hoy</label>
                    <input 
                        type="number" 
                        className="w-full bg-background border border-border p-2 text-sm font-mono text-green-600 font-bold"
                        value={montoAPagar}
                        onChange={(e) => setMontoAPagar(parseFloat(e.target.value) || 0)}
                        disabled={metodoPago !== 'credito'}
                    />
                </div>

                <div className="space-y-1 text-right border-1 border-border pl-4">
                    <label className="text-[10px] font-mono text-muted-foreground uppercase">Saldo en Deuda</label>
                    <p className={cn("text-xl font-mono font-bold", (itemsCompra.reduce((acc, i) => acc + (i.cantidad * i.costo), 0) - montoAPagar) > 0 ? "text-red-500" : "text-slate-500")}>
                    ${(itemsCompra.reduce((acc, i) => acc + (i.cantidad * i.costo), 0) - montoAPagar).toLocaleString()}
                    
                    </p>
                </div>
            </div>

            <div className="flex justify-between items-end border-t border-border pt-6">
              <div>
                <p className="text-[10px] font-mono text-muted-foreground uppercase">Inversión Total de Factura</p>
                <p className="text-2xl font-mono font-bold text-blue-500">${itemsCompra.reduce((acc, i) => acc + (i.cantidad * i.costo), 0).toLocaleString()}</p>
              </div>
              <button onClick={guardarCompra} disabled={loading || itemsCompra.length === 0} className="bg-green-600 text-slate-950 px-10 py-4 font-mono font-bold text-xs uppercase flex items-center gap-2 hover:bg-green-500 disabled:opacity-30">
                {loading ? <Loader2 className="animate-spin" size={16}/> : <Save size={16} />}
                Confirmar_Ingreso_de_Mercancía
              </button>
            </div>
          </div>
        </div>
      )}
      {selectedCompraParaAbono && (
              <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
                <div className="bg-background border border-border w-full max-w-sm p-8 shadow-2xl space-y-6 animate-in zoom-in-95 duration-200">
                    <div className="flex justify-between items-center border-b border-border pb-4">
                      <div>
                        <h2 className="text-sm font-mono font-bold uppercase text-yellow-500">Registrar_Pago_Deuda</h2>
                        <p className="text-[10px] font-mono text-muted-foreground uppercase">Factura: {selectedCompraParaAbono.numero_factura_proveedor || 'S/N'}</p>
                      </div>
                        <button onClick={() => setSelectedCompraParaAbono(null)}><X size={20}/></button>
                    </div>

                    <div className="space-y-4">
                      <div className="bg-muted/50 p-4 border border-border">
                        <span className="text-[10px] font-mono text-muted-foreground uppercase block">Deuda Actual:</span>
                        <span className="text-xl font-mono font-bold text-red-500">${selectedCompraParaAbono.saldo_pendiente.toLocaleString()}</span>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-mono text-muted-foreground uppercase font-bold">Monto a Abonar</label>
                      <input 
                        type="number" 
                        className="w-full bg-background border border-border p-3 text-xl font-mono text-green-600 font-bold focus:border-green-600 outline-none"
                        value={montoAbonoManual}
                        onChange={(e) => setMontoAbonoManual(parseFloat(e.target.value) || 0)}
                        autoFocus
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-mono text-muted-foreground uppercase font-bold">Medio de Pago (Caja)</label>
                        <select 
                          className="w-full bg-background border border-border p-3 font-mono text-xs"
                          value={metodoAbonoManual}
                          onChange={(e: any) => setMetodoAbonoManual(e.target.value)}
                        >
                          <option value="efectivo">EFECTIVO FÍSICO</option>
                          <option value="transferencia">TRANSFERENCIA BANCARIA</option>
                        </select>
                    </div>
                  </div>

                  <div className="pt-4 flex gap-2">
                    <button 
                      onClick={() => setSelectedCompraParaAbono(null)}
                      className="flex-1 border border-border py-4 text-[10px] font-mono font-bold uppercase hover:bg-muted"
                    >
                      Cancelar
                    </button>
                    <button 
                      onClick={handleRegistrarAbono}
                      disabled={loading || montoAbonoManual <= 0}
                      className="flex-1 bg-green-600 text-slate-950 py-4 text-[10px] font-mono font-bold uppercase hover:bg-green-500 flex items-center justify-center gap-2"
                    >
                      {loading ? <Loader2 className="animate-spin" size={14}/> : <Save size={14}/>}
                      Confirmar_Abono
                    </button>
                  </div>
                </div>
              </div>
            )}  
          </div>
        );
      }