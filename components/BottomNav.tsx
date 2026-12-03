"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useState } from "react";
import Modal from "@/components/Modal";
import FormGasto from "@/components/compartido/FormGasto";
import type { CategoriaCompartida, Hogar } from "@/lib/compartido/tipos";

const IZQUIERDA = [
  { href: "/", label: "Inicio", d: "M4 11.5 12 5l8 6.5V20h-5v-5H9v5H4z" },
  { href: "/gastos", label: "Gastos", d: "M8 7h11M8 12h11M8 17h11M4.5 7h.01M4.5 12h.01M4.5 17h.01" },
];
const DERECHA = [
  { href: "/analisis", label: "Análisis", d: "M5 20v-7M12 20V5M19 20v-10" },
  { href: "/mas", label: "Más", d: "M5.5 12h.01M12 12h.01M18.5 12h.01" },
];
const EN_MAS = ["/mas", "/cuenta", "/categorias", "/ingresos", "/inversiones", "/notas"];

export default function BottomNav({
  hogar,
  categorias,
  hoy,
  sugerencias,
}: {
  hogar: Hogar;
  categorias: CategoriaCompartida[];
  hoy: string;
  sugerencias: Record<string, string>;
}) {
  const pathname = usePathname();
  const [cargando, setCargando] = useState(false);
  const cerrar = useCallback(() => setCargando(false), []);

  const tab = ({ href, label, d }: (typeof IZQUIERDA)[number]) => {
    const activo = href === "/mas" ? EN_MAS.includes(pathname) : pathname === href;
    return (
      <li key={href} className="flex-1">
        <Link
          href={href}
          aria-current={activo ? "page" : undefined}
          className={`flex flex-col items-center gap-1 py-2.5 text-[11px] ${activo ? "text-gold" : "text-mist"}`}
        >
          <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
            <path d={d} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {label}
        </Link>
      </li>
    );
  };

  return (
    <>
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 backdrop-blur pb-[env(safe-area-inset-bottom)]"
        aria-label="Navegación principal"
      >
        <ul className="mx-auto flex max-w-md items-center">
          {IZQUIERDA.map(tab)}
          <li className="flex flex-1 justify-center">
            <button
              type="button"
              onClick={() => setCargando(true)}
              aria-label="Agregar gasto"
              className="bg-gradient-accent -mt-6 flex h-14 w-14 items-center justify-center rounded-full text-ink ring-4 ring-ink"
            >
              <svg viewBox="0 0 24 24" fill="none" className="h-7 w-7" aria-hidden="true">
                <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
            </button>
          </li>
          {DERECHA.map(tab)}
        </ul>
      </nav>

      <Modal open={cargando} onClose={cerrar} title="Nuevo gasto">
        <FormGasto
          hogar={hogar}
          categorias={categorias}
          hoy={hoy}
          sugerencias={sugerencias}
          onListo={cerrar}
        />
      </Modal>
    </>
  );
}
