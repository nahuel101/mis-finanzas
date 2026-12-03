import GastosCompartidosClient from "@/components/compartido/GastosCompartidosClient";
import {
  obtenerCategoriasCompartidas,
  obtenerHogar,
  obtenerMovimientos,
} from "@/lib/compartido/datos";
import { hoyArgentina } from "@/lib/compartido/fechas";
import { obtenerDolarMEP } from "@/lib/valuacion";

export default async function GastosPage() {
  const hogar = await obtenerHogar();
  if (!hogar) return null;
  const [movimientos, categorias, mep] = await Promise.all([
    obtenerMovimientos(),
    obtenerCategoriasCompartidas(),
    obtenerDolarMEP(),
  ]);
  return (
    <GastosCompartidosClient
      hogar={hogar}
      movimientos={movimientos}
      categorias={categorias}
      hoy={hoyArgentina()}
      mep={mep}
    />
  );
}
