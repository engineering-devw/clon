import React, { forwardRef } from "react";

interface TicketDevolucionProps {
  data: any; // Ahora data tendrá una propiedad .items
  tipo: "cliente" | "proveedor";
}

export const TicketDevolucion = forwardRef<HTMLDivElement, TicketDevolucionProps>(({ data, tipo }, ref) => {
  
  if (!data) return null;
  
  const esCliente = tipo === "cliente";
  const infoEntidad = esCliente ? data.ventas?.clientes : data.compras?.proveedores;
  const consecutivoOriginal = esCliente ? data.ventas?.consecutivo : data.compras?.numero_factura_proveedor;
  
  // Usamos el array de items si existe (para masivo), si no, envolvemos el item único en un array
  const itemsAMostrar = data.items || [data];

  return (
    <div ref={ref} className="p-8 bg-white text-black font-sans w-[800px] mx-auto text-[12px]">
      <div className="flex justify-between border-b-2 border-black pb-4 mb-4">
        <div>
          <h1 className="font-bold text-lg uppercase">VISORIUM</h1>
          <p>NIT: 1193542399-0</p>
        </div>
        <div className="text-right border-l border-black pl-4">
          <h2 className="font-bold text-md uppercase bg-slate-100 p-1">
            {esCliente ? "DEVOLUCION A CLIENTE" : "DEVOLUCIÓN A PROVEEDOR"}
          </h2>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="space-y-1">
          <p><span className="font-bold">FECHA:</span> {new Date(data.creado_at).toLocaleDateString()}</p>
          <p><span className="font-bold uppercase">{esCliente ? "SEÑOR(ES):" : "PROVEEDOR:"}</span> {infoEntidad?.nombre}</p>
          <p><span className="font-bold uppercase">NIT/CC:</span> {infoEntidad?.numero_documento || infoEntidad?.nit}</p>
        </div>
        <div className="space-y-1 text-right">
          <p><span className="font-bold">FACTURA ASOCIADA:</span> #{consecutivoOriginal}</p>
          <p><span className="font-bold">MÉTODO REEMBOLSO:</span> {data.metodo_pago.toUpperCase()}</p>
          <p><span className="font-bold">MOTIVO:</span> {data.motivo}</p>
        </div>
      </div>

      <table className="w-full border-collapse mb-6">
        <thead>
          <tr className="bg-slate-800 text-white uppercase text-[10px]">
            <th className="border p-2 text-left">Descripción</th>
            <th className="border p-2 text-center">Cant.</th>
            <th className="border p-2 text-right">Vr. Unit</th>
            <th className="border p-2 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {itemsAMostrar.map((item: any, idx: number) => (
            <tr key={idx}>
              <td className="border p-2 uppercase">{item.productos?.nombre}</td>
              <td className="border p-2 text-center font-mono">{item.cantidad}</td>
              <td className="border p-2 text-right font-mono">${(item.monto_devuelto / item.cantidad).toLocaleString()}</td>
              <td className="border p-2 text-right font-mono font-bold">${item.monto_devuelto.toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex justify-end">
        <div className="w-1/3 space-y-2">
          <div className="flex justify-between border-b pb-1">
            <span className="font-bold">SUBTOTAL:</span>
            <span>${data.monto_total_grupo ? data.monto_total_grupo.toLocaleString() : data.monto_devuelto.toLocaleString()}</span>
          </div>
          <div className="flex justify-between text-lg font-bold bg-slate-100 p-2">
            <span>TOTAL:</span>
            <span>${data.monto_total_grupo ? data.monto_total_grupo.toLocaleString() : data.monto_devuelto.toLocaleString()}</span>
          </div>
        </div>
      </div>
    </div>
  );
});

TicketDevolucion.displayName = "TicketDevolucion";