"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import type { Moneda } from "@/lib/types";
import {
  eliminarMovimiento,
  guardarMovimiento,
  type EstadoForm,
} from "@/lib/actions/compartido";
import type { Hogar, Movimiento } from "@/lib/compartido/tipos";
import { BotonBorrar, CAMPO, CampoMonto, Opciones } from "./Campos";

const inicialForm: EstadoForm = { error: null };

export default function FormPago({
  hogar,
  hoy,
  inicial,
  sugerido,
  onListo,
}: {
  hogar: Hogar;
  hoy: string;
  inicial?: Movimiento;
  sugerido?: { pagador: string; monto: number; moneda: Moneda };
  onListo: () => void;
}) {
  const { yo, otro } = hogar;
  const [estado, accion, guardando] = useActionState(
    guardarMovimiento,
    inicialForm
  );
  const [borrando, iniciar] = useTransition();
  const base = inicial?.monto ?? sugerido?.monto;
  const [monto, setMonto] = useState(base ? String(base).replace(".", ",") : "");
  const [moneda, setMoneda] = useState<Moneda>(
    inicial?.moneda ?? sugerido?.moneda ?? "ARS"
  );
  const [pagador, setPagador] = useState(
    inicial?.pagado_por ?? sugerido?.pagador ?? yo.id
  );
  const [confirmando, setConfirmando] = useState(false);

  useEffect(() => {
    if (estado.ok) onListo();
  }, [estado, onListo]);

  if (!otro) return null;

  return (
    <form action={accion} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={inicial?.id ?? ""} />
      <input type="hidden" name="tipo" value="pago" />
      <input type="hidden" name="pagado_por" value={pagador} />
      <Opciones
        etiqueta="¿Quién le pagó a quién?"
        valor={pagador}
        onCambio={setPagador}
        opciones={[
          { valor: yo.id, texto: `Yo → ${otro.nombre}` },
          { valor: otro.id, texto: `${otro.nombre} → yo` },
        ]}
      />
      <CampoMonto
        monto={monto}
        moneda={moneda}
        onMonto={setMonto}
        onMoneda={setMoneda}
      />
      <input
        name="descripcion"
        aria-label="Nota"
        placeholder="Nota (opcional)"
        defaultValue={inicial?.descripcion}
        className={CAMPO}
      />
      <input
        type="date"
        name="fecha"
        required
        aria-label="Fecha"
        defaultValue={inicial?.fecha ?? hoy}
        className={CAMPO}
      />
      {estado.error && (
        <p className="text-sm text-copper" role="alert">
          {estado.error}
        </p>
      )}
      <button
        type="submit"
        disabled={guardando || borrando}
        className="rounded-xl bg-gold py-3 font-medium text-ink disabled:opacity-60"
      >
        {guardando ? "Guardando…" : "Registrar pago"}
      </button>
      {inicial && (
        <BotonBorrar
          confirmando={confirmando}
          onPedir={() => setConfirmando(true)}
          onConfirmar={() =>
            iniciar(async () => {
              await eliminarMovimiento(inicial.id);
              onListo();
            })
          }
        />
      )}
    </form>
  );
}
