"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { 
  LayoutDashboard, 
  ShoppingCart, 
  Package, 
  Users, 
  Wallet, 
  Truck, 
  History,
  LogOut,
  Scroll,
  FolderClock,
  CircleDollarSign
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./ThemeToggle";

const menuItems = [
  { 
    group: "Principal", 
    items: [
      { name: "Inicio", icon: LayoutDashboard, href: "/dashboard/inicio" },
      { name: "Punto de Venta", icon: ShoppingCart, href: "/dashboard/pos" },
      { name: "Historial Ventas", icon: History, href: "/dashboard/ventas" },
      { name: "Historial de caja", icon: FolderClock, href: "/dashboard/cierres_caja"}
    ]
  },
  { 
    group: "Inventario", 
    items: [
      { name: "Productos", icon: Package, href: "/dashboard/inventario" },
      { name: "Movimiento de inventario", icon:History, href: "/dashboard/inventario/historial"},
      { name: "Proveedores", icon: Truck, href: "/dashboard/proveedores" },
      { name: "Compras", icon: CircleDollarSign, href: "/dashboard/compras" },
    ]
  },
  { 
    group: "Administración", 
    items: [
      { name: "Caja ", icon: Wallet, href: "/dashboard/caja" },
      { name: "Devoluciones", icon: History, href: "/dashboard/devoluciones"},
      { name: "Historial devoluciones", icon: Scroll, href: "/dashboard/devoluciones/historial"},
      { name: "Terceros", icon: Users, href: "/dashboard/clientes" },
      
    ]
  }
];

// ASEGÚRATE DE QUE ESTA LÍNEA DIGA: export function Sidebar
export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  return (
    <aside className="w-64 h-screen bg-background border-r border-border flex flex-col shrink-0 transition-colors">
      <div className="p-4 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-green-600 flex items-center justify-center font-bold text-slate-950 font-mono">
            V
          </div>
          <div>
            <h1 className="text-sm font-mono font-bold text-foreground leading-none uppercase">
              VISORIUM
            </h1>
            <span className="text-[10px] font-mono text-muted-foreground uppercase">
              v1.0.2026
            </span>
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto p-4 space-y-8">
        {menuItems.map((group) => (
          <div key={group.group}>
            <h2 className="text-[10px] font-mono text-slate-500 uppercase tracking-[0.2em] mb-4 px-3">
              {group.group}
            </h2>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <li key={item.name}>
                    <Link
                      href={item.href}
                      className={cn(
                        "flex items-center gap-3 px-3 py-2 text-xs font-mono transition-colors group",
                        isActive 
                          ? "bg-muted text-green-600 border-l-2 border-green-600" // Cambiado bg-slate-900 por bg-muted
                          : "text-slate-500 hover:bg-muted hover:text-foreground" // Cambiado hover
                      )}
                    >
                      <item.icon 
                        size={16} 
                        className={isActive ? "text-green-500" : "text-slate-500 group-hover:text-slate-300"} 
                      />
                      {item.name}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>



      <div className="p-4 border-t border-border space-y-2">
        <ThemeToggle /> 
        <button
          onClick={handleSignOut}
          className="w-full flex items-center gap-3 px-3 py-2 text-xs font-mono text-red-400 hover:bg-red-950/30 transition-colors group"
        >
          <LogOut size={16} />
          CERRAR SESIÓN
        </button>
      </div>
    </aside>
  );
}