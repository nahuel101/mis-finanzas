"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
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
import { SUPERS, esSuper, nombreSuper } from "@/lib/super/tipos";
import type { SuperId, Ticket } from "@/lib/super/tipos";
import {
  abrirRecordado,
  alCambiarEnOtraPestana,
  crearBorrador,
  leerRecordado,
  recordar,
  type Borrador,
  type Fila,
} from "./borradorTicket";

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
  const [revisando, setRevisando] = useState<{ borrador: Borrador; sinGuardar: boolean } | null>(null);
  const [viendo, setViendo] = useState<Ticket | null>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const [descartando, setDescartando] = useState(false);
  const pendiente = abrirRecordado(
    useSyncExternalStore(alCambiarEnOtraPestana, leerRecordado, () => null)
  );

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
        else setRevisando({ borrador: crearBorrador(res.ticket), sinGuardar: true });
      } catch (e) {
        setError(e instanceof Error && e.message ? e.message : "No se pudo subir el ticket.");
      }
    });
  };

  if (revisando) {
    return (
      <Revision
        inicial={revisando.borrador}
        sinGuardar={revisando.sinGuardar}
        hoy={hoy}
        onListo={() => {
          recordar(null);
          setRevisando(null);
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {pendiente && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl border border-acento-borde bg-acento-fondo px-4 py-3 text-sm text-paper">
          <p className="min-w-0 flex-1 basis-60">
            {pendiente.id ? "Quedó una corrección" : "Quedó un ticket"} sin guardar:{" "}
            {nombreSuper(pendiente.super)}
            {pendiente.fecha && `, ${fechaCorta(pendiente.fecha)}`}. Si cargás otro, se reemplaza.
          </p>
          <button
            type="button"
            onClick={() => setRevisando({ borrador: pendiente, sinGuardar: true })}
            className="min-h-10 font-semibold text-gold"
          >
            Seguir
          </button>
          <button
            type="button"
            onClick={() => {
              if (descartando) recordar(null);
              setDescartando(!descartando);
            }}
            onBlur={() => setDescartando(false)}
            className="min-h-10 text-copper"
          >
            {descartando ? "Sí, descartar" : "Descartar"}
          </button>
        </div>
      )}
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
              borrador: crearBorrador({
                super: "coto",
                fecha: hoy,
                total: 0,
                medio_pago: null,
                items: [{ descripcion: "", ean: null, cantidad: 1, importe: 0 }],
              }),
              sinGuardar: false,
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
        {viendo && (
          <Detalle
            ticket={viendo}
            onListo={() => setViendo(null)}
            onCorregir={() => {
              const { id, super: s, items, ...resto } = viendo;
              setViendo(null);
              setRevisando({
                borrador: crearBorrador(
                  {
                    ...resto,
                    super: esSuper(s) ? s : "otro",
                    items: items.map((i) => ({ ...i, ean: null })),
                  },
                  id
                ),
                sinGuardar: false,
              });
            }}
          />
        )}
      </Modal>
    </div>
  );
}

function Detalle({
  ticket,
  onListo,
  onCorregir,
}: {
  ticket: Ticket;
  onListo: () => void;
  onCorregir: () => void;
}) {
  const [confirmando, setConfirmando] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
      {error && (
        <p role="alert" className="text-sm text-copper">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={onCorregir}
        className="btn-primario rounded-xl px-6 py-3 font-medium"
      >
        Corregir
      </button>
      <BotonBorrar
        confirmando={confirmando}
        onPedir={() => setConfirmando(true)}
        onConfirmar={() =>
          iniciar(async () => {
            const res = await eliminarTicket(ticket.id);
            if (res.error) setError(res.error);
            else onListo();
          })
        }
      />
    </div>
  );
}

function Revision({
  inicial,
  sinGuardar,
  hoy,
  onListo,
}: {
  inicial: Borrador;
  /** Ya tiene datos que se perderían, aunque todavía no se toque nada. */
  sinGuardar: boolean;
  hoy: string;
  onListo: () => void;
}) {
  const [s, setSuper] = useState<SuperId | "otro">(inicial.super);
  const [fecha, setFecha] = useState(inicial.fecha);
  const [total, setTotal] = useState(inicial.total);
  const [medio, setMedio] = useState(inicial.medio);
  const proxima = useRef(Math.max(-1, ...inicial.filas.map((f) => f.clave)) + 1);
  const [filas, setFilas] = useState<Fila[]>(inicial.filas);
  const [descartando, setDescartando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, iniciar] = useTransition();

  // Se va guardando en el navegador: salir de la pantalla no pierde lo cargado.
  const actual: Borrador = { id: inicial.id, super: s, fecha, total, medio, filas };
  const texto = JSON.stringify(actual);
  const hayCambios = sinGuardar || texto !== JSON.stringify(inicial);
  useEffect(() => {
    if (hayCambios) recordar(JSON.parse(texto));
  }, [hayCambios, texto]);

  // El importe puede ser negativo (una devolución); parseMonto no lo admite.
  const leerImporte = (t: string) =>
    t.trim().startsWith("-") ? -parseMonto(t.trim().slice(1)) : parseMonto(t);
  const suma = filas.reduce((t, f) => t + (leerImporte(f.importe) || 0), 0);
  const totalLeido = total.trim() ? parseMonto(total) : suma;
  const diferencia = totalLeido - suma;

  const editar = (clave: number, cambio: Partial<Fila>) =>
    setFilas(filas.map((f) => (f.clave === clave ? { ...f, ...cambio } : f)));

  const guardar = () =>
    iniciar(async () => {
      const utiles = filas.filter((f) => f.descripcion.trim() || f.importe.trim());
      const items = utiles.map((f) => ({
        descripcion: f.descripcion.trim(),
        ean: f.ean,
        cantidad: Number(f.cantidad.replace(",", ".")),
        importe: leerImporte(f.importe),
        producto_id:
          f.producto?.descripcion === f.descripcion.trim() ? f.producto.id : null,
      }));
      if (items.some((i) => !i.descripcion || !(i.cantidad > 0) || Number.isNaN(i.importe))) {
        setError("Completá descripción, cantidad e importe en todos los renglones.");
        return;
      }
      if (Number.isNaN(totalLeido)) {
        setError("Revisá el total.");
        return;
      }
      const res = await guardarTicket(
        {
          super: s,
          fecha,
          total: Math.round(totalLeido * 100) / 100,
          medio_pago: medio.trim() || null,
          items,
        },
        inicial.id
      );
      if (res.error) setError(res.error);
      else onListo();
    });

  const etiqueta = "flex min-w-0 flex-col gap-1.5 text-xs text-mist";
  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-sm font-medium text-paper">
        {inicial.id ? "Corregí el ticket" : "Revisá los datos antes de guardar"}
      </h2>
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
          {guardando ? "Guardando…" : inicial.id ? "Guardar cambios" : "Guardar ticket"}
        </button>
        <button
          type="button"
          disabled={guardando}
          onClick={() => {
            if (descartando || !hayCambios) onListo();
            else setDescartando(true);
          }}
          onBlur={() => setDescartando(false)}
          className={`rounded-xl px-4 py-3 text-sm ${descartando ? "bg-copper font-medium text-ink" : "text-mist"}`}
        >
          {descartando ? "Sí, descartar" : hayCambios ? "Descartar" : "Volver"}
        </button>
      </div>
    </div>
  );
}
