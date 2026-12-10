import type { Metadata } from "next";
import { CadastroProduto } from "@/components/produtos/CadastroProduto";

export const metadata: Metadata = { title: "Cadastro de produtos" };

// Tela 4: cadastro de produtos.
export default function PaginaCadastroProduto() {
  return <CadastroProduto />;
}
