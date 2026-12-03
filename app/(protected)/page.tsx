import InicioClient from "@/components/compartido/InicioClient";
import {
  obtenerCategoriasCompartidas,
  obtenerHogar,
  obtenerMovimientos,
  obtenerPendientes,
  obtenerRecurrentes,
} from "@/lib/compartido/datos";
import { hoyArgentina } from "@/lib/compartido/fechas";
import { obtenerDolarMEP } from "@/lib/valuacion";

export default async function InicioPage() {
  const hogar = await obtenerHogar();
  if (!hogar) return null;
  const [movimientos, categorias, pendientes, recurrentes, mep] = await Promise.all([
    obtenerMovimientos(),
    obtenerCategoriasCompartidas(),
    obtenerPendientes(),
    obtenerRecurrentes(),
    obtenerDolarMEP(),
  ]);
  return (
    <InicioClient
      hogar={hogar}
      movimientos={movimientos}
      categorias={categorias}
      pendientes={pendientes}
      fijas={recurrentes.filter((r) => r.activo).map((r) => r.categoria_id)}
      hoy={hoyArgentina()}
      mep={mep}
    />
  );
}
