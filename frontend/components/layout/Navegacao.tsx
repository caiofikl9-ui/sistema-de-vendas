"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const itens = [
  { rotulo: "Pedidos", href: "/", ativoEm: (caminho: string) => caminho === "/" || caminho.startsWith("/pedidos") },
  { rotulo: "Produtos", href: "/produtos/novo", ativoEm: (caminho: string) => caminho.startsWith("/produtos") },
  { rotulo: "Clientes", href: "/clientes/novo", ativoEm: (caminho: string) => caminho.startsWith("/clientes") },
];

export function Navegacao({ caminho }: { caminho: string | null }) {
  return (
    <nav aria-label="Principal" className="-mx-1 flex">
      {itens.map((item) => {
        const ativo = caminho !== null && item.ativoEm(caminho);

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={ativo ? "page" : undefined}
            className={
              "flex h-12 items-center border-b-2 px-3 text-sm font-medium transition-colors sm:h-14 " +
              "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent " +
              (ativo ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink")
            }
          >
            {item.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}

export function NavegacaoComAtivo() {
  return <Navegacao caminho={usePathname()} />;
}
