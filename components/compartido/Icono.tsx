/** Íconos de línea de la app (trazo uniforme, heredan el color del texto). */
const TRAZOS = {
  llave: "M14.5 9.5a4.5 4.5 0 1 0-4.2 4.5L9 15.3H7v2H5v2H3v-3l6.2-6.2M15.5 8.5h.01",
  edificio: "M5 21V4h10v17M15 9h4v12M3 21h18M8 8h1M11 8h1M8 12h1M11 12h1M9 21v-4h2v4",
  carrito: "M3 4h2l2.2 11h10.3l2-8H6M9 20h.01M17 20h.01",
  rayo: "M13 3 5 14h6l-1 7 9-12h-6z",
  sillon: "M6 11V7a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v4M4 11a2 2 0 0 1 2 2v1h12v-1a2 2 0 1 1 4 0v5H2v-5a2 2 0 0 1 2-2M5 18v2M19 18v2",
  planta: "M12 20v-8M12 12c0-4-3-6-7-6 0 4 3 6 7 6M12 14c0-4 3-7 7-7 0 4-3 7-7 7M7 20h10",
  spray: "M9 10h6l1 3v8H8v-8zM10 10V6h4v4M10 6H7l1-3h6v3M18 4h.01M20 7h.01M18 9h.01",
  copa: "M6 4h12l-1 5a5 5 0 0 1-10 0zM12 14v6M8 20h8M7 8h10",
  avion: "M10 14 3 11l1.5-1.5L11 10l4-5c1-1.2 3.5-2 4.5-1s.2 3.500-1 4.5l-5 4 .5 6.500L12.500 21l-3-7M6 15l-3 1 3 2 2 3 1-3",
  regalo: "M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7c-4 0-5-4-2.500-4S12 7 12 7s0-4 2.500-4S16 7 12 7",
  caja: "M12 3 4 7v10l8 4 8-4V7zM4 7l8 4 8-4M12 11v10M8 5l8 4",
  acuerdo: "M8 7h13l-3-3M16 17H3l3 3M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4",
  pin: "M9 4h6l-1 6 3 3v2H7v-2l3-3zM12 15v6",
  billete: "M3 6h18v12H3zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5M6 9v.01M18 15v.01",
  inicio: "M4 11 12 4l8 7M6 10v10h4v-5h4v5h4V10",
  lista: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
  mas: "M12 5v14M5 12h14",
  grafico: "M3 21h18M6 17v-5M11 17V5M16 17V9",
  puntos: "M5 12h.01M12 12h.01M19 12h.01",
  etiqueta: "M3 12V4h8l10 10-8 8zM7.500 8.500h.01",
  personas: "M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7M3 21c0-4 2.500-6 6-6s6 2 6 6M16 4.500a3.500 3.500 0 0 1 0 6.500M18 15.500c2 .8 3 2.800 3 5.500",
  tendencia: "M3 17l6-6 4 4 8-8M15 7h6v6",
  nota: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6",
  actualizar: "M20 11a8 8 0 0 0-14.500-4.500L4 8M4 3v5h5M4 13a8 8 0 0 0 14.500 4.500L20 16M20 21v-5h-5",
  anterior: "M14 6l-6 6 6 6",
  siguiente: "M10 6l6 6-6 6",
} as const;

export type NombreIcono = keyof typeof TRAZOS;

/** Categorías creadas al principio guardaron un emoji: se traducen acá. */
const DESDE_EMOJI: Record<string, NombreIcono> = {
  "🔑": "llave",
  "🏢": "edificio",
  "🛒": "carrito",
  "💡": "rayo",
  "🛋️": "sillon",
  "🌿": "planta",
  "🧽": "spray",
  "🥂": "copa",
  "✈️": "avion",
  "🎁": "regalo",
  "📦": "caja",
  "🤝": "acuerdo",
  "📌": "pin",
};

export const ICONOS_CATEGORIA: { valor: NombreIcono; texto: string }[] = [
  { valor: "llave", texto: "Llave" },
  { valor: "edificio", texto: "Edificio" },
  { valor: "carrito", texto: "Carrito" },
  { valor: "rayo", texto: "Rayo" },
  { valor: "sillon", texto: "Sillón" },
  { valor: "planta", texto: "Planta" },
  { valor: "spray", texto: "Limpieza" },
  { valor: "copa", texto: "Copa" },
  { valor: "avion", texto: "Avión" },
  { valor: "regalo", texto: "Regalo" },
  { valor: "caja", texto: "Caja" },
  { valor: "acuerdo", texto: "Préstamo" },
  { valor: "billete", texto: "Billete" },
  { valor: "pin", texto: "Pin" },
];

export function claveIcono(valor: string | undefined): NombreIcono {
  if (!valor) return "pin";
  if (valor in TRAZOS) return valor as NombreIcono;
  return DESDE_EMOJI[valor] ?? "pin";
}

export default function Icono({
  nombre,
  className = "h-4 w-4",
}: {
  nombre: string | undefined;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path d={TRAZOS[claveIcono(nombre)]} />
    </svg>
  );
}
