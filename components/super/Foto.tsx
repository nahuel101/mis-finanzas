/** Miniatura del producto. El fondo blanco es el de las fotos de los súper. */
export default function Foto({ src }: { src: string | null }) {
  return (
    <span
      className={`flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border ${src ? "bg-white" : "bg-surface-2"}`}
    >
      {src && (
        // eslint-disable-next-line @next/next/no-img-element -- viene de cada súper, sin dominio fijo
        <img src={src} alt="" loading="lazy" className="h-full w-full object-contain" />
      )}
    </span>
  );
}
