import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CRM Legal R360",
  description: "Plataforma de gestión jurídica",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-MX">
      <body className="min-h-screen bg-slate-100 text-slate-950 antialiased">{children}</body>
    </html>
  );
}
