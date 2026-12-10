import Link from "next/link";
import { Suspense } from "react";
import { Navegacao, NavegacaoComAtivo } from "./Navegacao";

export function Cabecalho() {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-x-8 gap-y-1 px-4 pt-3 sm:flex-row sm:items-center sm:px-6 sm:pt-0">
        <Link
          href="/"
          className="flex min-h-11 items-center gap-2 self-start rounded-sm font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:self-auto"
        >
          <span aria-hidden="true" className="flex size-6 items-center justify-center rounded-md bg-accent text-xs font-semibold text-white">
            V
          </span>
          Sistema de Vendas
        </Link>

        {/*
          O link ativo depende da URL. Em rota dinâmica (/pedidos/[id]) a URL só existe
          na hora da requisição, então o Next exige Suspense: até lá, mostra o menu sem destaque.
        */}
        <Suspense fallback={<Navegacao caminho={null} />}>
          <NavegacaoComAtivo />
        </Suspense>
      </div>
    </header>
  );
}
