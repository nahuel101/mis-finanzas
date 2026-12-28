import "server-only";
import { leerOferta } from "./calculo";
import { crearContenido } from "./medida";
import type { Contenido, Oferta, Precio, SuperId } from "./tipos";

/**
 * Precios publicados por las tiendas online. No son APIs documentadas:
 * si un súper cambia su sitio, su columna deja de actualizarse y el
 * resto sigue funcionando.
 */
const VTEX: Partial<Record<SuperId, string>> = {
  carrefour: "www.carrefour.com.ar",
  jumbo: "www.jumbo.com.ar",
  disco: "www.disco.com.ar",
  vea: "www.vea.com.ar",
  dia: "diaonline.supermercadosdia.com.ar",
  changomas: "www.masonline.com.ar",
};

// cotodigital.com.ar redirige acá, y su certificado está mal instalado desde el 23/12/2026.
const COTO = "https://www.coto.com.ar/sitios/cdigi";

/** Al buscar, un súper lento no tiene que demorar a los demás. */
const ESPERA_BUSQUEDA = 6_000;

export async function pedirJson(url: string, revalidate?: number, espera = 12_000) {
  const res = await fetch(url, {
    headers: {
      accept: "application/json",
      "user-agent": "Mozilla/5.0 (compatible; comparador-precios/1.0)",
    },
    signal: AbortSignal.timeout(espera),
    ...(revalidate ? { next: { revalidate } } : { cache: "no-store" as const }),
  });
  if (!res.ok) throw new Error(`${new URL(url).host} respondió ${res.status}`);
  return res.json();
}

/* ---------- VTEX (todos menos Coto) ---------- */

interface TeaserVtex {
  Name: string;
  Conditions?: { Parameters?: unknown[] };
}
interface ProductoVtex {
  productName: string;
  brand?: string;
  link?: string;
  /** Carrefour y ChangoMás. */
  "Gramaje leyenda de conversión"?: string[];
  "Gramaje de unidad de consumo"?: string[];
  "Gramaje factor de conversión"?: string[];
  /** Jumbo, Disco y Vea: un JSON con el contenido. */
  ProductData?: string[];
  items: {
    itemId: string;
    ean?: string;
    measurementUnit?: string;
    unitMultiplier?: number;
    images?: { imageUrl: string }[];
    sellers: {
      sellerId: string;
      commertialOffer: {
        Price: number;
        ListPrice: number;
        AvailableQuantity: number;
        PromotionTeasers?: TeaserVtex[];
      };
    }[];
  }[];
}

const decimal = (t: string | undefined) => Number((t ?? "").replace(",", "."));

/** Cada cadena informa el contenido a su manera. Día no publica uno confiable. */
function contenidoVtex(p: ProductoVtex): Contenido | null {
  const [, base, unidad] =
    p["Gramaje leyenda de conversión"]?.[0]?.match(/^(\d*)\s*([a-z]+)/i) ?? [];
  if (unidad) {
    const veces =
      decimal(p["Gramaje de unidad de consumo"]?.[0]) *
      decimal(p["Gramaje factor de conversión"]?.[0]);
    return crearContenido(veces * (Number(base) || 1), unidad);
  }
  const datos = p.ProductData?.[0];
  const medida = datos?.match(/"measurement_unit_un":"([^"]+)"/)?.[1];
  const cantidad = datos?.match(/"unit_multiplier_un":([\d.]+)/)?.[1];
  return medida && cantidad ? crearContenido(Number(cantidad), medida) : null;
}

function leerVtex(productos: ProductoVtex[]): Precio[] {
  return productos.flatMap((p) =>
    p.items.flatMap((i): Precio[] => {
      // Sin stock el precio queda congelado en un valor viejo: no sirve.
      const venta = i.sellers
        .map((s) => s.commertialOffer)
        .find((o) => o.AvailableQuantity > 0 && o.Price > 0);
      if (!i.ean || !venta) return [];
      // Se ignoran las ofertas atadas a la tarjeta propia del súper.
      const ofertas = (venta.PromotionTeasers ?? [])
        .filter((t) => !t.Conditions?.Parameters?.length)
        .filter((t) => !/tarjeta|mi crf|mi carrefour/i.test(t.Name))
        .flatMap((t) => leerOferta(t.Name) ?? [])
        .sort((a, b) => b.bonifica / b.cada - a.bonifica / a.cada);
      return [
        {
          codigo: i.ean,
          nombre: p.productName.trim(),
          marca: p.brand?.trim() || null,
          imagen: i.images?.[0]?.imageUrl ?? null,
          url: p.link ?? null,
          precio: venta.Price,
          unidad: i.measurementUnit === "kg" ? "kg" : "un",
          pieza: i.measurementUnit === "kg" ? (i.unitMultiplier ?? null) : null,
          contenido: contenidoVtex(p),
          oferta: ofertas[0] ?? null,
          // Cencosud informa el precio de lista en otra escala.
          rebajado:
            venta.ListPrice > venta.Price * 1.01 &&
            venta.ListPrice < venta.Price * 10,
        },
      ];
    })
  );
}

