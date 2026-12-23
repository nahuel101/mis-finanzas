"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useState } from "react";
import Modal from "@/components/Modal";
import FormGasto from "@/components/compartido/FormGasto";
import Icono from "@/components/compartido/Icono";
import type { CategoriaCompartida, Hogar } from "@/lib/compartido/tipos";

const IZQUIERDA = [
  { href: "/", label: "Inicio", icono: "inicio" },
  { href: "/gastos", label: "Gastos", icono: "lista" },
];
const DERECHA = [
  // En el celular no entra una pestaña más: se llega desde "Más".
  { href: "/super", label: "Súper", icono: "carrito", soloAncho: true },
  { href: "/analisis", label: "Análisis", icono: "grafico" },
  { href: "/mas", label: "Más", icono: "puntos" },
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

  const enSuper = pathname.startsWith("/super");
  const tab = ({
    href,
    label,
    icono,
    soloAncho,
  }: {
    href: string;
    label: string;
    icono: string;
    soloAncho?: boolean;
  }) => {
    const activo =
      href === "/super" ? enSuper : href === "/mas" ? EN_MAS.includes(pathname) : pathname === href;
    return (
      <li key={href} className={`flex-1 ${soloAncho ? "hidden md:block" : ""}`}>
        <Link
          href={href}
          aria-current={activo ? "page" : undefined}
          className={`flex flex-col items-center gap-1 py-2.5 text-[11px] ${activo ? "text-gold" : "text-mist"}`}
        >
          <Icono nombre={icono} className="h-5 w-5" />
          {label}
        </Link>
      </li>
    );
  };

  return (
    <>
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]"
        aria-label="Navegación principal"
      >
        <ul className="mx-auto flex max-w-md items-center">
          {IZQUIERDA.map(tab)}
          <li className="flex flex-1 justify-center">
            <button
              type="button"
              onClick={() => setCargando(true)}
              aria-label="Agregar gasto"
              className="btn-primario flex h-12 w-12 items-center justify-center rounded-full"
            >
              <Icono nombre="mas" className="h-5 w-5" />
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
