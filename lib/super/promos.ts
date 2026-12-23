import "server-only";
import { pedirJson } from "./fuentes";
import { nombreSuper } from "./tipos";
import type { Promo, SuperId } from "./tipos";

/** Identificador de cada súper en el buscador de beneficios de Santander. */
const EN_SANTANDER: Record<SuperId, number> = {
  coto: 131,
  carrefour: 86,
  jumbo: 245,
  disco: 155,
  vea: 524,
  dia: 624,
  changomas: 99,
};

const SEIS_HORAS = 6 * 3600;
const DIAS_EN = [
  "sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday",
] as const;

type BeneficioSantander = Record<(typeof DIAS_EN)[number], boolean> & {
  idPromotion: number;
  startDatePublication: string;
  endDatePublication: string;
  fullWeek: boolean;
  customerDiscount: number | null;
  topAmount: number | null;
  additionalText: string | null;
  legal: string | null;
  specialCondition: unknown;
  benefitType: { code: string } | null;
  paymentType: { code: string } | null;
  frecuency: { code: string } | null;
};

const sinHtml = (t: string | null) =>
  (t ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const monto = (t: string | undefined) => Number((t ?? "").replace(/\./g, "")) || 0;

function textoCondicion(v: unknown): string | null {
  if (!v) return null;
  if (typeof v === "string") return v.trim() || null;
  const { description } = v as { description?: string };
  return description?.trim() || "Condición especial";
}

async function deSantander(s: SuperId): Promise<Promo[]> {
  const datos = (await pedirJson(
    `https://www.santander.com.ar/bff-benefits/brands/${EN_SANTANDER[s]}`,
    SEIS_HORAS
  )) as { items?: BeneficioSantander[] };

  return (datos.items ?? [])
    .filter((b) => b.benefitType?.code === "A" && (b.customerDiscount ?? 0) > 0)
    .map((b) => {
      const texto = sinHtml(b.additionalText);
      const legal = sinHtml(b.legal);
      const minimo =
        texto.match(/m[ií]nim[oa](?: de compra)?:?\s*(?:de\s*)?\$\s?([\d.]+)/i) ??
        legal.match(/compras mayor(?:es)? o iguales a \$\s?([\d.]+)/i);
      const conModo = b.paymentType?.code === "M" || /\bmodo\b|\bqr\b/i.test(texto);
      return {
        clave: `santander-${b.idPromotion}`,
        super: s,
        nombre: conModo ? "Santander con MODO" : "Santander",
        medios: conModo ? ["santander", "modo"] : ["santander"],
        porcentaje: b.customerDiscount!,
        dias: b.fullWeek ? [] : DIAS_EN.flatMap((d, i) => (b[d] ? [i] : [])),
        desde: b.startDatePublication.slice(0, 10),
        hasta: b.endDatePublication.slice(0, 10),
        tope: b.topAmount || null,
        topeMensual: b.frecuency?.code !== "N",
        minimo: monto(minimo?.[1]),
        canal: /no aplica (?:a compras )?online|exclusivo presencial/i.test(
          `${texto} ${legal}`
        )
          ? "sucursal"
          : "ambos",
        excluyeOfertas: s === "coto",
        condicion: textoCondicion(b.specialCondition),
        origen: "santander",
      } satisfies Promo;
    });
}

interface PromoCoto {
  id: string;
  icono: string | null;
  descripcion: string | null;
  observacion: string | null;
  textoDescuento: string | null;
  dias: { id: number }[] | null;
}

async function deCoto(): Promise<Promo[]> {
  const datos = (await pedirJson(
    "https://www.coto.com.ar/rest/model/atg/actors/cProfileActor/getPromocionesMulticanal?enviroment=ag&pushSite=CotoDigital",
    SEIS_HORAS
  )) as {
    result: {
      promocionesDigitales: PromoCoto[];
      promocionesSucursalesFisicas: PromoCoto[];
    };
  };

  const leer = (lista: PromoCoto[], canal: Promo["canal"]) =>
    lista
      // MODO y Santander ya vienen, con más detalle, desde el banco.
      .filter((p) => /comunidad/i.test(p.icono ?? ""))
      .flatMap((p): Promo[] => {
        const porcentaje = Number(p.textoDescuento?.match(/(\d+)\s*%/)?.[1]);
        if (!porcentaje) return [];
        const tope = monto(
          p.observacion?.match(/tope[^$]*\$\s?([\d.]+)/i)?.[1]
        );
        return [
          {
            clave: `coto-${p.id}`,
            super: "coto",
            nombre: "Comunidad Coto",
            medios: ["comunidad_coto"],
            porcentaje,
            // Coto numera los días desde domingo = 1.
            dias: (p.dias ?? []).map((d) => d.id - 1),
            desde: null,
            hasta: null,
            tope: tope || null,
            topeMensual: !/por transacci/i.test(p.observacion ?? ""),
            minimo: 0,
            canal,
            excluyeOfertas: true,
            condicion: null,
            origen: "coto",
          },
        ];
      });

  const sucursal = leer(datos.result.promocionesSucursalesFisicas, "sucursal");
  const online = leer(datos.result.promocionesDigitales, "online");
  // La misma promo suele figurar dos veces, una por canal.
  const unidas = sucursal.map((p): Promo => {
    const i = online.findIndex(
      (o) => o.porcentaje === p.porcentaje && `${o.dias}` === `${p.dias}` && o.tope === p.tope
    );
    if (i < 0) return p;
    online.splice(i, 1);
    return { ...p, canal: "ambos" };
  });
  return [...unidas, ...online];
}

/** Promos oficiales vigentes, y de qué fuentes no se pudieron leer. */
export async function promosOficiales(): Promise<{
  promos: Promo[];
  fallas: string[];
}> {
  const supers = Object.keys(EN_SANTANDER) as SuperId[];
  const fuentes = [
    ...supers.map((s) => ({ nombre: `Santander en ${nombreSuper(s)}`, pedido: deSantander(s) })),
    { nombre: "Comunidad Coto", pedido: deCoto() },
  ];
  const res = await Promise.allSettled(fuentes.map((f) => f.pedido));
  const promos: Promo[] = [];
  const fallas: string[] = [];
  res.forEach((r, i) => {
    if (r.status === "fulfilled") promos.push(...r.value);
    else {
      console.error(`Promos de ${fuentes[i].nombre}:`, r.reason);
      fallas.push(fuentes[i].nombre);
    }
  });
  return { promos, fallas };
}
