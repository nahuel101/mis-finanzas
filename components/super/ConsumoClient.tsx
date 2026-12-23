"use client";

import { useState, useTransition } from "react";
import Modal from "@/components/Modal";
import { CAMPO } from "@/components/compartido/Campos";
import { agregarHabituales, vincularDescripcion } from "@/lib/actions/super";
import { fechaCorta, plata } from "@/lib/compartido/formato";
import { normalizarTexto } from "@/lib/super/codigos";
import type { Consumo } from "@/lib/super/consumo";
import { nombreSuper } from "@/lib/super/tipos";
import Buscador from "./Buscador";
import Foto from "./Foto";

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
        className={`${CAMPO} md:max-w-sm`}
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
      <ul className="divide-y divide-border">
        {visibles.map((c) => {
          const primero = c.precios[0];
          const ultimo = c.precios[c.precios.length - 1];
          const variacion =
            primero.fecha !== ultimo.fecha && primero.unitario > 0
              ? Math.round((ultimo.unitario / primero.unitario - 1) * 100)
              : null;
          return (
            <li
              key={c.clave}
              className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-3 md:grid-cols-[2.5rem_minmax(0,2fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_8rem]"
            >
              <Foto src={c.producto?.imagen ?? null} />
              <div className="min-w-0 text-sm text-paper">
                {c.nombre}
                <span className="block text-xs text-mist">
                  {plata(c.gastado)} en {c.compras} {c.compras === 1 ? "compra" : "compras"}
                </span>
              </div>
              <div className="col-start-2 text-xs text-mist md:col-start-auto">
                {c.cadaDias === null
                  ? `Comprado el ${fechaCorta(c.ultima)}`
                  : `Cada ${c.cadaDias} ${c.cadaDias === 1 ? "día" : "días"}, última el ${fechaCorta(c.ultima)}`}
                {c.tocaReponer && <span className="block text-gold">Toca reponer</span>}
              </div>
              <div className="col-start-2 text-xs text-mist md:col-start-auto">
                Último precio {plata(ultimo.unitario)} en {nombreSuper(ultimo.super)}
                {variacion !== null && variacion !== 0 && (
                  <span className={`block ${variacion > 0 ? "text-copper" : "text-sage"}`}>
                    {variacion > 0 ? "+" : ""}
                    {variacion}% desde el {fechaCorta(primero.fecha)}
                  </span>
                )}
              </div>
              <div className="col-start-3 row-start-1 text-right text-xs md:col-start-auto md:row-start-auto">
                {!c.producto ? (
                  <button
                    type="button"
                    disabled={pendiente}
                    onClick={() => setVinculando(c)}
                    className="py-2 text-gold"
                  >
                    Identificar
                  </button>
                ) : enCarrito.includes(c.producto.id) ? (
                  <span className="text-mist">En el carrito</span>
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
                    className="py-2 text-gold disabled:opacity-60"
                  >
                    Al carrito
                  </button>
                )}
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
