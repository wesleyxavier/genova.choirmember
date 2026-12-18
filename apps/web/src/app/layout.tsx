import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { I18nProvider } from "@/client/i18n/context";
import { ConfirmDialogHost } from "@/client/presentation/components/molecules/ConfirmDialog";
import { ChoristerOfflineSync } from "@/client/presentation/components/organisms/ChoristerOfflineSync";
import "./globals.css";

const inter = localFont({
  src: "./fonts/Inter-Variable.ttf",
  weight: "100 900",
  display: "swap",
  variable: "--font-inter",
});

const fredoka = localFont({
  src: "./fonts/FredokaOne-Regular.ttf",
  weight: "400",
  display: "swap",
  variable: "--font-fredoka",
});

export const metadata: Metadata = {
  title: "Kit de Ensaio do Coral — IPB",
  description:
    "Partitura em PDF e áudios por naipe para estudar ouvindo e lendo na mesma tela.",
};

export const viewport: Viewport = {
  themeColor: "#1F6B4A",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${fredoka.variable}`}>
      <body className={`${inter.className} antialiased min-h-screen bg-[#F6F7F6] text-[#111827] overflow-x-hidden`}>
        <I18nProvider>
          {children}
          <ConfirmDialogHost />
        </I18nProvider>
        <ChoristerOfflineSync />
      </body>
    </html>
  );
}
