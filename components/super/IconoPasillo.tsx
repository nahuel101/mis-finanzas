import type { Pasillo } from "@/lib/super/pasillos";

const DIBUJOS: Record<Pasillo["id"], React.ReactNode> = {
  almacen: (
    <>
      <path d="M9 5h14v4H9z" />
      <path d="M8 11h16v14a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3z" />
      <path d="M11 15h10v8H11z" className="opacity-35" fill="#000" />
    </>
  ),
  desayuno: (
    <>
      <path d="M5 12h17v9a6 6 0 0 1-6 6h-5a6 6 0 0 1-6-6z" />
      <path d="M22 14h2a4 4 0 0 1 0 8h-2" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <path d="M10 4c-2 2 2 3 0 5M16 4c-2 2 2 3 0 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  bebidas: (
    <>
      <path d="M13 3h6v3h-6zM13 7h6v4c0 2 3 3 3 6v10a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2V17c0-3 3-4 3-6z" />
      <path d="M10 18h12v6H10z" className="opacity-35" fill="#000" />
    </>
  ),
  lacteos: (
    <>
      <path d="M11 3h10v3H11zM11 7h10l3 6H8zM8 14h16v13a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2z" />
      <path d="M8 18c4-3 6 3 9 1s4-2 7-1v6H8z" className="opacity-35" fill="#000" />
    </>
  ),
  carniceria: (
    <>
      <path d="M12 5c7-2 15 2 16 9 1 6-4 9-9 9-4 0-5 4-9 4-5 0-7-5-6-10C5 11 7 6 12 5z" />
      <circle cx="17" cy="13" r="3.5" className="opacity-35" fill="#000" />
    </>
  ),
  pescaderia: (
    <>
      <path d="M3 9c3 1 5 3 6 5 3-4 7-6 11-6 5 0 8 4 10 8-2 4-5 8-10 8-4 0-8-2-11-6-1 2-3 4-6 5 1-5 1-9 0-14z" />
      <circle cx="23" cy="14" r="1.8" className="opacity-50" fill="#000" />
    </>
  ),
  verduleria: (
    <>
      <path d="M16 9c-6-3-12 1-12 9 0 6 4 11 8 11 2 0 3-1 4-1s2 1 4 1c4 0 8-5 8-11 0-8-6-12-12-9z" />
      <path d="M16 9c0-3 2-6 6-6 0 3-2 6-6 6z" />
      <path d="M8 18c0-3 1-5 4-6" className="opacity-35" fill="none" stroke="#000" strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
  fiambres: (
    <>
      <path d="M4 24 27 6c2 5 2 13 0 18z" />
      <path d="M13 20a2 2 0 1 0 .1 0zM21 13a2.300 2.300 0 1 0 .1 0zM21 21a1.500 1.500 0 1 0 .1 0z" className="opacity-35" fill="#000" />
    </>
  ),
  panaderia: (
    <>
      <path d="M4 14c0-4 3-6 7-6h10c4 0 7 2 7 6 0 2-1 3-2 3v7a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-7c-1 0-2-1-2-3z" />
      <path d="M12 12l-2 5M18 12l-2 5M24 12l-2 5" className="opacity-35" fill="none" stroke="#000" strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
  congelados: (
    <path
      d="M16 3v26M4.7 9.5l22.6 13M27.300 9.500l-22.600 13M12 5l4 4 4-4M12 27l4-4 4 4M4.500 15l5.500-2-1-5.500M27.500 17l-5.500 2 1 5.500M27.500 15l-5.500-2 1-5.500M4.500 17l5.500 2-1 5.500"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
  limpieza: (
    <>
      <path d="M10 4h10l3 4h-4v3h-7V8h-2zM12 12h7c0 3 4 4 4 8v7a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2v-7c0-4 4-5 4-8z" />
      <path d="M8 20h15v5H8z" className="opacity-35" fill="#000" />
    </>
  ),
  perfumeria: (
    <>
      <path d="M15 8V5h-5V3h8v5zM12 9h8v3h-8zM11 13h10a3 3 0 0 1 3 3v11a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V16a3 3 0 0 1 3-3z" />
      <path d="M12 18h8v7h-8z" className="opacity-35" fill="#000" />
    </>
  ),
};

export default function IconoPasillo({ id, className }: { id: Pasillo["id"]; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden className={className}>
      {DIBUJOS[id]}
    </svg>
  );
}
