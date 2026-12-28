import { Figtree } from "next/font/google";
import Pestanas from "@/components/super/Pestanas";

const figtree = Figtree({ subsets: ["latin"] });

export default function SuperLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${figtree.className} -mt-3 flex flex-col gap-6`}>
      <header className="frente flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <h1 className="text-2xl font-extrabold tracking-tight text-gold">Supermercado</h1>
        <Pestanas />
      </header>
      {children}
    </div>
  );
}
