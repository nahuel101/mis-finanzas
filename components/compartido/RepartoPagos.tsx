"use client";

import { aPesos } from "@/lib/compartido/calculos";
import { plata } from "@/lib/compartido/formato";
import type { Hogar, Movimiento } from "@/lib/compartido/tipos";

/** Barra de dos tramos: cuánto puso cada persona. */
export default function RepartoPagos({
  hogar,
  gastos,
  mep,
}: {
  hogar: Hogar;
  gastos: Movimiento[];
  mep: number | null;
}) {
  // La pareja primero y quien mira al final.
  const orden = [...hogar.miembros].sort((a) => (a.id === hogar.yo.id ? 1 : -1));
  const puesto = orden.map((p) => ({
    persona: p,
    total: gastos.reduce((acc, m) => {
      const v = aPesos(m, m.monto, mep);
      if (!m.pagado_por) return acc + v / 2;
      return m.pagado_por === p.id ? acc + v : acc;
    }, 0),
  }));
  const suma = puesto.reduce((a, p) => a + p.total, 0);
  if (suma <= 0) return null;

  return (
    <div className="mt-3">
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-surface-2">
        {puesto.map(
          (p) =>
            p.total > 0 && (
              <div
                key={p.persona.id}
                title={plata(p.total)}
                style={{
                  width: `${(p.total / suma) * 100}%`,
                  background: p.persona.color,
                }}
              />
            )
        )}
      </div>
      <ul className="mt-2 flex justify-between gap-3 text-xs text-mist">
        {puesto.map((p) => (
          <li key={p.persona.id} className="flex min-w-0 items-center gap-1.5">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ background: p.persona.color }}
              aria-hidden="true"
            />
            <span className="truncate">
              {p.persona.id === hogar.yo.id ? "Vos" : `Pagó ${p.persona.nombre}`}{" "}
              {Math.round((p.total / suma) * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
