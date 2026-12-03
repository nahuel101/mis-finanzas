"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import type { Moneda } from "@/lib/types";
import {
  eliminarMovimiento,
  guardarMovimiento,
  type EstadoForm,
} from "@/lib/actions/compartido";
import { parseMonto } from "@/lib/compartido/calculos";
import { plata } from "@/lib/compartido/formato";
import type {
  CategoriaCompartida,
  Hogar,
  Movimiento,
} from "@/lib/compartido/tipos";
import { BotonBorrar, CAMPO, CampoMonto, Opciones } from "./Campos";

type Reparto = "mitad" | "mio" | "suyo" | "otro";

const inicialForm: EstadoForm = { error: null };

function repartoInicial(m: Movimiento | undefined, yo: string) {
  if (!m?.pagado_por) return { reparto: "mitad" as Reparto, pct: 50 };
  const delOtro = m.parte_otro / m.monto;
  const pct = Math.round((m.pagado_por === yo ? 1 - delOtro : delOtro) * 100);
  const reparto: Reparto =
    pct === 50 ? "mitad" : pct === 100 ? "mio" : pct === 0 ? "suyo" : "otro";
  return { reparto, pct };
}

export default function FormGasto({
  hogar,
  categorias,
  hoy,
  inicial,
  sugerencias,
  onListo,
}: {
  hogar: Hogar;
  categorias: CategoriaCompartida[];
  hoy: string;
  inicial?: Movimiento;
  /** descripción en minúsculas → última categoría usada */
  sugerencias?: Record<string, string>;
  onListo: () => void;
}) {
  const { yo, otro } = hogar;
  const [estado, accion, guardando] = useActionState(
    guardarMovimiento,
    inicialForm
  );
  const [borrando, iniciar] = useTransition();
  const previo = repartoInicial(inicial, yo.id);

  const [monto, setMonto] = useState(
    inicial ? String(inicial.monto).replace(".", ",") : ""
  );
  const [moneda, setMoneda] = useState<Moneda>(inicial?.moneda ?? "ARS");
  const [descripcion, setDescripcion] = useState(inicial?.descripcion ?? "");
  const [categoria, setCategoria] = useState(inicial?.categoria_id ?? "");
  const [elegida, setElegida] = useState(Boolean(inicial));
  const [fecha, setFecha] = useState(inicial?.fecha ?? hoy);
  const [pagador, setPagador] = useState<string>(
    inicial ? (inicial.pagado_por ?? "ambos") : yo.id
  );
  const [reparto, setReparto] = useState<Reparto>(
    otro ? previo.reparto : "mio"
  );
  const [pct, setPct] = useState(String(previo.pct));
  const [repartoTocado, setRepartoTocado] = useState(false);
  const [confirmando, setConfirmando] = useState(false);

  useEffect(() => {
    if (estado.ok) onListo();
  }, [estado, onListo]);

  const miPct =
    reparto === "mitad"
      ? 50
      : reparto === "mio"
        ? 100
        : reparto === "suyo"
          ? 0
          : Number(pct.replace(",", "."));

  const valor = parseMonto(monto);
  const conservar =
    inicial?.pagado_por &&
    !repartoTocado &&
    pagador === inicial.pagado_por &&
    valor === inicial.monto;

  let resumen = "";
  if (otro && valor > 0) {
    if (pagador === "ambos") resumen = "Cada uno pagó su mitad: no cambia el saldo.";
    else if (miPct >= 0 && miPct <= 100) {
      const delOtro = pagador === yo.id ? 100 - miPct : miPct;
      const debe = conservar ? inicial.parte_otro : (valor * delOtro) / 100;
      resumen =
        debe === 0
          ? "No genera deuda."
          : pagador === yo.id
            ? `${otro.nombre} te debe ${plata(debe, moneda)}`
            : `Le debés ${plata(debe, moneda)} a ${otro.nombre}`;
    }
  }

  function cambiarDescripcion(v: string) {
    setDescripcion(v);
    const sugerida = sugerencias?.[v.trim().toLowerCase()];
    if (!elegida && sugerida) setCategoria(sugerida);
  }

  return (
    <form action={accion} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={inicial?.id ?? ""} />
      <input type="hidden" name="tipo" value="gasto" />
      <input type="hidden" name="pagado_por" value={pagador} />
      <input type="hidden" name="categoria_id" value={categoria} />
      <input type="hidden" name="mi_parte" value={String(miPct)} />
      <input
        type="hidden"
        name="parte_exacta"
        value={conservar ? String(inicial.parte_otro) : ""}
      />

      <CampoMonto
        monto={monto}
        moneda={moneda}
        onMonto={setMonto}
        onMoneda={setMoneda}
        enfocar={!inicial}
      />

      <input
        name="descripcion"
        required
        autoComplete="off"
        aria-label="Descripción"
        placeholder="¿En qué fue? (ej. Super)"
        value={descripcion}
        onChange={(e) => cambiarDescripcion(e.target.value)}
        className={CAMPO}
      />

      <fieldset>
        <legend className="mb-1.5 text-xs text-mist">Categoría</legend>
        <div className="grid grid-cols-4 gap-1.5">
          {categorias.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={categoria === c.id}
              onClick={() => {
                setCategoria(c.id);
                setElegida(true);
              }}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-1.5 text-center text-[10px] leading-tight transition ${
                categoria === c.id
                  ? "border-gold bg-gold/15 text-paper"
                  : "border-border text-mist"
              }`}
            >
              <span className="text-xl" aria-hidden="true">
                {c.icono}
              </span>
              {c.nombre}
            </button>
          ))}
        </div>
      </fieldset>

      {otro && (
        <>
          <Opciones
            etiqueta="¿Quién pagó?"
            valor={pagador}
            onCambio={setPagador}
            opciones={[
              { valor: yo.id, texto: "Yo" },
              { valor: otro.id, texto: otro.nombre },
              { valor: "ambos", texto: "Mitad cada uno" },
            ]}
          />
          {pagador !== "ambos" && (
            <Opciones
              etiqueta="¿Cómo se divide?"
              valor={reparto}
              onCambio={(v) => {
                setReparto(v);
                setRepartoTocado(true);
              }}
              opciones={[
                { valor: "mitad", texto: "A medias" },
                { valor: "mio", texto: "Todo mío" },
                { valor: "suyo", texto: `Todo de ${otro.nombre}` },
                { valor: "otro", texto: "Otro %" },
              ]}
            />
          )}
          {pagador !== "ambos" && reparto === "otro" && (
            <label className="flex items-center gap-2 text-sm text-mist">
              Mi parte
              <input
                inputMode="decimal"
                value={pct}
                onChange={(e) => {
                  setPct(e.target.value);
                  setRepartoTocado(true);
                }}
                className={`${CAMPO} w-24`}
              />
              %
            </label>
          )}
        </>
      )}

      <label className="flex flex-col gap-1.5 text-xs text-mist">
        Fecha
        <input
          type="date"
          name="fecha"
          required
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
          className={`${CAMPO} text-base`}
        />
      </label>

      <p className="min-h-5 text-center text-sm text-mist" aria-live="polite">
        {resumen}
      </p>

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
        {guardando ? "Guardando…" : inicial ? "Guardar cambios" : "Agregar gasto"}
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
