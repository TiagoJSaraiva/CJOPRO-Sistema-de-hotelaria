import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.css";

// Servida localmente para o build não depender de rede. Licença OFL em ./fonts/OFL.txt.
const pmsSans = localFont({
  src: "./fonts/AtkinsonHyperlegibleNext-Variable.ttf",
  weight: "200 800",
  style: "normal",
  display: "swap",
  variable: "--font-ui",
});

export const metadata: Metadata = {
  title: "PMS Hotelaria",
  description: "Sistema PMS para gerenciamento de reservas",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={pmsSans.variable}>
      <body>{children}</body>
    </html>
  );
}
