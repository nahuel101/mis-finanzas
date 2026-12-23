"use client";

import { useRef, useState, useTransition } from "react";
import Insignia from "./Insignia";
import Modal from "@/components/Modal";
import { BotonBorrar, CAMPO } from "@/components/compartido/Campos";
import {
  eliminarTicket,
  guardarTicket,
  procesarTicket,
} from "@/lib/actions/super";
import { parseMonto } from "@/lib/compartido/calculos";
import { fechaCorta, plata } from "@/lib/compartido/formato";
import { SUPERS, nombreSuper } from "@/lib/super/tipos";
import type { SuperId, Ticket, TicketLeido } from "@/lib/super/tipos";

const LADO_MAXIMO = 2200;
const PESO_MAXIMO = 4_000_000;

/** Achica la foto en el navegador: sube más rápido y se lee igual. */
async function comprimir(archivo: File, calidad: number): Promise<File> {
  if (archivo.type === "application/pdf") return archivo;
  let imagen: ImageBitmap;
  try {
    imagen = await createImageBitmap(archivo);
  } catch {
    throw new Error(
      `No se puede abrir ${archivo.name}. Si es una foto HEIC del iPhone, subila desde el celular o pasala a JPG.`
    );
  }
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round(imagen.width * escala);
  lienzo.height = Math.round(imagen.height * escala);
  lienzo.getContext("2d")!.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  imagen.close();
  const blob = await new Promise<Blob | null>((ok) =>
    lienzo.toBlob(ok, "image/jpeg", calidad)
  );
  if (!blob) throw new Error("No se pudo preparar la foto.");
  return new File([blob], "ticket.jpg", { type: "image/jpeg" });
}

async function preparar(archivos: File[]): Promise<File[]> {
  for (const calidad of [0.85, 0.6, 0.4]) {
    const listos = await Promise.all(archivos.map((a) => comprimir(a, calidad)));
    if (listos.reduce((t, a) => t + a.size, 0) <= PESO_MAXIMO) return listos;
  }
  throw new Error("Los archivos son muy pesados. Probá con menos fotos.");
}

