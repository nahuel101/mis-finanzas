"use client";

import { useEffect, useState } from "react";
import type { Encontrado, SuperId } from "@/lib/super/tipos";

type Respuesta = { resultados: Encontrado[]; sinRespuesta: SuperId[] };

/** Lo ya buscado en esta visita, para volver a un estante sin esperar. */
const vistas = new Map<string, Respuesta>();

/**
 * Busca en los súper elegidos, o en uno, mientras cambia el texto. Nunca devuelve
 * resultados de otra búsqueda ni de otra elección de súper.
 */
export function useBusqueda(texto: string, soloEn?: SuperId, elegidos?: SuperId[]) {
  const q = texto.trim();
  const activa = q.length >= 3;
  const clave = `${soloEn ?? elegidos?.join() ?? ""}|${q.toLowerCase()}`;
  const [respuesta, setRespuesta] = useState<(Respuesta & { clave: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!activa || vistas.has(clave)) return;
    const corte = new AbortController();
    const espera = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q, ...(soloEn ? { super: soloEn } : {}) });
        const res = await fetch(`/api/super/buscar?${params}`, { signal: corte.signal });
        if (!res.ok) throw new Error(String(res.status));
        const datos = (await res.json()) as Respuesta;
        if (datos.sinRespuesta.length === 0) vistas.set(clave, datos);
        setRespuesta({ clave, ...datos });
        setError(null);
      } catch {
        if (!corte.signal.aborted) setError(clave);
      }
    }, 350);
    return () => {
      clearTimeout(espera);
      corte.abort();
    };
  }, [activa, clave, q, soloEn]);

  const actual = !activa
    ? null
    : (vistas.get(clave) ?? (respuesta?.clave === clave ? respuesta : null));
  const fallo = activa && !actual && error === clave;
  return {
    activa,
    fallo,
    buscando: activa && !actual && !fallo,
    resultados: actual?.resultados ?? [],
    sinRespuesta: actual?.sinRespuesta ?? [],
  };
}
