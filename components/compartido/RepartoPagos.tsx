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
  const puesto = hogar.miembros.map((p) => ({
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
    <div className="mt-4">
      <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
        {puesto.map(
          (p) =>
            p.total > 0 && (
              <div
                key={p.persona.id}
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
          <li key={p.persona.id} className="min-w-0">
            <span
              className="mr-1.5 inline-block h-2 w-2 rounded-full"
              style={{ background: p.persona.color }}
              aria-hidden="true"
            />
            {p.persona.id === hogar.yo.id ? "Pusiste" : `Puso ${p.persona.nombre}`}{" "}
            <span className="text-paper">
              {Math.round((p.total / suma) * 100)}%
            </span>
            <span className="font-mono-num block pl-3.5">{plata(p.total)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
