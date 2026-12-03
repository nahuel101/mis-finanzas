import AnalisisClient from "@/components/compartido/AnalisisClient";
import {
  obtenerCategoriasCompartidas,
  obtenerHogar,
  obtenerMovimientos,
} from "@/lib/compartido/datos";
import { hoyArgentina } from "@/lib/compartido/fechas";
import { obtenerDolarMEP } from "@/lib/valuacion";

export default async function AnalisisPage() {
  const hogar = await obtenerHogar();
  if (!hogar) return null;
  const [movimientos, categorias, mep] = await Promise.all([
    obtenerMovimientos(),
    obtenerCategoriasCompartidas(),
    obtenerDolarMEP(),
  ]);
  return (
    <AnalisisClient
      hogar={hogar}
      movimientos={movimientos}
      categorias={categorias}
      hoy={hoyArgentina()}
      mep={mep}
    />
  );
}
