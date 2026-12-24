export const SUPERS = [
  { id: "coto", nombre: "Coto" },
  { id: "carrefour", nombre: "Carrefour" },
  { id: "jumbo", nombre: "Jumbo" },
  { id: "disco", nombre: "Disco" },
  { id: "vea", nombre: "Vea" },
  { id: "dia", nombre: "Día" },
  { id: "changomas", nombre: "ChangoMás" },
] as const;

export type SuperId = (typeof SUPERS)[number]["id"];

export const esSuper = (v: string): v is SuperId =>
  SUPERS.some((s) => s.id === v);

export const nombreSuper = (id: string) =>
  SUPERS.find((s) => s.id === id)?.nombre ?? (id === "otro" ? "Otro" : id);

export const MEDIOS = [
  { id: "santander", nombre: "Banco Santander" },
  { id: "modo", nombre: "MODO" },
  { id: "comunidad_coto", nombre: "Comunidad Coto" },
] as const;

export type MedioId = (typeof MEDIOS)[number]["id"];

export const nombreMedio = (id: string) =>
  MEDIOS.find((m) => m.id === id)?.nombre ?? id;

export const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
export const DIAS_LARGOS = [
  "domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado",
];

/** Oferta por cantidad: cada `cada` unidades se descuentan `bonifica`. */
export interface Oferta {
  texto: string;
  cada: number;
  bonifica: number;
}

/** Cuánto trae un envase, en la medida con la que se comparan precios. */
export interface Contenido {
  cantidad: number;
  medida: "kg" | "l" | "m" | "un";
}

export interface Precio {
  codigo: string;
  nombre: string;
  marca: string | null;
  imagen: string | null;
  url: string | null;
  /** Precio por unidad, o por kilo si `unidad` es "kg". */
  precio: number;
  unidad: "un" | "kg";
  oferta: Oferta | null;
  /** Producto pedido por kilo que acá viene en envases cerrados de estos kilos. */
  envase?: number;
  /** Kilos de la pieza más chica que vende online. */
  pieza?: number | null;
  /** Contenido que informa el súper. Los precios guardados antes no lo traen. */
  contenido?: Contenido | null;
  /** Tiene algún descuento del súper (importa si la promo lo excluye). */
  rebajado: boolean;
  /** Precio sin su oferta, si es de las que reemplaza una promo con `reemplazaOfertas`. */
  sinOferta?: number | null;
}

export interface Promo {
  clave: string;
  super: SuperId;
  nombre: string;
  /** Hacen falta todos para aprovecharla. */
  medios: MedioId[];
  porcentaje: number;
  /** 0 = domingo. Vacío: todos los días. */
  dias: number[];
  desde: string | null;
  hasta: string | null;
  tope: number | null;
  topeMensual: boolean;
  minimo: number;
  canal: "sucursal" | "online" | "ambos";
  /** No alcanza a los productos que ya tienen oferta del súper. */
  excluyeOfertas: boolean;
  /** Ese día se aplica sola y ocupa el lugar de la oferta común, aunque descuente menos. */
  reemplazaOfertas?: boolean;
  /** Requisito extra que la app no puede verificar (ej. plan sueldo). */
  condicion: string | null;
  origen: "santander" | "coto" | "manual";
}

export interface Producto {
  id: string;
  ean: string;
  nombre: string;
  marca: string | null;
  imagen: string | null;
}

export interface ItemCarrito extends Producto {
  cantidad: number;
  /** Se vende por peso: la cantidad son kilos. */
  porKilo: boolean;
}

/** precios[super][productoId]: null si no lo vende; ausente si no se pudo consultar. */
export type Precios = Partial<Record<SuperId, Record<string, Precio | null>>>;

export interface Encontrado {
  codigo: string;
  nombre: string;
  marca: string | null;
  imagen: string | null;
  unidad: "un" | "kg";
  contenido: Contenido | null;
  /** De la más barata a la más cara. `oferta`: la promo por cantidad del súper. */
  ofertas: {
    super: SuperId;
    precio: number;
    oferta: string | null;
    /** En los tipos ("lomo"): qué producto de ese súper se está comparando. */
    codigo?: string;
    nombre?: string;
  }[];
}

export interface ItemTicket {
  descripcion: string;
  ean: string | null;
  cantidad: number;
  importe: number;
  /** Al corregir un ticket: el producto con el que ya estaba identificado. */
  producto_id?: string | null;
}

export interface TicketLeido {
  super: SuperId | "otro";
  fecha: string;
  total: number;
  medio_pago: string | null;
  items: ItemTicket[];
}

export interface Ticket {
  id: string;
  super: string;
  fecha: string;
  total: number;
  medio_pago: string | null;
  items: {
    id: string;
    descripcion: string;
    cantidad: number;
    importe: number;
    producto_id: string | null;
  }[];
}
