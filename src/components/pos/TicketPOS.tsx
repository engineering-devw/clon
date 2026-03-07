import React, { use, useState } from "react";

interface TicketProps {
  venta: any;
  items: any[];
  pagos: { efectivo: number; transferencia: number; banco?: string };
  cliente: any;
  cambio: number;
}

export const TicketPOS = React.forwardRef<HTMLDivElement, TicketProps>(
  ({ venta, items, pagos, cliente, cambio }, ref) => {
    // Cálculo de totales para el desglose del ticket
    const subtotalBruto = items?.reduce((acc, item) => acc + (item.cantidad * (item.precio_venta || 0)), 0) || 0;
    const totalDescuentosArticulos = items?.reduce((acc, item) => acc + (Number(item.descuento_porc) || 0), 0) || 0;
    const descuentoGlobal = Number(venta?.descuento_global || 0);
    
      return (
      <div ref={ref} className="p-4 w-[280px] bg-white text-black font-mono text-[10px] uppercase leading-tight">
        {/* ... ENCABEZADO E INFO VENTA IGUAL ... */}
        <div className="text-center border-b border-black border-dashed pb-2 mb-2">
          <h1 className="text-sm font-bold tracking-tighter">VISORIUM</h1>
          <p>NIT: 1193542399-0</p>
          <p>TEL: 305 4729250</p>
        </div>

        <div className="mb-2">
          <p>FACTURA: #{(venta?.consecutivo || 0).toString().padStart(6, "0")}</p>
          <p>FECHA: {new Date().toLocaleString()}</p>
          <div className="mt-1">
            <p className="font-bold">CLIENTE: {cliente?.nombre || "CONSUMIDOR FINAL"}</p>
            <p>DOCUMENTO: {cliente?.numero_documento || "222222222222"}</p>
            <p>TELÉFONO: {cliente?.telefono || ""}</p>
            <p>DIRECCIÓN: {cliente?.direccion || ""}</p>
          </div>
        </div>

        {/* PRODUCTOS */}
        <div className="border-t border-b border-black border-dashed py-1 mb-2">
          <div className="flex justify-between font-bold">
            <span>DETALLE</span>
            <span>TOTAL</span>
          </div>
          {items?.map((item, i) => {
            const precioOriginal = Number(item.precio_venta || 0);
            const cantidad = Number(item.cantidad || 0);
            // BUSCAMOS EL DESCUENTO EN PESOS
            const valorDescuento = Number(item.descuento_valor) || Number(item.descuento_porc) || 0;
            const subtotalLinea = (precioOriginal * cantidad);
            
            return (
              <div key={i} className="flex flex-col mb-2">
                <span className="font-bold">{item.nombre}</span>
                <div className="flex justify-between">
                  <span>{cantidad} X ${precioOriginal.toLocaleString()}</span>
                  <span>${subtotalLinea.toLocaleString()}</span>
                </div>
                {/* LÍNEA DE DESCUENTO POR ARTÍCULO (AHORA SÍ DEBE APARECER) */}
                {valorDescuento > 0 && (
                  <div className="flex justify-between text-[9px] italic font-medium">
                    <span> {">"} DESC. ARTÍCULO:</span>
                    <span>-${valorDescuento.toLocaleString()}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* TOTALES DESGLOSADOS */}
        <div className="space-y-1 pt-1 mb-2">
            <div className="flex justify-between">
                <span>SUBTOTAL PRODUCTOS:</span>
                <span>${subtotalBruto.toLocaleString()}</span>
            </div>

            {totalDescuentosArticulos > 0 && (
                <div className="flex justify-between text-[9px] font-bold">
                    <span>DESC. POR ITEMS:</span>
                    <span>-${totalDescuentosArticulos.toLocaleString()}</span>
                </div>
            )}

            {descuentoGlobal > 0 && (
                <div className="flex justify-between text-[9px] font-bold">
                    <span>DESC. GLOBAL:</span>
                    <span>-${descuentoGlobal.toLocaleString()}</span>
                </div>
            )}
        </div>

        <div className="space-y-1 border-t border-b border-black border-dashed py-2 mb-2">
          <div className="flex justify-between font-bold text-xs">
            <span>TOTAL A PAGAR:</span>
            <span>${Number(venta?.total_venta || 0).toLocaleString()}</span>
          </div>
          <div className="flex justify-between font-bold text-xs">
            <span>RECIBIDO:</span>
            <span>${Number(venta?.monto_pagado || 0).toLocaleString()}</span>
          </div>
        </div>

        {/* ... RESTO DEL TICKET (RECAUDO, SALDOS, FOOTER) IGUAL ... */}
        {/* RECAUDO */}
        <div className="mb-2 border-b border-black border-dashed pb-2">
          <p className="font-bold underline mb-1">DETALLE PAGO:</p>
          {pagos?.efectivo > 0 && (
            <div className="flex justify-between">
              <span>EFECTIVO:</span>
              <span>${Number(pagos.efectivo).toLocaleString()}</span>
            </div>
          )}
          {pagos?.transferencia > 0 && (
            <div className="flex justify-between">
              <span>TRANSFERENCIA ({pagos.banco}):</span>
              <span>${Number(pagos.transferencia).toLocaleString()}</span>
            </div>
          )}
          {cambio > 0 && (
            <div className="flex justify-between mt-1 border-t border-black border-dotted pt-1">
              <span>CAMBIO:</span>
              <span>${Number(cambio).toLocaleString()}</span>
            </div>
          )}
        </div>

        {venta?.observaciones && (
          <div className="mb-2 border-t border-black border-dashed pt-2">
            <p className="font-bold text-[9px] mb-1">OBSERVACIONES:</p>
            <p className="text-[9px] whitespace-pre-wrap">{venta.observaciones}</p>
          </div>
        )}

        {(Number(venta?.saldo_pendiente) > 0) && (
          <div className="text-black p-1 text-center mb-2 font-bold">
            <p>SALDO PENDIENTE: ${Number(venta.saldo_pendiente).toLocaleString()}</p>
          </div>
        )}
              
        <div className="text-center text-[8px] space-y-1 mt-4">
          <p className="font-bold">GRACIAS POR SU COMPRA</p>
          <p>VISORIUM - V2026</p>
        </div>
      </div>
    );
  }
);

TicketPOS.displayName = "TicketPOS";