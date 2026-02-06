// src/app/(dashboard)/inicio/page.tsx
import { BarChart3, TrendingUp, Package, Users, Activity } from "lucide-react";

export default function InicioPage() {
  return (
    <div className="space-y-10">
      {/* Título de la terminal */}
      <div className="border-l-4 border-green-600 pl-6">
        <h1 className="text-3xl font-mono font-bold text-foreground tracking-tighter uppercase">
          RESUMEN_OPERATIVO
        </h1>
        <p className="text-xs font-mono text-muted-foreground uppercase tracking-[0.3em]">
          Terminal ID: OPT-001 // Status: Conectado
        </p>
      </div>

      {/* KPIs con estética industrial */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "VENTAS_HOY", value: "$0.00", icon: TrendingUp, color: "text-green-500" },
          { label: "STOCK_CRÍTICO", value: "0", icon: Package, color: "text-red-500" },
          { label: "TOTAL_CLIENTES", value: "0", icon: Users, color: "text-blue-500" },
          { label: "SESIÓN_CAJA", value: "ABIERTA", icon: Activity, color: "text-yellow-500" },
        ].map((stat, i) => (
          <div key={i} className="bg-muted border border-border p-6 flex flex-col gap-4 transition-colors">
            <div className="flex justify-between items-center border-b border-border pb-2">
              <span className="text-[10px] font-mono text-muted-foreground tracking-widest">{stat.label}</span>
              <stat.icon size={14} className={stat.color} />
            </div>
            <span className="text-2xl font-mono font-bold text-foreground">{stat.value}</span>
          </div>
        ))}
      </div>

      {/* Espacio para gráficas futuras */}
      <div className="border border-border bg-muted/30 h-64 flex items-center justify-center">
        <span className="text-xs font-mono text-slate-700 uppercase tracking-widest animate-pulse">
          Espere... Cargando flujo de datos histórico
        </span>
      </div>
    </div>
  );
}