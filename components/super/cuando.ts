import { fechaCorta } from "@/lib/compartido/formato";
import { diaSemana, type Opcion } from "@/lib/super/calculo";
import { DIAS_LARGOS } from "@/lib/super/tipos";

export function cuando(fecha: string, hoy: string) {
  const dia = DIAS_LARGOS[diaSemana(fecha)];
  return fecha === hoy ? `hoy, ${dia}` : `el ${dia} ${fechaCorta(fecha)}`;
}

export const cualquierDia = (o: Opcion) =>
  o.evitar === null ? "cualquier día" : `cualquier día menos el ${DIAS_LARGOS[o.evitar]}`;
