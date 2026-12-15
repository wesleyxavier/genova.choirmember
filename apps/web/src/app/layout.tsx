import type { Metadata, Viewport } from "next";
import { Lora, Nunito, Reddit_Mono } from "next/font/google";
import { I18nProvider } from "@/i18n/context";
import { BottomNav } from "@/presentation/components/organisms/BottomNav";
import { TopNav } from "@/presentation/components/organisms/TopNav";
import "./globals.css";

const nunito = Nunito({
  weight: ["400", "600", "700", "800"],
  subsets: ["latin"],
  variable: "--font-nunito",
});

const lora = Lora({
  weight: ["600", "700"],
  subsets: ["latin"],
  variable: "--font-lora",
});

const redditMono = Reddit_Mono({
  weight: ["400", "600", "700"],
  subsets: ["latin"],
  variable: "--font-reddit-mono",
});

export const metadata: Metadata = {
  title: "Kit de Ensaio do Coral — IPB",
  description: "Partitura em PDF e áudios por naipe para estudar ouvindo e lendo na mesma tela.",
};

export const viewport: Viewport = {
  themeColor: "#1F5236",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${nunito.variable} ${lora.variable} ${redditMono.variable}`}
    >
      <body className="antialiased min-h-screen bg-[#F8F1E6] text-[#2B2118]">
        <I18nProvider>
          <TopNav />
          <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
          <BottomNav />
        </I18nProvider>
      </body>
    </html>
  );
}
