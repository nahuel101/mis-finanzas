import { contenidoDe } from "./medida";
import type { Encontrado, Precio } from "./tipos";

/**
 * La carne, el pescado, la verdura y el fiambre al corte llevan un código
 * propio de cada súper. Para compararlos se reduce el nombre a lo que define
 * al producto ("Lomo De Novillito Envasado Al Vacío 1.8 Kg" → "lomo") y se
 * juntan los que dan igual. Ante la duda quedan separados: "bola de lomo",
 * "lomo de cerdo" y "lomo" son tres cosas distintas.
 */
export const PREFIJO_TIPO = "tipo:";
export const esTipo = (codigo: string) => codigo.startsWith(PREFIJO_TIPO);
export const TIPO_VALIDO = /^tipo:[a-z]+( [a-z]+){0,8}$/;

/** Envase, corte de presentación, líneas y peso: no cambian qué producto es. */
const FRASES = [
  /\([^)]*\)/g,
  /\b(?:envasad[oa]s?\s+)?al\s+vacio\b/g,
  /\bpeso\s+aprox\w*.*$/g,
  /\bpara\s+milanesas?\b/g,
  /\bnovillito\s+(?:especial|premium)\b/g,
  /\bestancias\s+coto\b/g,
  /\bcosecha\s+criolla\b/g,
  /\bhuella\s+natural\b/g,
  /\bmercado\s+del\s+mar\b/g,
  /\bla\s+hacienda\b/g,
  /\bcuisine\s*(?:&|y|and)?\s*co\b/g,
  /\blarga\s+vida\b/g,
  /\b(?:por|x)\s*(?:kilo|kgm?|unidad|uni?|u)\b/g,
  /\b\d+(?:[.,]\d+)?\s*(?:kgm?s?|kilos?|grs?|gramos?|grm|g|uni?d?|u)?\b/g,
];

const VACIAS = new Set(
  (
    "x xkg kg kgs kgm kilo por de del la el los las al a en y e o para con un una " +
    "novillo novillito novillitos ternera vacuno vacuna vaca carne carnes " +
    "envasado envasada envase bandeja bolsa malla paquete sobre pieza pza trozo trozado granel unidad " +
    "feteado feteada feteados fetas feta finas fresco fresca frescos seleccionado seleccionada seleccion " +
    "signia coto carrefour jumbo disco vea dia check changomas maxima aprox parcialmente despinado comercial " +
    "fraccionado porcionado minimo precio elegida elegido eviscerado ecuador cavendish"
  ).split(" ")
);

const IGUALES: Record<string, string> = {
  filete: "filet", file: "filet", fillet: "filet", perit: "perita", cherri: "cherry",
  morron: "pimiento", hass: "", granny: "gran", cripp: "lady", garron: "",
  red: "redondo", rama: "racimo", muzzarella: "mozzarella", muzarela: "mozzarella",
  mozarella: "mozzarella", musarela: "mozzarella", muzzarela: "mozzarella",
  coreano: "anco", picanha: "picana",
};

/** Cortes que son siempre del mismo animal: aclararlo no los distingue. */
const DE_CERDO = new Set(["bondiola", "carre", "pechito", "churrasquito"]);
const DE_POLLO = new Set(["pechuga", "suprema", "muslo", "alita", "pata"]);

/** Cortes de carne: solo en ellos la línea superior se compara aparte. */
const CARNES = new Set(
  (
    "lomo vacio asado nalga cuadril peceto matambre entrana bife roast paleta picana osobuco colita " +
    "bondiola palomita cuadrada churrasco milanesa falda tortuguita marucha aranita costilla costeleta"
  ).split(" ")
);
// Coto no la nombra: del mismo corte vende dos, y la más cara es siempre la que
// aclara el "peso aproximado (o mínimo) de la unidad".
const LINEA_SUPERIOR =
  /\b(?:premium|signia|novillito especial|la hacienda|huella natural|peso (?:aproximado|minimo) de la unidad)\b/;

export const singular = (p: string) =>
  p.length > 4 && /[lnrdz]es$/.test(p) && !/(?:nte|rne|lce|dre|ble|nde|rde)s$/.test(p)
    ? p.slice(0, -2)
    : p.length > 3 && p.endsWith("s") && !p.endsWith("ss")
      ? p.slice(0, -1)
      : p;

const limpiar = (nombre: string) =>
  FRASES.reduce(
    (t, f) => t.replace(f, " "),
    nombre.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
  );

export const sinTildes = (nombre: string) =>
  nombre.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Carne que el súper vende como línea superior. En la picada, "especial" es el tipo. */
export function esPremium(nombre: string): boolean {
  const t = sinTildes(nombre);
  return (
    LINEA_SUPERIOR.test(t) &&
    !/\bpicada\b/.test(t) &&
    // "Envasado al vacío" no es el corte "vacío".
    t.replace(/\bal vacio\b/g, " ").split(/[^a-z]+/).some((p) => CARNES.has(singular(p)))
  );
}

export const alVacio = (nombre: string) =>
  /\bal vacio\b|\bev\b/.test(sinTildes(nombre));

/** El tipo ya es el premium: "tipo:lomo premium". */
export const esTipoPremium = (codigo: string) =>
  esTipo(codigo) && !/\bpicada\b/.test(codigo) && /\bpremium\b/.test(codigo);

