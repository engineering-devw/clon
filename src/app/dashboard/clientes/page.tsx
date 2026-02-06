"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { 
  Search, UserPlus, Filter, ChevronLeft, ChevronRight, 
  Loader2, Edit2, Trash2, Mail, Phone, MapPin, Save, X, 
  ShieldCheck, Briefcase
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const ITEMS_PER_PAGE = 10;

export default function ClientesPage() {
  const supabase = createClient();
  
  // Estados de Datos
  const [clientes, setClientes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  
  // Filtros y Paginación
  const [search, setSearch] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("todos");
  const [currentPage, setCurrentPage] = useState(1);

  // Modales
  const [showModal, setShowModal] = useState(false);
  const [editingCliente, setEditingCliente] = useState<any>(null);

  // --- CARGAR CLIENTES ---
  const fetchClientes = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("clientes")
        .select("*", { count: "exact" });

      if (search) {
        query = query.or(`nombre.ilike.%${search}%,numero_documento.ilike.%${search}%`);
      }

      if (filtroTipo === "mayorista") query = query.eq("distribuidor", true);
      if (filtroTipo === "regular") query = query.eq("distribuidor", false);

      const from = (currentPage - 1) * ITEMS_PER_PAGE;
      const to = from + ITEMS_PER_PAGE - 1;

      const { data, count, error } = await query
        .range(from, to)
        .order("nombre", { ascending: true });

      if (error) throw error;
      setClientes(data || []);
      setTotalCount(count || 0);
    } catch (error: any) {
      toast.error("Error al cargar clientes: " + error.message);
    } finally {
      setLoading(false);
    }
  }, [currentPage, search, filtroTipo, supabase]);

  useEffect(() => { fetchClientes(); }, [fetchClientes]);

  // --- CREAR / EDITAR CLIENTE ---
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData.entries());

    const payload = {
      numero_documento: data.doc,
      nombre: (data.nombre as string).toUpperCase(),
      telefono: data.telefono,
      email: data.email,
      direccion: data.direccion,
      ciudad: data.ciudad,
      regimen: data.regimen,
      tipo_impuesto: data.tipo_impuesto,
      distribuidor: data.distribuidor === "on"
    };

    try {
      if (editingCliente) {
        const { error } = await supabase.from("clientes").update(payload).eq("id", editingCliente.id);
        if (error) throw error;
        toast.success("EXPEDIENTE ACTUALIZADO");
      } else {
        const { error } = await supabase.from("clientes").insert([payload]);
        if (error) throw error;
        toast.success("NUEVO CLIENTE REGISTRADO");
      }
      setShowModal(false);
      setEditingCliente(null);
      fetchClientes();
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  const handleDelete = async (id: string, doc: string) => {
    if (doc === "222222222222") return toast.error("NO SE PUEDE ELIMINAR EL CLIENTE POR DEFECTO");
    if (!confirm("¿ESTÁ SEGURO DE ELIMINAR ESTE CLIENTE?")) return;
    
    const { error } = await supabase.from("clientes").delete().eq("id", id);
    if (error) toast.error("No se puede eliminar: el cliente tiene facturas asociadas");
    else {
      toast.success("REGISTRO ELIMINADO");
      fetchClientes();
    }
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex justify-between items-center border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-mono font-bold text-foreground tracking-tighter uppercase">Directorio_Clientes</h1>
          <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">Base de datos centralizada de pacientes y aliados</p>
        </div>
        <button onClick={() => { setEditingCliente(null); setShowModal(true); }} className="bg-green-600 text-slate-950 px-6 py-2 font-mono font-bold text-xs flex items-center gap-2 hover:bg-green-500">
          <UserPlus size={14} /> REGISTRAR_CLIENTE
        </button>
      </div>

      {/* FILTROS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-muted/30 p-4 border border-border">
        <div className="relative md:col-span-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
          <input 
            type="text" placeholder="BUSCAR POR NOMBRE O IDENTIFICACIÓN..." 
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
          <option value="todos">TODOS LOS CLIENTES</option>
          <option value="mayorista">DISTRIBUIDORES MAYORISTAS</option>
          <option value="regular">CLIENTES REGULARES</option>
        </select>
      </div>

      {/* TABLA INDUSTRIAL */}
      <div className="border border-border bg-background overflow-x-auto">
        <table className="table-industrial">
          <thead>
            <tr>
              <th>Nombre Completo</th>
              <th>Numero de Identificación</th>
              <th>Contacto</th>
              <th>Ubicación</th>
              <th>Perfil Fiscal</th>
              <th className="text-right">Acción</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="text-center py-20"><Loader2 className="animate-spin mx-auto text-green-600" /></td></tr>
            ) : clientes.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-20 text-muted-foreground font-mono text-xs">NO HAY CLIENTES REGISTRADOS</td></tr>
            ) : (
              clientes.map((c) => (
                <tr key={c.id} className="hover:bg-muted/50 transition-colors">
                  <td className="uppercase">
                    <div className="flex items-center gap-2">
                      {c.nombre}
                      {c.distribuidor && <span title ="Distribuidor"><Briefcase size={12} className="text-blue-500"/></span>}
                    </div>
                  </td>
                  <td className="font-bold text-green-600 font-mono">{c.numero_documento}</td>
                  <td>
                    <div className="space-y-0.5 text-[10px] font-mono">
                      <div className="flex items-center gap-1"><Phone size={10}/> {c.telefono || '---'}</div>
                      <div className="flex items-center gap-1 text-muted-foreground"><Mail size={10}/> {c.email || '---'}</div>
                    </div>
                  </td>
                  <td className="uppercase text-[10px]">
                    <div className="flex items-center gap-1"><MapPin size={10}/> {c.ciudad || '---'}</div>
                    <div className="text-muted-foreground pl-3">{c.direccion || '---'}</div>
                  </td>
                  <td>
                    <div className="text-[9px] uppercase font-bold">
                        <p className="text-foreground">{c.regimen}</p>
                        <p className="text-muted-foreground">{c.tipo_impuesto}</p>
                    </div>
                  </td>
                  <td className="text-right">
                    <div className="flex justify-end gap-1">
                      <button onClick={() => { setEditingCliente(c); setShowModal(true); }} className="p-2 hover:bg-green-600 hover:text-slate-950 border border-border"><Edit2 size={14} /></button>
                      <button onClick={() => handleDelete(c.id, c.numero_documento)} className="p-2 hover:bg-red-600 hover:text-white border border-border"><Trash2 size={14} /></button>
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
        <span>Mostrando {clientes.length} de {totalCount} registros</span>
        <div className="flex gap-2">
          <button disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)} className="p-2 border border-border hover:bg-muted disabled:opacity-20"><ChevronLeft size={16} /></button>
          <div className="px-4 flex items-center border border-border bg-muted">PÁGINA {currentPage}</div>
          <button disabled={currentPage * ITEMS_PER_PAGE >= totalCount} onClick={() => setCurrentPage(p => p + 1)} className="p-2 border border-border hover:bg-muted disabled:opacity-20"><ChevronRight size={16} /></button>
        </div>
      </div>

      {/* MODAL INTEGRAL DE CLIENTE */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-background border border-border w-full max-w-2xl p-8 shadow-2xl space-y-6 overflow-y-auto max-h-[90vh]">
            <div className="flex justify-between items-center border-b border-border pb-4">
              <h2 className="text-sm font-mono font-bold uppercase tracking-widest">{editingCliente ? 'Editar_Expediente' : 'Nuevo_Expediente'}</h2>
              <button onClick={() => setShowModal(false)}><X size={24}/></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[9px] font-mono text-muted-foreground uppercase">Documento / NIT</label>
                  <input name="doc" defaultValue={editingCliente?.numero_documento} required className="w-full font-mono text-xs" />
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] font-mono text-muted-foreground uppercase">Nombre Completo</label>
                  <input name="nombre" defaultValue={editingCliente?.nombre} required className="w-full font-mono text-xs uppercase" />
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] font-mono text-muted-foreground uppercase">Teléfono</label>
                  <input name="telefono" defaultValue={editingCliente?.telefono} className="w-full font-mono text-xs" />
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] font-mono text-muted-foreground uppercase">Email</label>
                  <input name="email" defaultValue={editingCliente?.email} type="email" className="w-full font-mono text-xs" />
                </div>
                <div className="space-y-1 md:col-span-2">
                  <label className="text-[9px] font-mono text-muted-foreground uppercase">Dirección</label>
                  <input name="direccion" defaultValue={editingCliente?.direccion} className="w-full font-mono text-xs uppercase" />
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] font-mono text-muted-foreground uppercase">Ciudad</label>
                  <input name="ciudad" defaultValue={editingCliente?.ciudad} className="w-full font-mono text-xs uppercase" />
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] font-mono text-muted-foreground uppercase">Régimen</label>
                  <select name="regimen" defaultValue={editingCliente?.regimen || "simple"} className="w-full font-mono text-[10px] bg-background border border-border p-2">
                    <option value="simple">SIMPLE</option>
                    <option value="ordinario">ORDINARIO</option>
                  </select>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" name="distribuidor" id="dist-check" defaultChecked={editingCliente?.distribuidor} className="w-4 h-4 accent-green-600" />
                <label htmlFor="dist-check" className="text-[10px] font-mono uppercase cursor-pointer">¿Es distribuidor mayorista?</label>
              </div>
              <div className="pt-6 border-t border-border flex gap-3">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 border border-border py-4 font-mono font-bold text-[10px] uppercase">Cancelar</button>
                <button type="submit" className="flex-1 bg-green-600 text-slate-950 font-mono font-bold py-4 text-[10px] uppercase flex items-center justify-center gap-2">
                  <Save size={14} /> {editingCliente ? 'Actualizar_Registro' : 'Crear_Registro'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}