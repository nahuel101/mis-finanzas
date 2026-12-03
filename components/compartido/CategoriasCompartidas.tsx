"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import {
  eliminarCategoriaCompartida,
  guardarCategoriaCompartida,
  guardarRecurrente,
  type EstadoForm,
} from "@/lib/actions/compartido";
import type {
  CategoriaCompartida,
  Recurrente,
} from "@/lib/compartido/tipos";
import { CAMPO } from "./Campos";
import Icono, { claveIcono, ICONOS_CATEGORIA } from "./Icono";

const inicial: EstadoForm = { error: null };

function Mensaje({ estado }: { estado: EstadoForm }) {
  if (estado.error) {
    return (
      <p className="w-full text-xs text-copper" role="alert">
        {estado.error}
      </p>
    );
  }
  return estado.ok ? (
    <p className="w-full text-xs text-sage">Guardado ✓</p>
  ) : null;
}

function FilaCategoria({ categoria }: { categoria?: CategoriaCompartida }) {
  const [estado, guardar, guardando] = useActionState(
    guardarCategoriaCompartida,
    inicial
  );
  const [borrado, borrar, borrando] = useActionState(
    eliminarCategoriaCompartida,
    inicial
  );
  const form = useRef<HTMLFormElement>(null);
  const [icono, setIcono] = useState(claveIcono(categoria?.icono));

  useEffect(() => {
    if (estado.ok && !categoria) form.current?.reset();
  }, [estado, categoria]);

  return (
    <li className="flex flex-wrap items-center gap-2">
      <form ref={form} action={guardar} className="flex min-w-0 flex-1 flex-wrap gap-2">
        <input type="hidden" name="id" value={categoria?.id ?? ""} />
        <label className="relative flex w-10 shrink-0 items-center justify-center rounded-lg border border-border text-mist focus-within:border-gold">
          <Icono nombre={icono} />
          <select
            name="icono"
            aria-label="Ícono"
            value={icono}
            onChange={(e) => setIcono(claveIcono(e.target.value))}
            className="absolute inset-0 cursor-pointer opacity-0"
          >
            {ICONOS_CATEGORIA.map((i) => (
              <option key={i.valor} value={i.valor}>
                {i.texto}
              </option>
            ))}
          </select>
        </label>
        <input
          name="nombre"
          required
          aria-label="Nombre de la categoría"
          placeholder="Nueva categoría"
          defaultValue={categoria?.nombre}
          className={`${CAMPO} flex-1 text-sm`}
        />
        <button
          disabled={guardando}
          aria-label={categoria ? `Guardar ${categoria.nombre}` : "Agregar categoría"}
          className="min-w-10 rounded-lg border border-border text-gold"
        >
          {categoria ? "✓" : "+"}
        </button>
        <Mensaje estado={estado} />
      </form>
      {categoria && (
        <form action={borrar}>
          <input type="hidden" name="id" value={categoria.id} />
          <button
            disabled={borrando}
            aria-label={`Borrar ${categoria.nombre}`}
            className="min-h-10 min-w-8 text-mist hover:text-copper"
          >
            ✕
          </button>
        </form>
      )}
      <Mensaje estado={borrado.ok ? inicial : borrado} />
    </li>
  );
}

function FormRecurrente({
  recurrente: r,
  categorias,
}: {
  recurrente?: Recurrente;
  categorias: CategoriaCompartida[];
}) {
  const [estado, accion, guardando] = useActionState(guardarRecurrente, inicial);
  return (
    <form
      action={accion}
      className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4"
    >
      <input type="hidden" name="id" value={r?.id ?? ""} />
      <input
        name="descripcion"
        required
        aria-label="Nombre"
        placeholder="Nombre (ej. Alquiler)"
        defaultValue={r?.descripcion}
        className={CAMPO}
      />
      <div className="flex gap-2">
        <input
          name="monto"
          required
          inputMode="decimal"
          aria-label="Monto"
          placeholder="Monto"
          defaultValue={r ? String(r.monto).replace(".", ",") : ""}
          className={CAMPO}
        />
        <select name="moneda" aria-label="Moneda" defaultValue={r?.moneda ?? "ARS"} className={`${CAMPO} w-24!`}>
          <option value="ARS">$</option>
          <option value="USD">US$</option>
        </select>
      </div>
      <div className="flex gap-2">
        <select name="categoria_id" aria-label="Categoría" defaultValue={r?.categoria_id ?? categorias[0]?.id} className={CAMPO}>
          {categorias.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre}
            </option>
          ))}
        </select>
        <label className="flex shrink-0 items-center gap-1.5 text-xs text-mist">
          Día
          <input name="dia" type="number" min={1} max={28} defaultValue={r?.dia ?? 1} className={`${CAMPO} w-16!`} />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm text-mist">
        <input type="checkbox" name="activo" defaultChecked={r?.activo ?? true} />
        Activo (aparece en Inicio cada mes)
      </label>
      <Mensaje estado={estado} />
      <button disabled={guardando} className="rounded-lg border border-gold py-2 text-sm text-gold">
        {r ? "Guardar cambios" : "Agregar gasto mensual"}
      </button>
    </form>
  );
}

export default function CategoriasCompartidas({
  categorias,
  recurrentes,
}: {
  categorias: CategoriaCompartida[];
  recurrentes: Recurrente[];
}) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-lg font-medium text-paper">
        Categorías y alquiler
      </h1>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-medium text-paper">Gastos de todos los meses</h2>
        {recurrentes.map((r) => (
          <FormRecurrente key={r.id} recurrente={r} categorias={categorias} />
        ))}
        <details>
          <summary className="cursor-pointer py-2 text-sm text-gold">
            Agregar otro gasto mensual
          </summary>
          <FormRecurrente categorias={categorias} />
        </details>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-medium text-paper">Categorías compartidas</h2>
        <ul className="flex flex-col gap-2">
          {categorias.map((c) => (
            <FilaCategoria key={c.id} categoria={c} />
          ))}
          <FilaCategoria />
        </ul>
      </section>
    </div>
  );
}
