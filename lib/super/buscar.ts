import "server-only";
import { esCodigoInterno, esEan } from "./codigos";
import {
  MAXIMA_DIFERENCIA,
  claveTipo,
  esPremium,
  esTipoPremium,
  nombreDeTipo,
  precioPorKilo,
  tipoDe,
} from "./frescos";
import { buscarCodigos, buscarTexto } from "./fuentes";
import { contenidoDe } from "./medida";
import { lejania } from "./relevancia";
import type { Encontrado, Precio, SuperId } from "./tipos";

/** Sin acentos, espacios ni puntos: "1kg" y "1 Kg." quedan iguales. */
const compactar = (t: string) =>
  t.normalize("NFD").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();

type Candidato = { p: Precio; kilo: number; premium: boolean };

/** Entre dos del mismo tipo: la común antes que la premium, lo suelto, lo barato. */
const mejor = (a: Candidato, b: Candidato) =>
  a.premium !== b.premium
    ? !a.premium
    : a.p.unidad !== b.p.unidad
      ? a.p.unidad === "kg"
      : a.kilo < b.kilo;

/** La mediana aguanta un precio mal cargado (vacío a $1.200); el mínimo no. */
export const mediana = (n: number[]) =>
  [...n].sort((a, b) => a - b)[Math.floor((n.length - 1) / 2)];
const razonable = (kilo: number, medio: number) =>
  kilo <= medio * MAXIMA_DIFERENCIA && kilo >= medio / MAXIMA_DIFERENCIA;

/** El producto de ese tipo en un súper del que todavía no se sabe cuál es. */
export async function buscarTipo(
  s: SuperId,
  codigo: string,
  nombre: string,
  /** Precio habitual del kilo en los demás súper. */
  referencia: number | undefined
): Promise<Precio | null> {
  const premium = esTipoPremium(codigo);
  const texto = premium ? nombre.replace(/ premium$/i, "") : nombre;
  const candidatos = (await buscarTexto(s, texto)).flatMap((p): Candidato[] => {
    const kilo = precioPorKilo(p);
    const tipo = kilo ? tipoDe(p.nombre) : null;
    if (!kilo || !tipo || claveTipo(tipo, premium) !== codigo) return [];
    const c = { p, kilo, premium: esPremium(p.nombre) };
    return premium && !c.premium ? [] : [c];
  });
  const medio = referencia ?? mediana(candidatos.map((c) => c.kilo));
  return candidatos
    .filter((c) => razonable(c.kilo, medio))
    .reduce<Candidato | null>((a, c) => (!a || mejor(c, a) ? c : a), null)?.p ?? null;
}

type Fresco = Candidato & { super: SuperId; puesto: number };

/**
 * Junta lo que se vende por kilo con otro código en cada súper. De cada uno
 * queda el más barato del mismo tipo, y lo suelto antes que lo envasado. La
 * carne premium va aparte: en la común solo entra si el súper no tiene otra.
 */
function agruparFrescos(porSuper: { super: SuperId; precios: Precio[] }[]) {
  const tipos = new Map<string, Fresco[]>();
  for (const { super: s, precios } of porSuper) {
    precios.forEach((p, puesto) => {
      const kilo = precioPorKilo(p);
      const tipo = kilo ? tipoDe(p.nombre) : null;
      if (!kilo || !tipo) return;
      const fresco = { super: s, p, kilo, puesto, premium: esPremium(p.nombre) };
      tipos.set(tipo, [...(tipos.get(tipo) ?? []), fresco]);
    });
  }
  const grupos: (Encontrado & { puesto: number })[] = [];
  const agrupados = new Set<string>();

  const armar = (tipo: string, todos: Fresco[], premium: boolean) => {
    const sueltos = todos.filter((t) => t.p.unidad === "kg" && t.premium === premium);
    if (sueltos.length === 0) return;
    const medio = mediana(sueltos.map((t) => t.kilo));
    const elegidos = new Map<SuperId, Fresco>();
    for (const t of todos) {
      if (!razonable(t.kilo, medio)) continue;
      const previo = elegidos.get(t.super);
      if (!previo || mejor(t, previo)) elegidos.set(t.super, t);
    }
    if (elegidos.size < 2) return;
    const lista = [...elegidos.values()].sort((a, b) => a.kilo - b.kilo);
    // Los envasados se siguen viendo aparte: pueden tener código en común.
    for (const t of sueltos) {
      if (razonable(t.kilo, medio)) agrupados.add(`${t.super}|${t.p.codigo}`);
    }
    const nombre = nombreDeTipo(tipo, lista.map((t) => t.p.nombre));
    grupos.push({
      codigo: claveTipo(tipo, premium),
      nombre: premium ? `${nombre} premium` : nombre,
      marca: null,
      imagen: lista.find((t) => t.p.imagen)?.p.imagen ?? null,
      unidad: "kg",
      contenido: null,
      ofertas: lista.map((t) => ({
        super: t.super,
        precio: Math.round(t.kilo * 100) / 100,
        oferta: t.p.oferta?.texto ?? null,
        codigo: t.p.codigo,
        nombre: t.p.nombre,
      })),
      puesto: Math.min(...lista.map((t) => t.puesto)),
    });
  };
  for (const [tipo, todos] of tipos) {
    armar(tipo, todos, false);
    armar(tipo, todos.filter((t) => t.premium), true);
  }
  return { grupos, agrupados };
}

