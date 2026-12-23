import "server-only";
import { sql } from "@/lib/db";
import { pedirJson } from "./fuentes";
import ids from "./santander.json";
import { nombreSuper } from "./tipos";
import type { Promo, SuperId } from "./tipos";

/** Identificador de cada súper en el buscador de beneficios de Santander. */
const EN_SANTANDER: Record<SuperId, number> = ids;

const SEIS_HORAS = 6 * 3600;
const UNA_SEMANA_MS = 7 * 24 * 3600 * 1000;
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

type RespuestaSantander = { items?: BeneficioSantander[] };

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

function leerSantander(s: SuperId, datos: RespuestaSantander): Promo[] {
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

/**
 * Santander no les responde a los servidores de Vercel. Por eso cada lectura
 * buena queda en la base (super_precios, código "santander") y se usa cuando el
 * banco no contesta. `npm run promos` la renueva desde una computadora.
 */
async function deSantander(hoy: string, elegidos: SuperId[]): Promise<{
  promos: Promo[];
  fallas: string[];
  /** Fecha de la copia más vieja en uso. */
  leidas: string | null;
  desactualizadas: boolean;
}> {
  const supers = (Object.keys(EN_SANTANDER) as SuperId[]).filter((s) => elegidos.includes(s));
  const filas = (await sql`
    select super, codigo, dato, consultado_en from super_precios
    where codigo in ('santander', 'santander-fallo')
  `) as {
    super: SuperId;
    codigo: string;
    dato: RespuestaSantander | null;
    consultado_en: string;
  }[];
  const ahora = Date.now();
  const edad = (f: { consultado_en: string }) =>
    ahora - new Date(f.consultado_en).getTime();
  const copias = new Map(
    filas.filter((f) => f.codigo === "santander" && f.dato).map((f) => [f.super, f])
  );
  // Tras un intento fallido se espera, para no demorar cada pantalla.
  const falloHacePoco = filas.some(
    (f) => f.codigo === "santander-fallo" && edad(f) < SEIS_HORAS * 1000
  );
  const vencidas = supers.filter((s) => {
    const c = copias.get(s);
    return !c || edad(c) > SEIS_HORAS * 1000;
  });

  if (vencidas.length > 0 && !falloHacePoco) {
    const res = await Promise.allSettled(
      vencidas.map(async (s) => {
        const dato = (await pedirJson(
          `https://www.santander.com.ar/bff-benefits/brands/${EN_SANTANDER[s]}`,
          undefined,
          5_000
        )) as RespuestaSantander;
        if (!Array.isArray(dato.items)) throw new Error("Respuesta inesperada");
        return { super: s, codigo: "santander", dato };
      })
    );
    const nuevas = res.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    const consultado_en = new Date(ahora).toISOString();
    for (const n of nuevas) copias.set(n.super, { ...n, consultado_en });
    const fallo = res.find((r) => r.status === "rejected");
    if (fallo) console.error("Promos de Santander:", String(fallo.reason));
    await sql`
      insert into super_precios (super, codigo, dato, consultado_en)
      select x.super, x.codigo, x.dato, now()
      from jsonb_to_recordset(${JSON.stringify([
        ...nuevas,
        ...(fallo ? [{ super: "coto", codigo: "santander-fallo", dato: null }] : []),
      ])}::jsonb) as x(super text, codigo text, dato jsonb)
      on conflict (super, codigo) do update
        set dato = excluded.dato, consultado_en = excluded.consultado_en
    `;
  }

  const promos: Promo[] = [];
  const fallas: string[] = [];
  let masVieja = 0;
  let vencieron = false;
  for (const s of supers) {
    const copia = copias.get(s);
    if (!copia?.dato) {
      fallas.push(`Santander en ${nombreSuper(s)}`);
      continue;
    }
    const leidas = leerSantander(s, copia.dato);
    promos.push(...leidas);
    masVieja = Math.max(masVieja, edad(copia));
    vencieron ||=
      edad(copia) > SEIS_HORAS * 1000 &&
      leidas.length > 0 &&
      leidas.every((p) => p.hasta !== null && p.hasta < hoy);
  }
  return {
    promos,
    fallas,
    leidas: promos.length > 0 ? new Date(ahora - masVieja).toISOString() : null,
    desactualizadas: vencieron || masVieja > UNA_SEMANA_MS,
  };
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
            reemplazaOfertas: true,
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

/** Promos oficiales de esos súper y avisos sobre lo que no se pudo leer o quedó viejo. */
export async function promosOficiales(hoy: string, supers: SuperId[]): Promise<{
  promos: Promo[];
  avisos: string[];
  santanderLeidas: string | null;
}> {
  const [santander, coto] = await Promise.all([
    deSantander(hoy, supers),
    supers.includes("coto")
      ? deCoto().catch((e) => {
          console.error("Promos de Comunidad Coto:", e);
          return null;
        })
      : [],
  ]);
  const fallas = [...santander.fallas, ...(coto ? [] : ["Comunidad Coto"])];
  const avisos: string[] = [];
  if (fallas.length > 0) {
    avisos.push(`No se pudieron leer las promos de ${fallas.join(", ")}.`);
  }
  if (santander.desactualizadas) {
    avisos.push(
      "Las promos de Santander pueden haber cambiado. Para actualizarlas, corré npm run promos en la computadora."
    );
  }
  return {
    promos: [...santander.promos, ...(coto ?? [])],
    avisos,
    santanderLeidas: santander.leidas,
  };
}
