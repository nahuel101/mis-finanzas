"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const PESTANAS = [
  { href: "/super", texto: "Comprar" },
  { href: "/super/tickets", texto: "Tickets" },
  { href: "/super/consumo", texto: "Mi consumo" },
  { href: "/super/promos", texto: "Promos" },
];

export default function Pestanas() {
  const pathname = usePathname();
  return (
    <nav aria-label="Supermercado" className="sin-barra -mx-4 flex gap-6 overflow-x-auto px-4 md:mx-0 md:px-0">
      {PESTANAS.map((p) => (
        <Link
          key={p.href}
          href={p.href}
          aria-current={pathname === p.href ? "page" : undefined}
          className={`relative z-10 whitespace-nowrap border-b-[3px] py-3 text-[15px] -outline-offset-2 ${
            pathname === p.href
              ? "border-gold font-bold text-paper"
              : "border-transparent font-medium text-mist hover:text-paper"
          }`}
        >
          {p.texto}
        </Link>
      ))}
    </nav>
  );
}
