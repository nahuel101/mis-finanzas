import { SUPERS } from "./tipos";
import type {
  ItemCarrito,
  MedioId,
  Oferta,
  Precio,
  Precios,
  Promo,
  SuperId,
} from "./tipos";

const redondear = (n: number) => Math.round(n * 100) / 100;

/** Interpreta "2do al 70%", "70% 2da", "3x2"… Null si no es por cantidad. */
export function leerOferta(texto: string): Oferta | null {
  const nxm = texto.match(/\b(\d)\s*x\s*(\d)\b/i);
  if (nxm) {
    const [cada, paga] = [Number(nxm[1]), Number(nxm[2])];
    if (cada > paga && paga > 0) {
      return { texto: `${cada}x${paga}`, cada, bonifica: cada - paga };
    }
  }
  const segunda =
    texto.match(/\b2d[oa]\.?\s*(?:unidad\s*)?al\s*(\d{1,3})\s*%/i) ??
    texto.match(/(\d{1,3})\s*%\s*(?:en\s*(?:la\s*)?)?2d[oa]\b/i);
  const pct = Number(segunda?.[1]);
  if (pct > 0 && pct <= 100) {
    return { texto: `2da al ${pct}%`, cada: 2, bonifica: pct / 100 };
  }
  return null;
}

/** Cuántas unidades se pagan. Pedido por kilo y envasado: los envases que alcancen. */
export const unidades = (p: Precio, cantidad: number) =>
  p.envase ? Math.ceil(cantidad / p.envase - 1e-6) : cantidad;

/** Lo que cobra el súper por esa cantidad, con su oferta ya aplicada. */
export function importe(p: Precio, cantidad: number): number {
  const n = unidades(p, cantidad);
  const bonificadas = p.oferta
    ? Math.floor(n / p.oferta.cada) * p.oferta.bonifica
    : 0;
  return redondear(p.precio * (n - bonificadas));
}

const conOferta = (p: Precio, cantidad: number) =>
  p.rebajado || (p.oferta !== null && unidades(p, cantidad) >= p.oferta.cada);

/** Precio sin oferta sobre el que corre esa promo, o null si la oferta queda. */
const reemplazo = (p: Precio, promo: Promo | null) =>
  promo?.reemplazaOfertas ? (p.sinOferta ?? null) : null;

export interface Compra {
  /** Total en caja, con ofertas del súper y sin promo bancaria. */
  subtotal: number;
  /** Lo que ahorran las ofertas por cantidad. */
  ofertas: number;
  /** Parte del subtotal sobre la que corre la promo. */
  base: number;
  descuento: number;
  total: number;
  /** El descuento quedó recortado por el tope. */
  topeado: boolean;
  /** Cuánto falta gastar para llegar al mínimo de la promo. */
  faltaMinimo: number;
}

/** Costo de comprar esos productos en un súper con (o sin) una promo. */
export function comprar(
  items: { precio: Precio; cantidad: number }[],
  promo: Promo | null,
  topeUsado = 0
): Compra {
  let lista = 0;
  let subtotal = 0;
  let base = 0;
  for (const { precio, cantidad: pedida } of items) {
    const cantidad = unidades(precio, pedida);
    const entero = reemplazo(precio, promo);
    if (entero !== null) {
      lista += entero * cantidad;
      subtotal += entero * cantidad;
      base += entero * cantidad;
      continue;
    }
    const costo = importe(precio, pedida);
    lista += precio.precio * cantidad;
    subtotal += costo;
    if (!promo?.excluyeOfertas || !conOferta(precio, pedida)) base += costo;
  }
  subtotal = redondear(subtotal);
  base = redondear(base);

  const faltaMinimo = promo ? Math.max(0, redondear(promo.minimo - subtotal)) : 0;
  let descuento = 0;
  let topeado = false;
  if (promo && faltaMinimo === 0) {
    descuento = (base * promo.porcentaje) / 100;
    if (promo.tope !== null) {
      const disponible = Math.max(0, promo.tope - topeUsado);
      topeado = descuento > disponible;
      descuento = Math.min(descuento, disponible);
    }
    descuento = redondear(descuento);
  }
  return {
    subtotal,
    ofertas: redondear(lista - subtotal),
    base,
    descuento,
    total: redondear(subtotal - descuento),
    topeado,
    faltaMinimo,
  };
}

