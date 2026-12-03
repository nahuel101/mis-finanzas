import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { FONDO, obtenerTema } from "@/lib/tema";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export async function generateMetadata(): Promise<Metadata> {
  const tema = await obtenerTema();
  return {
    title: "Mis Finanzas",
    description: "Gastos compartidos, saldos y análisis.",
    manifest: "/manifest.json",
    appleWebApp: {
      capable: true,
      // "black-translucent" escribe la hora en blanco: solo sirve en oscuro.
      statusBarStyle: tema === "claro" ? "default" : "black-translucent",
      title: "Mis Finanzas",
    },
    icons: {
      icon: "/icon.svg",
      apple: "/icon.svg",
    },
  };
}

export async function generateViewport(): Promise<Viewport> {
  return {
    themeColor: FONDO[await obtenerTema()],
    width: "device-width",
    initialScale: 1,
    maximumScale: 1,
    viewportFit: "cover",
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" data-tema={await obtenerTema()}>
      <body className={`${inter.variable} antialiased`}>{children}</body>
    </html>
  );
}
