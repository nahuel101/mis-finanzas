"use client";

import { useEffect, useInsertionEffect, useLayoutEffect, useRef } from "react";

export default function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const ventana = useRef<HTMLDialogElement>(null);
  const abridor = useRef<Element | null>(null);

  // Antes de que un campo de la ventana tome el foco.
  useInsertionEffect(() => {
    if (open) abridor.current = document.activeElement;
  }, [open]);

  // Nativa: el foco queda adentro y lo de atrás no se puede tocar. Al cerrar,
  // React ya la quitó de la página: hay que volver a mano al botón que la abrió.
  useLayoutEffect(() => {
    const dialogo = ventana.current;
    if (!open || !dialogo) return;
    const pedido = dialogo.contains(document.activeElement) ? document.activeElement : dialogo;
    dialogo.showModal();
    (pedido as HTMLElement).focus({ preventScroll: true });
    return () => {
      dialogo.close();
      if (abridor.current instanceof HTMLElement) abridor.current.focus({ preventScroll: true });
    };
  }, [open]);

  // Con la ventana abierta, la pantalla de atrás queda fija. En iOS no
  // alcanza con overflow:hidden: hay que fijar el body y volver al punto.
  useEffect(() => {
    if (!open) return;
    const y = window.scrollY;
    const { style } = document.body;
    Object.assign(style, {
      position: "fixed",
      top: `-${y}px`,
      left: "0",
      right: "0",
      overflow: "hidden",
    });
    return () => {
      Object.assign(style, {
        position: "",
        top: "",
        left: "",
        right: "",
        overflow: "",
      });
      window.scrollTo(0, y);
    };
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={ventana}
      tabIndex={-1}
      aria-label={title}
      // Escape. El selector de archivos también avisa "cancel": ese no cuenta.
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        onClose();
      }}
      // Con dos Escape seguidos el navegador la cierra por su cuenta.
      onClose={(e) => {
        if (e.target === e.currentTarget && !e.currentTarget.open) onClose();
      }}
      className="fixed inset-0 m-0 flex h-dvh max-h-none w-full max-w-none items-end justify-center border-0 bg-black/50 p-0 text-inherit outline-none backdrop-blur-sm sm:items-center"
    >
      <div
        className="hoja max-h-[85dvh] w-full min-w-0 max-w-md rounded-t-2xl border-t border-border bg-elevado p-5 pb-8 sm:rounded-2xl sm:border"
      >
        <div className="mb-4 flex items-center justify-between">
          <p className="font-display text-lg font-medium text-paper">{title}</p>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-full p-1 text-mist hover:text-gold"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
              <path
                d="M6 6l12 12M18 6L6 18"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
