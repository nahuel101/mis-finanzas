import "server-only";
import { leerOferta } from "./calculo";
import type { Precio, SuperId } from "./tipos";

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

const COTO = "https://www.cotodigital.com.ar/sitios/cdigi";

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
  items: {
    ean?: string;
    measurementUnit?: string;
    images?: { imageUrl: string }[];
    sellers: {
      commertialOffer: {
        Price: number;
        ListPrice: number;
        AvailableQuantity: number;
        PromotionTeasers?: TeaserVtex[];
      };
    }[];
  }[];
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

function leerCoto(datos: unknown): Precio[] {
  return registrosCoto(datos).flatMap((r): Precio[] => {
    const a: AtributosCoto = { ...r.attributes, ...r.records?.[0]?.attributes };
    const uno = (k: string) => a[k]?.[0];
    const codigo = uno("product.eanPrincipal");
    const lista = numeroCoto(uno("sku.activePrice"));
    if (!codigo || !lista) return [];

    let precio = lista;
    let oferta: Precio["oferta"] = null;
    try {
      const descuentos = JSON.parse(uno("product.dtoDescuentos") ?? "[]") as {
        textoDescuento?: string;
        textoLlevando?: string;
        precioDesc?: string;
      }[];
      for (const d of descuentos) {
        const texto = d.textoDescuento ?? "";
        if (/comunidad|tci|tarjeta/i.test(texto)) continue;
        const porCantidad = leerOferta(texto);
        if (porCantidad) {
          const mejora = porCantidad.bonifica / porCantidad.cada;
          if (!oferta || mejora > oferta.bonifica / oferta.cada) oferta = porCantidad;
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
        oferta,
        rebajado: precio < lista,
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
  return leerVtex(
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
      return leerVtex(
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