export const claveTipo = (tipo: string, premium: boolean) =>
  PREFIJO_TIPO + (premium ? [...tipo.split(" "), "premium"].sort().join(" ") : tipo);

/** Clave del tipo de producto, o null si el nombre no alcanza para saberlo. */
export function tipoDe(nombre: string): string | null {
  const texto = limpiar(nombre).replace(/\bsin\s+(\w+)/g, "sin$1");
  const palabras = new Set(
    texto
      .split(/[^a-z]+/)
      .filter((p) => p.length > 1 && !VACIAS.has(p))
      .map((p) => {
        const s = singular(p);
        return IGUALES[s] ?? s;
      })
      .filter(Boolean)
  );
  const tiene = (p: string) => palabras.has(p);
  // "Premium" es una línea (ver esPremium), salvo en la picada, donde es el tipo.
  if (!tiene("picada")) palabras.delete("premium");
  // En los demás cortes "especial" no define nada: en Coto es la más barata.
  if (!tiene("picada") && [...CARNES].some(tiene)) palabras.delete("especial");
  if (tiene("colita")) palabras.add("cuadril");
  if ([...DE_CERDO].some(tiene)) palabras.delete("cerdo");
  if ([...DE_POLLO].some(tiene)) palabras.delete("pollo");
  if (tiene("pechuga") && tiene("sinhueso")) {
    for (const p of ["pechuga", "sinhueso", "sinpiel"]) palabras.delete(p);
    palabras.add("suprema");
  }
  if (tiene("salmon")) palabras.delete("rosado");
  if (tiene("smith")) palabras.delete("verde");
  if (tiene("osobuco")) palabras.delete("hueso");
  if (tiene("asado") && palabras.size === 2) palabras.delete("tira");
  if (palabras.size === 1 && tiene("tomate")) palabras.add("redondo");
  if (palabras.size === 0 || palabras.size > 8) return null;
  return [...palabras].sort().join(" ");
}

const UNIONES = new Set(["de", "del", "la", "con", "y", "al", "a", "sin"]);
const plano = (t: string) =>
  t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/**
 * Nombre para mostrar: el más corto, solo con las palabras que definen el tipo.
 * "Lomo Premium" y "Lomo Envasado al Vacío x Kg." se muestran como "Lomo".
 */
export function nombreDeTipo(tipo: string, nombres: string[]): string {
  const clave = new Set(tipo.split(" "));
  const opciones = nombres.map((nombre) => {
    const vistas = new Set<string>();
    const palabras: string[] = [];
    let previa = "";
    const texto = nombre.replace(/\([^)]*\)/g, " ").replace(/\bal\s+vac[ií]o\b/gi, " ");
    for (const original of texto.split(/[^\p{L}]+/u).filter(Boolean)) {
      const p = plano(original);
      const s = IGUALES[singular(p)] ?? singular(p);
      const parte = previa === "sin" ? `sin${p}` : s;
      previa = p;
      if (UNIONES.has(p)) palabras.push(p);
      else if (clave.has(parte) && !vistas.has(parte)) {
        vistas.add(parte);
        // Las abreviaturas ("perit") se muestran completas.
        palabras.push(["perit", "cherri", "red"].includes(p) ? s : original.toLowerCase());
      }
    }
    const limpio = palabras.filter(
      (p, i) => !UNIONES.has(p) || (i > 0 && i < palabras.length - 1 && !(p !== "la" && UNIONES.has(palabras[i + 1]) && palabras[i + 1] !== "la"))
    );
    while (UNIONES.has(limpio[0])) limpio.shift();
    while (UNIONES.has(limpio[limpio.length - 1])) limpio.pop();
    return { texto: limpio.join(" "), faltan: clave.size - vistas.size };
  });
  // A igual largo gana el que lleva tildes: muchos súper las omiten.
  const tildes = (t: string) => t.length - t.replace(/[áéíóúñ]/g, "").length;
  opciones.sort(
    (a, b) =>
      a.faltan - b.faltan ||
      a.texto.length - b.texto.length ||
      tildes(b.texto) - tildes(a.texto)
  );
  const t = opciones[0]?.texto || tipo;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** A más de tres veces del precio habitual del tipo, es otra cosa o está mal cargado. */
export const MAXIMA_DIFERENCIA = 3;

/** Kilos que trae cada envase cerrado, o null si se vende suelto o no se sabe. */
export function kilosDeEnvase(p: Precio): number | null {
  if (p.unidad === "kg") return null;
  const c = contenidoDe(p);
  return c?.medida === "kg" ? c.cantidad : null;
}

export const precioPorKilo = (p: Precio): number | null => {
  if (p.unidad === "kg") return p.precio;
  const kilos = kilosDeEnvase(p);
  return kilos ? p.precio / kilos : null;
};

/** Para un producto que se compra por kilo: los envases cerrados se pasan a kilos. */
export function porKilo(p: Precio | null): Precio | null {
  if (!p || p.unidad === "kg") return p;
  const kilos = kilosDeEnvase(p);
  return kilos ? { ...p, envase: kilos } : null;
}

export const equivalentesDe = (e: Encontrado) =>
  esTipo(e.codigo)
    ? e.ofertas.flatMap((o) =>
        o.codigo && o.nombre ? [{ super: o.super, codigo: o.codigo, nombre: o.nombre }] : []
      )
    : undefined;
