import type { Opcion } from "@/lib/super/calculo";

/** Diferencia entre dos montos tal como se ven, sin centavos: así la cuenta cierra. */
export const resta = (a: number, b: number) => Math.round(a) - Math.round(b);

/** Lo que ahorra la recomendada contra lo más barato sin usar promos. */
export const ahorroPorPromo = (ranking: Opcion[]) =>
  resta(Math.min(...ranking.map((o) => o.habitual + o.completar)), ranking[0].comparable);

/** Si todos los días salen igual, no hay ninguno para destacar. */
export const hayMejorDia = (porDia: Opcion[], mejor: Opcion) =>
  porDia.some((d) => d.comparable !== mejor.comparable);
