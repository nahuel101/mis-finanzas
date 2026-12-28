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
  resumen: { respuesta: React.ReactNode; supers: React.ReactNode; monto: React.ReactNode } | null;
}) {
  const [items, setItems] = useOptimistic(carrito);
  const [pendiente, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [vaciando, setVaciando] = useState(false);
  // Lo último que se sacó, uno o todo el changuito, para poder deshacerlo.
  const [sacados, setSacados] = useState<ItemCarrito[]>([]);
  const [texto, setTexto] = useState("");
  const [estante, setEstante] = useState<Estante | null>({
    pasillo: PASILLOS[0],
    texto: PASILLOS[0].estantes[0],
  });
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

  // Con una búsqueda escrita se vuelve al pasillo; si no, se cierra la góndola.
  const cerrar = () => (texto ? setTexto("") : setEstante(null));

  const recalculando = `transition-opacity ${pendiente ? "opacity-50" : ""}`;

  // En el celular las tres columnas se deshacen (`contents`) y manda el `order`:
  // buscador, pasillos, respuesta, góndola, changuito y comparación.
  return (
    <div className="flex min-w-0 flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-x-8 xl:grid-cols-[12rem_minmax(0,1fr)_21.5rem]">
      <div className="order-2 flex min-w-0 flex-col gap-3 lg:order-none lg:col-span-2 xl:sticky xl:top-4 xl:col-span-1">
        <nav aria-label="Pasillos" className="sin-barra -mx-4 overflow-x-auto px-4 lg:mx-0 lg:px-0">
          <ul className="flex gap-1 xl:flex-col xl:gap-0.5">
            {PASILLOS.map((p) => {
              const activo = estante?.pasillo.id === p.id && texto.trim().length < 3;
              return (
                <li key={p.id} className="shrink-0 lg:max-xl:flex-1">
                  <button
                    type="button"
                    aria-pressed={activo}
                    onClick={() => {
                      setTexto("");
                      setEstante({ pasillo: p, texto: p.estantes[0] });
                    }}
                    className={`flex w-20 flex-col items-center gap-1 rounded-xl py-2 text-[13px] lg:max-xl:w-full xl:min-h-10 xl:w-full xl:flex-row xl:gap-3 xl:px-2.5 xl:py-1.5 xl:text-[15px] ${
                      activo
                        ? "bg-acento-fondo font-bold text-gold"
                        : "font-medium text-paper hover:bg-surface-2"
                    }`}
                  >
                    <span
                      style={{ background: p.color }}
                      className="flex h-9 w-9 items-center justify-center rounded-full text-white xl:h-7 xl:w-7"
                    >
                      <IconoPasillo id={p.id} className="h-6 w-6 xl:h-5 xl:w-5" />
                    </span>
                    {p.nombre}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="xl:border-t xl:border-border xl:px-2.5 xl:pt-3">
          <ElegirSupers elegidos={supers} />
        </div>
      </div>

      <div className="contents min-w-0 lg:flex lg:flex-col lg:gap-6">
        <label className="relative order-1 block lg:order-none">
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
            className="h-12 w-full min-w-0 rounded-xl border border-transparent bg-surface-2 pl-12 pr-4 text-base text-paper outline-none placeholder:text-mist focus:border-gold focus:bg-surface"
          />
        </label>

        {error && (
          <p role="alert" className="order-3 text-sm text-copper lg:order-none">
            {error}
          </p>
        )}

        {busqueda.activa && (
          <Gondola
            key={buscado}
            titulo={texto.trim().length >= 3 ? `“${texto.trim()}”` : estante!.pasillo.nombre}
            estante={texto.trim().length >= 3 ? null : estante}
            onEstante={setEstante}
            cerrar={texto ? "Borrar búsqueda" : "Cerrar góndola"}
            onCerrar={cerrar}
            busqueda={busqueda}
            items={items}
            pendiente={pendiente}
            onAgregar={agregar}
            onCambiar={cambiar}
          />
        )}

        <div
          ref={donde}
          id="respuesta"
          className={`order-6 min-w-0 scroll-mt-4 empty:hidden lg:order-none ${recalculando}`}
        >
          {comparacion}
        </div>
      </div>

      <div className="contents lg:sticky lg:top-4 lg:block lg:max-h-[calc(100dvh-7.5rem)] lg:overflow-y-auto lg:overscroll-contain lg:rounded-2xl lg:border lg:border-border lg:bg-surface">
        {resumen && items.length > 0 && (
          <div
            aria-live="polite"
            className="order-3 rounded-2xl bg-claro p-4 text-claro-tinta sm:p-5 lg:order-none lg:px-4 xl:px-5 lg:rounded-none"
          >
            <div className={recalculando}>{resumen.respuesta}</div>
          </div>
        )}

        <section
          ref={changuito}
          aria-label="Changuito"
          className="order-5 scroll-mt-4 rounded-2xl border border-border bg-surface lg:order-none lg:rounded-none lg:border-0"
        >
          <div className="flex items-center gap-2.5 px-5 pb-1 pt-4">
            <Icono nombre="carrito" className="h-5 w-5 text-gold" />
            <h2 className="flex-1 font-bold text-paper">
              Tu changuito
              <span className="ml-2 inline-block whitespace-nowrap text-sm font-normal text-mist">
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
                className={`min-h-9 rounded-full px-3 text-sm ${vaciando ? "bg-oferta font-semibold text-white" : "text-mist hover:text-paper"}`}
              >
                {vaciando ? "Sí, vaciar" : "Vaciar"}
              </button>
            )}
          </div>

          {sacados.length > 0 && !items.some((i) => sacados.some((s) => s.id === i.id)) && (
            <div role="status" className="flex items-center justify-between gap-3 px-5 py-2 text-sm text-mist">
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
            <div className="mx-5 my-2 rounded-xl bg-acento-fondo px-4 py-3 text-sm">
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
              <ul className="px-5">
                {items.map((i) => (
                  <li key={i.id} className="flex items-center gap-2.5 py-2">
                    <Foto src={i.imagen} className="h-12 w-12" />
                    <p
                      className="line-clamp-2 min-w-0 flex-1 text-sm leading-snug text-paper"
                      title={i.nombre}
                    >
                      {i.nombre}
                    </p>
                      <Cantidad
                        key={i.cantidad}
                        nombre={i.nombre}
                        valor={i.cantidad}
                        porKilo={i.porKilo}
                        onCambio={(n) => cambiar(i.id, n)}
                        className={i.porKilo ? "w-28" : "w-24"}
                      />
                  </li>
                ))}
              </ul>
              <div className="mt-2 border-t border-border px-5 py-4">
                <div className={recalculando}>{resumen?.supers}</div>
                <button
                  type="button"
                  onClick={() => donde.current?.scrollIntoView({ behavior: "smooth" })}
                  className="mt-4 min-h-11 w-full rounded-xl bg-verde font-semibold text-white hover:bg-verde-hondo"
                >
                  Ver la comparación completa
                </button>
              </div>
            </>
          )}
        </section>
      </div>

      {/* En el celular la góndola tapa el changuito: se llega con un toque. */}
      {busqueda.activa && items.length > 0 && (
        <button
          type="button"
          onClick={() => changuito.current?.scrollIntoView({ behavior: "smooth" })}
          className="fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+5rem)] z-30 mx-auto flex max-w-md items-center justify-center gap-2 rounded-full border-4 border-ink bg-verde py-3 font-bold text-white shadow-lg lg:hidden"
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
  cerrar,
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
  /** Qué dice el botón que la cierra. */
  cerrar: string;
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
    <section aria-label="Góndola" className="order-4 min-w-0 lg:order-none">
      <div className="flex items-center justify-between gap-3">
        <h2 className="min-w-0 truncate text-[1.75rem] font-extrabold leading-tight tracking-tight text-paper">{titulo}</h2>
        <button
          type="button"
          onClick={onCerrar}
          className="shrink-0 rounded-full px-3 py-2 text-sm text-mist hover:text-paper"
        >
          {cerrar}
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
                  ? "border-paper bg-paper text-ink"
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

      <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-[repeat(auto-fill,minmax(11.5rem,1fr))] sm:gap-x-5">
        {buscando
          ? Array.from({ length: 8 }, (_, n) => (
              <li
                key={n}
                aria-hidden
                className="h-72 animate-pulse rounded-2xl bg-surface-2"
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
    <li className="group flex min-w-0 flex-col">
      <div className="relative rounded-2xl bg-foto p-4 pb-16">
        <div className="h-36">
          {p.imagen && (
            // eslint-disable-next-line @next/next/no-img-element -- viene de cada súper, sin dominio fijo
            <img
              src={p.imagen}
              alt=""
              loading="lazy"
              className="h-full w-full object-contain mix-blend-multiply transition-transform duration-300 ease-out group-hover:scale-105"
            />
          )}
        </div>
        {oferta && (
          <span className="absolute left-2.5 top-2.5 rounded-lg bg-oferta px-2 py-1 text-xs font-bold leading-tight text-white">
            {oferta.oferta}
            <span className="block font-medium">en {nombreSuper(oferta.super)}</span>
          </span>
        )}
        {item ? (
          <Cantidad
            key={item.cantidad}
            nombre={p.nombre}
            valor={item.cantidad}
            porKilo={p.unidad === "kg"}
            onCambio={(n) => onCambiar(item.id, n)}
            lleno
            className="absolute bottom-2.5 right-2.5 w-32"
          />
        ) : (
          <button
            type="button"
            disabled={pendiente}
            aria-label={`Agregar ${p.nombre}`}
            onClick={() => onAgregar(p)}
            className="absolute bottom-2.5 right-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-verde text-white hover:bg-verde-hondo disabled:opacity-60"
          >
            <Icono nombre="mas" className="h-5 w-5" />
          </button>
        )}
      </div>

      <p className="mt-3 flex flex-wrap items-baseline gap-x-2 text-paper">
        <span className="font-mono-num text-xl font-extrabold tracking-tight">{plata(barato.precio)}</span>
        {(p.unidad === "kg" || medida) && (
          <span className="font-mono-num text-xs text-mist">
            {p.unidad === "kg" ? "el kilo" : `${plata(medida!.precio)} ${medida!.largo}`}
          </span>
        )}
      </p>
      <p className="mt-0.5 line-clamp-3 text-[15px] leading-snug text-paper" title={p.nombre}>
        {p.nombre}
      </p>
      {esTipo(p.codigo) && (
        <p className="mt-1 text-xs text-sage">Mismo tipo en {p.ofertas.length} súper</p>
      )}
      {soloPremium.length > 0 && (
        <p className="mt-1 text-xs text-aviso">
          Solo premium en {soloPremium.map((o) => nombreSuper(o.super)).join(", ")}
        </p>
      )}
      <p className="mt-auto flex flex-wrap items-center gap-x-1.5 gap-y-1 pt-2 text-xs text-mist">
        <Insignia id={barato.super} />
        {p.ofertas.length > 1 &&
          (caro.precio > barato.precio
            ? `hasta ${plata(caro.precio)} en ${nombreSuper(caro.super)}`
            : `mismo precio en ${p.ofertas.length} súper`)}
      </p>
    </li>
  );
}

function Cantidad({
  nombre,
  valor,
  porKilo,
  onCambio,
  lleno = false,
  className = "",
}: {
  nombre: string;
  valor: number;
  /** De a medio kilo, y un cuarto como mínimo. */
  porKilo: boolean;
  onCambio: (n: number) => void;
  /** En verde, sobre la foto de la góndola. */
  lleno?: boolean;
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
  const boton = `flex h-10 shrink-0 items-center justify-center rounded-full ${
    lleno ? "w-10 hover:bg-verde-hondo" : "w-8 text-mist hover:text-gold"
  }`;
  const redondear = (n: number) => Math.round(n * 1000) / 1000;
  const minimo = porKilo ? 0.25 : 1;
  const menos = valor <= minimo ? 0 : redondear(Math.max(minimo, valor - (porKilo ? 0.5 : 1)));
  const mas = porKilo ? (valor < 0.5 ? 0.5 : redondear(valor + 0.5)) : valor + 1;
  return (
    <span className={`flex shrink-0 items-center justify-between rounded-full ${
        lleno ? "bg-verde text-white" : "border border-border text-paper"
      } ${className}`}>
      <button
        type="button"
        aria-label={menos === 0 ? `Sacar ${nombre}` : `Menos ${nombre}`}
        onClick={() => onCambio(menos)}
        className={boton}
      >
        <Signo d={menos === 0 ? "M6 6l12 12M18 6 6 18" : "M5 12h14"} />
      </button>
      <input
        inputMode="decimal"
        aria-label={`${porKilo ? "Kilos" : "Cantidad"} de ${nombre}`}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={confirmar}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className="font-mono-num w-8 min-w-0 flex-1 bg-transparent text-center text-sm font-semibold outline-none focus:underline"
      />
      {porKilo && <span className="text-xs">kg</span>}
      <button
        type="button"
        aria-label={`Más ${nombre}`}
        onClick={() => onCambio(mas)}
        className={boton}
      >
        <Signo d="M12 5v14M5 12h14" />
      </button>
    </span>
  );
}

function Signo({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    >
      <path d={d} />
    </svg>
  );
}
