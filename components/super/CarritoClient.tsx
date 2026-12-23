"use client";

import { useOptimistic, useState, useTransition } from "react";
import {
  agregarAlCarrito,
  agregarHabituales,
  cambiarCantidad,
  vaciarCarrito,
  type Resultado,
} from "@/lib/actions/super";
import type { ItemCarrito } from "@/lib/super/tipos";
import Buscador from "./Buscador";
import Foto from "./Foto";

export default function CarritoClient({
  carrito,
  habituales,
}: {
  carrito: ItemCarrito[];
  /** Productos que por frecuencia ya toca reponer y no están en el carrito. */
  habituales: { id: string; cantidad: number; nombre: string }[];
}) {
  const [items, setItems] = useOptimistic(carrito);
  const [pendiente, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [vaciando, setVaciando] = useState(false);

  const ejecutar = (accion: () => Promise<Resultado>, antes?: () => void) =>
    iniciar(async () => {
      antes?.();
      setError((await accion()).error);
    });

  const cambiar = (id: string, cantidad: number) => {
    if (!Number.isFinite(cantidad) || cantidad < 0) return;
    ejecutar(
      () => cambiarCantidad(id, cantidad),
      () =>
        setItems(
          cantidad === 0
            ? items.filter((i) => i.id !== id)
            : items.map((i) => (i.id === id ? { ...i, cantidad } : i))
        )
    );
  };

  return (
    <section aria-label="Carrito" className="flex flex-col gap-4">
      <Buscador
        onElegir={(p) =>
          ejecutar(() =>
            agregarAlCarrito({
              codigo: p.codigo,
              nombre: p.nombre,
              marca: p.marca,
              imagen: p.imagen,
            })
          )
        }
      />

      {error && (
        <p role="alert" className="text-sm text-copper">
          {error}
        </p>
      )}

      {habituales.length > 0 && (
        <div className="rounded-xl border border-acento-borde bg-acento-fondo p-3 text-sm">
          <p className="text-paper">
            Toca reponer: {habituales.slice(0, 3).map((h) => h.nombre).join(", ")}
            {habituales.length > 3 && ` y ${habituales.length - 3} más`}
          </p>
          <button
            type="button"
            disabled={pendiente}
            onClick={() => ejecutar(() => agregarHabituales(habituales))}
            className="mt-1.5 text-gold disabled:opacity-60"
          >
            Agregar al carrito
          </button>
        </div>
      )}

      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-mist">
          Buscá un producto para empezar el carrito.
        </p>
      ) : (
        <div>
          <div className="flex items-baseline justify-between border-b border-border pb-1.5">
            <h2 className="text-sm font-medium text-paper">
              {items.length} {items.length === 1 ? "producto" : "productos"}
              {pendiente && <span className="ml-2 font-normal text-mist">Actualizando…</span>}
            </h2>
            <button
              type="button"
              onClick={() => {
                if (vaciando) ejecutar(vaciarCarrito, () => setItems([]));
                setVaciando(!vaciando);
              }}
              onBlur={() => setVaciando(false)}
              className={`text-xs ${vaciando ? "text-copper" : "text-mist hover:text-paper"}`}
            >
              {vaciando ? "Sí, vaciar" : "Vaciar"}
            </button>
          </div>
          <ul className="divide-y divide-border">
            {items.map((i) => (
              <li key={i.id} className="flex items-center gap-3 py-2.5">
                <Foto src={i.imagen} />
                <span className="min-w-0 flex-1 text-sm text-paper">{i.nombre}</span>
                <Cantidad
                  key={i.cantidad}
                  nombre={i.nombre}
                  valor={i.cantidad}
                  onCambio={(n) => cambiar(i.id, n)}
                />
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-mist">
            Para lo que va por kilo, escribí los kilos (ej. 0,5).
          </p>
        </div>
      )}
    </section>
  );
}

function Cantidad({
  nombre,
  valor,
  onCambio,
}: {
  nombre: string;
  valor: number;
  onCambio: (n: number) => void;
}) {
  const inicial = String(valor).replace(".", ",");
  const [texto, setTexto] = useState(inicial);
  const confirmar = () => {
    const n = Number(texto.replace(",", "."));
    if (texto.trim() && Number.isFinite(n) && n >= 0) {
      if (n !== valor) onCambio(Math.round(n * 1000) / 1000);
    } else setTexto(inicial);
  };
  const boton = "h-9 w-9 text-mist hover:text-gold";
  return (
    <span className="flex shrink-0 items-center rounded-lg border border-border">
      <button
        type="button"
        aria-label={valor <= 1 ? `Sacar ${nombre}` : `Uno menos de ${nombre}`}
        onClick={() => onCambio(valor <= 1 ? 0 : valor - 1)}
        className={boton}
      >
        {valor <= 1 ? "×" : "−"}
      </button>
      <input
        inputMode="decimal"
        aria-label={`Cantidad de ${nombre}`}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={confirmar}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className="font-mono-num w-9 bg-transparent text-center text-sm text-paper outline-none"
      />
      <button
        type="button"
        aria-label={`Uno más de ${nombre}`}
        onClick={() => onCambio(valor + 1)}
        className={boton}
      >
        +
      </button>
    </span>
  );
}
