"use client";

import { useOptimistic, useRef, useState, useTransition } from "react";
import Icono from "@/components/compartido/Icono";
import {
  agregarAlCarrito,
  agregarHabituales,
  cambiarCantidad,
  vaciarCarrito,
  type Resultado,
} from "@/lib/actions/super";
import { plata } from "@/lib/compartido/formato";
import { equivalentesDe, esPremium, esTipo, esTipoPremium } from "@/lib/super/frescos";
import { porMedida } from "@/lib/super/medida";
import { PASILLOS, type Pasillo } from "@/lib/super/pasillos";
import { nombreSuper } from "@/lib/super/tipos";
import type { Encontrado, ItemCarrito, SuperId } from "@/lib/super/tipos";
import ElegirSupers from "./ElegirSupers";
import Foto from "./Foto";
import IconoPasillo from "./IconoPasillo";
import Insignia from "./Insignia";
import { avisoBusqueda, useBusqueda } from "./useBusqueda";

type Estante = { pasillo: Pasillo; texto: string };

export default function Tienda({
  carrito,
  supers,
  habituales,
  comparacion,
  resumen,
}: {
  carrito: ItemCarrito[];
  /** Con cuáles se compara. */
  supers: SuperId[];
  /** Productos que por frecuencia ya toca reponer y no están en el carrito. */
  habituales: { id: string; cantidad: number; nombre: string }[];
  comparacion: React.ReactNode;
  /** Súper, día y total recomendados. Null con el changuito vacío. */
  resumen: { franja: React.ReactNode; changuito: React.ReactNode; monto: React.ReactNode } | null;
}) {
  const [items, setItems] = useOptimistic(carrito);
  const [pendiente, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [vaciando, setVaciando] = useState(false);
  // Lo último que se sacó, uno o todo el changuito, para poder deshacerlo.
  const [sacados, setSacados] = useState<ItemCarrito[]>([]);
  const [texto, setTexto] = useState("");
  // Con el changuito vacío se entra directo a una góndola.
  const [estante, setEstante] = useState<Estante | null>(
    carrito.length === 0 ? { pasillo: PASILLOS[1], texto: PASILLOS[1].estantes[0] } : null
  );
  // Si ya hay una lista, la respuesta importa más que recorrer pasillos. No cambia
  // al agregar el primero, para que la góndola no se mueva bajo el dedo.
  const [compacto] = useState(carrito.length > 0);
  const donde = useRef<HTMLDivElement>(null);
  const changuito = useRef<HTMLElement>(null);

  const buscado = texto.trim().length >= 3 ? texto : (estante?.texto ?? "");
  const busqueda = useBusqueda(buscado, undefined, supers);

  const ejecutar = (accion: () => Promise<Resultado>, antes?: () => void) =>
    iniciar(async () => {
      antes?.();
      setError((await accion()).error);
    });

  const cambiar = (id: string, cantidad: number) => {
    if (!Number.isFinite(cantidad) || cantidad < 0) return;
    setSacados(cantidad === 0 ? items.filter((i) => i.id === id) : []);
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

  const agregar = (p: Encontrado) =>
    ejecutar(() =>
      agregarAlCarrito({
        codigo: p.codigo,
        nombre: p.nombre,
        marca: p.marca,
        imagen: p.imagen,
        equivalentes: equivalentesDe(p),
      })
    );

  const cerrar = () => {
    setTexto("");
    setEstante(null);
  };

  const recalculando = `transition-opacity ${pendiente ? "opacity-50" : ""}`;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div className={`flex flex-col ${compacto ? "gap-4" : "gap-5"}`}>
        {resumen && !busqueda.activa && (
          <div className={`lg:hidden ${recalculando}`}>{resumen.franja}</div>
        )}
        <label className="relative block">
          <span className="sr-only">Buscar un producto</span>
          <svg
            viewBox="0 0 24 24"
            aria-hidden
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-mist"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-4-4" />
          </svg>
          <input
            type="search"
            placeholder="Producto, marca o código de barras"
            autoComplete="off"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            className="h-14 w-full min-w-0 rounded-full border-2 border-border bg-surface pl-12 pr-5 text-base text-paper outline-none focus:border-gold"
          />
        </label>

        <nav aria-label="Pasillos" className="sin-barra -mx-4 overflow-x-auto px-4 lg:mx-0 lg:px-0">
          <ul
            className={`flex gap-2 py-1 lg:grid ${compacto ? "lg:grid-cols-12" : "lg:grid-cols-6 lg:gap-3"}`}
          >
            {PASILLOS.map((p) => {
              const activo = estante?.pasillo.id === p.id && texto.trim().length < 3;
              return (
                <li key={p.id} className="shrink-0">
                  <button
                    type="button"
                    aria-pressed={activo}
                    onClick={() => {
                      setTexto("");
                      setEstante(activo ? null : { pasillo: p, texto: p.estantes[0] });
                    }}
                    style={{ background: p.color }}
                    className={`flex flex-col items-center justify-center font-semibold text-white transition-transform hover:-translate-y-0.5 lg:w-full ${
                      compacto
                        ? "h-16 w-20 gap-1 rounded-xl text-xs tracking-tight"
                        : "h-24 w-24 gap-1.5 rounded-2xl text-[13px] lg:h-20"
                    } ${
                      activo ? "ring-4 ring-cartel" : ""
                    }`}
                  >
                    <IconoPasillo id={p.id} className={compacto ? "h-7 w-7" : "h-10 w-10"} />
                    {p.nombre}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <ElegirSupers elegidos={supers} plegado={compacto} />
      </div>

      {error && (
        <p role="alert" className="text-sm text-copper">
          {error}
        </p>
      )}

      <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
        {busqueda.activa && (
          <Gondola
            key={buscado}
            titulo={texto.trim().length >= 3 ? `“${texto.trim()}”` : estante!.texto}
            estante={texto.trim().length >= 3 ? null : estante}
            onEstante={setEstante}
            onCerrar={cerrar}
            busqueda={busqueda}
            items={items}
            pendiente={pendiente}
            onAgregar={agregar}
            onCambiar={cambiar}
          />
        )}

        <section
          ref={changuito}
          aria-label="Changuito"
          className={`scroll-mt-4 overflow-hidden rounded-2xl border border-border bg-surface lg:sticky lg:top-4 lg:col-start-2 lg:row-start-1 lg:flex lg:max-h-[calc(100dvh-7rem)] lg:flex-col ${
            busqueda.activa ? "lg:row-span-2" : ""
          }`}
        >
          <div className="flex items-center gap-2.5 bg-toldo px-4 py-3 text-white">
            <Icono nombre="carrito" className="h-6 w-6" />
            <h2 className="flex-1 font-bold">
              Tu changuito
              <span className="block text-xs font-normal">
                {pendiente
                  ? "Actualizando…"
                  : items.length === 0
                    ? "Vacío"
                    : `${items.length} ${items.length === 1 ? "producto" : "productos"}`}
              </span>
            </h2>
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (vaciando) {
                    setSacados(items);
                    ejecutar(vaciarCarrito, () => setItems([]));
                  }
                  setVaciando(!vaciando);
                }}
                onBlur={() => setVaciando(false)}
                className={`rounded-full px-3 py-1.5 text-xs ${vaciando ? "bg-oferta font-semibold" : "hover:bg-toldo-hondo"}`}
              >
                {vaciando ? "Sí, vaciar" : "Vaciar"}
              </button>
            )}
          </div>

          {/* En el celular, sin góndola abierta, ya está en la franja de arriba. */}
          {resumen && items.length > 0 && (
            <div
              aria-live="polite"
              className={`border-b border-border px-4 py-3 ${recalculando} ${
                busqueda.activa ? "" : "max-lg:sr-only"
              }`}
            >
              {resumen.changuito}
            </div>
          )}

          {sacados.length > 0 && !items.some((i) => sacados.some((s) => s.id === i.id)) && (
            <div role="status" className="flex items-center justify-between gap-3 border-b border-border px-4 py-2 text-sm text-mist">
              <span className="min-w-0 truncate">
                {sacados.length === 1
                  ? `Sacaste ${sacados[0].nombre}`
                  : `Vaciaste el changuito: ${sacados.length} productos`}
              </span>
              <button
                type="button"
                disabled={pendiente}
                onClick={() =>
                  ejecutar(() =>
                    agregarHabituales(sacados.map(({ id, cantidad }) => ({ id, cantidad })))
                  )
                }
                className="min-h-10 shrink-0 font-semibold text-gold disabled:opacity-60"
              >
                Deshacer
              </button>
            </div>
          )}

          {habituales.length > 0 && (
            <div className="border-b border-border bg-acento-fondo px-4 py-3 text-sm">
              <p className="text-paper">
                Toca reponer: {habituales.slice(0, 3).map((h) => h.nombre).join(", ")}
                {habituales.length > 3 && ` y ${habituales.length - 3} más`}
              </p>
              <button
                type="button"
                disabled={pendiente}
                onClick={() => ejecutar(() => agregarHabituales(habituales))}
                className="mt-1 py-1 font-semibold text-gold disabled:opacity-60"
              >
                Agregar al changuito
              </button>
            </div>
          )}

          {items.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-mist">
              Agregá productos de la góndola y te digo en qué súper y qué día te conviene comprar.
            </p>
          ) : (
            <>
              <ul className="min-h-0 divide-y divide-border overflow-y-auto px-4">
                {items.map((i) => (
                  <li key={i.id} className="flex items-center gap-3 py-3">
                    <Foto src={i.imagen} className="h-14 w-14" />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm leading-snug text-paper" title={i.nombre}>
                        {i.nombre}
                      </p>
                      <Cantidad
                        key={i.cantidad}
                        nombre={i.nombre}
                        valor={i.cantidad}
                        porKilo={i.porKilo}
                        onCambio={(n) => cambiar(i.id, n)}
                        className="mt-1.5 w-32"
                      />
                    </div>
                  </li>
                ))}
              </ul>
              <div className={`border-t border-border px-4 py-3 ${busqueda.activa ? "" : "lg:hidden"}`}>
                <button
                  type="button"
                  onClick={() => donde.current?.scrollIntoView({ behavior: "smooth" })}
                  className="w-full rounded-xl bg-cartel py-3 font-bold text-cartel-tinta hover:brightness-95"
                >
                  Ver dónde me conviene
                </button>
              </div>
            </>
          )}
        </section>

        <div
          ref={donde}
          id="respuesta"
          className={`min-w-0 scroll-mt-4 lg:col-start-1 ${recalculando}`}
        >
          {comparacion}
        </div>
      </div>

      {/* En el celular la góndola tapa el changuito: se llega con un toque. */}
      {busqueda.activa && items.length > 0 && (
        <button
          type="button"
          onClick={() => changuito.current?.scrollIntoView({ behavior: "smooth" })}
          className="fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+5rem)] z-30 mx-auto flex max-w-md items-center justify-center gap-2 rounded-full border-4 border-ink bg-cartel py-3 font-bold text-cartel-tinta shadow-lg lg:hidden"
        >
          <Icono nombre="carrito" className="h-5 w-5" />
          <span>
            Ver changuito ({items.length})
            <span className={recalculando}>{resumen?.monto}</span>
          </span>
        </button>
      )}
    </div>
  );
}

