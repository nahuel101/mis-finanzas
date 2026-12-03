"use client";

import { useActionState } from "react";
import { guardarNombre, type EstadoForm } from "@/lib/actions/compartido";
import { CAMPO } from "./Campos";

const inicial: EstadoForm = { error: null };

export default function FormNombre({ nombre }: { nombre: string }) {
  const [estado, accion, guardando] = useActionState(guardarNombre, inicial);
  return (
    <form action={accion} className="flex flex-wrap gap-2">
      <input
        name="nombre"
        required
        maxLength={30}
        aria-label="Tu nombre"
        defaultValue={nombre}
        className={`${CAMPO} flex-1`}
      />
      <button
        disabled={guardando}
        className="rounded-lg border border-gold px-4 text-sm text-gold"
      >
        Guardar
      </button>
      {estado.ok && <p className="w-full text-xs text-sage">Guardado ✓</p>}
      {estado.error && <p className="w-full text-xs text-copper">{estado.error}</p>}
    </form>
  );
}
