"use client";

import { useEffect, useState } from "react";
import { CAMPO } from "@/components/compartido/Campos";
import { plata } from "@/lib/compartido/formato";
import { nombreSuper } from "@/lib/super/tipos";
import type { Encontrado, SuperId } from "@/lib/super/tipos";
import Foto from "./Foto";

type Respuesta = { resultados: Encontrado[]; sinRespuesta: SuperId[] };

/** Busca productos por nombre o código de barras mientras se escribe. */
export default function Buscador({
  soloEn,
  inicial = "",
  accion = "Agregar",
  onElegir,
}: {
  soloEn?: SuperId;
  inicial?: string;
  accion?: string;
  onElegir: (p: Encontrado) => void;
}) {
  const [texto, setTexto] = useState(inicial);
  const [respuesta, setRespuesta] = useState<(Respuesta & { q: string }) | null>(null);
  const [error, setError] = useState<{ q: string } | null>(null);
  const q = texto.trim();
  const activa = q.length >= 3;

  useEffect(() => {
    if (q.length < 3) return;
    const corte = new AbortController();
    const espera = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q, ...(soloEn ? { super: soloEn } : {}) });
        const res = await fetch(`/api/super/buscar?${params}`, { signal: corte.signal });
        if (!res.ok) throw new Error(String(res.status));
        setRespuesta({ q, ...((await res.json()) as Respuesta) });
        setError(null);
      } catch {
        if (!corte.signal.aborted) setError({ q });
      }
    }, 400);
    return () => {
      clearTimeout(espera);
      corte.abort();
    };
  }, [q, soloEn]);

  const escribir = (t: string) => {
    setTexto(t);
    // Al empezar otra búsqueda no tienen que reaparecer los resultados viejos.
    if (t.trim().length < 3) setRespuesta(null);
  };

  const fallo = activa && error?.q === q;
  const buscando = activa && respuesta?.q !== q && !fallo;
  const visibles = activa && !fallo ? (respuesta?.resultados ?? []) : [];

  return (
    <div className="flex flex-col gap-2">
      <input
        type="search"
        aria-label="Buscar un producto"
        placeholder="Buscar producto o código de barras"
        autoComplete="off"
        value={texto}
        onChange={(e) => escribir(e.target.value)}
        className={CAMPO}
      />
      <p className="text-xs text-mist empty:hidden" aria-live="polite">
        {fallo
          ? "No se pudo buscar. Probá de nuevo."
          : buscando
            ? "Buscando en los súper…"
            : activa && visibles.length === 0
              ? "No hay resultados. Probá con menos palabras."
              : activa && respuesta?.sinRespuesta.length
                ? `No respondió: ${respuesta.sinRespuesta.map(nombreSuper).join(", ")}.`
                : ""}
      </p>
      {visibles.length > 0 && (
        <ul
          className={`max-h-96 divide-y divide-border overflow-y-auto rounded-xl border border-border ${buscando ? "opacity-60" : ""}`}
        >
          {visibles.map((p) => (
            <li key={p.codigo}>
              <button
                type="button"
                onClick={() => {
                  escribir("");
                  onElegir(p);
                }}
                className="flex w-full items-center gap-3 p-2.5 text-left hover:bg-surface-2"
              >
                <Foto src={p.imagen} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm text-paper">{p.nombre}</span>
                  <span className="block text-xs text-mist">
                    {plata(p.ofertas[0].precio)}
                    {p.unidad === "kg" && " el kilo"} en {nombreSuper(p.ofertas[0].super)}
                    {p.ofertas.length > 1 && ` · está en ${p.ofertas.length} súper`}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-gold">{accion}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
