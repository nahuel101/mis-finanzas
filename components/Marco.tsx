"use client";

import { usePathname } from "next/navigation";

/** El comparador aprovecha el ancho en la PC; el resto mantiene su columna. */
export default function Marco({ children }: { children: React.ReactNode }) {
  const ancho = usePathname().startsWith("/super");
  return (
    <div
      data-seccion={ancho ? "super" : undefined}
      className={`mx-auto flex min-h-dvh flex-col ${ancho ? "max-w-md md:max-w-3xl lg:max-w-[88rem]" : "max-w-md"}`}
    >
      {children}
    </div>
  );
}
