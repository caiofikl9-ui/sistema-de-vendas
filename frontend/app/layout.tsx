import type { Metadata } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import { Cabecalho } from "@/components/layout/Cabecalho";
import { ToastProvider } from "@/components/ui/Toast";
import "./globals.css";

const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: {
    default: "Pedidos | Sistema de Vendas",
    template: "%s | Sistema de Vendas",
  },
  description: "Sistema interno de vendas: pedidos, produtos e clientes.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${plexSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <a
          href="#conteudo"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-ink focus:px-4 focus:py-2 focus:text-white"
        >
          Ir para o conteúdo
        </a>
        <ToastProvider>
          <Cabecalho />
          <main id="conteudo" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
            {children}
          </main>
        </ToastProvider>
      </body>
    </html>
  );
}
