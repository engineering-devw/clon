import React from "react";

interface TicketProps {
  venta: any;
  items: any[];
  pagos: { efectivo: number; transferencia: number; banco?: string };
  cliente: any;
  cambio: number;
}

export const TicketPOS = React.forwardRef<HTMLDivElement, TicketProps>(
  ({ venta, items, pagos, cliente, cambio }, ref) => {
    return (
      <div ref={ref} className="p-4 w-[280px] bg-white text-black font-mono text-[10px] uppercase leading-tight">
        {/* ENCABEZADO */}
        <div className="text-center border-b border-black border-dashed pb-2 mb-2">
          <h1 className="text-sm font-bold tracking-tighter">OPTICA_SISTEMA_V1</h1>
          <p>NIT: 123.456.789-0</p>
          <p>TEL: 300 000 0000</p>
        </div>

        {/* INFO VENTA */}
        <div className="mb-2">
          <p>FACTURA: #{(venta?.consecutivo || 0).toString().padStart(6, "0")}</p>
          <p>FECHA: {new Date().toLocaleString()}</p>
          <div className="mt-1">
            <p className="font-bold">CLIENTE: {cliente?.nombre || "CONSUMIDOR FINAL"}</p>
            <p>DOCUMENTO: {cliente?.numero_documento || "222222222222"}</p> {/* ID DEBAJO DEL NOMBRE */}
          </div>
        </div>

        {/* PRODUCTOS */}
        <div className="border-t border-b border-black border-dashed py-1 mb-2">
          <div className="flex justify-between font-bold">
            <span>DETALLE</span>
            <span>TOTAL</span>
          </div>
          {items?.map((item, i) => {
            // Validamos cuál precio usar (precio_unitario viene de la DB, precio_venta viene del carrito)
            const precio = item.precio_venta || 0;
            const descuentoPorc = item.descuento_porc || 0;
            const precioFinal = item.precio_unitario || precio;
            const subtotal = item.cantidad * precioFinal;
            
            return (
              <div key={i} className="flex flex-col mb-2">
                <span className = "font-bold">{item.nombre}</span>
                <div className="flex justify-between">
                  <span>{item.cantidad} X ${Number(precio).toLocaleString()}</span>
                  <span>${Number(item.cantidad * precio).toLocaleString()}</span>
                </div>
                {/* LÍNEA DE DESCUENTO: Solo aparece si hay descuento */}
                {descuentoPorc > 0 && (
                  <div className="flex justify-between text-[9px] italic mb-1">
                    <span> {">"} DESC. ARTICULO {descuentoPorc}%</span>
                    <span>-${Number((item.cantidad * precio) - subtotal).toLocaleString()}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* TOTALES */}
        <div className="space-y-1 border-t border-black border-dotted pt-2 mb-2">
            <div className="flex justify-between">
                <span>SUBTOTAL PRODUCTOS:</span>
                <span>${items.reduce((acc, item) => acc + (item.cantidad * (item.precio_venta || 0)), 0).toLocaleString()}</span>
            </div>
        </div>
        {/* LÓGICA DE DESCUENTO GLOBAL */}
        {venta?.descuento_global > 0 && (
            <div className="flex justify-between text-black-600 font-bold">
                <span>DESC. GLOBAL ({venta.descuento_global}%):</span>
                <span>-${Number(items.reduce((acc, item) => acc + (item.cantidad * (item.precio_unitario || item.precio_venta)), 0) * (venta.descuento_global / 100)).toLocaleString()}</span>
            </div>
        )}


        <div className="space-y-1 border-b border-black border-dashed pb-2 mb-2">
          <div className="flex justify-between font-bold text-xs">
            <span>TOTAL FACTURA:</span>
            <span>${Number(venta?.total_venta || 0).toLocaleString()}</span>
          </div>
          <div className="flex justify-between font-bold text-xs">
            <span>TOTAL PAGADO:</span>
            <span>${Number(venta?.monto_pagado || 0).toLocaleString()}</span>
          </div>
        </div>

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
            <div className="flex justify-between mt-1">
              <span>CAMBIO ENTREGADO:</span>
              <span>${Number(cambio).toLocaleString()}</span>
            </div>
          )}
        </div>

        {/* SALDOS */}
        {(venta?.saldo_pendiente > 0) && (
          <div className="bg-black text-white p-1 text-center mb-2 font-bold">
            <p>SALDO PENDIENTE: ${Number(venta.saldo_pendiente).toLocaleString()}</p>
          </div>
        )}

        {/* FOOTER */}
        <div className="text-center text-[8px] space-y-1">
          <p>GRACIAS POR SU COMPRA</p>
          <p>SISTEMA POS v2025</p>
        </div>
      </div>
    );
  }
);

TicketPOS.displayName = "TicketPOS";