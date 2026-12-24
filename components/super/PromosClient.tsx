"use client";

import { useOptimistic, useState, useTransition } from "react";
import Insignia from "./Insignia";
import Modal from "@/components/Modal";
import { CAMPO } from "@/components/compartido/Campos";
import {
  cambiarMedio,
  eliminarPromo,
  guardarPromo,
  guardarUsado,
  type PromoNueva,
} from "@/lib/actions/super";
import { parseMonto } from "@/lib/compartido/calculos";
import { fechaCorta, plata } from "@/lib/compartido/formato";
import { DIAS, MEDIOS, SUPERS, nombreMedio } from "@/lib/super/tipos";
import type { MedioId, Promo, SuperId } from "@/lib/super/tipos";

const ORDEN_DIAS = [1, 2, 3, 4, 5, 6, 0];

export default function PromosClient({
  promos,
  supers,
  medios,
  usados,
  avisos,
  santanderLeidas,
  hoy,
}: {
  promos: Promo[];
  /** Los elegidos para comparar. */
  supers: SuperId[];
  medios: MedioId[];
  usados: Record<string, number>;
  avisos: string[];
  /** Cuándo se leyeron las de Santander. */
  santanderLeidas: string | null;
  hoy: string;
}) {
  const [activos, setActivos] = useOptimistic(medios);
  const [, iniciar] = useTransition();
  const [agregando, setAgregando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <fieldset>
        <legend className="mb-3 text-xl font-bold text-paper">Mis medios de pago</legend>
        <div className="flex flex-wrap gap-2">
          {MEDIOS.map((m) => {
            const activo = activos.includes(m.id);
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={activo}
                onClick={() =>
                  iniciar(async () => {
                    setActivos(
                      activo ? activos.filter((x) => x !== m.id) : [...activos, m.id]
                    );
                    setError((await cambiarMedio(m.id, !activo)).error);
                  })
                }
                className={`min-h-11 rounded-full border-2 px-5 text-sm font-semibold ${
                  activo ? "border-gold bg-acento-fondo text-gold" : "border-border bg-surface text-mist"
                }`}
              >
                {activo && "✓ "}
                {m.nombre}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-mist">Los marca cada uno: solo valen para tu cuenta.</p>
      </fieldset>

      {(avisos.length > 0 || error) && (
        <p role="alert" className="text-sm text-copper">
          {error ?? avisos.join(" ")}
        </p>
      )}

      <section>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-xl font-bold text-paper">Promos vigentes</h2>
          <button type="button" onClick={() => setAgregando(true)} className="text-sm text-gold">
            Agregar otra
          </button>
        </div>
        <p className="mb-3 mt-1 text-xs text-mist">
          Son las de los súper que elegiste en Comprar. Se leen de los sitios de Santander y Coto.
          {santanderLeidas &&
            ` Las de Santander, el ${new Date(santanderLeidas).toLocaleDateString("es-AR", {
              day: "numeric",
              month: "short",
              timeZone: "America/Argentina/Buenos_Aires",
            })}.`}{" "}
          Confirmá en la app del banco antes de pagar.
        </p>
        <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {SUPERS.flatMap((s) =>
            promos
              .filter((p) => p.super === s.id)
              .map((p) => (
                <Tarjeta
                  key={p.clave}
                  promo={p}
                  usado={usados[p.clave] ?? 0}
                  disponible={p.medios.every((m) => activos.includes(m))}
                  onError={setError}
                />
              ))
          )}
        </ul>
      </section>

      <Modal open={agregando} onClose={() => setAgregando(false)} title="Agregar promo">
        <FormPromo hoy={hoy} supers={supers} onListo={() => setAgregando(false)} />
      </Modal>
    </div>
  );
}

function Tarjeta({
  promo: p,
  usado,
  disponible,
  onError,
}: {
  promo: Promo;
  usado: number;
  disponible: boolean;
  onError: (e: string | null) => void;
}) {
  const [, iniciar] = useTransition();
  const [texto, setTexto] = useState(usado ? String(usado).replace(".", ",") : "");
  const [errorUsado, setErrorUsado] = useState<string | null>(null);
  const [borrando, setBorrando] = useState(false);
  const guardar = () => {
    const n = texto.trim() ? parseMonto(texto) : 0;
    if (Number.isNaN(n)) return setErrorUsado("Ingresá un monto válido.");
    if (p.tope && n > p.tope) {
      return setErrorUsado(`El tope es ${plata(p.tope)}. Si ya lo usaste todo, poné ese monto.`);
    }
    setErrorUsado(null);
    if (n !== usado) iniciar(async () => onError((await guardarUsado(p.clave, n)).error));
  };
  return (
    <li
      className={`flex flex-col gap-2 overflow-hidden rounded-2xl border border-border bg-surface p-4 text-sm ${disponible && !p.condicion ? "" : "opacity-60"}`}
    >
      <div className="-mx-4 -mt-4 mb-1 flex items-center justify-between gap-3 border-b-2 border-dashed border-cartel-tinta/40 bg-cartel px-4 py-3 text-cartel-tinta">
        <div className="min-w-0">
          <Insignia id={p.super} className="text-sm" />
          <p className="mt-1 font-medium">{p.nombre}</p>
        </div>
        <p className="shrink-0 text-4xl font-extrabold leading-none tracking-tight">
          {p.porcentaje}%
        </p>
      </div>
      <p className="flex gap-1" aria-label="Días">
        {ORDEN_DIAS.map((d) => {
          const vale = p.dias.length === 0 || p.dias.includes(d);
          return (
            <span
              key={d}
              className={`rounded px-1.5 py-0.5 text-xs ${vale ? "bg-acento-fondo text-gold" : "text-mist-dim"}`}
            >
              {DIAS[d]}
            </span>
          );
        })}
      </p>
      <p className="text-xs text-mist">
        {p.tope ? `Tope ${plata(p.tope)} por ${p.topeMensual ? "mes" : "compra"}` : "Sin tope"}
        {p.minimo > 0 && ` · Mínimo ${plata(p.minimo)}`}
        {p.canal === "sucursal" && " · Solo en sucursal"}
        {p.canal === "online" && " · Solo online"}
        {p.hasta && ` · Hasta el ${fechaCorta(p.hasta)}`}
      </p>
      {p.excluyeOfertas && (
        <p className="text-xs text-mist">No alcanza a productos que ya están en oferta.</p>
      )}
      {p.condicion && (
        <p className="text-xs text-copper">Requiere: {p.condicion}. No se usa en la comparación.</p>
      )}
      {!disponible && (
        <p className="text-xs text-mist">Necesita {p.medios.map(nombreMedio).join(" y ")}.</p>
      )}
      {p.tope && p.topeMensual && disponible && (
        <label className="mt-1 flex items-center gap-2 text-xs text-mist">
          Reintegro ya usado este mes
          <input
            inputMode="decimal"
            placeholder="$ 0"
            value={texto}
            aria-invalid={errorUsado !== null}
            aria-describedby={errorUsado ? `usado-${p.clave}` : undefined}
            onChange={(e) => setTexto(e.target.value)}
            onBlur={guardar}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            className="font-mono-num w-24 rounded-lg border border-border bg-ink px-2 py-1.5 text-paper outline-none focus:border-gold"
          />
        </label>
      )}
      {errorUsado && (
        <p id={`usado-${p.clave}`} role="alert" className="text-xs text-copper">
          {errorUsado} No se guardó.
        </p>
      )}
      {p.origen === "manual" && (
        <button
          type="button"
          onClick={() => {
            if (borrando) iniciar(async () => onError((await eliminarPromo(p.clave)).error));
            setBorrando(!borrando);
          }}
          onBlur={() => setBorrando(false)}
          className={`min-h-10 self-start rounded-lg text-xs ${borrando ? "bg-copper px-3 font-medium text-ink" : "text-copper"}`}
        >
          {borrando ? "Sí, borrar promo" : "Borrar promo"}
        </button>
      )}
    </li>
  );
}

function FormPromo({
  hoy,
  supers,
  onListo,
}: {
  hoy: string;
  supers: SuperId[];
  onListo: () => void;
}) {
  const [dias, setDias] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [guardando, iniciar] = useTransition();

  const enviar = (form: FormData) => {
    const texto = (k: string) => String(form.get(k) ?? "").trim();
    const opcional = (k: string) => (texto(k) ? parseMonto(texto(k)) : null);
    const nueva: PromoNueva = {
      super: texto("super"),
      nombre: texto("nombre") || nombreMedio(texto("medio")),
      medio: texto("medio"),
      porcentaje: Number(texto("porcentaje").replace(",", ".")),
      dias,
      desde: texto("desde"),
      hasta: texto("hasta"),
      tope: opcional("tope"),
      topeMensual: texto("periodo") === "mes",
      minimo: opcional("minimo") ?? 0,
    };
    iniciar(async () => {
      const res = await guardarPromo(nueva);
      if (res.error) setError(res.error);
      else onListo();
    });
  };

  const etiqueta = "flex min-w-0 flex-col gap-1.5 text-xs text-mist";
  const campo = `${CAMPO} text-base`;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        enviar(new FormData(e.currentTarget));
      }}
      className="flex flex-col gap-4"
    >
      <div className="grid grid-cols-2 gap-3">
        <label className={etiqueta}>
          Súper
          <select name="super" className={campo}>
            {SUPERS.filter((s) => supers.includes(s.id)).map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className={etiqueta}>
          Medio de pago
          <select name="medio" className={campo}>
            {MEDIOS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className={etiqueta}>
          Descuento %
          <input name="porcentaje" inputMode="decimal" required className={campo} />
        </label>
        <label className={etiqueta}>
          Nombre (opcional)
          <input name="nombre" maxLength={60} className={campo} />
        </label>
        <label className={etiqueta}>
          Desde
          <input type="date" name="desde" required defaultValue={hoy} className={campo} />
        </label>
        <label className={etiqueta}>
          Hasta
          <input type="date" name="hasta" required className={campo} />
        </label>
        <label className={etiqueta}>
          Tope (opcional)
          <input name="tope" inputMode="decimal" className={campo} />
        </label>
        <label className={etiqueta}>
          El tope es por
          <select name="periodo" className={campo}>
            <option value="mes">Mes</option>
            <option value="compra">Compra</option>
          </select>
        </label>
        <label className={`${etiqueta} col-span-2`}>
          Compra mínima (opcional)
          <input name="minimo" inputMode="decimal" className={campo} />
        </label>
      </div>
      <fieldset>
        <legend className="mb-1.5 text-xs text-mist">Días (ninguno marcado: todos)</legend>
        <div className="flex gap-1">
          {ORDEN_DIAS.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={dias.includes(d)}
              onClick={() =>
                setDias(dias.includes(d) ? dias.filter((x) => x !== d) : [...dias, d])
              }
              className={`min-h-10 flex-1 rounded-lg border text-xs ${
                dias.includes(d)
                  ? "border-acento-borde bg-acento-fondo text-gold"
                  : "border-border text-mist"
              }`}
            >
              {DIAS[d]}
            </button>
          ))}
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-copper">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={guardando}
        className="btn-primario rounded-xl py-3 font-medium disabled:opacity-60"
      >
        {guardando ? "Guardando…" : "Agregar promo"}
      </button>
    </form>
  );
}
