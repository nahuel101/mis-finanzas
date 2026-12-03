"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const UMBRAL = 80;

/**
 * Instalada en la pantalla de inicio, la app no tiene barra del navegador.
 * Esto repone la recarga: deslizar hacia abajo desde arriba de todo, y
 * refresco de datos al volver a la app (la otra persona pudo cargar algo).
 */
export default function Actualizar() {
  const router = useRouter();
  const [tirado, setTirado] = useState(0);

  useEffect(() => {
    let ultimo = Date.now();
    const alVolver = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - ultimo < 5000) return;
      ultimo = Date.now();
      router.refresh();
    };

    let inicio: { x: number; y: number } | null = null;
    let distancia = 0;
    const empezar = (e: TouchEvent) => {
      const enVentana = (e.target as Element).closest?.('[role="dialog"]');
      inicio =
        window.scrollY <= 0 && e.touches.length === 1 && !enVentana
          ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
          : null;
      distancia = 0;
    };
    const mover = (e: TouchEvent) => {
      if (!inicio) return;
      const dy = e.touches[0].clientY - inicio.y;
      const dx = Math.abs(e.touches[0].clientX - inicio.x);
      distancia = dy > dx && window.scrollY <= 0 ? dy / 2 : 0;
      setTirado(Math.min(distancia, UMBRAL + 20));
    };
    const soltar = () => {
      // Recarga completa: trae datos nuevos y también versiones nuevas.
      if (distancia >= UMBRAL) window.location.reload();
      else setTirado(0);
      inicio = null;
      distancia = 0;
    };
    const cancelar = () => {
      inicio = null;
      distancia = 0;
      setTirado(0);
    };

    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("touchstart", empezar, { passive: true });
    window.addEventListener("touchmove", mover, { passive: true });
    window.addEventListener("touchend", soltar);
    window.addEventListener("touchcancel", cancelar);
    return () => {
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("touchstart", empezar);
      window.removeEventListener("touchmove", mover);
      window.removeEventListener("touchend", soltar);
      window.removeEventListener("touchcancel", cancelar);
    };
  }, [router]);

  if (tirado < 8) return null;
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 z-50 flex justify-center"
      style={{ top: `calc(env(safe-area-inset-top) + ${tirado / 2}px)` }}
    >
      <span className="rounded-full border border-acento-borde bg-acento-fondo px-3 py-1.5 text-xs text-gold">
        {tirado >= UMBRAL ? "Soltá para actualizar" : "Deslizá para actualizar"}
      </span>
    </div>
  );
}
