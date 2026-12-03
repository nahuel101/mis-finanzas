import { obtenerDolarMEP } from "@/lib/valuacion";
import { hoyArgentina } from "./fechas";

const HISTORICO = "https://api.argentinadatos.com/v1/cotizaciones/dolares/bolsa";

/**
 * Dólar MEP (punto medio) vigente en una fecha. Para hoy usa la
 * cotización en vivo; para fechas pasadas, el último dato histórico
 * hasta ese día. Null si ninguna fuente responde.
 */
export async function cotizacionMEP(fecha: string): Promise<number | null> {
  if (fecha >= hoyArgentina()) return obtenerDolarMEP();
  try {
    const res = await fetch(HISTORICO, { next: { revalidate: 3600 } });
    if (!res.ok) return null;
    const datos: { fecha: string; compra: number; venta: number }[] =
      await res.json();
    for (let i = datos.length - 1; i >= 0; i--) {
      if (datos[i].fecha <= fecha) {
        return (datos[i].compra + datos[i].venta) / 2;
      }
    }
    return null;
  } catch {
    return null;
  }
}
