import PromosClient from "@/components/super/PromosClient";
import { hoyArgentina } from "@/lib/compartido/fechas";
import { obtenerMedios, obtenerPromos, obtenerUsados } from "@/lib/super/datos";

export const maxDuration = 30;

export default async function PromosPage() {
  const [{ promos, avisos, santanderLeidas }, medios, usados] = await Promise.all([
    obtenerPromos(),
    obtenerMedios(),
    obtenerUsados(),
  ]);
  return (
    <PromosClient
      promos={promos}
      medios={medios}
      usados={usados}
      avisos={avisos}
      santanderLeidas={santanderLeidas}
      hoy={hoyArgentina()}
    />
  );
}
