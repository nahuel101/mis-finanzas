"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import Modal from "@/components/Modal";
import type { Moneda } from "@/lib/types";
import { registrarRecurrente } from "@/lib/actions/compartido";
import {
  mesDe,
  nombreMes,
  porCategoria,
  saldoDe,
  soloGastos,
  sumarMeses,
  totalPesos,
} from "@/lib/compartido/calculos";
import { plata } from "@/lib/compartido/formato";
import type {
  CategoriaCompartida,
  Hogar,
  Movimiento,
  Pendiente,
} from "@/lib/compartido/tipos";
import FormPago from "./FormPago";
import Icono from "./Icono";
import ListaMovimientos from "./ListaMovimientos";
import RepartoPagos from "./RepartoPagos";

export default function InicioClient({
  hogar,
  movimientos,
  categorias,
  pendientes,
  fijas,
  hoy,
  mep,
}: {
  hogar: Hogar;
  movimientos: Movimiento[];
  categorias: CategoriaCompartida[];
  pendientes: Pendiente[];
  /** categorías de los gastos mensuales fijos */
  fijas: string[];
  hoy: string;
  mep: number | null;
}) {
  const { yo, otro } = hogar;
  const [saldando, setSaldando] = useState<{
    pagador: string;
    monto: number;
    moneda: Moneda;
  } | null>(null);
  const cerrar = useCallback(() => setSaldando(null), []);

  const saldo = saldoDe(movimientos, yo.id);
  const deudas = (["ARS", "USD"] as const).filter(
    (m) => Math.abs(saldo[m]) >= 0.01
  );

  const mes = mesDe(hoy);
  const anterior = sumarMeses(mes, -1);
  const gastos = soloGastos(movimientos, categorias);
  const delMes = gastos.filter((m) => mesDe(m.fecha) === mes);
  const total = totalPesos(delMes, mep);
  // Comparación justa: mismo tramo del mes anterior y sin los gastos fijos
  // (alquiler), que si no tapan todo lo demás.
  const dia = hoy.slice(8);
  const variables = (lista: Movimiento[]) =>
    lista.filter((m) => !fijas.includes(m.categoria_id ?? ""));
  const base = totalPesos(variables(delMes), mep);
  const baseAnterior = totalPesos(
    variables(
      gastos.filter(
        (m) => mesDe(m.fecha) === anterior && m.fecha.slice(8) <= dia
      )
    ),
    mep
  );
  const cambio = baseAnterior
    ? Math.round(((base - baseAnterior) / baseAnterior) * 100)
    : null;
  const nombreAnterior = nombreMes(anterior).split(" ")[0].toLowerCase();

  // Tarjeta de saldo: se tiñe según la deuda principal.
  const principal = deudas[0] ? saldo[deudas[0]] : 0;
  const tono =
    principal > 0
      ? "border-sage-borde bg-sage-fondo"
      : principal < 0
        ? "border-copper-borde bg-copper-fondo"
        : "border-border";
  const top = porCategoria(delMes, mep).slice(0, 3);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-lg font-medium text-paper">Inicio</h1>
        <div className="flex min-w-0 items-center gap-1">
          <p className="truncate text-xs text-mist">
            {otro ? `${yo.nombre} y ${otro.nombre}` : yo.nombre}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            aria-label="Actualizar"
            className="-mr-2 flex h-10 w-10 shrink-0 items-center justify-center text-mist hover:text-gold"
          >
            <Icono nombre="actualizar" />
          </button>
        </div>
      </div>

      {!otro && (
        <Link
          href="/cuenta"
          className="rounded-xl border border-acento-borde bg-acento-fondo p-3 text-sm text-gold"
        >
          Falta crear la cuenta de tu pareja para empezar a compartir gastos.
          Crearla →
        </Link>
      )}

      {otro && (
        <section className={`rounded-xl border p-3 ${tono}`}>
          {deudas.length === 0 ? (
            <>
              <p className="text-xs text-mist">Entre vos y {otro.nombre}</p>
              <p className="mt-1 text-xl font-medium text-sage">
                Están a mano
              </p>
            </>
          ) : (
            <ul className="flex flex-col gap-3">
              {deudas.map((moneda) => {
                const aFavor = saldo[moneda] > 0;
                const color = aFavor ? "text-sage" : "text-copper";
                return (
                  <li key={moneda}>
                    <p className="text-xs text-mist">
                      {aFavor
                        ? `${otro.nombre} te debe`
                        : `Le debés a ${otro.nombre}`}
                    </p>
                    <div className="flex items-center justify-between gap-3">
                      <p className={`font-mono-num text-3xl font-medium ${color}`}>
                        {plata(Math.abs(saldo[moneda]), moneda)}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setSaldando({
                            pagador: aFavor ? otro.id : yo.id,
                            monto: Math.abs(saldo[moneda]),
                            moneda,
                          })
                        }
                        className="shrink-0 rounded-lg border border-mist-dim px-3 py-2 text-xs text-paper"
                      >
                        Saldar
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {deudas.length === 1 && (
            <p className="mt-1 text-xs text-mist">
              {deudas[0] === "ARS" ? "US$ 0 en dólares" : "$ 0 en pesos"}
            </p>
          )}
        </section>
      )}

      {pendientes.map(({ recurrente: r, periodo }) => (
        <form
          key={r.id + periodo}
          action={registrarRecurrente}
          className="rounded-xl border border-acento-borde p-3"
        >
          <input type="hidden" name="recurrente_id" value={r.id} />
          <input type="hidden" name="periodo" value={periodo} />
          <p className="text-sm text-paper">
            {r.descripcion} de {nombreMes(mesDe(periodo)).toLowerCase()} ·{" "}
            <span className="font-mono-num">{plata(r.monto, r.moneda)}</span>
          </p>
          <p className="mb-3 text-xs text-mist">
            ¿Quién lo pagó? Se divide a medias.
          </p>
          <div className="flex flex-wrap gap-2">
            {[
              { v: yo.id, t: "Yo" },
              ...(otro ? [{ v: otro.id, t: otro.nombre }] : []),
              { v: "ambos", t: "Mitad cada uno" },
            ].map((o) => (
              <button
                key={o.v}
                name="pagado_por"
                value={o.v}
                className="min-h-10 flex-1 rounded-lg border border-border px-3 text-sm text-paper hover:border-gold"
              >
                {o.t}
              </button>
            ))}
          </div>
        </form>
      ))}

      <Link
        href="/analisis"
        className="block rounded-xl border border-border p-3"
      >
        <p className="text-xs text-mist">
          Gastado en {nombreMes(mes).split(" ")[0].toLowerCase()}
        </p>
        <p className="font-mono-num text-2xl font-medium text-paper">
          {plata(total)}
        </p>
        {cambio !== null && (
          <p className="text-xs text-mist">
            {fijas.length > 0 ? "Sin gastos fijos: " : ""}
            {Math.abs(cambio)}% {cambio > 0 ? "más" : "menos"} que en{" "}
            {nombreAnterior} a esta altura
          </p>
        )}
        {otro && total > 0 && (
          <RepartoPagos hogar={hogar} gastos={delMes} mep={mep} />
        )}
        {top.length > 0 && (
          <ul className="mt-3 flex flex-col gap-1.5 border-t border-border pt-3">
            {top.map((t) => {
              const c = categorias.find((x) => x.id === t.categoriaId);
              return (
                <li
                  key={t.categoriaId}
                  className="flex items-center justify-between gap-2 text-sm"
                >
                  <span className="flex min-w-0 items-center gap-2 text-paper">
                    <Icono nombre={c?.icono} />
                    <span className="truncate">{c?.nombre}</span>
                  </span>
                  <span className="font-mono-num shrink-0 text-paper">
                    {plata(t.total)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-3 text-xs text-gold">Ver análisis →</p>
      </Link>

      <section>
        <div className="flex items-center justify-between">
          <p className="text-xs text-mist">Últimos gastos</p>
          <Link href="/gastos" className="py-2 text-xs text-gold">
            Ver todos
          </Link>
        </div>
        {movimientos.length === 0 ? (
          <p className="py-6 text-center text-sm text-mist-dim">
            Tocá + para cargar el primer gasto.
          </p>
        ) : (
          <ListaMovimientos
            movimientos={movimientos.slice(0, 6)}
            hogar={hogar}
            categorias={categorias}
            hoy={hoy}
          />
        )}
      </section>

      <Modal open={saldando !== null} onClose={cerrar} title="Saldar deuda">
        {saldando && (
          <FormPago hogar={hogar} hoy={hoy} sugerido={saldando} onListo={cerrar} />
        )}
      </Modal>
    </div>
  );
}