/**
 * Busca en esos súper y junta los resultados por código de
 * barras. Primero van los que coinciden con más palabras; entre esos, los que son
 * lo buscado y no algo que lo contiene, y después los que están en más lugares.
 */
export async function buscarProductos(
  texto: string,
  supers: SuperId[],
  /** Con uno solo elegido a mano, los códigos van sin el prefijo de la cadena. */
  soloEn?: SuperId
): Promise<{ resultados: Encontrado[]; sinRespuesta: SuperId[] }> {
  const res = await Promise.allSettled(
    supers.map(
      async (s): Promise<Precio[]> =>
        esEan(texto)
          ? [...(await buscarCodigos(s, [texto])).values()]
          : buscarTexto(s, texto)
    )
  );

  const mapa = new Map<string, Encontrado & { puesto: number }>();
  const sinRespuesta: SuperId[] = [];
  const { grupos, agrupados } = soloEn
    ? { grupos: [], agrupados: new Set<string>() }
    : agruparFrescos(
        res.flatMap((r, n) =>
          r.status === "fulfilled" ? [{ super: supers[n], precios: r.value }] : []
        )
      );
  for (const g of grupos) mapa.set(g.codigo, g);
  res.forEach((r, n) => {
    const s = supers[n];
    if (r.status === "rejected") {
      console.error(`Búsqueda en ${s}:`, r.reason);
      sinRespuesta.push(s);
      return;
    }
    r.value.forEach((p, puesto) => {
      if (agrupados.has(`${s}|${p.codigo}`)) return;
      // Un código interno solo significa algo dentro de su cadena.
      const codigo =
        esCodigoInterno(p.codigo) && !soloEn ? `${s}:${p.codigo}` : p.codigo;
      const previo = mapa.get(codigo);
      if (previo) {
        if (!previo.ofertas.some((o) => o.super === s)) {
          previo.ofertas.push({ super: s, precio: p.precio, oferta: p.oferta?.texto ?? null });
          previo.puesto = Math.min(previo.puesto, puesto);
        }
        previo.imagen ??= p.imagen;
        previo.contenido ??= contenidoDe(p);
      } else {
        mapa.set(codigo, {
          codigo,
          nombre: p.nombre,
          marca: p.marca,
          imagen: p.imagen,
          unidad: p.unidad,
          contenido: contenidoDe(p),
          ofertas: [{ super: s, precio: p.precio, oferta: p.oferta?.texto ?? null }],
          puesto,
        });
      }
    });
  });
  const palabras = texto.split(/\s+/).map(compactar).filter(Boolean);
  const coincide = (e: Encontrado) => {
    const nombre = compactar(`${e.nombre} ${e.marca ?? ""}`);
    return palabras.filter((p) => nombre.includes(p)).length;
  };
  const resultados = [...mapa.values()]
    .map((e) => ({ ...e, aciertos: coincide(e), lejos: lejania(texto, e) }))
    .sort(
      (a, b) =>
        b.aciertos - a.aciertos ||
        a.lejos - b.lejos ||
        b.ofertas.length - a.ofertas.length ||
        a.puesto - b.puesto
    )
    .slice(0, 40)
    .map((e): Encontrado => ({
      codigo: e.codigo,
      nombre: e.nombre,
      marca: e.marca,
      imagen: e.imagen,
      unidad: e.unidad,
      contenido: e.contenido,
      ofertas: e.ofertas.sort((a, b) => a.precio - b.precio),
    }));
  return { resultados, sinRespuesta };
}
