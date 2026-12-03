"use client";

import { useState } from "react";
import { Opciones } from "@/components/compartido/Campos";
import type { Tema } from "@/lib/tema";

export default function SelectorTema({ actual }: { actual: Tema }) {
  const [tema, setTema] = useState(actual);

  function cambiar(nuevo: Tema) {
    if (nuevo === tema) return;
    setTema(nuevo);
    document.cookie = `tema=${nuevo}; path=/; max-age=31536000; samesite=lax`;
    // Recarga para que también cambie la barra de estado del teléfono.
    window.location.reload();
  }

  return (
    <Opciones
      etiqueta="Apariencia"
      valor={tema}
      onCambio={cambiar}
      opciones={[
        { valor: "oscuro", texto: "Oscuro" },
        { valor: "claro", texto: "Claro" },
      ]}
    />
  );
}
