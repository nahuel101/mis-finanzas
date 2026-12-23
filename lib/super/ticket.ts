import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { esEan, normalizarFecha } from "./codigos";
import { SUPERS, esSuper } from "./tipos";
import type { TicketLeido } from "./tipos";

const Esquema = z.object({
  legible: z.boolean().describe("false si no es un ticket de compra o no se puede leer"),
  supermercado: z.enum(["otro", ...SUPERS.map((s) => s.id)]),
  fecha: z.string().describe("Fecha de compra, AAAA-MM-DD. Vacío si no se lee."),
  total: z.number().describe("Total pagado en pesos"),
  medio_pago: z.string().describe("Medio de pago impreso. Vacío si no figura."),
  items: z.array(
    z.object({
      descripcion: z.string(),
      codigo: z.string().describe("Código de barras impreso, solo dígitos. Vacío si no figura."),
      cantidad: z.number().describe("Unidades, o kilos si se vende por peso"),
      importe: z.number().describe("Total del renglón, con sus descuentos ya restados"),
    })
  ),
});

const INSTRUCCIONES = `Extraé los datos de este ticket de supermercado argentino.

- Los importes argentinos usan punto para miles y coma para decimales: "1.234,50" es 1234.5.
- Un renglón por producto, en el orden del ticket. Copiá la descripción como está impresa, sin el código.
- La cantidad y el precio unitario suelen estar en el renglón anterior o siguiente ("2 x 1.500,00", "0,535 kg x 8.990,00").
- Si debajo de un producto hay un descuento u oferta que le corresponde, restalo del importe de ese producto. No lo cargues como producto.
- No incluyas como producto subtotales, IVA, medios de pago, vuelto, puntos ni descuentos generales del ticket.
- Transcribí solo lo que se ve. No completes códigos ni precios que no se lean.
- Si hay varias imágenes, son partes del mismo ticket: no repitas los renglones que aparecen en dos.
- Cencosud es la empresa de Jumbo, Disco y Vea: elegí según la marca del ticket. INC S.A. es Carrefour. Dorinka es ChangoMás.`;

export const TIPOS_IMAGEN = ["image/jpeg", "image/png", "image/webp"] as const;

export type ArchivoTicket =
  | { tipo: (typeof TIPOS_IMAGEN)[number]; datos: string }
  | { tipo: "application/pdf"; datos: string };

export class ErrorTicket extends Error {}

export async function leerTicket(archivos: ArchivoTicket[]): Promise<TicketLeido> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new ErrorTicket(
      "Falta la clave de la API de Claude (ANTHROPIC_API_KEY). Mientras tanto podés cargar el ticket a mano."
    );
  }
  const client = new Anthropic({ timeout: 55_000, maxRetries: 0 });

  let respuesta;
  try {
    respuesta = await client.messages.parse({
      model: "claude-haiku-5-5",
      max_tokens: 16000,
      output_config: { effort: "medium", format: zodOutputFormat(Esquema) },
      messages: [
        {
          role: "user",
          content: [
            ...archivos.map((a): Anthropic.ContentBlockParam =>
              a.tipo === "application/pdf"
                ? {
                    type: "document",
                    source: { type: "base64", media_type: a.tipo, data: a.datos },
                  }
                : {
                    type: "image",
                    source: { type: "base64", media_type: a.tipo, data: a.datos },
                  }
            ),
            { type: "text", text: INSTRUCCIONES },
          ],
        },
      ],
    });
  } catch (e) {
    console.error("Lectura de ticket:", e);
    if (e instanceof Anthropic.AuthenticationError) {
      throw new ErrorTicket("La clave de la API de Claude no es válida.");
    }
    if (e instanceof Anthropic.RateLimitError) {
      throw new ErrorTicket("Demasiados pedidos seguidos. Probá en un minuto.");
    }
    if (e instanceof Anthropic.APIConnectionError) {
      throw new ErrorTicket("La lectura tardó demasiado. Probá de nuevo o con menos fotos.");
    }
    if (e instanceof Anthropic.APIError && /credit balance/i.test(e.message)) {
      throw new ErrorTicket("La cuenta de la API de Claude no tiene crédito.");
    }
    throw new ErrorTicket("No se pudo leer el ticket. Probá de nuevo.");
  }

  const t = respuesta.parsed_output;
  if (respuesta.stop_reason !== "end_turn" || !t) {
    throw new ErrorTicket("No se pudo leer el ticket completo. Probá con fotos más cortas.");
  }
  const items = t.items.filter((i) => i.descripcion.trim() && i.cantidad > 0);
  if (!t.legible || items.length === 0) {
    throw new ErrorTicket("No se ve un ticket en la foto. Probá con más luz y de frente.");
  }
  return {
    super: esSuper(t.supermercado) ? t.supermercado : "otro",
    fecha: normalizarFecha(t.fecha),
    total: t.total,
    medio_pago: t.medio_pago.trim() || null,
    items: items.map((i) => ({
      descripcion: i.descripcion.trim(),
      ean: esEan(i.codigo) ? i.codigo : null,
      cantidad: i.cantidad,
      importe: i.importe,
    })),
  };
}
