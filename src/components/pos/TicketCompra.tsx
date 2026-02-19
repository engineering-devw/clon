import React, { forwardRef } from "react";

interface TicketCompraProps {
  data: any;
}

export const TicketCompra = forwardRef<HTMLDivElement, TicketCompraProps>(({ data }, ref) => {
  if (!data) return null;

  return (
    <div ref={ref} className="p-8 bg-white text-black font-sans w-[800px] mx-auto text-[12px]">
      {/* Header */}
      <div className="flex justify-between border-b-2 border-black pb-4 mb-4">
        <div>
          <h1 className="font-bold text-lg uppercase">VISORIUM</h1>
          <p>NIT: 1193542399-0</p>
          <p>REGISTRO DE ENTRADA DE MERCANCÍA</p>
        </div>
        <div className="text-right border-l border-black pl-4">
          <h2 className="font-bold text-md uppercase bg-slate-100 p-1">SOPORTE DE COMPRA</h2>
        </div>
      </div>

      {/* Info Compra */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="space-y-1">
          <p><span className="font-bold uppercase">PROVEEDOR:</span> {data.proveedores?.nombre}</p>
          <p><span className="font-bold">FECHA REGISTRO:</span> {new Date(data.creado_at).toLocaleString()}</p>
        </div>
        <div className="space-y-1 text-right">
          <p><span className="font-bold">FACTURA PROVEEDOR:</span> {data.numero_factura_proveedor || 'S/N'}</p>
          <p><span className="font-bold">MÉTODO DE PAGO:</span> {data.metodo_pago?.toUpperCase()}</p>
          <p><span className="font-bold">ESTADO CONTABLE:</span> {data.saldo_pendiente > 0 ? 'CON DEUDA' : 'PAGADA'}</p>
        </div>
      </div>

      {/* Tabla de Items */}
      <table className="w-full border-collapse mb-6">
        <thead>
          <tr className="bg-slate-800 text-white uppercase text-[10px]">
            <th className="border p-2 text-left">Producto / SKU</th>
            <th className="border p-2 text-center">Cant.</th>
            <th className="border p-2 text-right">Costo Unit.</th>
            <th className="border p-2 text-right">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          {data.items?.map((item: any, idx: number) => (
            <tr key={idx}>
              <td className="border p-2 uppercase">
                <span className="font-bold">[{item.productos?.sku}]</span> {item.productos?.nombre}
              </td>
              <td className="border p-2 text-center font-mono">{item.cantidad}</td>
              <td className="border p-2 text-right font-mono">${item.precio_costo_unitario.toLocaleString()}</td>
              <td className="border p-2 text-right font-mono font-bold">${(item.cantidad * item.precio_costo_unitario).toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Totales */}
      <div className="flex justify-end">
        <div className="w-1/3 space-y-2 border-t-2 border-black pt-2">
          <div className="flex justify-between">
            <span className="font-bold">TOTAL INVERSIÓN:</span>
            <span className="font-mono font-bold">${data.total_compra.toLocaleString()}</span>
          </div>
          <div className="flex justify-between text-black-700">
            <span>MONTO PAGADO:</span>
            <span className="font-mono">${data.monto_pagado.toLocaleString()}</span>
          </div>
          <div className="flex justify-between text-black-600 font-bold bg-slate-100 p-1">
            <span>SALDO PENDIENTE:</span>
            <span className="font-mono">${data.saldo_pendiente.toLocaleString()}</span>
          </div>
        </div>
      </div>

      <div className="mt-10 pt-4 border-t border-dotted border-black text-center text-[10px] uppercase">
        <p>Este documento es un soporte interno de entrada a almacén</p>
        <p>Generado por: VISORIUM</p>
      </div>
    </div>
  );
});

TicketCompra.displayName = "TicketCompra";