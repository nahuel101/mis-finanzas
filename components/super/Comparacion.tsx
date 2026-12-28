"use client";

import { useState, useTransition } from "react";
import Modal from "@/components/Modal";
import { actualizarPrecios, elegirEquivalente } from "@/lib/actions/super";
import { fechaCorta, plata } from "@/lib/compartido/formato";
import { sumarDias, diaSemana, importe, unidades, type Analisis, type Opcion } from "@/lib/super/calculo";
import { alVacio, esPremium, esTipo, esTipoPremium } from "@/lib/super/frescos";
import { contenidoDe, porMedida } from "@/lib/super/medida";
import { DIAS, DIAS_LARGOS, SUPERS, nombreSuper } from "@/lib/super/tipos";
import type { ItemCarrito, Precios, Promo, SuperId } from "@/lib/super/tipos";
import Buscador from "./Buscador";
import { cualquierDia, cuando } from "./cuando";
import Foto from "./Foto";
import Insignia from "./Insignia";

const CANAL = { sucursal: "solo en sucursal", online: "solo online", ambos: "" };

export function detallePromo(p: Promo) {
  return `${p.porcentaje}% ${p.nombre}`;
}

const kilos = (n: number) =>
  n < 1 ? `${Math.round(n * 1000)} g` : `${n.toLocaleString("es-AR")} kg`;

/** Aviso de los productos que ese día pierden una oferta por la promo. */
const pierdeOferta = (o: Opcion) =>
  `Ese día el ${o.promo!.porcentaje}% reemplaza la oferta de ${nombres(o.sinSuOferta)}`;

/** Diferencia entre dos montos tal como se ven, sin centavos: así la cuenta cierra. */
const resta = (a: number, b: number) => Math.round(a) - Math.round(b);

const nombres = (items: ItemCarrito[]) => items.map((i) => i.nombre).join(", ");

/** Lo que online se vende por pieza más grande que lo pedido: el total no sale así. */
const conPieza = (o: Opcion, carrito: ItemCarrito[], precios: Precios) =>
  carrito.flatMap((i) => {
    const p = precios[o.super]?.[i.id];
    return p?.unidad === "kg" && p.pieza && p.pieza > i.cantidad * 1.01
      ? [`${i.nombre} (desde ${kilos(p.pieza)})`]
      : [];
  });

/** Carne común que en ese súper solo hay premium: su total no es del todo comparable. */
const soloPremium = (o: Opcion, carrito: ItemCarrito[], precios: Precios) =>
  carrito.filter((i) => {
    const p = precios[o.super]?.[i.id];
    return p && esTipo(i.ean) && !esTipoPremium(i.ean) && esPremium(p.nombre);
  });

