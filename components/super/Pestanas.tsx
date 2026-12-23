"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const PESTANAS = [
  { href: "/super", texto: "Carrito" },
  { href: "/super/tickets", texto: "Tickets" },
  { href: "/super/consumo", texto: "Mi consumo" },
  { href: "/super/promos", texto: "Promos" },
];

export default function Pestanas() {
  const pathname = usePathname();
  return (
    <nav aria-label="Supermercado" className="flex gap-1 overflow-x-auto border-b border-border">
      {PESTANAS.map((p) => (
        <Link
          key={p.href}
          href={p.href}
          aria-current={pathname === p.href ? "page" : undefined}
          className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm ${
            pathname === p.href
              ? "border-gold text-gold"
              : "border-transparent text-mist hover:text-paper"
          }`}
        >
          {p.texto}
        </Link>
      ))}
    </nav>
  );
}
