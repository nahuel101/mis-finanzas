import PromosClient from "@/components/super/PromosClient";
import { hoyArgentina } from "@/lib/compartido/fechas";
import { obtenerMedios, obtenerPromos, obtenerUsados } from "@/lib/super/datos";

export const maxDuration = 30;

export default async function PromosPage() {
  const [{ promos, fallas }, medios, usados] = await Promise.all([
    obtenerPromos(),
    obtenerMedios(),
    obtenerUsados(),
  ]);
  return (
    <PromosClient
      promos={promos}
      medios={medios}
      usados={usados}
      fallas={fallas}
      hoy={hoyArgentina()}
    />
  );
}
