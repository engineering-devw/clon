"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { 
  Plus, Search, Truck, Edit2, Trash2, X, Save, Loader2, 
  ChevronLeft, ChevronRight, Mail, Phone, Hash 
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const ITEMS_PER_PAGE = 10;

export default function ProveedoresPage() {
  const supabase = createClient();
  
  // Estados de Datos
  const [proveedores, setProveedores] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  
  // Filtros y Paginación
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  // Modales
  const [showModal, setShowModal] = useState(false);
  const [editingProv, setEditingProv] = useState<any>(null);

  // --- CARGAR PROVEEDORES ---
  const fetchProveedores = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("proveedores")
        .select("*", { count: "exact" });

      if (search) {
        query = query.or(`nombre.ilike.%${search}%,nit.ilike.%${search}%`);
      }

      const from = (currentPage - 1) * ITEMS_PER_PAGE;
      const to = from + ITEMS_PER_PAGE - 1;

      const { data, count, error } = await query
        .range(from, to)
        .order("nombre", { ascending: true });

      if (error) throw error;
      setProveedores(data || []);
      setTotalCount(count || 0);
    } catch (error: any) {
      toast.error("Error al cargar proveedores: " + error.message);
    } finally {
      setLoading(false);
    }
  }, [currentPage, search, supabase]);

  useEffect(() => { fetchProveedores(); }, [fetchProveedores]);

  // --- CREAR / EDITAR PROVEEDOR ---
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData.entries());

    const payload = {
      nit: data.nit,
      nombre: (data.nombre as string).toUpperCase(),
      contacto_nombre: (data.contacto_nombre as string).toUpperCase(),
      telefono: data.telefono,
      email: data.email,
      direccion: (data.direccion as string).toUpperCase()
    };

    try {
      if (editingProv) {
        const { error } = await supabase.from("proveedores").update(payload).eq("id", editingProv.id);
        if (error) throw error;
        toast.success("PROVEEDOR ACTUALIZADO");
      } else {
        const { error } = await supabase.from("proveedores").insert([payload]);
        if (error) throw error;
        toast.success("NUEVO PROVEEDOR REGISTRADO");
      }
      setShowModal(false);
      setEditingProv(null);
      fetchProveedores();
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("¿ELIMINAR ESTE PROVEEDOR? (Esta acción puede fallar si tiene compras asociadas)")) return;
    const { error } = await supabase.from("proveedores").delete().eq("id", id);
    if (error) toast.error("No se puede eliminar: tiene registros vinculados.");
    else {
      toast.success("PROVEEDOR ELIMINADO");
      fetchProveedores();
    }
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex justify-between items-center border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-mono font-bold text-foreground tracking-tighter uppercase">Directorio_Proveedores</h1>
          <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest text-green-600 font-bold">Gestión de Distribuidores Mayoristas</p>
        </div>
        <button onClick={() => { setEditingProv(null); setShowModal(true); }} className="bg-green-600 text-slate-950 px-6 py-2 font-mono font-bold text-xs flex items-center gap-2 hover:bg-green-500 transition-colors">
          <Plus size={14} /> REGISTRAR_PROVEEDOR
        </button>
      </div>

      {/* BUSCADOR */}
      <div className="max-w-md bg-muted/30 p-2 border border-border">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
          <input 
            type="text" placeholder="BUSCAR POR NOMBRE O NIT..." 
            className="w-full pl-10 bg-background border border-border py-2 text-xs font-mono outline-none focus:border-green-600"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
          />
        </div>
      </div>

      {/* TABLA INDUSTRIAL */}
      <div className="border border-border bg-background overflow-x-auto">
        <table className="table-industrial">
          <thead>
            <tr>
              <th>Identificación_NIT</th>
              <th>Nombre_Empresa</th>
              <th>Contacto_Directo</th>
              <th>Teléfono / Email</th>
              <th className="text-right">Acción</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="text-center py-20"><Loader2 className="animate-spin mx-auto text-green-600" /></td></tr>
            ) : proveedores.length === 0 ? (
              <tr><td colSpan={5} className="text-center py-20 text-muted-foreground font-mono text-xs">NO HAY PROVEEDORES REGISTRADOS</td></tr>
            ) : (
              proveedores.map((p) => (
                <tr key={p.id} className="hover:bg-muted/50 transition-colors">
                  <td className="font-bold text-green-600 font-mono text-xs">{p.nit}</td>
                  <td className="uppercase font-bold text-[11px]">{p.nombre}</td>
                  <td className="uppercase text-[10px] text-muted-foreground">{p.contacto_nombre || '---'}</td>
                  <td>
                    <div className="flex flex-col gap-0.5 text-[10px] font-mono">
                      <div className="flex items-center gap-1"><Phone size={10} className="text-slate-500"/> {p.telefono || 'N/A'}</div>
                      <div className="flex items-center gap-1 text-slate-500"><Mail size={10}/> {p.email || 'N/A'}</div>
                    </div>
                  </td>
                  <td className="text-right">
                    <div className="flex justify-end gap-1">
                      <button onClick={() => { setEditingProv(p); setShowModal(true); }} className="p-2 hover:bg-green-600 hover:text-slate-950 border border-border"><Edit2 size={14} /></button>
                      <button onClick={() => handleDelete(p.id)} className="p-2 hover:bg-red-600 hover:text-white border border-border"><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* PAGINACIÓN */}
      <div className="flex justify-between items-center font-mono text-[10px] text-muted-foreground">
        <span>Mostrando {proveedores.length} de {totalCount} registros</span>
        <div className="flex gap-2">
          <button disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)} className="p-2 border border-border hover:bg-muted disabled:opacity-20 transition-all"><ChevronLeft size={16} /></button>
          <div className="px-6 flex items-center border border-border bg-muted text-foreground font-bold">PÁG {currentPage}</div>
          <button disabled={currentPage * ITEMS_PER_PAGE >= totalCount} onClick={() => setCurrentPage(p => p + 1)} className="p-2 border border-border hover:bg-muted disabled:opacity-20 transition-all"><ChevronRight size={16} /></button>
        </div>
      </div>

      {/* MODAL INTEGRAL DE PROVEEDOR */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-background border border-border w-full max-w-lg p-8 shadow-2xl space-y-6 animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center border-b border-border pb-4">
              <h2 className="text-sm font-mono font-bold uppercase tracking-widest flex items-center gap-2">
                <Truck size={18} className="text-green-600" /> {editingProv ? 'Actualizar_Proveedor' : 'Nuevo_Registro_Proveedor'}
              </h2>
              <button onClick={() => setShowModal(false)}><X size={24}/></button>
            </div>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[9px] font-mono text-muted-foreground uppercase">NIT / Documento</label>
                  <input name="nit" defaultValue={editingProv?.nit} required placeholder="ID FISCAL" className="w-full font-mono text-xs uppercase" autoFocus />
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] font-mono text-muted-foreground uppercase">Nombre Empresa</label>
                  <input name="nombre" defaultValue={editingProv?.nombre} required placeholder="RAZÓN SOCIAL" className="w-full font-mono text-xs uppercase" />
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] font-mono text-muted-foreground uppercase">Nombre de Contacto</label>
                  <input name="contacto_nombre" defaultValue={editingProv?.contacto_nombre} placeholder="PERSONA DE ENLACE" className="w-full font-mono text-xs uppercase" />
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] font-mono text-muted-foreground uppercase">Teléfono</label>
                  <input name="telefono" defaultValue={editingProv?.telefono} placeholder="CELULAR / FIJO" className="w-full font-mono text-xs" />
                </div>
              </div>
              
              <div className="space-y-1">
                <label className="text-[9px] font-mono text-muted-foreground uppercase">Email Corporativo</label>
                <input name="email" defaultValue={editingProv?.email} type="email" placeholder="PROVEEDOR@EMAIL.COM" className="w-full font-mono text-xs" />
              </div>
              
              <div className="space-y-1">
                <label className="text-[9px] font-mono text-muted-foreground uppercase">Dirección de Despacho</label>
                <input name="direccion" defaultValue={editingProv?.direccion} placeholder="CALLE, CIUDAD..." className="w-full font-mono text-xs uppercase" />
              </div>

              <div className="pt-6 border-t border-border flex gap-3">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 border border-border py-4 font-mono font-bold text-[10px] uppercase hover:bg-muted transition-colors">Cancelar</button>
                <button type="submit" className="flex-1 bg-green-600 text-slate-950 font-mono font-bold py-4 text-[10px] uppercase flex items-center justify-center gap-2 hover:bg-green-500 transition-colors">
                  <Save size={14} /> {editingProv ? 'Guardar_Cambios' : 'Confirmar_Registro'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}