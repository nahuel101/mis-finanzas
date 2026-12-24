/** Pasillos para recorrer sin escribir. Cada estante es una búsqueda. */
export const PASILLOS = [
  {
    id: "almacen",
    nombre: "Almacén",
    color: "#c9641b",
    estantes: ["Fideos", "Arroz", "Aceite de girasol", "Puré de tomate", "Harina", "Atún", "Mayonesa"],
  },
  {
    id: "desayuno",
    nombre: "Desayuno",
    color: "#8a4b2a",
    estantes: ["Yerba mate", "Café", "Azúcar", "Galletitas", "Mermelada", "Cereales", "Té en saquitos"],
  },
  {
    id: "bebidas",
    nombre: "Bebidas",
    color: "#c2203c",
    estantes: ["Gaseosa", "Agua mineral", "Cerveza", "Vino malbec", "Jugo", "Soda"],
  },
  {
    id: "lacteos",
    nombre: "Lácteos",
    color: "#1f6fb8",
    estantes: ["Leche entera", "Yogur", "Queso crema", "Manteca", "Dulce de leche", "Queso rallado"],
  },
  {
    id: "carniceria",
    nombre: "Carnicería",
    color: "#9f1f2b",
    estantes: ["Asado", "Vacío", "Lomo", "Nalga", "Bola de lomo", "Cuadril", "Peceto", "Bife", "Picada", "Bondiola", "Suprema", "Pollo"],
  },
  {
    id: "pescaderia",
    nombre: "Pescadería",
    color: "#0f6c8f",
    estantes: ["Filet de merluza", "Salmón", "Langostinos", "Merluza", "Trucha"],
  },
  {
    id: "verduleria",
    nombre: "Verdulería",
    color: "#3d7d1f",
    estantes: ["Tomate", "Papa", "Cebolla", "Zanahoria", "Lechuga", "Zapallo", "Pimiento", "Banana", "Manzana", "Naranja", "Limón", "Palta"],
  },
  {
    id: "fiambres",
    nombre: "Fiambres",
    color: "#a8482f",
    estantes: ["Jamón cocido", "Jamón crudo", "Salame", "Queso cremoso", "Queso tybo", "Mozzarella", "Mortadela"],
  },
  {
    id: "panaderia",
    nombre: "Panadería",
    color: "#a87708",
    estantes: ["Pan lactal", "Tostadas", "Pan de hamburguesa", "Budín", "Tapas de empanadas"],
  },
  {
    id: "congelados",
    nombre: "Congelados",
    color: "#14808c",
    estantes: ["Hamburguesas", "Papas congeladas", "Helado", "Pizza congelada", "Verduras congeladas"],
  },
  {
    id: "limpieza",
    nombre: "Limpieza",
    color: "#5a3fa6",
    estantes: ["Detergente", "Jabón líquido ropa", "Lavandina", "Papel higiénico", "Rollo de cocina", "Suavizante"],
  },
  {
    id: "perfumeria",
    nombre: "Perfumería",
    color: "#b0347a",
    estantes: ["Shampoo", "Acondicionador", "Desodorante", "Pasta dental", "Jabón de tocador"],
  },
] as const;

export type Pasillo = (typeof PASILLOS)[number];
