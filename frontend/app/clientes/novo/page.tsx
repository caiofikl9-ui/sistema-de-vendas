import type { Metadata } from "next";
import { Suspense } from "react";
import { CadastroCliente } from "@/components/clientes/CadastroCliente";

export const metadata: Metadata = { title: "Cadastro de clientes" };

// Tela 5: cadastro de clientes. Quem vem do novo pedido traz o CNPJ em ?cnpj=.
export default function PaginaCadastroCliente({ searchParams }: PageProps<"/clientes/novo">) {
  return (
    // O formulário vazio aparece na hora; o CNPJ da URL entra assim que é lido.
    <Suspense fallback={<CadastroCliente />}>
      {searchParams.then(({ cnpj }) => (
        <CadastroCliente cnpjInicial={typeof cnpj === "string" ? cnpj : undefined} />
      ))}
    </Suspense>
  );
}