interface CarritoVtex {
  items?: { id: string; priceTags?: { name: string }[] }[];
  ratesAndBenefitsData?: {
    rateAndBenefitsIdentifiers?: { id: string; name: string }[];
  };
}

/**
 * ChangoMás no publica en la ficha sus ofertas por cantidad: aparecen recién
 * en el carrito. Se le pide un presupuesto (no crea ningún pedido) y se leen
 * de ahí. Si no responde, quedan los precios sin esas ofertas.
 */
async function sumarOfertasDelCarrito(
  s: SuperId,
  productos: ProductoVtex[],
  precios: Precio[]
): Promise<Precio[]> {
  const eanDe = new Map<string, string>();
  const items = productos.flatMap((p) =>
    p.items.flatMap((i) => {
      const v = i.sellers.find(
        (x) => x.commertialOffer.AvailableQuantity > 0 && x.commertialOffer.Price > 0
      );
      if (!i.ean || !v) return [];
      eanDe.set(i.itemId, i.ean);
      // 12 unidades alcanzan para activar un 2x1, 3x2, 4x3 o 6x4.
      return [{ id: i.itemId, seller: v.sellerId, quantity: 12 }];
    })
  );
  if (items.length === 0) return precios;

  const ofertas = new Map<string, Oferta>();
  try {
    const res = await fetch(
      `https://${VTEX[s]}/api/checkout/pub/orderForms/simulation`,
      {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          "user-agent": "Mozilla/5.0 (compatible; comparador-precios/1.0)",
        },
        body: JSON.stringify({ items, country: "ARG" }),
        signal: AbortSignal.timeout(4_000),
        cache: "no-store",
      }
    );
    if (!res.ok) return precios;
    const carrito = (await res.json()) as CarritoVtex;
    const promos = carrito.ratesAndBenefitsData?.rateAndBenefitsIdentifiers ?? [];
    for (const i of carrito.items ?? []) {
      const ean = eanDe.get(i.id);
      if (!ean) continue;
      for (const t of i.priceTags ?? []) {
        const nombre = promos.find((p) => t.name.includes(p.id))?.name ?? "";
        if (/tarjeta/i.test(nombre)) continue;
        const nueva = leerOferta(nombre);
        const previa = ofertas.get(ean);
        if (nueva && (!previa || nueva.bonifica / nueva.cada > previa.bonifica / previa.cada)) {
          ofertas.set(ean, nueva);
        }
      }
    }
  } catch {
    return precios;
  }
  return precios.map((p) => ({ ...p, oferta: ofertas.get(p.codigo) ?? p.oferta }));
}

async function preciosVtex(s: SuperId, productos: ProductoVtex[]): Promise<Precio[]> {
  const precios = leerVtex(productos);
  return s === "changomas" ? sumarOfertasDelCarrito(s, productos, precios) : precios;
}

/* ---------- Coto ---------- */

type AtributosCoto = Record<string, string[] | undefined>;
interface RegistroCoto {
  attributes?: AtributosCoto;
  records?: RegistroCoto[];
}

function registrosCoto(nodo: unknown): RegistroCoto[] {
  if (Array.isArray(nodo)) return nodo.flatMap(registrosCoto);
  if (!nodo || typeof nodo !== "object") return [];
  const o = nodo as Record<string, unknown>;
  if (Array.isArray(o.records) && o["@type"] !== undefined) {
    return o.records as RegistroCoto[];
  }
  return Object.values(o).flatMap(registrosCoto);
}

const numeroCoto = (t: unknown) =>
  Number(String(t ?? "").replace(/[^\d.]/g, "")) || 0;

/** Coto publica el precio por kilo o litro: el contenido sale de dividir. */
function contenidoCoto(precio: number, porMedida: number, formato: string) {
  const unidad = formato.trim().match(/^(kilo|litro)$/i)?.[1];
  return unidad && porMedida > 0 ? crearContenido(precio / porMedida, unidad) : null;
}