export default function TicketsClient({ tickets, hoy }: { tickets: Ticket[]; hoy: string }) {
  const entrada = useRef<HTMLInputElement>(null);
  const [leyendo, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [revisando, setRevisando] = useState<TicketLeido | null>(null);
  const [viendo, setViendo] = useState<Ticket | null>(null);
  const [arrastrando, setArrastrando] = useState(false);

  const leer = (lista: FileList | null) => {
    const archivos = [...(lista ?? [])];
    if (archivos.length === 0) return;
    if (archivos.length > 5) {
      setError("Subí hasta 5 fotos del mismo ticket.");
      return;
    }
    iniciar(async () => {
      setError(null);
      try {
        const form = new FormData();
        for (const a of await preparar(archivos)) form.append("archivos", a);
        const res = await procesarTicket(form);
        if ("error" in res) setError(res.error);
        else setRevisando(res.ticket);
      } catch (e) {
        setError(e instanceof Error && e.message ? e.message : "No se pudo subir el ticket.");
      }
    });
  };

  if (revisando) {
    return (
      <Revision
        inicial={revisando}
        hoy={hoy}
        onListo={() => setRevisando(null)}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setArrastrando(true);
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastrando(false);
          if (!leyendo) leer(e.dataTransfer.files);
        }}
        className={`flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed px-4 py-10 text-center ${arrastrando ? "border-gold bg-acento-fondo" : "border-border bg-surface"}`}
      >
        <input
          ref={entrada}
          type="file"
          accept="image/*,application/pdf"
          multiple
          hidden
          onChange={(e) => {
            leer(e.target.files);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          disabled={leyendo}
          onClick={() => entrada.current?.click()}
          className="rounded-xl bg-cartel px-6 py-3.5 text-lg font-bold text-cartel-tinta hover:brightness-95 disabled:opacity-60"
        >
          {leyendo ? "Leyendo el ticket…" : "Subir ticket"}
        </button>
        <p className="max-w-md text-sm text-mist">
          Una foto, un PDF o hasta 5 fotos si el ticket es largo. También podés arrastrarlas acá.
          La foto se envía a la API de Claude para leerla y no se guarda en la app.
        </p>
        <button
          type="button"
          onClick={() =>
            setRevisando({
              super: "coto",
              fecha: hoy,
              total: 0,
              medio_pago: null,
              items: [{ descripcion: "", ean: null, cantidad: 1, importe: 0 }],
            })
          }
          className="text-sm text-gold"
        >
          Cargarlo a mano
        </button>
      </div>

      {error && (
        <p role="alert" className="text-sm text-copper">
          {error}
        </p>
      )}

      {tickets.length > 0 && (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface px-4">
          {tickets.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => setViendo(t)}
                className="flex w-full items-center justify-between gap-4 py-3 text-left"
              >
                <span className="text-sm text-paper">
                  <Insignia id={t.super} />
                  <span className="mt-1.5 block text-xs text-mist">
                    {fechaCorta(t.fecha)} · {t.items.length}{" "}
                    {t.items.length === 1 ? "producto" : "productos"}
                    {t.medio_pago && ` · ${t.medio_pago}`}
                  </span>
                </span>
                <span className="font-mono-num text-sm text-paper">{plata(t.total)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={viendo !== null}
        onClose={() => setViendo(null)}
        title={viendo ? `${nombreSuper(viendo.super)}, ${fechaCorta(viendo.fecha)}` : ""}
      >
        {viendo && <Detalle ticket={viendo} onListo={() => setViendo(null)} />}
      </Modal>
    </div>
  );
}

function Detalle({ ticket, onListo }: { ticket: Ticket; onListo: () => void }) {
  const [confirmando, setConfirmando] = useState(false);
  const [, iniciar] = useTransition();
  return (
    <div className="flex flex-col gap-4">
      <ul className="divide-y divide-border">
        {ticket.items.map((i) => (
          <li key={i.id} className="flex justify-between gap-3 py-2 text-sm">
            <span className="text-paper">
              {i.descripcion}
              {i.cantidad !== 1 && (
                <span className="text-mist"> × {i.cantidad.toLocaleString("es-AR")}</span>
              )}
            </span>
            <span className="font-mono-num shrink-0 text-paper">{plata(i.importe)}</span>
          </li>
        ))}
        <li className="flex justify-between py-2 text-sm font-medium text-paper">
          Total <span className="font-mono-num">{plata(ticket.total)}</span>
        </li>
      </ul>
      <BotonBorrar
        confirmando={confirmando}
        onPedir={() => setConfirmando(true)}
        onConfirmar={() =>
          iniciar(async () => {
            await eliminarTicket(ticket.id);
            onListo();
          })
        }
      />
    </div>
  );
}

interface FilaEditable {
  clave: number;
  descripcion: string;
  ean: string | null;
  cantidad: string;
  importe: string;
}

const aTexto = (n: number) => (n ? String(n).replace(".", ",") : "");

function Revision({
  inicial,
  hoy,
  onListo,
}: {
  inicial: TicketLeido;
  hoy: string;
  onListo: () => void;
}) {
  const [s, setSuper] = useState<SuperId | "otro">(inicial.super);
  const [fecha, setFecha] = useState(inicial.fecha);
  const [total, setTotal] = useState(aTexto(inicial.total));
  const [medio, setMedio] = useState(inicial.medio_pago ?? "");
  const proxima = useRef(inicial.items.length);
  const [filas, setFilas] = useState<FilaEditable[]>(() =>
    inicial.items.map((i, clave) => ({
      clave,
      descripcion: i.descripcion,
      ean: i.ean,
      cantidad: aTexto(i.cantidad),
      importe: aTexto(i.importe),
    }))
  );
  const [error, setError] = useState<string | null>(null);
  const [guardando, iniciar] = useTransition();

  // El importe puede ser negativo (una devolución); parseMonto no lo admite.
  const leerImporte = (t: string) =>
    t.trim().startsWith("-") ? -parseMonto(t.trim().slice(1)) : parseMonto(t);
  const suma = filas.reduce((t, f) => t + (leerImporte(f.importe) || 0), 0);
  const totalLeido = total.trim() ? parseMonto(total) : suma;
  const diferencia = totalLeido - suma;

  const editar = (clave: number, cambio: Partial<FilaEditable>) =>
    setFilas(filas.map((f) => (f.clave === clave ? { ...f, ...cambio } : f)));

  const guardar = () =>
    iniciar(async () => {
      const utiles = filas.filter((f) => f.descripcion.trim() || f.importe.trim());
      const items = utiles.map((f) => ({
        descripcion: f.descripcion.trim(),
        ean: f.ean,
        cantidad: Number(f.cantidad.replace(",", ".")),
        importe: leerImporte(f.importe),
      }));
      if (items.some((i) => !i.descripcion || !(i.cantidad > 0) || Number.isNaN(i.importe))) {
        setError("Completá descripción, cantidad e importe en todos los renglones.");
        return;
      }
      if (Number.isNaN(totalLeido)) {
        setError("Revisá el total.");
        return;
      }
      const res = await guardarTicket({
        super: s,
        fecha,
        total: Math.round(totalLeido * 100) / 100,
        medio_pago: medio.trim() || null,
        items,
      });
      if (res.error) setError(res.error);
      else onListo();
    });

  const etiqueta = "flex min-w-0 flex-col gap-1.5 text-xs text-mist";
  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-sm font-medium text-paper">Revisá los datos antes de guardar</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className={etiqueta}>
          Súper
          <select
            value={s}
            onChange={(e) => setSuper(e.target.value as SuperId | "otro")}
            className={`${CAMPO} text-base`}
          >
            {SUPERS.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nombre}
              </option>
            ))}
            <option value="otro">Otro</option>
          </select>
        </label>
        <label className={etiqueta}>
          Fecha
          <input
            type="date"
            max={hoy}
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className={`${CAMPO} text-base`}
          />
        </label>
        <label className={etiqueta}>
          Total pagado
          <input
            inputMode="decimal"
            value={total}
            placeholder={plata(suma)}
            onChange={(e) => setTotal(e.target.value)}
            className={`${CAMPO} text-base`}
          />
        </label>
        <label className={etiqueta}>
          Medio de pago (opcional)
          <input
            value={medio}
            onChange={(e) => setMedio(e.target.value)}
            className={`${CAMPO} text-base`}
          />
        </label>
      </div>

      <div className="flex flex-col gap-2">
        <div className="hidden grid-cols-[minmax(0,1fr)_6rem_8rem_2.5rem] gap-2 text-xs text-mist sm:grid">
          <span>Producto</span>
          <span>Cantidad</span>
          <span>Importe</span>
        </div>
        {filas.map((f) => (
          <div
            key={f.clave}
            className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2.5rem] gap-2 sm:grid-cols-[minmax(0,1fr)_6rem_8rem_2.5rem]"
          >
            <input
              aria-label="Producto"
              placeholder="Producto"
              value={f.descripcion}
              onChange={(e) => editar(f.clave, { descripcion: e.target.value })}
              className={`${CAMPO} col-span-3 sm:col-span-1`}
            />
            <input
              aria-label={`Cantidad de ${f.descripcion}`}
              inputMode="decimal"
              value={f.cantidad}
              onChange={(e) => editar(f.clave, { cantidad: e.target.value })}
              className={`${CAMPO} font-mono-num`}
            />
            <input
              aria-label={`Importe de ${f.descripcion}`}
              inputMode="decimal"
              placeholder="$"
              value={f.importe}
              onChange={(e) => editar(f.clave, { importe: e.target.value })}
              className={`${CAMPO} font-mono-num`}
            />
            <button
              type="button"
              aria-label={`Quitar ${f.descripcion || "renglón"}`}
              onClick={() => setFilas(filas.filter((x) => x.clave !== f.clave))}
              className="text-mist hover:text-copper"
            >
              ×
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            setFilas([
              ...filas,
              { clave: proxima.current++, descripcion: "", ean: null, cantidad: "1", importe: "" },
            ])
          }
          className="self-start py-1 text-sm text-gold"
        >
          Agregar renglón
        </button>
      </div>

      {Math.abs(diferencia) >= 1 && (
        <p className="text-sm text-mist">
          Los renglones suman {plata(suma)}:{" "}
          {diferencia < 0
            ? `${plata(-diferencia)} más que el total. Puede ser un descuento general.`
            : `faltan ${plata(diferencia)} para el total. Revisá si quedó algo sin leer.`}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-copper">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <button
          type="button"
          disabled={guardando}
          onClick={guardar}
          className="btn-primario rounded-xl px-6 py-3 font-medium disabled:opacity-60"
        >
          {guardando ? "Guardando…" : "Guardar ticket"}
        </button>
        <button type="button" onClick={onListo} className="px-4 py-3 text-sm text-mist">
          Descartar
        </button>
      </div>
    </div>
  );
}
