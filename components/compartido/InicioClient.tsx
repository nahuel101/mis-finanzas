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
import ListaMovimientos from "./ListaMovimientos";
import RepartoPagos from "./RepartoPagos";

export default function InicioClient({
  hogar,
  movimientos,
  categorias,
  pendientes,
  hoy,
  mep,
}: {
  hogar: Hogar;
  movimientos: Movimiento[];
  categorias: CategoriaCompartida[];
  pendientes: Pendiente[];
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
  // Comparación justa: el mes anterior hasta el mismo día.
  const dia = hoy.slice(8);
  const totalAnterior = totalPesos(
    gastos.filter(
      (m) => mesDe(m.fecha) === anterior && m.fecha.slice(8) <= dia
    ),
    mep
  );
  const cambio = totalAnterior
    ? Math.round(((total - totalAnterior) / totalAnterior) * 100)
    : null;
  const top = porCategoria(delMes, mep).slice(0, 3);

  return (
    <div className="flex flex-col gap-4">
      {!otro && (
        <Link
          href="/cuenta"
          className="rounded-2xl border border-gold bg-gold/10 p-4 text-sm text-paper"
        >
          Falta crear la cuenta de tu pareja para empezar a compartir gastos.{" "}
          <span className="text-gold">Crearla →</span>
        </Link>
      )}

      {otro && (
        <section className="rounded-2xl border border-border bg-surface p-5">
          {deudas.length === 0 ? (
            <>
              <p className="text-sm text-mist">Entre vos y {otro.nombre}</p>
              <p className="font-display mt-1 text-2xl font-semibold text-sage">
                Están a mano ✓
              </p>
            </>
          ) : (
            <ul className="flex flex-col gap-4">
              {deudas.map((moneda) => {
                const aFavor = saldo[moneda] > 0;
                return (
                  <li key={moneda} className="flex items-end justify-between gap-3">
                    <div>
                      <p className="text-sm text-mist">
                        {aFavor
                          ? `${otro.nombre} te debe`
                          : `Le debés a ${otro.nombre}`}
                      </p>
                      <p
                        className={`font-mono-num text-3xl ${aFavor ? "text-sage" : "text-copper"}`}
                      >
                        {plata(Math.abs(saldo[moneda]), moneda)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setSaldando({
                          pagador: aFavor ? otro.id : yo.id,
                          monto: Math.abs(saldo[moneda]),
                          moneda,
                        })
                      }
                      className="rounded-full border border-gold px-4 py-2 text-sm text-gold"
                    >
                      Saldar
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {pendientes.map(({ recurrente: r, periodo }) => (
        <form
          key={r.id + periodo}
          action={registrarRecurrente}
          className="rounded-2xl border border-gold/50 bg-surface p-4"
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
        className="block rounded-2xl border border-border bg-surface p-5"
      >
        <p className="text-sm text-mist">
          Gastado en {nombreMes(mes).toLowerCase()}
        </p>
        <p className="font-mono-num mt-1 text-3xl text-paper">{plata(total)}</p>
        {cambio !== null && (
          <p className="mt-1 text-xs text-mist">
            <span className={cambio > 0 ? "text-copper" : "text-sage"}>
              {cambio > 0 ? "▲" : "▼"} {Math.abs(cambio)}%
            </span>{" "}
            contra {nombreMes(anterior).split(" ")[0].toLowerCase()} a esta
            altura
          </p>
        )}
        {otro && total > 0 && (
          <RepartoPagos hogar={hogar} gastos={delMes} mep={mep} />
        )}
        {top.length > 0 && (
          <ul className="mt-4 flex flex-col gap-1.5 border-t border-border pt-3">
            {top.map((t) => {
              const c = categorias.find((x) => x.id === t.categoriaId);
              return (
                <li
                  key={t.categoriaId}
                  className="flex justify-between gap-2 text-sm"
                >
                  <span className="truncate text-mist">
                    {c?.icono} {c?.nombre}
                  </span>
                  <span className="font-mono-num shrink-0 text-paper">
                    {plata(t.total)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-3 text-sm text-gold">Ver análisis →</p>
      </Link>

      <section>
        <div className="flex items-center justify-between">
          <p className="text-sm text-mist">Últimos movimientos</p>
          <Link href="/gastos" className="py-2 text-sm text-gold">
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
