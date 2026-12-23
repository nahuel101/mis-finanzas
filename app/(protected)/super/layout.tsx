import Pestanas from "@/components/super/Pestanas";

export default function SuperLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <h1 className="text-lg font-medium text-paper">Supermercado</h1>
        <Pestanas />
      </div>
      {children}
    </div>
  );
}
