"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { 
  Plus, Upload, Search, Filter, ChevronLeft, ChevronRight, 
  Loader2, Edit2, Trash2, X
} from "lucide-react";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import { cn } from "@/lib/utils";

interface Producto {
  id: string;
  sku: string;
  nombre: string;
  precio_costo: number;
  precio_venta: number;
  precio_mayorista : number;
  stock: number;
  tipo: "montura" | "accesorio";
}

const ITEMS_PER_PAGE = 10;

export default function InventarioPage() {
  const supabase = createClient();
  
  // Estados de Datos
  const [productos, setProductos] = useState<Producto[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  
  // Filtros
  const [search, setSearch] = useState("");
  const [tipoFiltro, setTipoFiltro] = useState<string>("todos");
  const [currentPage, setCurrentPage] = useState(1);
  
  // Modales
  const [showManualModal, setShowManualModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Producto | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  // --- CARGAR DATOS ---
  const fetchProductos = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase.from("productos").select("*", { count: "exact" });
      if (search) query = query.or(`nombre.ilike.%${search}%,sku.ilike.%${search}%`);
      if (tipoFiltro !== "todos") query = query.eq("tipo", tipoFiltro);

      const from = (currentPage - 1) * ITEMS_PER_PAGE;
      const to = from + ITEMS_PER_PAGE - 1;

      const { data, count, error } = await query
        .range(from, to)
        .order("creado_en", { ascending: false });

      if (error) throw error;
      setProductos(data || []);
      setTotalCount(count || 0);
    } catch (error: any) {
      toast.error("Error: " + error.message);
    } finally {
      setLoading(false);
    }
  }, [currentPage, search, tipoFiltro, supabase]);

  useEffect(() => { fetchProductos(); }, [fetchProductos]);

  // --- LOGICA: UPSERT INCREMENTAL (Carga Masiva y Manual) ---
  const processUpsert = async (item: any) => {
    const { error } = await supabase.rpc('upsert_producto_incremental', {
      p_sku: item.sku.toString(),
      p_nombre: item.nombre,
      p_precio_costo: parseFloat(item.precio_costo),
      p_precio_venta: parseFloat(item.precio_venta),
      p_precio_mayorista: parseFloat(item.precio_mayorista) || 0,
      p_stock: parseInt(item.stock),
      p_tipo: item.tipo
    });
    if (error) throw error;
  };

  const handleBulkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const data = XLSX.utils.sheet_to_json(XLSX.read(evt.target?.result, { type: "binary" }).Sheets[XLSX.read(evt.target?.result, { type: "binary" }).SheetNames[0]]);
        
        // Procesar uno a uno para asegurar el incremento de stock
        for (const item of data as any[]) {
          await processUpsert(item);
        }

        toast.success("Carga masiva completada (Stock incrementado)");
        fetchProductos();
      } catch (err: any) {
        toast.error("Error en proceso: " + err.message);
      } finally { setIsUploading(false); }
    };
    reader.readAsBinaryString(file);
  };

  const handleManualSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData.entries());
    const dataToSend = {
      ...data,
      precio_mayorista : data.precio_mayorista ? parseFloat(data.precio_mayorista as string) : 0,
    }
    try {
      await processUpsert(dataToSend);
      toast.success("Operación exitosa");
      setShowManualModal(false);
      fetchProductos();
    } catch (err: any) { toast.error(err.message); }
  };

  // --- ELIMINAR ---
  const handleDelete = async (id: string) => {
    if (!confirm("¿ESTÁ SEGURO DE ELIMINAR ESTE PRODUCTO?")) return;
    const { error } = await supabase.from("productos").delete().eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Producto eliminado");
      fetchProductos();
    }
  };

  // --- EDITAR (REEMPLAZO DIRECTO) ---
const handleEditSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingProduct) return;
    
    const formData = new FormData(e.currentTarget);
    const updates = Object.fromEntries(formData.entries());
    
    // El valor que el usuario escribe ahora es el "incremento"
    const cantidadASumar = parseInt(updates.stock as string);
    const precioMayorista = updates.precio_mayorista 
    ? parseFloat(updates.precio_mayorista as string) 
    : 0;
    try {
      const { error } = await supabase.rpc('upsert_producto_incremental', {
        p_sku: editingProduct.sku,
        p_nombre: updates.nombre as string,
        p_precio_costo: parseFloat(updates.precio_costo as string),
        p_precio_venta: parseFloat(updates.precio_venta as string),
        p_precio_mayorista: precioMayorista,
        p_stock: cantidadASumar, // Enviamos directamente lo que se quiere sumar (ej: 5)
        p_tipo: updates.tipo as string
      });

      if (error) throw error;

      toast.success("Producto actualizado y stock incrementado");
      setEditingProduct(null);
      fetchProductos();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-mono font-bold text-foreground tracking-tighter">INVENTARIO_SISTEMA</h1>
          <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">Registros Totales: {totalCount}</p>
        </div>
        <div className="flex gap-2">
          <label className="bg-muted border border-border px-4 py-2 text-xs font-mono font-bold hover:bg-border cursor-pointer flex items-center gap-2">
            {isUploading ? <Loader2 className="animate-spin" size={14} /> : <Upload size={14} />}
            Carga Masiva de Productos
            <input type="file" accept=".xlsx, .xls" className="hidden" onChange={handleBulkUpload} disabled={isUploading} />
          </label>
          <button onClick={() => setShowManualModal(true)} className="bg-green-600 px-4 py-2 text-xs font-mono font-bold text-slate-950 hover:bg-green-500 flex items-center gap-2">
            <Plus size={14} /> Agregar manualmente
          </button>
        </div>
      </div>

      {/* Filtros */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-muted/20 p-4 border border-border">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
          <input type="text" placeholder="BUSCAR SKU / NOMBRE..." className="w-full pl-10 bg-background" value={search} onChange={(e) => {setSearch(e.target.value); setCurrentPage(1);}} />
        </div>
        <select className="bg-background" value={tipoFiltro} onChange={(e) => {setTipoFiltro(e.target.value); setCurrentPage(1);}}>
          <option value="todos">TODOS LOS TIPOS</option>
          <option value="montura">MONTURAS</option>
          <option value="accesorio">ACCESORIOS</option>
        </select>
      </div>

      {/* Tabla */}
      <div className="border border-border bg-background overflow-hidden">
        <table className="table-industrial">
          <thead>
            <tr>
              <th>SKU</th>
              <th>Nombre</th>
              <th>Tipo</th>
              <th>Costo</th>
              <th>Venta</th>
              <th>Mayorista</th>
              <th>Stock</th>
              <th className="text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="text-center py-20"><Loader2 className="animate-spin mx-auto text-green-600" /></td></tr>
            ) : productos.map((p) => (
              <tr key={p.id} className="hover:bg-muted/50 transition-colors">
                <td className="font-bold text-green-600">{p.sku}</td>
                <td className="uppercase">{p.nombre}</td>
                <td className="text-[10px] uppercase">{p.tipo}</td>
                <td className="font-mono">${p.precio_costo.toLocaleString()}</td>
                <td className="font-mono font-bold">${p.precio_venta.toLocaleString()}</td>
                <td className="font-mono font-bold text-blue-600">
                  ${(p.precio_mayorista || 0).toLocaleString()}
                </td>
                <td className={cn("font-mono font-bold", p.stock <= 5 ? "text-red-500" : "text-foreground")}>{p.stock}</td>
                <td className="text-right">
                  <div className="flex justify-end gap-1">
                    <button onClick={() => setEditingProduct(p)} className="p-2 hover:bg-blue-500/10 hover:text-blue-500"><Edit2 size={14} /></button>
                    <button onClick={() => handleDelete(p.id)} className="p-2 hover:bg-red-500/10 hover:text-red-500"><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Paginación */}
      <div className="flex justify-between items-center font-mono text-[10px] text-muted-foreground">
        <span>MOSTRANDO {productos.length} DE {totalCount}</span>
        <div className="flex gap-1">
          <button disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)} className="p-2 border border-border hover:bg-muted disabled:opacity-20"><ChevronLeft size={16} /></button>
          <div className="px-4 flex items-center border border-border bg-muted">PÁGINA {currentPage}</div>
          <button disabled={currentPage * ITEMS_PER_PAGE >= totalCount} onClick={() => setCurrentPage(p => p + 1)} className="p-2 border border-border hover:bg-muted disabled:opacity-20"><ChevronRight size={16} /></button>
        </div>
      </div>

      {/* MODAL REGISTRO / EDITAR (Combinado) */}
      {(showManualModal || editingProduct) && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-background border border-border w-full max-w-md p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-6 border-b border-border pb-4">
              <h2 className="text-sm font-mono font-bold uppercase">{editingProduct ? "Editar_Producto" : "Nuevo_Producto"}</h2>
              <button onClick={() => {setShowManualModal(false); setEditingProduct(null);}}><X size={20}/></button>
            </div>
            <form onSubmit={editingProduct ? handleEditSubmit : handleManualSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-mono text-muted-foreground uppercase">SKU / CÓDIGO</label>
                <input name="sku" defaultValue={editingProduct?.sku} disabled={!!editingProduct} placeholder="EJE: MO00001 / AC0001" required className="w-full" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-mono text-muted-foreground uppercase">Nombre del Producto</label>
                <input name="nombre" defaultValue={editingProduct?.nombre} placeholder="nOMBRE" required className="w-full uppercase" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-muted-foreground uppercase">Precio Costo</label>
                  <input name="precio_costo" type="number" step="1000" defaultValue={editingProduct?.precio_costo} required className="w-full" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-muted-foreground uppercase">Precio Venta</label>
                  <input name="precio_venta" type="number" step="1000" defaultValue={editingProduct?.precio_venta} required className="w-full font-bold text-green-600" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-muted-foreground uppercase">Precio Mayorista</label>
                  <input name="precio_mayorista" type="number" step="1000" defaultValue={editingProduct?.precio_mayorista}  className="w-full font-bold text-blue-600" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-muted-foreground uppercase">{editingProduct ? "Sumar al Stock (+)" : "Stock Inicial"}</label>
                  <input name="stock" type="number" defaultValue={0} required className={cn("w-full font-bold", editingProduct ? "text-blue-600" : "" )} />
                  {editingProduct && (
                    <p className="text-[8px] font-mono text-muted-foreground">
                      STOCK ACTUAL: {editingProduct.stock} (Se sumará lo que digites, si lo que quieres es restar utiliza - y la cantidad a restar)
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-muted-foreground uppercase">Categoría</label>
                  <select name="tipo" defaultValue={editingProduct?.tipo || "montura"} className="w-full">
                    <option value="montura">MONTURA</option>
                    <option value="accesorio">ACCESORIO</option>
                  </select>
                </div>
              </div>
              <button type="submit" className="w-full bg-green-600 text-slate-950 py-3 text-xs font-mono font-bold uppercase hover:bg-green-500 transition-colors">
                {editingProduct ? "Actualizar_Datos" : "Registrar_e_Incrementar"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}