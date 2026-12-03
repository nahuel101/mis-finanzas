"use client";

import { useState } from "react";
import {
  aPesos,
  mesDe,
  nombreMes,
  parteDe,
  porCategoria,
  soloGastos,
  sumarMeses,
  totalPesos,
} from "@/lib/compartido/calculos";
import { fechaCorta, plata, plataCorta } from "@/lib/compartido/formato";
import type {
  CategoriaCompartida,
  Hogar,
  Movimiento,
} from "@/lib/compartido/tipos";
import { Opciones } from "./Campos";
import Icono from "./Icono";
import RepartoPagos from "./RepartoPagos";

type Periodo = "1" | "3" | "12" | "todo";
type Vista = "total" | "mio";

export default function AnalisisClient({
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
  const gastos = soloGastos(movimientos, categorias);
  const actual = mesDe(hoy);
  const primero = gastos.reduce(
    (min, m) => (mesDe(m.fecha) < min ? mesDe(m.fecha) : min),
    actual
  );

  const [mes, setMes] = useState(actual);
  const [periodo, setPeriodo] = useState<Periodo>("1");
  const [vista, setVista] = useState<Vista>("total");
  const [abierta, setAbierta] = useState<string | null>(null);
  const persona = vista === "mio" ? hogar.yo.id : undefined;

  // Meses incluidos en el período, terminando en el mes elegido.
  const largo =
    periodo === "todo" ? Number.POSITIVE_INFINITY : Number(periodo);
  const desde = periodo === "todo" ? primero : sumarMeses(mes, 1 - largo);
  const hasta = periodo === "todo" ? actual : mes;
  const entre = (a: string, b: string) =>
    gastos.filter((m) => mesDe(m.fecha) >= a && mesDe(m.fecha) <= b);

  const seleccion = entre(desde, hasta);
  const previos =
    periodo === "todo"
      ? []
      : entre(sumarMeses(desde, -largo), sumarMeses(desde, -1));
  const total = totalPesos(seleccion, mep, persona);
  const totalPrevio = totalPesos(previos, mep, persona);
  const cambio = totalPrevio
    ? Math.round(((total - totalPrevio) / totalPrevio) * 100)
    : null;

  const ranking = porCategoria(seleccion, mep, persona);
  const anteriores = new Map(
    porCategoria(previos, mep, persona).map((c) => [c.categoriaId, c.total])
  );
  const maximo = ranking[0]?.total ?? 1;

  // Evolución: los 12 meses que terminan en el mes actual o el elegido.
  const fin = mes > sumarMeses(actual, -12) ? actual : mes;
  const serie = Array.from({ length: 12 }, (_, i) => {
    const m = sumarMeses(fin, i - 11);
    return { mes: m, total: totalPesos(entre(m, m), mep, persona) };
  });
  const tope = Math.max(...serie.map((s) => s.total), 1);
  const conDatos = serie.filter((s) => s.total > 0 && s.mes < actual);
  const promedio = conDatos.length
    ? conDatos.reduce((a, s) => a + s.total, 0) / conDatos.length
    : null;

  const titulo =
    periodo === "todo"
      ? "Todo"
      : periodo === "1"
        ? nombreMes(mes).replace(" de ", " ")
        : `${nombreMes(desde, true)} a ${nombreMes(hasta, true).toLowerCase()}`;

  // Resumen en una frase: lo nuevo y el cambio más grande entre las principales.
  const nombreDe = (id: string) =>
    categorias.find((c) => c.id === id)?.nombre ?? "Otros";
  const frases: string[] = [];
  if (previos.length > 0) {
    const principales = ranking.slice(0, 5);
    const nueva = principales.find((r) => !anteriores.has(r.categoriaId));
    if (nueva) {
      frases.push(
        `${nombreDe(nueva.categoriaId)} no tuvo gastos en el período anterior.`
      );
    }
    const cambios = principales
      .filter((r) => anteriores.has(r.categoriaId))
      .map((r) => {
        const antes = anteriores.get(r.categoriaId)!;
        return {
          id: r.categoriaId,
          pct: Math.round(((r.total - antes) / antes) * 100),
        };
      })
      .filter((c) => Math.abs(c.pct) >= 5)
      .sort((x, y) => Math.abs(y.pct) - Math.abs(x.pct));
    if (cambios[0]) {
      frases.push(
        `${nombreDe(cambios[0].id)} ${cambios[0].pct > 0 ? "subió" : "bajó"} ${Math.abs(cambios[0].pct)}%.`
      );
    }
  }
  const flecha =
    "flex h-9 w-9 items-center justify-center disabled:text-mist-dim";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg font-medium text-paper">Análisis</h1>
        <div className="flex items-center text-xs text-mist">
          {periodo !== "todo" && (
            <button
              type="button"
              aria-label="Mes anterior"
              disabled={mes <= primero}
              onClick={() => setMes(sumarMeses(mes, -1))}
              className={flecha}
            >
              <Icono nombre="anterior" />
            </button>
          )}
          <span className="whitespace-nowrap">{titulo}</span>
          {periodo !== "todo" && (
            <button
              type="button"
              aria-label="Mes siguiente"
              disabled={mes >= actual}
              onClick={() => setMes(sumarMeses(mes, 1))}
              className={flecha}
            >
              <Icono nombre="siguiente" />
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Opciones
          etiqueta="Período"
          valor={periodo}
          onCambio={(p) => {
            setPeriodo(p);
            setAbierta(null);
          }}
          opciones={[
            { valor: "1", texto: "Mes" },
            { valor: "3", texto: "3 meses" },
            { valor: "12", texto: "12 meses" },
            { valor: "todo", texto: "Todo" },
          ]}
        />
        {hogar.otro && (
          <Opciones
            etiqueta="Mostrar"
            valor={vista}
            onCambio={setVista}
            opciones={[
              { valor: "total", texto: "Gasto de los dos" },
              { valor: "mio", texto: "Solo mi parte" },
            ]}
          />
        )}
      </div>

      <section className="rounded-xl border border-border p-3">
        <p className="text-xs text-mist">Total gastado</p>
        <p className="font-mono-num text-2xl font-medium text-paper">
          {plata(total)}
        </p>
        {cambio !== null && (
          <p className="text-xs text-mist">
            {Math.abs(cambio)}% {cambio > 0 ? "más" : "menos"} que el período
            anterior
            {periodo === "1" && mes === actual ? " (mes en curso)" : ""}
          </p>
        )}
        {hogar.otro && vista === "total" && (
          <RepartoPagos hogar={hogar} gastos={seleccion} mep={mep} />
        )}
      </section>

      <section>
        <h2 className="sr-only">En qué se gasta más</h2>
        {ranking.length === 0 && (
          <p className="py-4 text-center text-sm text-mist-dim">
            No hay gastos en este período.
          </p>
        )}
        <ol className="flex flex-col">
          {ranking.map((r) => {
            const c = categorias.find((x) => x.id === r.categoriaId);
            const antes = anteriores.get(r.categoriaId);
            const delta = antes
              ? Math.round(((r.total - antes) / antes) * 100)
              : null;
            const detalle = seleccion
              .filter((m) => m.categoria_id === r.categoriaId)
              .sort((a, b) => b.fecha.localeCompare(a.fecha));
            const abierto = abierta === r.categoriaId;
            return (
              <li key={r.categoriaId}>
                <button
                  type="button"
                  aria-expanded={abierto}
                  onClick={() => setAbierta(abierto ? null : r.categoriaId)}
                  className="w-full py-2 text-left"
                >
                  <span className="flex items-center justify-between gap-2 text-sm text-paper">
                    <span className="flex min-w-0 items-center gap-2">
                      <Icono nombre={c?.icono} />
                      <span className="truncate">{c?.nombre}</span>
                    </span>
                    <span className="font-mono-num shrink-0">
                      {plata(r.total)} · {Math.round((r.total / total) * 100)}%
                    </span>
                  </span>
                  <span className="mt-1 block h-1.5 rounded-full bg-surface-2">
                    <span
                      className="block h-1.5 rounded-full bg-relleno"
                      style={{ width: `${Math.max(2, (r.total / maximo) * 100)}%` }}
                    />
                  </span>
                </button>
                {abierto && (
                  <div className="mb-2 rounded-xl border border-border px-3 py-1">
                    <p className="border-b border-border py-1.5 text-xs text-mist">
                      {detalle.length}{" "}
                      {detalle.length === 1 ? "gasto" : "gastos"}
                      {periodo !== "todo" &&
                        (delta === null
                          ? " · sin gasto antes"
                          : delta === 0
                            ? " · igual que antes"
                            : ` · ${Math.abs(delta)}% ${delta > 0 ? "más" : "menos"} que antes`)}
                    </p>
                    <ul>
                      {detalle.map((m) => (
                        <li
                          key={m.id}
                          className="flex justify-between gap-2 py-1.5 text-xs"
                        >
                          <span className="truncate text-mist">
                            {fechaCorta(m.fecha)} · {m.descripcion}
                          </span>
                          <span className="font-mono-num shrink-0 text-paper">
                            {plata(
                              aPesos(
                                m,
                                persona ? parteDe(m, persona) : m.monto,
                                mep
                              )
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      {frases.length > 0 && (
        <p className="rounded-xl border border-acento-borde bg-acento-fondo p-3 text-sm text-gold">
          {frases.join(" ")}
        </p>
      )}

      <section className="rounded-xl border border-border p-3">
        <h2 className="text-sm font-medium text-paper">Mes a mes</h2>
        <p className="mb-3 text-xs text-mist">
          {promedio ? `Promedio ${plata(promedio)} · ` : ""}tocá un mes para
          verlo
        </p>
        <div className="flex h-40 items-end gap-0.5">
          {serie.map((s) => {
            const elegido = s.mes === mes;
            return (
              <button
                key={s.mes}
                type="button"
                title={`${nombreMes(s.mes)}: ${plata(s.total)}`}
                aria-label={`${nombreMes(s.mes)}: ${plata(s.total)}`}
                onClick={() => {
                  setMes(s.mes);
                  setPeriodo("1");
                  setAbierta(null);
                }}
                className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end"
              >
                <span className="mb-1 h-4 whitespace-nowrap text-[10px] text-paper">
                  {elegido ? plataCorta(s.total) : ""}
                </span>
                <span
                  className={`block w-full max-w-6 rounded-t ${elegido ? "bg-relleno" : "bg-gold-dim group-hover:bg-relleno"}`}
                  style={{ height: `${(s.total / tope) * 100}px` }}
                />
                <span
                  className={`mt-1 text-[10px] ${elegido ? "text-paper" : "text-mist"}`}
                >
                  {nombreMes(s.mes, true).charAt(0)}
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-1 flex justify-between text-[10px] text-mist">
          <span>{nombreMes(serie[0].mes)}</span>
          <span>{nombreMes(serie[11].mes)}</span>
        </p>
      </section>

      <p className="text-center text-xs text-mist-dim">
        Todo en pesos. Los gastos en dólares se convierten al MEP de su fecha.
        No incluye pagos ni préstamos.
      </p>
    </div>
  );
}
