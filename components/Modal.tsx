"use client";

import { useEffect } from "react";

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
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    if (open) document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center">
      <div
        className="hoja max-h-[85dvh] w-full min-w-0 max-w-md rounded-t-2xl border-t border-border bg-elevado p-5 pb-8 sm:rounded-2xl sm:border"
        role="dialog"
        aria-modal="true"
        aria-label={title}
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
    </div>
  );
}
