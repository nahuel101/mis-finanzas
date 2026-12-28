"use client";

import { useOptimistic, useState, useTransition } from "react";
import { cambiarSuper } from "@/lib/actions/super";
import { SUPERS, nombreSuper } from "@/lib/super/tipos";
import type { SuperId } from "@/lib/super/tipos";
import Insignia from "./Insignia";

/** Con qué súper se compara. Los que no están marcados no se consultan. */
export default function ElegirSupers({
  elegidos,
}: {
  elegidos: SuperId[];
}) {
  const [abierto, setAbierto] = useState(false);
  const [activos, setActivos] = useOptimistic(
    elegidos,
    (lista, { id, activo }: { id: SuperId; activo: boolean }) =>
      activo ? [...lista, id] : lista.filter((x) => x !== id)
  );
  const [pendiente, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (!abierto) {
    return (
      <p className="flex flex-wrap items-center gap-x-2 text-sm text-mist">
        <span>
          Comparando en{" "}
          <span className="font-medium text-paper">
            {elegidos.length === SUPERS.length
              ? `los ${SUPERS.length} súper`
              : elegidos.map(nombreSuper).join(", ")}
          </span>
        </span>
        <button
          type="button"
          onClick={() => setAbierto(true)}
          className="min-h-11 px-1 font-semibold text-gold lg:min-h-8"
        >
          Cambiar
        </button>
      </p>
    );
  }

  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium text-paper">
        Comparar en{" "}
        <span className="font-normal text-mist">
          {pendiente ? "· Actualizando…" : "· Marcá los que te quedan cerca"}
        </span>{" "}
        <button
          type="button"
          onClick={() => setAbierto(false)}
          className="min-h-11 px-1 font-semibold text-gold lg:min-h-8"
        >
          Listo
        </button>
      </legend>
      <div className="flex flex-wrap gap-2">
        {SUPERS.map(({ id, nombre }) => {
          const activo = activos.includes(id);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={activo}
              aria-label={nombre}
              onClick={() => {
                if (activo && activos.length === 1) {
                  setError("Tiene que quedar al menos un súper.");
                  return;
                }
                iniciar(async () => {
                  setActivos({ id, activo: !activo });
                  setError((await cambiarSuper(id, !activo)).error);
                });
              }}
              className={`flex min-h-11 items-center gap-1.5 rounded-full border-2 px-3 text-sm ${
                activo
                  ? "border-gold bg-acento-fondo text-gold"
                  : "border-dashed border-border text-mist hover:text-paper"
              }`}
            >
              {activo ? (
                <>
                  <span aria-hidden>✓</span>
                  <Insignia id={id} />
                </>
              ) : (
                <s>{nombre}</s>
              )}
            </button>
          );
        })}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-copper">
          {error}
        </p>
      )}
    </fieldset>
  );
}
