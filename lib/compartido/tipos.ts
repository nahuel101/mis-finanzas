import type { Moneda } from "@/lib/types";

export interface Persona {
  id: string;
  nombre: string;
  email: string;
  /** Color fijo de la persona en gráficos: sigue a la persona, no a quién mira. */
  color: string;
}

export interface Hogar {
  yo: Persona;
  otro: Persona | null;
  miembros: Persona[];
}

export interface CategoriaCompartida {
  id: string;
  nombre: string;
  icono: string;
  orden: number;
  es_gasto: boolean;
}

export interface Movimiento {
  id: string;
  tipo: "gasto" | "pago";
  fecha: string;
  descripcion: string;
  categoria_id: string | null;
  monto: number;
  moneda: Moneda;
  pagado_por: string | null;
  parte_otro: number;
  cotizacion: number | null;
}

export interface Recurrente {
  id: string;
  descripcion: string;
  categoria_id: string;
  monto: number;
  moneda: Moneda;
  dia: number;
  desde: string;
  activo: boolean;
}

export interface Pendiente {
  recurrente: Recurrente;
  /** Primer día del mes pendiente (YYYY-MM-01). */
  periodo: string;
}