export function sumarDias(fecha: string, n: number): string {
  const [y, m, d] = fecha.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function diaSemana(fecha: string): number {
  const [y, m, d] = fecha.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Días en que los súper no abren: Navidad, Año Nuevo y el 1 de mayo. */
export function estaCerrado(fecha: string): boolean {
  return ["12-25", "01-01", "05-01"].includes(fecha.slice(5));
}

export function promoVale(promo: Promo, fecha: string, medios: MedioId[]) {
  return (
    promo.condicion === null &&
    promo.medios.every((m) => medios.includes(m)) &&
    (promo.dias.length === 0 || promo.dias.includes(diaSemana(fecha))) &&
    (!promo.desde || fecha >= promo.desde) &&
    (!promo.hasta || fecha <= promo.hasta)
  );
}

export interface Opcion extends Compra {
  super: SuperId;
  fecha: string;
  promo: Promo | null;
  faltantes: ItemCarrito[];
  /** Productos que pierden su oferta porque la promo la reemplaza. */
  sinSuOferta: ItemCarrito[];
  /** Total sin usar promos, con las ofertas del súper. */
  habitual: number;
  /** Sin promo: día de la semana en que una promo automática lo encarece. */
  evitar: number | null;
  /** Costo de comprar lo que falta donde esté más barato. */
  completar: number;
  /** Para ordenar: total de este súper + completar los faltantes. */
  comparable: number;
  /** La mejor promo del día que no se alcanza por el mínimo de compra. */
  casi: { promo: Promo; falta: number } | null;
  /** Sin promo aplicada: la mejor que vale ese día pero acá no descuenta nada. */
  anulada: { promo: Promo; motivo: "ofertas" | "tope" } | null;
}

export interface Dividida {
  a: Opcion;
  b: Opcion;
  itemsA: ItemCarrito[];
  itemsB: ItemCarrito[];
  faltantes: ItemCarrito[];
  total: number;
}

export interface Analisis {
  /** Mejor opción de cada súper: primero la recomendada y después de barata a cara. */
  ranking: Opcion[];
  /** Mejor opción de cada día abierto de los próximos 7. */
  porDia: Opcion[];
  /** Comprar en dos lugares, solo si ahorra 3% o más que la mejor opción única. */
  dividida: Dividida | null;
  /** Productos que no se consiguen en ningún súper consultado. */
  sinPrecio: ItemCarrito[];
}

/** Repartir la lista en más lugares se recomienda solo si ahorra al menos esto. */
const AHORRO_POR_REPARTIR = 0.1;

/**
 * La más barata, salvo que otra tenga más de la lista y cueste casi lo mismo:
 * ahí conviene no andar de súper en súper.
 */
function recomendada(ops: Opcion[]): Opcion {
  const orden = [...ops].sort(
    (a, b) => a.comparable - b.comparable || a.faltantes.length - b.faltantes.length
  );
  const barata = orden[0];
  const menosFaltan = Math.min(...ops.map((o) => o.faltantes.length));
  const completa = orden.find((o) => o.faltantes.length === menosFaltan)!;
  return barata.comparable <= completa.comparable * (1 - AHORRO_POR_REPARTIR) ? barata : completa;
}

export function analizar(
  carrito: ItemCarrito[],
  precios: Precios,
  promos: Promo[],
  medios: MedioId[],
  usados: Record<string, number>,
  hoy: string
): Analisis {
  const activos = SUPERS.map((s) => s.id).filter((s) =>
    carrito.some((i) => precios[s]?.[i.id])
  );
  const masBarato = new Map<string, number>();
  for (const i of carrito) {
    const costos = activos.flatMap((s) => {
      const p = precios[s]?.[i.id];
      return p ? [importe(p, i.cantidad)] : [];
    });
    if (costos.length) masBarato.set(i.id, Math.min(...costos));
  }
  const sinPrecio = carrito.filter((i) => !masBarato.has(i.id));
  const conPrecio = carrito.filter((i) => masBarato.has(i.id));

  const usadoDe = (promo: Promo | null, fecha: string) =>
    promo?.topeMensual && fecha.slice(0, 7) === hoy.slice(0, 7)
      ? (usados[promo.clave] ?? 0)
      : 0;

  function opcion(
    s: SuperId,
    fecha: string,
    promo: Promo | null,
    pedidos: ItemCarrito[]
  ): Opcion {
    const lineas: { precio: Precio; cantidad: number }[] = [];
    const faltantes: ItemCarrito[] = [];
    const sinSuOferta: ItemCarrito[] = [];
    for (const i of pedidos) {
      const precio = precios[s]?.[i.id];
      if (!precio) {
        faltantes.push(i);
        continue;
      }
      lineas.push({ precio, cantidad: i.cantidad });
      if (reemplazo(precio, promo) !== null && conOferta(precio, i.cantidad)) {
        sinSuOferta.push(i);
      }
    }
    const compra = comprar(lineas, promo, usadoDe(promo, fecha));
    const completar = redondear(
      faltantes.reduce((t, i) => t + (masBarato.get(i.id) ?? 0), 0)
    );
    return {
      ...compra,
      super: s,
      fecha,
      promo,
      faltantes,
      sinSuOferta,
      habitual: comprar(lineas, null).total,
      evitar: null,
      completar,
      comparable: redondear(compra.total + completar),
      casi: null,
      anulada: null,
    };
  }

  const fechas = Array.from({ length: 7 }, (_, n) => sumarDias(hoy, n)).filter(
    (f) => !estaCerrado(f)
  );
  const mejorDe = (ops: Opcion[]) =>
    ops.reduce((a, b) =>
      b.comparable < a.comparable ||
      (b.comparable === a.comparable && b.faltantes.length < a.faltantes.length)
        ? b
        : a
    );

  // Mejor alternativa por súper y día (las promos no se acumulan entre sí).
  const todas: Opcion[] = [];
  const candidatas: { super: SuperId; fecha: string; promo: Promo | null; evitar: number | null }[] = [];
  for (const s of activos) {
    // Una promo que se aplica sola no deja comprar ese día sin ella.
    const automatica = (fecha: string) =>
      promos.some(
        (p) =>
          p.super === s &&
          p.reemplazaOfertas &&
          promoVale(p, fecha, medios) &&
          opcion(s, fecha, p, conPrecio).sinSuOferta.length > 0
      );
    const diaMalo = fechas.find(automatica);
    const evitar = diaMalo ? diaSemana(diaMalo) : null;
    for (const fecha of fechas) {
      const validas = promos.filter(
        (p) => p.super === s && promoVale(p, fecha, medios)
      );
      const posibles = automatica(fecha) ? validas : [null, ...validas];
      const ops = posibles.map((p) => opcion(s, fecha, p, conPrecio));
      const mejor = mejorDe(ops.filter((o) => o.faltaMinimo === 0));
      const inalcanzable = ops
        .filter((o) => o.faltaMinimo > 0)
        .filter((o) => !mejor.promo || o.promo!.porcentaje > mejor.promo.porcentaje)
        .sort((a, b) => a.faltaMinimo - b.faltaMinimo)[0];
      const nula = ops
        .filter((o) => o.promo && o.subtotal > 0 && o.faltaMinimo === 0 && o.descuento === 0)
        .sort((a, b) => b.promo!.porcentaje - a.promo!.porcentaje)[0];
      todas.push({
        ...mejor,
        evitar: mejor.promo ? null : evitar,
        anulada:
          !mejor.promo && nula
            ? { promo: nula.promo!, motivo: nula.base === 0 ? "ofertas" : "tope" }
            : null,
        casi: inalcanzable
          ? { promo: inalcanzable.promo!, falta: inalcanzable.faltaMinimo }
          : null,
      });
      for (const promo of posibles) {
        // La misma promo otro día da lo mismo: alcanza con la primera fecha.
        if (!candidatas.some((c) => c.super === s && c.promo === promo)) {
          candidatas.push({ super: s, fecha, promo, evitar: promo ? null : evitar });
        }
      }
    }
  }
  if (todas.length === 0) {
    return { ranking: [], porDia: [], dividida: null, sinPrecio };
  }

  const porSuper = activos
    .map((s) => {
      const suyas = todas.filter((o) => o.super === s);
      const mejor = mejorDe(suyas);
      if (mejor.promo) return mejor;
      // Sin promo da lo mismo cualquier día: se explica la mejor de la semana.
      const [anulada = null] = suyas
        .flatMap((o) => o.anulada ?? [])
        .sort((a, b) => b.promo.porcentaje - a.promo.porcentaje);
      return { ...mejor, anulada };
    })
    .sort((a, b) => a.comparable - b.comparable);
  const elegida = recomendada(porSuper);
  const ranking = [elegida, ...porSuper.filter((o) => o !== elegida)];
  const porDia = fechas.map((f) => {
    const delDia = todas.filter((o) => o.fecha === f);
    // Ningún día puede verse más barato que la recomendación por repartir la lista.
    const posibles = delDia.filter(
      (o) => o.comparable >= elegida.comparable || o.faltantes.length <= elegida.faltantes.length
    );
    return recomendada(posibles.length > 0 ? posibles : delDia);
  });

  // Dos compras: cada producto va donde sale menos con la promo de ese lugar.
  // Ir a dos lugares se sugiere solo si ahorra al menos un 3%.
  const limite = ranking[0].comparable * 0.97;
  let dividida: Dividida | null = null;
  const unitario = (c: (typeof candidatas)[number], i: ItemCarrito) => {
    const p = precios[c.super]?.[i.id];
    if (!p) return Infinity;
    const entero = reemplazo(p, c.promo);
    if (entero !== null) {
      return entero * unidades(p, i.cantidad) * (1 - c.promo!.porcentaje / 100);
    }
    const alcanza =
      c.promo && !(c.promo.excluyeOfertas && conOferta(p, i.cantidad));
    return (
      importe(p, i.cantidad) * (alcanza ? 1 - c.promo!.porcentaje / 100 : 1)
    );
  };
  for (let x = 0; x < candidatas.length; x++) {
    for (let y = x + 1; y < candidatas.length; y++) {
      const [ca, cb] = [candidatas[x], candidatas[y]];
      if (ca.super === cb.super) continue;
      const itemsA: ItemCarrito[] = [];
      const itemsB: ItemCarrito[] = [];
      const faltantes: ItemCarrito[] = [];
      for (const i of conPrecio) {
        const [ua, ub] = [unitario(ca, i), unitario(cb, i)];
        if (ua === Infinity && ub === Infinity) faltantes.push(i);
        else (ua <= ub ? itemsA : itemsB).push(i);
      }
      if (!itemsA.length || !itemsB.length) continue;
      const a = { ...opcion(ca.super, ca.fecha, ca.promo, itemsA), evitar: ca.evitar };
      const b = { ...opcion(cb.super, cb.fecha, cb.promo, itemsB), evitar: cb.evitar };
      if (a.faltaMinimo > 0 || b.faltaMinimo > 0) continue;
      const total = redondear(
        a.total +
          b.total +
          faltantes.reduce((t, i) => t + (masBarato.get(i.id) ?? 0), 0)
      );
      if (total <= limite && total < (dividida?.total ?? Infinity)) {
        dividida = { a, b, itemsA, itemsB, faltantes, total };
      }
    }
  }

  return { ranking, porDia, dividida, sinPrecio };
}