export default function Comparacion({
  carrito,
  supers,
  precios,
  analisis,
  hoy,
  consultado,
  sinRespuesta,
  avisosPromos,
}: {
  carrito: ItemCarrito[];
  /** Los elegidos para comparar. */
  supers: SuperId[];
  precios: Precios;
  analisis: Analisis;
  hoy: string;
  consultado: string | null;
  sinRespuesta: SuperId[];
  avisosPromos: string[];
}) {
  const [eligiendo, setEligiendo] = useState<{ item: ItemCarrito; super: SuperId } | null>(null);
  const [pendiente, iniciar] = useTransition();
  const { ranking, porDia, dividida, sinPrecio } = analisis;
  const mejor = ranking[0];
  const columnas = SUPERS.filter((s) => supers.includes(s.id));

  const avisos = [
    sinRespuesta.length > 0 &&
      `No respondió ${sinRespuesta.map(nombreSuper).join(", ")}: sus precios pueden faltar o ser viejos.`,
    ...avisosPromos,
    sinPrecio.length > 0 && `Sin precio en los súper que elegiste: ${nombres(sinPrecio)}.`,
  ].filter(Boolean);

  const pie = (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-mist">
      <p>
        {consultado &&
          `Precios online consultados ${new Date(consultado).toLocaleString("es-AR", {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
            timeZone: "America/Argentina/Buenos_Aires",
          })}. En la sucursal pueden variar. No incluye envío.`}
      </p>
      <button
        type="button"
        disabled={pendiente}
        onClick={() => iniciar(async () => void (await actualizarPrecios()))}
        className="text-gold disabled:opacity-60"
      >
        {pendiente ? "Consultando…" : "Actualizar precios"}
      </button>
    </div>
  );

  const cartelAvisos = avisos.length > 0 && (
    <ul className="rounded-xl border border-copper-borde bg-copper-fondo p-3 text-sm text-paper">
      {avisos.map((a) => (
        <li key={String(a)}>{a}</li>
      ))}
    </ul>
  );

  if (!mejor) {
    return (
      <div className="flex flex-col gap-4">
        {cartelAvisos}
        {pie}
      </div>
    );
  }

  const premiumEn = new Map(ranking.map((o) => [o.super, soloPremium(o, carrito, precios)]));
  // Contra un súper que solo tiene la carne premium, la diferencia sería engañosa.
  const parejos = ranking.filter((o) => premiumEn.get(o.super)!.length === 0);
  const masCaro = Math.max(mejor.comparable, ...parejos.map((o) => o.comparable));
  // Se recomienda otro más completo aunque haya uno algo más barato repartiendo la lista.
  const repartida = ranking
    .filter((o) => o.comparable < mejor.comparable)
    .sort((a, b) => a.comparable - b.comparable)[0];
  // Lo que un súper no vende con ese código; suele tener uno igual o parecido.
  const sinPar = carrito.flatMap((item) => {
    const faltaEn = columnas.filter((s) => precios[s.id]?.[item.id] === null);
    return faltaEn.length > 0 ? [{ item, faltaEn }] : [];
  });
  // Lo que no tiene el súper recomendado, agrupado por dónde sale menos.
  const aparte = new Map<SuperId, { items: ItemCarrito[]; costo: number }>();
  for (const i of mejor.faltantes) {
    const [barato] = columnas
      .flatMap((s) => {
        const p = precios[s.id]?.[i.id];
        return p ? [{ super: s.id, costo: importe(p, i.cantidad) }] : [];
      })
      .sort((a, b) => a.costo - b.costo);
    if (!barato) continue;
    const grupo = aparte.get(barato.super) ?? { items: [], costo: 0 };
    grupo.items.push(i);
    grupo.costo += barato.costo;
    aparte.set(barato.super, grupo);
  }
  // Si todos los días salen igual, no hay ninguno para destacar.
  const hayMejorDia = porDia.some((d) => d.comparable !== mejor.comparable);
  const sinPromos = Math.min(...ranking.map((o) => o.habitual + o.completar));

  return (
    <section aria-label="Dónde conviene comprar" className="flex min-w-0 flex-col gap-8">
      {cartelAvisos}

      <Recomendada
        o={mejor}
        aparte={[...aparte]}
        hoy={hoy}
        ahorroPromo={resta(sinPromos, mejor.comparable)}
        diferencia={masCaro - mejor.comparable}
        salvoPremium={parejos.length < ranking.length}
        premium={premiumEn.get(mejor.super)!}
        piezas={conPieza(mejor, carrito, precios)}
        repartida={repartida ?? null}
      />

      {sinPar.length > 0 && (
        <details open={sinPar.length <= 3} className="rounded-2xl border border-border bg-surface p-4">
          <summary className="cursor-pointer font-bold text-paper">
            {sinPar.length === 1
              ? "Hay 1 producto que no está en todos los súper"
              : `Hay ${sinPar.length} productos que no están en todos los súper`}
          </summary>
          <p className="mt-1 text-sm text-mist">
            Donde falta, se suma lo que sale comprarlo en otro lado. Elegí uno parecido para
            comparar mejor.
          </p>
          <ul className="mt-3 flex flex-col gap-3">
            {sinPar.map(({ item, faltaEn }) => (
              <li key={item.id} className="text-sm text-paper">
                {item.nombre}
                <span className="mt-1.5 flex flex-wrap gap-2">
                  {faltaEn.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      disabled={pendiente}
                      onClick={() => setEligiendo({ item, super: s.id })}
                      aria-label={`Elegir uno parecido a ${item.nombre} en ${s.nombre}`}
                      className="min-h-10 rounded-full border border-border px-3 text-xs text-gold hover:border-gold disabled:opacity-60"
                    >
                      Elegir en {s.nombre}
                    </button>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {dividida && (
        <div className="rounded-2xl border border-border bg-surface p-4">
          <h2 className="font-bold text-paper">
            Comprando en dos lugares pagás {plata(dividida.total)}: {" "}
            {plata(mejor.comparable - dividida.total)} menos
          </h2>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {[
              { o: dividida.a, items: dividida.itemsA },
              { o: dividida.b, items: dividida.itemsB },
            ].map(({ o, items }) => (
              <div key={o.super} className="text-sm">
                <p className="text-paper">
                  <Insignia id={o.super} /> {o.promo ? cuando(o.fecha, hoy) : cualquierDia(o)}:{" "}
                  <span className="font-mono-num">{plata(o.total)}</span>
                </p>
                {o.promo && <p className="text-xs text-sage">{detallePromo(o.promo)}</p>}
                <p className="mt-0.5 text-xs text-mist">{nombres(items)}</p>
              </div>
            ))}
          </div>
          {dividida.faltantes.length > 0 && (
            <p className="mt-2 text-xs text-mist">Aparte: {nombres(dividida.faltantes)}</p>
          )}
        </div>
      )}

      <div>
        <h2 className="text-xl font-bold text-paper">Lo mejor de cada día</h2>
        {!hayMejorDia && (
          <p className="mt-1 text-sm text-mist">Esta semana te sale lo mismo cualquier día.</p>
        )}
        <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
          {Array.from({ length: 7 }, (_, n) => sumarDias(hoy, n)).map((fecha) => {
            const o = porDia.find((d) => d.fecha === fecha);
            if (!o)
              return (
                <li key={fecha} className="rounded-xl border border-dashed border-border p-2.5 text-mist">
                  <p className="text-xs">
                    {DIAS[diaSemana(fecha)]} {fechaCorta(fecha)}
                  </p>
                  <p className="mt-1 text-sm">Cerrado</p>
                </li>
              );
            const gana = hayMejorDia && o.comparable === mejor.comparable;
            const tenue = gana ? "" : "text-mist";
            return (
              <li
                key={o.fecha}
                className={`relative flex flex-col items-start gap-1.5 rounded-xl border-2 p-2 ${gana ? "border-cartel bg-cartel text-cartel-tinta" : "border-border bg-surface text-paper"}`}
              >
                <p className={`text-xs font-medium ${tenue}`}>
                  {o.fecha === hoy ? "Hoy" : DIAS[diaSemana(o.fecha)]} {fechaCorta(o.fecha)}
                </p>
                <Insignia id={o.super} className="text-[11px] tracking-tight" />
                <p className="font-mono-num whitespace-nowrap font-bold">{plata(o.comparable)}</p>
                {o.faltantes.length > 0 && (
                  <p className={`text-xs leading-snug ${tenue}`}>
                    Con {o.faltantes.length} de otro súper
                  </p>
                )}
                {o.promo ? (
                  <span className="rounded bg-oferta px-1.5 text-xs font-bold leading-5 text-white">
                    −{o.promo.porcentaje}%
                  </span>
                ) : o.anulada ? (
                  <span className={`text-xs leading-snug ${tenue}`}>
                    <s>{o.anulada.promo.porcentaje}%</s>{" "}
                    {o.anulada.motivo === "ofertas" ? "Ya están en oferta" : "Tope ya usado"}
                  </span>
                ) : (
                  <span className={`text-xs leading-5 ${tenue}`}>Sin promo</span>
                )}
                {o.sinSuOferta.length > 0 && (
                  <span className={`text-xs leading-snug ${tenue}`}>
                    En vez de {o.sinSuOferta.length === 1 ? "1 oferta" : `${o.sinSuOferta.length} ofertas`}
                  </span>
                )}
                {gana && <span className="mt-auto text-sm font-bold">Mejor día</span>}
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        <h2 className="mb-3 text-xl font-bold text-paper">Mejor opción en cada súper</h2>
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface px-4">
          {ranking.map((o) => (
            <Fila key={o.super} o={o} hoy={hoy} mejor={mejor} premium={premiumEn.get(o.super)!} />
          ))}
        </ul>
      </div>

      <div>
        <h2 className="mb-3 text-xl font-bold text-paper">Precio por producto, sin promo bancaria</h2>
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
          <table
            className="w-full border-collapse text-sm"
            style={{ minWidth: `${8 + columnas.length * 4.6}rem` }}
          >
            <thead>
              <tr className="border-b border-border text-xs text-mist">
                <th scope="col" className="sticky left-0 z-10 bg-surface p-2.5 text-left font-normal">
                  Producto
                </th>
                {columnas.map((s) => (
                  <th key={s.id} scope="col" className="px-1.5 py-2.5 text-right font-normal">
                    <Insignia id={s.id} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {carrito.map((i) => {
                // El mismo código es el mismo envase, aunque cada súper lo describa distinto.
                const envase =
                  columnas
                    .map((s) => precios[s.id]?.[i.id])
                    .map((p) => (p?.codigo === i.ean ? contenidoDe(p) : null))
                    .find((c) => c !== null) ?? null;
                const costos = columnas.flatMap((s) => {
                  const p = precios[s.id]?.[i.id];
                  return p ? [importe(p, i.cantidad)] : [];
                });
                const minimo = Math.min(...costos);
                return (
                  <tr key={i.id}>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 max-w-40 bg-surface p-2.5 text-left font-normal text-paper"
                    >
                      <Foto src={i.imagen} className="mb-1.5 h-12 w-12" />
                      {i.nombre}
                      <span className="block text-xs text-mist">
                        {i.porKilo
                          ? `${i.cantidad.toLocaleString("es-AR")} kg`
                          : `× ${i.cantidad.toLocaleString("es-AR")}`}
                      </span>
                    </th>
                    {columnas.map((s) => {
                      const p = precios[s.id]?.[i.id];
                      if (p === undefined && sinRespuesta.includes(s.id)) {
                        return (
                          <td key={s.id} className="px-1.5 py-2.5 text-right align-top text-xs text-mist">
                            No respondió
                          </td>
                        );
                      }
                      if (!p) {
                        return (
                          <td key={s.id} className="p-1 text-right">
                            <button
                              type="button"
                              onClick={() => setEligiendo({ item: i, super: s.id })}
                              aria-label={`Elegir un equivalente de ${i.nombre} en ${s.nombre}`}
                              className="rounded-lg px-1.5 py-2 text-xs text-mist underline decoration-border underline-offset-4 hover:text-gold"
                            >
                              {p === null ? "Elegir similar" : "Sin datos"}
                            </button>
                          </td>
                        );
                      }
                      const costo = importe(p, i.cantidad);
                      const medida =
                        p.unidad === "kg" || p.envase
                          ? null
                          : porMedida(p.precio, p.codigo === i.ean ? envase : contenidoDe(p));
                      const aplica = p.oferta && unidades(p, i.cantidad) >= p.oferta.cada;
                      const contenido = (
                        <>
                          <span
                            className={`font-mono-num block whitespace-nowrap ${costo === minimo && costos.length > 1 ? "font-medium text-sage" : "text-paper"}`}
                          >
                            {plata(costo)}
                          </span>
                          {(i.cantidad !== 1 || p.unidad === "kg" || p.envase) && (
                            <span className="font-mono-num block whitespace-nowrap text-xs text-mist">
                              {p.envase
                                ? `${plata(p.precio / p.envase)} /kg`
                                : `${plata(p.precio)} ${p.unidad === "kg" ? "/kg" : "c/u"}`}
                            </span>
                          )}
                          {esTipo(i.ean) && !esTipoPremium(i.ean) && esPremium(p.nombre) && (
                            <span className="block text-xs font-semibold text-aviso">Premium</span>
                          )}
                          {esTipo(i.ean) && alVacio(p.nombre) && (
                            <span className="block text-xs text-mist">al vacío</span>
                          )}
                          {p.envase && (
                            <span className="block text-xs text-mist">
                              {unidades(p, i.cantidad)} de {kilos(p.envase)}
                            </span>
                          )}
                          {p.unidad === "kg" && p.pieza && p.pieza > i.cantidad * 1.01 && (
                            <span className="block text-xs text-aviso">
                              Online, desde {kilos(p.pieza)}
                            </span>
                          )}
                          {medida && (
                            <span className="font-mono-num block whitespace-nowrap text-xs text-mist">
                              {plata(medida.precio)}
                              {medida.corto}
                            </span>
                          )}
                          {p.oferta && (
                            <span className={`block text-xs ${aplica ? "text-sage" : "text-mist"}`}>
                              {p.oferta.texto}
                              {!aplica && ` llevando ${p.oferta.cada}`}
                            </span>
                          )}
                        </>
                      );
                      return (
                        <td key={s.id} className="px-1.5 py-2.5 text-right align-top">
                          {p.url ? (
                            <a
                              href={p.url}
                              target="_blank"
                              rel="noreferrer"
                              title={p.nombre}
                              className="block hover:underline"
                            >
                              {contenido}
                            </a>
                          ) : (
                            contenido
                          )}
                          {p.codigo !== i.ean && !i.ean.endsWith(`:${p.codigo}`) && (
                            <button
                              type="button"
                              onClick={() => setEligiendo({ item: i, super: s.id })}
                              title={p.nombre}
                              aria-label={`Cambiar ${p.nombre} por otro similar en ${s.nombre}`}
                              className="max-w-28 text-xs leading-snug text-mist underline decoration-border underline-offset-2 hover:text-gold"
                            >
                              {esTipo(i.ean) ? <span className="line-clamp-2">{p.nombre}</span> : "similar"}
                            </button>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {pie}

      <Modal
        open={eligiendo !== null}
        onClose={() => setEligiendo(null)}
        title={eligiendo ? `Similar en ${nombreSuper(eligiendo.super)}` : ""}
      >
        {eligiendo && (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-mist">
              En lugar de “{eligiendo.item.nombre}”.{" "}
              {esTipo(eligiendo.item.ean)
                ? "Se compara por kilo, aunque venga envasado."
                : "Fijate que sea el mismo tamaño: se compara el precio tal cual."}
            </p>
            <Buscador
              soloEn={eligiendo.super}
              inicial={eligiendo.item.nombre.split(/\s+/).slice(0, 3).join(" ")}
              parecidoA={eligiendo.item.nombre}
              accion="Usar este"
              onElegir={(p) => {
                const { item, super: s } = eligiendo;
                setEligiendo(null);
                iniciar(
                  async () =>
                    void (await elegirEquivalente(item.id, s, { codigo: p.codigo, nombre: p.nombre }))
                );
              }}
            />
            {precios[eligiendo.super]?.[eligiendo.item.id] && (
              <button
                type="button"
                className="py-2 text-sm text-copper"
                onClick={() => {
                  const { item, super: s } = eligiendo;
                  setEligiendo(null);
                  iniciar(async () => void (await elegirEquivalente(item.id, s, null)));
                }}
              >
                {esTipo(eligiendo.item.ean)
                  ? "Elegir automáticamente"
                  : "Quitar el producto similar"}
              </button>
            )}
          </div>
        )}
      </Modal>
    </section>
  );
}

const porQueNo = ({ promo, motivo }: NonNullable<Opcion["anulada"]>) =>
  motivo === "ofertas"
    ? `El ${detallePromo(promo)} no se suma: estos productos ya están en oferta.`
    : `Ya usaste todo el tope del ${detallePromo(promo)}.`;

function Recomendada({
  o,
  aparte,
  hoy,
  ahorroPromo,
  diferencia,
  salvoPremium,
  premium,
  piezas,
  repartida,
}: {
  o: Opcion;
  /** Lo que hay que comprar en otro súper porque este no lo tiene. */
  aparte: [SuperId, { items: ItemCarrito[]; costo: number }][];
  hoy: string;
  ahorroPromo: number;
  diferencia: number;
  /** Algún súper quedó afuera de la diferencia por tener solo carne premium. */
  salvoPremium: boolean;
  /** Carne común del changuito que en este súper es premium. */
  premium: ItemCarrito[];
  /** Lo que online se vende en piezas más grandes que lo pedido. */
  piezas: string[];
  /** La opción más barata, si no es esta porque le falta más de la lista. */
  repartida: Opcion | null;
}) {
  return (
    <div className="rounded-2xl bg-cartel p-5 text-cartel-tinta sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <p className="font-medium">Te conviene comprar en</p>
          <h2 className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-2xl font-bold">
            <Insignia id={o.super} className="text-2xl" />
            {o.promo ? cuando(o.fecha, hoy) : cualquierDia(o)}
          </h2>
        </div>
        {ahorroPromo > 0 && (
          <p className="-rotate-3 rounded-xl bg-oferta px-4 py-2 text-center font-bold leading-tight text-white">
            <span className="block text-xs font-medium">Ahorrás</span>
            <span className="font-mono-num text-xl">{plata(ahorroPromo)}</span>
          </p>
        )}
      </div>
      <p className="font-mono-num mt-3 text-5xl font-extrabold leading-none tracking-tight sm:text-6xl">
        {plata(o.comparable)}
      </p>
      {aparte.length > 0 && (
        <div className="mt-3 text-sm">
          <p className="font-medium">Es el total de tu lista, en {aparte.length + 1} súper:</p>
          <ul className="mt-1.5 flex flex-col gap-1.5">
            <li>
              <Insignia id={o.super} />{" "}
              <strong className="font-mono-num">{plata(o.total)}</strong>
            </li>
            {aparte.map(([s, { items, costo }]) => (
              <li key={s}>
                <Insignia id={s} /> <strong className="font-mono-num">{plata(costo)}</strong> por{" "}
                {nombres(items)}, que {nombreSuper(o.super)} no tiene
              </li>
            ))}
          </ul>
        </div>
      )}
      {piezas.length > 0 && (
        <p className="mt-4 max-w-prose rounded-lg border border-cartel-tinta/40 px-3 py-2 text-sm font-medium">
          {o.promo?.canal === "sucursal"
            ? `Precio visto online, donde se vende por pieza: ${piezas.join(", ")}. La promo es en la sucursal: confirmá ahí cuánto sale.`
            : `Online se vende por pieza: ${piezas.join(", ")}. Si lo pedís así, vas a pagar más que este total.`}
        </p>
      )}
      {o.promo && (
        <dl className="mt-4 grid max-w-md grid-cols-[1fr_auto] gap-y-1.5 text-sm">
          <dt>{aparte.length > 0 ? `En ${nombreSuper(o.super)}, sin la promo` : "Sin la promo"}</dt>
          <dd className="font-mono-num pl-4 text-right">{plata(o.subtotal)}</dd>
          <dt>
            {detallePromo(o.promo)}
            {CANAL[o.promo.canal] && `, ${CANAL[o.promo.canal]}`}
          </dt>
          <dd className="font-mono-num pl-4 text-right">−{plata(resta(o.subtotal, o.total))}</dd>
          <dt className="border-t border-cartel-tinta/40 pt-1.5 font-bold">Te queda en</dt>
          <dd className="font-mono-num border-t border-cartel-tinta/40 pl-4 pt-1.5 text-right font-bold">
            {plata(o.total)}
          </dd>
        </dl>
      )}
      <div className="mt-4 flex max-w-prose flex-col gap-1 text-sm">
        {o.promo ? (
          <p>
            {o.promo.origen === "coto"
              ? "El descuento se hace en la caja."
              : `Según la promo, te lo descuentan en el momento o te lo devuelven después. Si es después, en la caja pagás ${plata(o.subtotal)}.`}
          </p>
        ) : o.anulada ? (
          <p>{porQueNo(o.anulada)}</p>
        ) : (
          <p>Ninguna de tus promos mejora este precio en los próximos 7 días.</p>
        )}
        {repartida && (
          <p>
            {o.faltantes.length === 0 ? "Acá está toda tu lista" : "Es el que más tiene de tu lista"}.
            Empezando por {nombreSuper(repartida.super)} y comprando el resto en otro lado pagarías{" "}
            {plata(o.comparable - repartida.comparable)} menos.
          </p>
        )}
        {premium.length > 0 && <p>Acá solo hay premium: {nombres(premium)}.</p>}
        {o.topeado && <p>Llegás al tope de la promo.</p>}
        {o.sinSuOferta.length > 0 && <p>{pierdeOferta(o)}.</p>}
        {o.evitar !== null && (
          <p>
            El {DIAS_LARGOS[o.evitar]} sale más: el descuento de Comunidad reemplaza ofertas mejores.
          </p>
        )}
        {o.promo?.excluyeOfertas && o.base < o.subtotal && (
          <p>La promo no alcanza a los productos en oferta: corre sobre {plata(o.base)}.</p>
        )}
      </div>
      {(o.ofertas > 0 || ahorroPromo > 0 || diferencia > 0) && (
        <details className="mt-3 max-w-prose text-sm">
          <summary className="cursor-pointer py-1 font-semibold">¿Contra qué se compara?</summary>
          <div className="mt-1 flex flex-col gap-1">
            {ahorroPromo > 0 && (
              <p>Los {plata(ahorroPromo)} que ahorrás son contra lo más barato sin usar promos.</p>
            )}
            {diferencia > 0 && (
              <p>
                Son {plata(diferencia)} menos que en el súper más caro
                {salvoPremium && ", sin contar los que solo tienen carne premium"}.
              </p>
            )}
            {o.ofertas > 0 && <p>Las ofertas por cantidad ya restan {plata(o.ofertas)}.</p>}
          </div>
        </details>
      )}
    </div>
  );
}

function Fila({
  o,
  hoy,
  mejor,
  premium,
}: {
  o: Opcion;
  hoy: string;
  mejor: Opcion;
  premium: ItemCarrito[];
}) {
  const extra = o.comparable - mejor.comparable;
  return (
    <li className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0">
        <p className="text-sm text-paper">
          <Insignia id={o.super} className="mr-1 text-sm" />{" "}
          <span className="text-mist">{o.promo ? cuando(o.fecha, hoy) : cualquierDia(o)}</span>
        </p>
        <p className="mt-1.5 text-xs text-mist">
          {o.promo ? (
            <span className="text-sage">
              {detallePromo(o.promo)}: −{plata(o.descuento)}
              {o.topeado && " (tope)"}
            </span>
          ) : o.anulada ? (
            porQueNo(o.anulada)
          ) : (
            "Sin promo que aplique"
          )}
          {o.casi &&
            ` · Con ${plata(o.casi.falta)} más de compra entra el ${detallePromo(o.casi.promo)}`}
        </p>
        {o.sinSuOferta.length > 0 && <p className="text-xs text-mist">{pierdeOferta(o)}</p>}
        {premium.length > 0 && (
          <p className="text-xs text-aviso">Más caro porque solo hay premium: {nombres(premium)}</p>
        )}
        {o.faltantes.length > 0 && (
          <p className="text-xs text-mist">
            {o.faltantes.length === 1
              ? "Le falta 1 producto: comprarlo"
              : `Le faltan ${o.faltantes.length} productos: comprarlos`}{" "}
            en otro lado suma {plata(o.completar)}
          </p>
        )}
      </div>
      <div className="shrink-0 text-right">
        <p className="font-mono-num text-lg font-bold text-paper">{plata(o.comparable)}</p>
        <p className="font-mono-num text-xs text-mist">
          {o === mejor
            ? "Recomendado"
            : extra < 0
              ? `−${plata(-extra)}, repartiendo la lista`
              : extra > 0
                ? `+${plata(extra)}`
                : "Mismo precio"}
        </p>
      </div>
    </li>
  );
}
