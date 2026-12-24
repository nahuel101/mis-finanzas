"use client";

import { useState, useTransition } from "react";
import Modal from "@/components/Modal";
import { CAMPO } from "@/components/compartido/Campos";
import { agregarHabituales, vincularDescripcion } from "@/lib/actions/super";
import { fechaCorta, plata } from "@/lib/compartido/formato";
import { normalizarTexto } from "@/lib/super/codigos";
import { equivalentesDe } from "@/lib/super/frescos";
import { leerContenido, porMedida } from "@/lib/super/medida";
import type { Consumo } from "@/lib/super/consumo";
import Buscador from "./Buscador";
import Insignia from "./Insignia";

export default function ConsumoClient({
  consumo,
  enCarrito,
}: {
  consumo: Consumo[];
  enCarrito: string[];
}) {
  const [filtro, setFiltro] = useState("");
  const [vinculando, setVinculando] = useState<Consumo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  const q = normalizarTexto(filtro);
  const visibles = consumo.filter((c) => normalizarTexto(c.nombre).includes(q));
  const sueltos = consumo.filter((c) => !c.producto).length;

  return (
    <div className="flex flex-col gap-4">
      <input
        type="search"
        aria-label="Filtrar productos"
        placeholder="Filtrar productos"
        value={filtro}
        onChange={(e) => setFiltro(e.target.value)}
        className={`${CAMPO} bg-surface md:max-w-sm`}
      />
      {sueltos > 0 && (
        <p className="text-sm text-mist">
          {sueltos === 1
            ? "Hay 1 producto sin identificar. Identificalo"
            : `Hay ${sueltos} productos sin identificar. Identificalos`}{" "}
          una vez para poder comparar su precio; los próximos tickets lo reconocen solos.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-copper">
          {error}
        </p>
      )}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {visibles.map((c) => {
          const primero = c.precios[0];
          const ultimo = c.precios[c.precios.length - 1];
          const medida = porMedida(ultimo.unitario, leerContenido(c.nombre));
          const variacion =
            primero.fecha !== ultimo.fecha && primero.unitario > 0
              ? Math.round((ultimo.unitario / primero.unitario - 1) * 100)
              : null;
          return (
            <li
              key={c.clave}
              className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface"
            >
              <div
                className={`relative flex h-32 items-center justify-center p-3 ${c.producto?.imagen ? "bg-white" : "bg-surface-2"}`}
              >
                {c.producto?.imagen ? (
                  // eslint-disable-next-line @next/next/no-img-element -- viene de cada súper, sin dominio fijo
                  <img
                    src={c.producto.imagen}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <span className="text-sm text-mist">Sin identificar</span>
                )}
                {c.tocaReponer && (
                  <span className="absolute left-2 top-2 rounded-md bg-oferta px-2 py-1 text-xs font-bold text-white">
                    Toca reponer
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 bg-cartel px-3 py-2 text-cartel-tinta">
                <p className="font-mono-num text-xl font-extrabold leading-none tracking-tight">
                  {plata(ultimo.unitario)}
                  {medida && (
                    <span className="mt-1 block text-xs font-medium tracking-normal">
                      {plata(medida.precio)} {medida.largo}
                    </span>
                  )}
                </p>
                <Insignia id={ultimo.super} />
              </div>
              <div className="flex flex-1 flex-col gap-1 p-3 text-xs text-mist">
                <p className="line-clamp-3 text-sm leading-snug text-paper" title={c.nombre}>
                  {c.nombre}
                </p>
                <p>
                  {c.cadaDias === null
                    ? `Comprado el ${fechaCorta(c.ultima)}`
                    : `Cada ${c.cadaDias} ${c.cadaDias === 1 ? "día" : "días"}, última el ${fechaCorta(c.ultima)}`}
                </p>
                <p>
                  {plata(c.gastado)} en {c.compras} {c.compras === 1 ? "compra" : "compras"}
                </p>
                {variacion !== null && variacion !== 0 && (
                  <p className={variacion > 0 ? "text-copper" : "text-sage"}>
                    {variacion > 0 ? "+" : ""}
                    {variacion}% desde el {fechaCorta(primero.fecha)}
                  </p>
                )}
                <div className="mt-auto pt-2">
                  {!c.producto ? (
                    <button
                      type="button"
                      disabled={pendiente}
                      onClick={() => setVinculando(c)}
                      className="min-h-10 w-full rounded-lg border border-gold text-sm font-semibold text-gold"
                    >
                      Identificar
                    </button>
                  ) : enCarrito.includes(c.producto.id) ? (
                    <p className="flex min-h-10 items-center justify-center text-sm">En el changuito</p>
                  ) : (
                    <button
                      type="button"
                      disabled={pendiente}
                      onClick={() =>
                        iniciar(async () => {
                          const res = await agregarHabituales([
                            { id: c.producto!.id, cantidad: Math.max(1, Math.round(c.porCompra)) },
                          ]);
                          setError(res.error);
                        })
                      }
                      className="min-h-10 w-full rounded-lg bg-toldo text-sm font-semibold text-white hover:bg-toldo-hondo disabled:opacity-60"
                    >
                      Agregar
                    </button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <Modal
        open={vinculando !== null}
        onClose={() => setVinculando(null)}
        title="Identificar producto"
      >
        {vinculando && (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-mist">En el ticket figura como “{vinculando.nombre}”.</p>
            <Buscador
              inicial={vinculando.nombre.toLowerCase()}
              accion="Es este"
              onElegir={(p) => {
                const { nombre } = vinculando;
                setVinculando(null);
                iniciar(async () => {
                  const res = await vincularDescripcion(nombre, {
                    codigo: p.codigo,
                    nombre: p.nombre,
                    marca: p.marca,
                    imagen: p.imagen,
                    equivalentes: equivalentesDe(p),
                  });
                  setError(res.error);
                });
              }}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
