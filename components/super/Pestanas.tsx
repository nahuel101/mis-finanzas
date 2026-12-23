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
    <nav aria-label="Supermercado" className="sin-barra -mx-1 flex gap-1 overflow-x-auto px-1 py-1">
      {PESTANAS.map((p) => (
        <Link
          key={p.href}
          href={p.href}
          aria-current={pathname === p.href ? "page" : undefined}
          className={`whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-medium outline-offset-0 focus-visible:outline-cartel ${
            pathname === p.href
              ? "bg-cartel text-cartel-tinta"
              : "text-white hover:bg-toldo-hondo"
          }`}
        >
          {p.texto}
        </Link>
      ))}
    </nav>
  );
}
