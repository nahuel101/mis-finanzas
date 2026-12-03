"use client";

import type { Moneda } from "@/lib/types";

export const CAMPO =
  "w-full min-w-0 rounded-lg border border-border bg-ink px-3 py-2.5 text-paper outline-none focus:border-gold";

export function Opciones<T extends string>({
  etiqueta,
  valor,
  opciones,
  onCambio,
}: {
  etiqueta: string;
  valor: T;
  opciones: { valor: T; texto: string }[];
  onCambio: (v: T) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-xs text-mist">{etiqueta}</legend>
      <div className="flex flex-wrap gap-2">
        {opciones.map((o) => (
          <button
            key={o.valor}
            type="button"
            aria-pressed={valor === o.valor}
            onClick={() => onCambio(o.valor)}
            className={`min-h-10 flex-1 whitespace-nowrap rounded-lg border px-3 text-sm transition ${
              valor === o.valor
                ? "border-acento-borde bg-acento-fondo text-gold"
                : "border-border text-mist"
            }`}
          >
            {o.texto}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function CampoMonto({
  monto,
  moneda,
  onMonto,
  onMoneda,
  enfocar,
}: {
  monto: string;
  moneda: Moneda;
  onMonto: (v: string) => void;
  onMoneda: (m: Moneda) => void;
  enfocar?: boolean;
}) {
  return (
    <div className="flex items-stretch gap-2">
      <input
        name="monto"
        inputMode="decimal"
        autoComplete="off"
        required
        autoFocus={enfocar}
        aria-label="Monto"
        placeholder="0"
        value={monto}
        onChange={(e) => onMonto(e.target.value)}
        className={`${CAMPO} font-mono-num text-3xl`}
      />
      <div className="flex shrink-0 overflow-hidden rounded-lg border border-border">
        {(["ARS", "USD"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={moneda === m}
            onClick={() => onMoneda(m)}
            className={`px-3 text-sm ${moneda === m ? "btn-primario" : "bg-ink text-mist"}`}
          >
            {m === "ARS" ? "$" : "US$"}
          </button>
        ))}
      </div>
      <input type="hidden" name="moneda" value={moneda} />
    </div>
  );
}

export function BotonBorrar({
  confirmando,
  onPedir,
  onConfirmar,
}: {
  confirmando: boolean;
  onPedir: () => void;
  onConfirmar: () => void;
}) {
  return (
    <button
      type="button"
      onClick={confirmando ? onConfirmar : onPedir}
      className={`rounded-lg py-2.5 text-sm ${
        confirmando ? "bg-copper font-medium text-ink" : "text-copper"
      }`}
    >
      {confirmando ? "Sí, borrar definitivamente" : "Borrar"}
    </button>
  );
}
