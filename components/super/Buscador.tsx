"use client";

import { useState } from "react";
import { CAMPO } from "@/components/compartido/Campos";
import { plata } from "@/lib/compartido/formato";
import { esPremium } from "@/lib/super/frescos";
import { leerContenido, porMedida } from "@/lib/super/medida";
import { ordenarParecidos, otroTamano } from "@/lib/super/relevancia";
import { nombreSuper } from "@/lib/super/tipos";
import type { Encontrado, SuperId } from "@/lib/super/tipos";
import Foto from "./Foto";
import { useBusqueda } from "./useBusqueda";

/** Busca productos por nombre o código de barras mientras se escribe. */
export default function Buscador({
  soloEn,
  inicial = "",
  accion = "Agregar",
  parecidoA,
  onElegir,
}: {
  soloEn?: SuperId;
  inicial?: string;
  accion?: string;
  /** Nombre del producto a reemplazar: primero van los más parecidos en nombre y tamaño. */
  parecidoA?: string;
  onElegir: (p: Encontrado) => void;
}) {
  const [texto, setTexto] = useState(inicial);
  const { activa, fallo, buscando, resultados: hallados, sinRespuesta } = useBusqueda(texto, soloEn);
  const tamano = parecidoA ? leerContenido(parecidoA) : null;
  const resultados = parecidoA ? ordenarParecidos(parecidoA, tamano, hallados) : hallados;

  return (
    <div className="flex flex-col gap-2">
      <input
        type="search"
        aria-label="Buscar un producto"
        placeholder="Buscar producto o código de barras"
        autoComplete="off"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        className={CAMPO}
      />
      <p className="text-xs text-mist empty:hidden" aria-live="polite">
        {fallo
          ? "No se pudo buscar. Probá de nuevo."
          : buscando
            ? "Buscando en los súper…"
            : activa && resultados.length === 0
              ? "No hay resultados. Probá con menos palabras."
              : activa && sinRespuesta.length > 0
                ? `No respondió: ${sinRespuesta.map(nombreSuper).join(", ")}.`
                : ""}
      </p>
      {resultados.length > 0 && (
        <ul
          className="max-h-96 divide-y divide-border overflow-y-auto rounded-xl border border-border"
        >
          {resultados.map((p) => {
            const medida = porMedida(p.ofertas[0].precio, p.contenido);
            return (
              <li key={p.codigo}>
                <button
                  type="button"
                  onClick={() => {
                    setTexto("");
                    onElegir(p);
                  }}
                  className="flex w-full items-center gap-3 p-2.5 text-left hover:bg-surface-2"
                >
                  <Foto src={p.imagen} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-paper">{p.nombre}</span>
                    {p.unidad === "kg" && esPremium(p.nombre) && (
                      <span className="block text-xs font-semibold text-gold">Premium</span>
                    )}
                    {otroTamano(tamano, p.contenido) && (
                      <span className="block text-xs text-copper">Es de otro tamaño</span>
                    )}
                    <span className="block text-xs text-mist">
                      {plata(p.ofertas[0].precio)}
                      {p.unidad === "kg" && " el kilo"} en {nombreSuper(p.ofertas[0].super)}
                      {medida && ` · ${plata(medida.precio)} ${medida.largo}`}
                      {p.ofertas.length > 1 && ` · está en ${p.ofertas.length} súper`}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-gold">{accion}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