function Gondola({
  titulo,
  estante,
  onEstante,
  onCerrar,
  busqueda,
  items,
  pendiente,
  onAgregar,
  onCambiar,
}: {
  titulo: string;
  estante: Estante | null;
  onEstante: (e: Estante) => void;
  onCerrar: () => void;
  busqueda: ReturnType<typeof useBusqueda>;
  items: ItemCarrito[];
  pendiente: boolean;
  onAgregar: (p: Encontrado) => void;
  onCambiar: (id: string, cantidad: number) => void;
}) {
  const { buscando, resultados } = busqueda;
  const [todos, setTodos] = useState(false);
  const visibles = todos ? resultados : resultados.slice(0, 12);
  const porCodigo = new Map(items.map((i) => [i.ean, i]));
  return (
    <section aria-label="Góndola" className="min-w-0 lg:col-start-1 lg:row-start-1">
      <div className="flex items-center justify-between gap-3">
        <h2 className="min-w-0 truncate text-xl font-bold text-paper">{titulo}</h2>
        <button
          type="button"
          onClick={onCerrar}
          className="shrink-0 rounded-full px-3 py-2 text-sm text-mist hover:text-paper"
        >
          Cerrar góndola
        </button>
      </div>

      {estante && (
        <div className="sin-barra -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0">
          {estante.pasillo.estantes.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={t === estante.texto}
              onClick={() => onEstante({ pasillo: estante.pasillo, texto: t })}
              className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-medium ${
                t === estante.texto
                  ? "border-gold bg-acento-fondo text-gold"
                  : "border-border bg-surface text-mist hover:text-paper"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      <p className="mt-3 text-sm text-mist empty:hidden" aria-live="polite">
        {avisoBusqueda(busqueda)}
      </p>

      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {buscando
          ? Array.from({ length: 8 }, (_, n) => (
              <li
                key={n}
                aria-hidden
                className="h-80 animate-pulse rounded-2xl border border-border bg-surface-2"
              />
            ))
          : visibles.map((p) => (
              <EnGondola
                key={p.codigo}
                p={p}
                item={porCodigo.get(p.codigo)}
                pendiente={pendiente}
                onAgregar={onAgregar}
                onCambiar={onCambiar}
              />
            ))}
      </ul>
      {visibles.length < resultados.length && (
        <button
          type="button"
          onClick={() => setTodos(true)}
          className="mt-4 min-h-11 w-full rounded-xl border border-border bg-surface font-medium text-gold"
        >
          Ver {resultados.length - visibles.length} más
        </button>
      )}
    </section>
  );
}

function EnGondola({
  p,
  item,
  pendiente,
  onAgregar,
  onCambiar,
}: {
  p: Encontrado;
  item: ItemCarrito | undefined;
  pendiente: boolean;
  onAgregar: (p: Encontrado) => void;
  onCambiar: (id: string, cantidad: number) => void;
}) {
  const barato = p.ofertas[0];
  const caro = p.ofertas[p.ofertas.length - 1];
  const oferta = p.ofertas.find((o) => o.oferta);
  const medida = porMedida(barato.precio, p.contenido);
  const soloPremium =
    esTipo(p.codigo) && !esTipoPremium(p.codigo)
      ? p.ofertas.filter((o) => o.nombre && esPremium(o.nombre))
      : [];
  return (
    <li className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface">
      <div className="relative h-36 bg-white p-3">
        {p.imagen && (
          // eslint-disable-next-line @next/next/no-img-element -- viene de cada súper, sin dominio fijo
          <img src={p.imagen} alt="" loading="lazy" className="h-full w-full object-contain" />
        )}
        {oferta && (
          <span className="absolute left-2 top-2 rounded-md bg-oferta px-2 py-1 text-xs font-bold leading-tight text-white">
            {oferta.oferta}
            <span className="block font-medium">en {nombreSuper(oferta.super)}</span>
          </span>
        )}
      </div>

      <div className="bg-cartel px-3 py-2 text-cartel-tinta">
        <p className="font-mono-num text-2xl font-extrabold leading-none tracking-tight">
          {plata(barato.precio)}
          {p.unidad === "kg" && <span className="text-sm font-semibold"> /kg</span>}
        </p>
        {medida && (
          <p className="font-mono-num mt-1 text-xs font-medium">
            {plata(medida.precio)} {medida.largo}
          </p>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3">
        <p className="line-clamp-3 text-sm leading-snug text-paper" title={p.nombre}>
          {p.nombre}
        </p>
        {esTipo(p.codigo) && (
          <p className="text-xs text-sage">Mismo tipo en {p.ofertas.length} súper</p>
        )}
        {soloPremium.length > 0 && (
          <p className="text-xs text-aviso">
            Solo premium en {soloPremium.map((o) => nombreSuper(o.super)).join(", ")}
          </p>
        )}
        <p className="mt-auto text-xs leading-relaxed text-mist">
          <Insignia id={barato.super} />
          {p.ofertas.length > 1 && (
            <span className="mt-1 block">
              {caro.precio > barato.precio
                ? `Hasta ${plata(caro.precio)} en ${nombreSuper(caro.super)}`
                : `Mismo precio en ${p.ofertas.length} súper`}
            </span>
          )}
        </p>
        {item ? (
          <Cantidad
            key={item.cantidad}
            nombre={p.nombre}
            valor={item.cantidad}
            porKilo={p.unidad === "kg"}
            onCambio={(n) => onCambiar(item.id, n)}
            className="w-full"
          />
        ) : (
          <button
            type="button"
            disabled={pendiente}
            aria-label={`Agregar ${p.nombre}`}
            onClick={() => onAgregar(p)}
            className="min-h-10 rounded-lg bg-toldo text-sm font-semibold text-white hover:bg-toldo-hondo disabled:opacity-60"
          >
            Agregar
          </button>
        )}
      </div>
    </li>
  );
}

function Cantidad({
  nombre,
  valor,
  porKilo,
  onCambio,
  className = "",
}: {
  nombre: string;
  valor: number;
  /** De a medio kilo, y un cuarto como mínimo. */
  porKilo: boolean;
  onCambio: (n: number) => void;
  className?: string;
}) {
  const inicial = String(valor).replace(".", ",");
  const [texto, setTexto] = useState(inicial);
  const confirmar = () => {
    const n = Number(texto.replace(",", "."));
    if (texto.trim() && Number.isFinite(n) && n >= 0) {
      if (n !== valor) onCambio(redondear(n));
    } else setTexto(inicial);
  };
  const boton = "h-10 w-10 shrink-0 text-mist hover:text-gold";
  const redondear = (n: number) => Math.round(n * 1000) / 1000;
  const minimo = porKilo ? 0.25 : 1;
  const menos = valor <= minimo ? 0 : redondear(Math.max(minimo, valor - (porKilo ? 0.5 : 1)));
  const mas = porKilo ? (valor < 0.5 ? 0.5 : redondear(valor + 0.5)) : valor + 1;
  return (
    <span className={`flex shrink-0 items-center justify-between rounded-lg border border-border bg-ink ${className}`}>
      <button
        type="button"
        aria-label={menos === 0 ? `Sacar ${nombre}` : `Menos ${nombre}`}
        onClick={() => onCambio(menos)}
        className={boton}
      >
        {menos === 0 ? "×" : "−"}
      </button>
      <input
        inputMode="decimal"
        aria-label={`${porKilo ? "Kilos" : "Cantidad"} de ${nombre}`}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={confirmar}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className="font-mono-num w-9 bg-transparent text-center text-sm text-paper outline-none"
      />
      {porKilo && <span className="text-xs text-mist">kg</span>}
      <button
        type="button"
        aria-label={`Más ${nombre}`}
        onClick={() => onCambio(mas)}
        className={boton}
      >
        +
      </button>
    </span>
  );
}
