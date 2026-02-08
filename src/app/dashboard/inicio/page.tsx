"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { 
  Loader2, RefreshCw, AlertTriangle, TrendingUp, PackageSearch, BarChart3, CalendarDays 
} from "lucide-react";
import { toast } from "sonner";
import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS, CategoryScale, LinearScale, LineElement, PointElement, 
  Title, Tooltip, Legend, Filler 
} from "chart.js";

ChartJS.register(CategoryScale, LinearScale, LineElement, PointElement, Title, Tooltip, Legend, Filler);

export default function InicioPage() {
  const supabase = createClient();

  // --- FECHAS INICIALES ---
  const hoy = new Date().toISOString().split('T')[0];
  const mesActual = hoy.substring(0, 7);

  // --- ESTADOS ---
  const [loading, setLoading] = useState(true);
  const [filtroTipo, setFiltroTipo] = useState<"dia" | "mes" | "7dias" | "15dias">("7dias"); // Default: Últimos 7 días
  const [fechaDia, setFechaDia] = useState(hoy);
  const [fechaMes, setFechaMes] = useState(mesActual);
  const [ventasData, setVentasData] = useState<any[]>([]);
  const [topProductos, setTopProductos] = useState<any[]>([]);
  const [stockBajo, setStockBajo] = useState<any[]>([]);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Cargar Ventas Agregadas
      const { data: ventas, error: vError } = await supabase.rpc('get_ventas_agregadas', {
        p_fecha: filtroTipo === "dia" ? fechaDia : null,
        p_mes: filtroTipo === "mes" ? fechaMes : null,
        p_rango: filtroTipo === "7dias" ? "7" : filtroTipo === "15dias" ? "15" : null
      });

      if (vError) throw new Error(vError.message);
      setVentasData(ventas || []);

      // 2. Cargar otros datos (Top e Inventario)
      const [resTop, resStock] = await Promise.all([
        supabase.rpc('get_top_productos'),
        supabase.rpc('get_stock_bajo')
      ]);

      if (resTop.error) throw resTop.error;
      if (resStock.error) throw resStock.error;

      setTopProductos(resTop.data || []);
      setStockBajo(resStock.data || []);

    } catch (err: any) {
      console.error(err);
      toast.error("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  }, [supabase, filtroTipo, fechaDia, fechaMes]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  // --- CONFIG GRÁFICA ---
  const ventasChart = {
    labels: ventasData.map((v) => v.periodo),
    datasets: [{
      fill: true,
      label: "Ventas ($)",
      data: ventasData.map((v) => v.total),
      borderColor: "#10b981",
      backgroundColor: "rgba(16, 185, 129, 0.1)",
      tension: 0.3,
      pointBackgroundColor: "#10b981",
    }]
  };

  return (
    <div className="space-y-6 pb-12">
      {/* HEADER */}
      <div className="flex justify-between items-center border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-mono font-bold uppercase tracking-tighter flex items-center gap-2">
            <BarChart3 className="text-green-500" /> Analítica_General
          </h1>
          <p className="text-[10px] font-mono text-muted-foreground uppercase">Resumen de operaciones y stock</p>
        </div>
        <button onClick={fetchDashboard} className="p-2 border border-border hover:bg-muted font-mono text-[10px] flex items-center gap-2">
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> RECARGAR
        </button>
      </div>

      {/* FILTROS ACTUALIZADOS */}
      <div className="grid grid-cols-1 md:flex gap-4 bg-muted/20 p-4 border border-border">
        <div className="flex flex-col gap-1 min-w-[200px]">
          <label className="text-[9px] font-mono text-muted-foreground uppercase">Periodo de análisis:</label>
          <select 
            className="bg-background border border-border px-3 py-2 text-[10px] font-mono uppercase outline-none"
            value={filtroTipo}
            onChange={(e: any) => setFiltroTipo(e.target.value)}
          >
            <option value="7dias">Últimos 7 Días</option>
            <option value="15dias">Últimos 15 Días</option>
            <option value="dia">Día Específico</option>
            <option value="mes">Mes Específico</option>
          </select>
        </div>

        {filtroTipo === "dia" && (
          <div className="flex flex-col gap-1 flex-1">
            <label className="text-[9px] font-mono text-muted-foreground uppercase">Elegir Día:</label>
            <input 
              type="date" 
              className="bg-background border border-border px-3 py-2 text-[10px] font-mono outline-none"
              value={fechaDia}
              onChange={(e) => setFechaDia(e.target.value)}
            />
          </div>
        )}

        {filtroTipo === "mes" && (
          <div className="flex flex-col gap-1 flex-1">
            <label className="text-[9px] font-mono text-muted-foreground uppercase">Elegir Mes:</label>
            <input 
              type="month" 
              className="bg-background border border-border px-3 py-2 text-[10px] font-mono outline-none"
              value={fechaMes}
              onChange={(e) => setFechaMes(e.target.value)}
            />
          </div>
        )}
      </div>

      {/* GRÁFICA */}
      <div className="border border-border bg-background p-6">
        <div className="flex items-center gap-2 mb-6 text-xs font-mono font-bold uppercase">
          <TrendingUp size={14} className="text-green-500" />
          Tendencia de Ingresos
        </div>
        <div className="h-80">
          {ventasData.length > 0 ? (
            <Line 
              data={ventasChart} 
              options={{ 
                maintainAspectRatio: false, 
                plugins: { legend: { display: false } },
                scales: { 
                  y: { beginAtZero: true, grid: { color: "#1e1e1e" } },
                  x: { grid: { display: false } }
                } 
              }} 
            />
          ) : (
            <div className="h-full flex items-center justify-center font-mono text-[10px] text-muted-foreground border border-dashed border-border uppercase">
              No hay datos para mostrar en este rango
            </div>
          )}
        </div>
      </div>

      {/* TABLAS INFERIORES */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* TOP PRODUCTOS */}
        <div className="border border-border bg-background p-6">
          <h3 className="text-xs font-mono font-bold uppercase border-b border-border pb-3 mb-4">Productos Estrella</h3>
          <table className="w-full text-[10px] font-mono">
            <thead>
              <tr className="text-muted-foreground">
                <th className="text-left pb-2">NOMBRE</th>
                <th className="text-right pb-2">VENDIDOS</th>
                <th className="text-right pb-2">TOTAL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {topProductos.map((p, i) => (
                <tr key={i}>
                  <td className="py-2 uppercase font-bold">{p.nombre}</td>
                  <td className="py-2 text-right">{p.vendidos}</td>
                  <td className="py-2 text-right text-green-500">${p.ingresos?.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* STOCK BAJO */}
        <div className="border border-border bg-background p-6">
          <h3 className="text-xs font-mono font-bold uppercase border-b border-border pb-3 mb-4 text-red-500">Alertas Stock</h3>
          <table className="w-full text-[10px] font-mono">
            <thead>
              <tr className="text-muted-foreground">
                <th className="text-left pb-2">PRODUCTO</th>
                <th className="text-right pb-2">STOCK</th>
                <th className="text-center pb-2">ESTADO</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {stockBajo.map((s, i) => (
                <tr key={i}>
                  <td className="py-2 uppercase">{s.nombre}</td>
                  <td className="py-2 text-right text-red-500 font-bold">{s.stock}</td>
                  <td className="py-2 text-center">
                    <span className="bg-red-500/10 text-red-500 px-2 py-0.5 border border-red-500/20 text-[8px]">RECOGER</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {loading && (
        <div className="fixed bottom-4 right-4 bg-background border border-border p-3 flex items-center gap-2 font-mono text-[10px] shadow-xl">
          <Loader2 className="animate-spin text-green-500" size={14} /> ACTUALIZANDO...
        </div>
      )}
    </div>
  );
}