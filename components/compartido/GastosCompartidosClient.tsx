"use client";

import { useState } from "react";
import {
  mesDe,
  nombreMes,
  soloGastos,
  totalPesos,
} from "@/lib/compartido/calculos";
import { plata } from "@/lib/compartido/formato";
import type {
  CategoriaCompartida,
  Hogar,
  Movimiento,
} from "@/lib/compartido/tipos";
import { CAMPO } from "./Campos";
import ListaMovimientos from "./ListaMovimientos";

const sinAcentos = (t: string) =>
  t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export default function GastosCompartidosClient({
  hogar,
  movimientos,
  categorias,
  hoy,
  mep,
}: {
  hogar: Hogar;
  movimientos: Movimiento[];
  categorias: CategoriaCompartida[];
  hoy: string;
  mep: number | null;
}) {
  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState("");
  const [pagador, setPagador] = useState("");
  const [limite, setLimite] = useState(4);

  const q = sinAcentos(busqueda.trim());
  const filtrados = movimientos.filter((m) => {
    if (categoria === "pagos") {
      if (m.tipo !== "pago") return false;
    } else if (categoria && m.categoria_id !== categoria) return false;
    if (pagador && (m.pagado_por ?? "ambos") !== pagador) return false;
    return !q || sinAcentos(m.descripcion).includes(q);
  });
  const filtrando = Boolean(q || categoria || pagador);

  const meses = [...new Set(filtrados.map((m) => mesDe(m.fecha)))];
  const visibles = filtrando ? meses : meses.slice(0, limite);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl font-semibold text-paper">Gastos</h1>

      <div className="flex flex-col gap-2">
        <input
          type="search"
          aria-label="Buscar"
          placeholder="Buscar (ej. super, expensas)"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className={CAMPO}
        />
        <div className="flex gap-2">
          <select
            aria-label="Categoría"
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
            className={`${CAMPO} text-sm`}
          >
            <option value="">Todas las categorías</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.icono} {c.nombre}
              </option>
            ))}
            <option value="pagos">💸 Pagos entre ustedes</option>
          </select>
          {hogar.otro && (
            <select
              aria-label="Quién pagó"
              value={pagador}
              onChange={(e) => setPagador(e.target.value)}
              className={`${CAMPO} text-sm`}
            >
              <option value="">Pagó cualquiera</option>
              <option value={hogar.yo.id}>Pagué yo</option>
              <option value={hogar.otro.id}>Pagó {hogar.otro.nombre}</option>
              <option value="ambos">Mitad cada uno</option>
            </select>
          )}
        </div>
      </div>

      {filtrando && (
        <p className="text-sm text-mist">
          {filtrados.length} resultados ·{" "}
          <span className="font-mono-num text-paper">
            {plata(totalPesos(soloGastos(filtrados, categorias), mep))}
          </span>{" "}
          en gastos
        </p>
      )}

      {filtrados.length === 0 && (
        <p className="py-8 text-center text-sm text-mist-dim">
          {filtrando ? "No hay resultados con esos filtros." : "Tocá + para cargar el primer gasto."}
        </p>
      )}

      {visibles.map((mes) => {
        const delMes = filtrados.filter((m) => mesDe(m.fecha) === mes);
        return (
          <section key={mes}>
            <div className="flex items-baseline justify-between border-b border-border pb-1.5">
              <h2 className="text-sm font-semibold text-paper">{nombreMes(mes)}</h2>
              <span className="font-mono-num text-sm text-mist">
                {plata(totalPesos(soloGastos(delMes, categorias), mep))}
              </span>
            </div>
            <ListaMovimientos
              movimientos={delMes}
              hogar={hogar}
              categorias={categorias}
              hoy={hoy}
            />
          </section>
        );
      })}

      {visibles.length < meses.length && (
        <button
          type="button"
          onClick={() => setLimite(limite + 6)}
          className="rounded-xl border border-border py-3 text-sm text-gold"
        >
          Ver meses anteriores
        </button>
      )}
    </div>
  );
}
