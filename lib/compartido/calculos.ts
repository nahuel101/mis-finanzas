import type { Moneda } from "@/lib/types";
import type { CategoriaCompartida, Movimiento } from "./tipos";

export const mesDe = (fecha: string) => fecha.slice(0, 7);

export function sumarMeses(mes: string, n: number): string {
  const [y, m] = mes.split("-").map(Number);
  const total = y * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

export function nombreMes(mes: string, corto = false): string {
  const [y, m] = mes.split("-").map(Number);
  const texto = new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("es-AR", {
    month: corto ? "short" : "long",
    ...(corto ? {} : { year: "numeric" }),
    timeZone: "UTC",
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1).replace(".", "");
}

/** Saldo de una persona por moneda. Positivo: le deben. Negativo: debe. */
export function saldoDe(movs: Movimiento[], persona: string) {
  const centavos: Record<Moneda, number> = { ARS: 0, USD: 0 };
  for (const m of movs) {
    if (!m.pagado_por) continue;
    const signo = m.pagado_por === persona ? 1 : -1;
    centavos[m.moneda] += signo * Math.round(m.parte_otro * 100);
  }
  return { ARS: centavos.ARS / 100, USD: centavos.USD / 100 };
}

/** Cuánto del gasto le corresponde a una persona (en la moneda original). */
export function parteDe(m: Movimiento, persona: string): number {
  if (!m.pagado_por) return m.monto / 2;
  return m.pagado_por === persona ? m.monto - m.parte_otro : m.parte_otro;
}

/** Convierte un monto del movimiento a pesos con el MEP de su fecha. */
export function aPesos(m: Movimiento, monto: number, mepActual: number | null) {
  if (m.moneda === "ARS") return monto;
  return monto * (m.cotizacion ?? mepActual ?? 0);
}

/** Solo los gastos que cuentan para los gráficos (sin pagos ni préstamos). */
export function soloGastos(
  movs: Movimiento[],
  categorias: CategoriaCompartida[]
) {
  const excluidas = new Set(
    categorias.filter((c) => !c.es_gasto).map((c) => c.id)
  );
  return movs.filter(
    (m) => m.tipo === "gasto" && !excluidas.has(m.categoria_id ?? "")
  );
}

export function totalPesos(
  movs: Movimiento[],
  mepActual: number | null,
  persona?: string
) {
  return movs.reduce(
    (acc, m) =>
      acc + aPesos(m, persona ? parteDe(m, persona) : m.monto, mepActual),
    0
  );
}

export function porCategoria(
  movs: Movimiento[],
  mepActual: number | null,
  persona?: string
) {
  const mapa = new Map<string, number>();
  for (const m of movs) {
    const valor = aPesos(
      m,
      persona ? parteDe(m, persona) : m.monto,
      mepActual
    );
    const clave = m.categoria_id ?? "";
    mapa.set(clave, (mapa.get(clave) ?? 0) + valor);
  }
  return [...mapa.entries()]
    .map(([categoriaId, total]) => ({ categoriaId, total }))
    .filter((c) => c.total > 0)
    .sort((a, b) => b.total - a.total);
}

/** Interpreta montos escritos a la argentina: "1.979.260,50" o "1300.5". */
export function parseMonto(texto: string): number {
  let t = texto.replace(/[\s$]/g, "");
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  return /^\d+(\.\d+)?$/.test(t) ? Math.round(Number(t) * 100) / 100 : NaN;
}
