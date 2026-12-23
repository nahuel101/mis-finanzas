import Pestanas from "@/components/super/Pestanas";

export default function SuperLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-10">
      <header className="frente flex flex-col gap-3 pb-4 md:flex-row md:items-center md:justify-between">
        <h1 className="text-3xl font-extrabold tracking-tight text-white">Supermercado</h1>
        <Pestanas />
      </header>
      {children}
    </div>
  );
}
