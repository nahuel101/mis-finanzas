"use client";

import { useCallback, useState } from "react";
import Modal from "@/components/Modal";
import { fechaCorta, plata } from "@/lib/compartido/formato";
import type {
  CategoriaCompartida,
  Hogar,
  Movimiento,
} from "@/lib/compartido/tipos";
import FormGasto from "./FormGasto";
import FormPago from "./FormPago";

export default function ListaMovimientos({
  movimientos,
  hogar,
  categorias,
  hoy,
}: {
  movimientos: Movimiento[];
  hogar: Hogar;
  categorias: CategoriaCompartida[];
  hoy: string;
}) {
  const [editando, setEditando] = useState<Movimiento | null>(null);
  const cerrar = useCallback(() => setEditando(null), []);
  const { yo, otro } = hogar;
  const nombre = (id: string) =>
    id === yo.id ? "Vos" : (otro?.nombre ?? "Tu pareja");

  return (
    <>
      <ul className="flex flex-col divide-y divide-border">
        {movimientos.map((m) => {
          const cat = categorias.find((c) => c.id === m.categoria_id);
          const pago = m.tipo === "pago";
          const mio = m.pagado_por === yo.id;
          return (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => setEditando(m)}
                className="flex w-full items-center gap-3 py-3 text-left"
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-2 text-lg"
                  aria-hidden="true"
                >
                  {pago ? "💸" : (cat?.icono ?? "📌")}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-paper">
                    {pago
                      ? `${nombre(m.pagado_por!)} ${mio ? "pagaste" : "pagó"}`
                      : m.descripcion}
                  </span>
                  <span className="block truncate text-xs text-mist">
                    {fechaCorta(m.fecha)} ·{" "}
                    {pago
                      ? m.descripcion
                      : !m.pagado_por
                        ? "Mitad cada uno"
                        : mio
                          ? "Pagaste vos"
                          : `Pagó ${nombre(m.pagado_por)}`}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="font-mono-num block text-sm text-paper">
                    {plata(m.monto, m.moneda)}
                  </span>
                  {!pago && m.pagado_por && m.parte_otro > 0 && (
                    <span
                      className={`block text-[11px] ${mio ? "text-sage" : "text-copper"}`}
                    >
                      {mio ? "te deben " : "debés "}
                      {plata(m.parte_otro, m.moneda)}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <Modal
        open={editando !== null}
        onClose={cerrar}
        title={editando?.tipo === "pago" ? "Editar pago" : "Editar gasto"}
      >
        {editando?.tipo === "pago" ? (
          <FormPago hogar={hogar} hoy={hoy} inicial={editando} onListo={cerrar} />
        ) : editando ? (
          <FormGasto
            hogar={hogar}
            categorias={categorias}
            hoy={hoy}
            inicial={editando}
            onListo={cerrar}
          />
        ) : null}
      </Modal>
    </>
  );
}
