import PromosClient from "@/components/super/PromosClient";
import { hoyArgentina } from "@/lib/compartido/fechas";
import { obtenerMedios, obtenerPromos, obtenerSupers, obtenerUsados } from "@/lib/super/datos";

export const maxDuration = 30;

export default async function PromosPage() {
  const [{ promos, avisos, santanderLeidas }, medios, usados, supers] = await Promise.all([
    obtenerPromos(),
    obtenerMedios(),
    obtenerUsados(),
    obtenerSupers(),
  ]);
  return (
    <PromosClient
      promos={promos}
      supers={supers}
      medios={medios}
      usados={usados}
      avisos={avisos}
      santanderLeidas={santanderLeidas}
      hoy={hoyArgentina()}
    />
  );
}
