import InicioClient from "@/components/compartido/InicioClient";
import {
  obtenerCategoriasCompartidas,
  obtenerHogar,
  obtenerMovimientos,
  obtenerPendientes,
} from "@/lib/compartido/datos";
import { hoyArgentina } from "@/lib/compartido/fechas";
import { obtenerDolarMEP } from "@/lib/valuacion";

export default async function InicioPage() {
  const hogar = await obtenerHogar();
  if (!hogar) return null;
  const [movimientos, categorias, pendientes, mep] = await Promise.all([
    obtenerMovimientos(),
    obtenerCategoriasCompartidas(),
    obtenerPendientes(),
    obtenerDolarMEP(),
  ]);
  return (
    <InicioClient
      hogar={hogar}
      movimientos={movimientos}
      categorias={categorias}
      pendientes={pendientes}
      hoy={hoyArgentina()}
      mep={mep}
    />
  );
}
