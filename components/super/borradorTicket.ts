import type { SuperId, TicketLeido } from "@/lib/super/tipos";

/** Un ticket a medio cargar, con los textos tal como se escribieron. */
export interface Borrador {
  /** Está corrigiendo un ticket ya guardado. */
  id: string | null;
  super: SuperId | "otro";
  fecha: string;
  total: string;
  medio: string;
  filas: Fila[];
}

export interface Fila {
  clave: number;
  descripcion: string;
  ean: string | null;
  cantidad: string;
  importe: string;
  /** Con qué producto estaba identificado, mientras no cambie la descripción. */
  producto?: { id: string; descripcion: string };
}

const CLAVE = "super-ticket-sin-guardar";
const aTexto = (n: number) => (n ? String(n).replace(".", ",") : "");

export function crearBorrador(t: TicketLeido, id: string | null = null): Borrador {
  return {
    id,
    super: t.super,
    fecha: t.fecha,
    total: aTexto(t.total),
    medio: t.medio_pago ?? "",
    filas: t.items.map((i, clave) => ({
      clave,
      descripcion: i.descripcion,
      ean: i.ean,
      cantidad: aTexto(i.cantidad),
      importe: aTexto(i.importe),
      producto: i.producto_id ? { id: i.producto_id, descripcion: i.descripcion } : undefined,
    })),
  };
}

/* Queda en este navegador hasta guardarlo o descartarlo. Si el navegador no deja
   guardar (modo privado, sin espacio), se sigue sin copia. */

export function recordar(b: Borrador | null) {
  try {
    if (b) localStorage.setItem(CLAVE, JSON.stringify(b));
    else localStorage.removeItem(CLAVE);
  } catch {}
}

export function leerRecordado(): string | null {
  try {
    return localStorage.getItem(CLAVE);
  } catch {
    return null;
  }
}

export function abrirRecordado(texto: string | null): Borrador | null {
  try {
    const b = JSON.parse(texto ?? "null") as Borrador | null;
    return b && Array.isArray(b.filas) ? b : null;
  } catch {
    return null;
  }
}

export function alCambiarEnOtraPestana(aviso: () => void) {
  window.addEventListener("storage", aviso);
  return () => window.removeEventListener("storage", aviso);
}