function leerCoto(datos: unknown): Precio[] {
  return registrosCoto(datos).flatMap((r): Precio[] => {
    const a: AtributosCoto = { ...r.attributes, ...r.records?.[0]?.attributes };
    const uno = (k: string) => a[k]?.[0];
    const codigo = uno("product.eanPrincipal");
    const lista = numeroCoto(uno("sku.activePrice"));
    if (!codigo || !lista) return [];

    let precio = lista;
    let oferta: Precio["oferta"] = null;
    // Coto marca así lo que ya está en oferta y no suma otras promos.
    let deComunidad = false;
    let noAcumula = /noacumulable/i.test(uno("sku.dtoPrice") ?? "");
    try {
      const descuentos = JSON.parse(uno("product.dtoDescuentos") ?? "[]") as {
        textoDescuento?: string;
        textoLlevando?: string;
        textoPrecioRegular?: string;
        imagenDescuento?: string;
        precioDesc?: string;
      }[];
      for (const d of descuentos) {
        const texto = d.textoDescuento ?? "";
        if (/comunidad/i.test(d.imagenDescuento ?? "")) deComunidad = true;
        // A veces el precio publicado ya viene rebajado del regular.
        if (numeroCoto(d.textoPrecioRegular) > lista * 1.001) noAcumula = true;
        if (/comunidad|tci|tarjeta/i.test(texto)) continue;
        const porCantidad = leerOferta(texto);
        if (porCantidad) {
          const mejora = porCantidad.bonifica / porCantidad.cada;
          if (!oferta || mejora > oferta.bonifica / oferta.cada) oferta = porCantidad;
        } else if (oferta && /^\+/.test(texto) && d.textoLlevando?.trim()) {
          // Extra de Comunidad sobre la oferta por cantidad: trae el precio c/u final.
          const final = numeroCoto(d.precioDesc);
          const bonifica: number = oferta.cada * (1 - final / lista);
          if (final > 0 && bonifica > oferta.bonifica) {
            oferta = { texto: `${oferta.texto} ${texto}`, cada: oferta.cada, bonifica };
          }
        } else if (!d.textoLlevando?.trim()) {
          const rebaja = numeroCoto(d.precioDesc);
          if (rebaja > 0 && rebaja < precio) precio = rebaja;
        }
      }
    } catch {
      // Sin ofertas legibles vale el precio de lista.
    }

    const id = uno("product.repositoryId");
    const sku = uno("sku.repositoryId");
    return [
      {
        codigo,
        nombre: (uno("product.displayName") ?? "").replace(/\s+/g, " ").trim(),
        marca: uno("product.brand") ?? null,
        imagen:
          uno("product.mediumImage.url") ?? uno("product.largeImage.url") ?? null,
        url:
          id && sku
            ? `${COTO}/productos/_/R-${id}-${sku}-200`
            : null,
        precio,
        unidad: /^(KG|KGS|KILO)/i.test(uno("product.unidades.descUnidad") ?? "")
          ? "kg"
          : "un",
        contenido: contenidoCoto(
          lista,
          numeroCoto(uno("sku.referencePrice")),
          uno("product.cFormato") ?? ""
        ),
        oferta,
        rebajado: noAcumula || precio < lista,
        sinOferta:
          (oferta || precio < lista) && !deComunidad && !noAcumula ? lista : null,
      },
    ];
  });
}

/* ---------- Consultas ---------- */

export async function buscarTexto(s: SuperId, texto: string): Promise<Precio[]> {
  const q = encodeURIComponent(texto);
  if (s === "coto") {
    return leerCoto(
      await pedirJson(
        `${COTO}/categoria?_dyncharset=utf-8&Dy=1&Nrpp=24&Ntt=${q}&format=json`,
        1800,
        ESPERA_BUSQUEDA
      )
    );
  }
  return preciosVtex(
    s,
    await pedirJson(
      `https://${VTEX[s]}/api/catalog_system/pub/products/search?ft=${q}&_from=0&_to=23`,
      1800,
      ESPERA_BUSQUEDA
    )
  );
}

const LOTE = 20;

/** Precio de varios códigos. Los que no aparecen en el resultado no se venden. */
export async function buscarCodigos(
  s: SuperId,
  codigos: string[]
): Promise<Map<string, Precio>> {
  const lotes: string[][] = [];
  for (let i = 0; i < codigos.length; i += LOTE) {
    lotes.push(codigos.slice(i, i + LOTE));
  }
  const respuestas = await Promise.all(
    lotes.map(async (lote) => {
      if (s === "coto") {
        const filtro = encodeURIComponent(
          `OR(${lote.map((c) => `product.eanPrincipal:${c}`).join(",")})`
        );
        return leerCoto(
          await pedirJson(
            `${COTO}/categoria?_dyncharset=utf-8&Dy=1&Nrpp=${LOTE * 2}&Nr=${filtro}&format=json`
          )
        );
      }
      const filtros = lote.map((c) => `fq=alternateIds_Ean:${c}`).join("&");
      return preciosVtex(
        s,
        await pedirJson(
          `https://${VTEX[s]}/api/catalog_system/pub/products/search?${filtros}&_from=0&_to=49`
        )
      );
    })
  );
  const pedidos = new Set(codigos);
  const mapa = new Map<string, Precio>();
  for (const p of respuestas.flat()) {
    const previo = mapa.get(p.codigo);
    if (pedidos.has(p.codigo) && (!previo || p.precio < previo.precio)) {
      mapa.set(p.codigo, p);
    }
  }
  return mapa;
}
