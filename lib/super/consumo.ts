import { normalizarTexto } from "./codigos";
import { esTipo } from "./frescos";
import type { Producto, Ticket } from "./tipos";

export interface Consumo {
  clave: string;
  producto: Producto | null;
  nombre: string;
  compras: number;
  cantidad: number;
  gastado: number;
  ultima: string;
  /** Precio unitario pagado en cada compra, de la más vieja a la más nueva. */
  precios: { fecha: string; super: string; unitario: number }[];
  /** Días promedio entre compras. Null con menos de dos fechas. */
  cadaDias: number | null;
  /** Lo que se lleva por compra: unidades enteras, o cuartos de kilo si va por peso. */
  sugerida: number;
  /** Ya pasó el tiempo habitual desde la última compra. */
  tocaReponer: boolean;
}

const dias = (a: string, b: string) =>
  Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

/** Junta los renglones de todos los tickets por producto. */
export function calcularConsumo(
  tickets: Ticket[],
  productos: Producto[],
  hoy: string
): Consumo[] {
  const porId = new Map(productos.map((p) => [p.id, p]));
  const grupos = new Map<
    string,
    { nombre: string; producto: Producto | null; filas: { fecha: string; super: string; cantidad: number; importe: number }[] }
  >();
  for (const t of tickets) {
    for (const i of t.items) {
      const producto = i.producto_id ? (porId.get(i.producto_id) ?? null) : null;
      const clave = producto?.id ?? `texto:${normalizarTexto(i.descripcion)}`;
      const grupo = grupos.get(clave) ?? {
        nombre: producto?.nombre ?? i.descripcion,
        producto,
        filas: [],
      };
      grupo.filas.push({
        fecha: t.fecha,
        super: t.super,
        cantidad: i.cantidad,
        importe: i.importe,
      });
      grupos.set(clave, grupo);
    }
  }
  return [...grupos.entries()]
    .map(([clave, g]): Consumo => {
      const filas = g.filas.sort((a, b) => a.fecha.localeCompare(b.fecha));
      const fechas = [...new Set(filas.map((f) => f.fecha))];
      const cantidad = filas.reduce((t, f) => t + f.cantidad, 0);
      const ultima = fechas[fechas.length - 1];
      const cadaDias =
        fechas.length > 1
          ? Math.max(1, Math.round(dias(fechas[0], ultima) / (fechas.length - 1)))
          : null;
      return {
        clave,
        producto: g.producto,
        nombre: g.nombre,
        compras: fechas.length,
        cantidad,
        gastado: filas.reduce((t, f) => t + f.importe, 0),
        ultima,
        precios: filas.map((f) => ({
          fecha: f.fecha,
          super: f.super,
          unitario: f.importe / f.cantidad,
        })),
        cadaDias,
        sugerida:
          (g.producto && esTipo(g.producto.ean)) || filas.some((f) => !Number.isInteger(f.cantidad))
            ? Math.max(0.25, Math.round((cantidad / fechas.length) * 4) / 4)
            : Math.max(1, Math.round(cantidad / fechas.length)),
        tocaReponer: cadaDias !== null && dias(ultima, hoy) >= cadaDias,
      };
    })
    .sort((a, b) => b.gastado - a.gastado);
}
