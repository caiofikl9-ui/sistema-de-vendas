import type { Metadata } from "next";
import { CadastroCliente } from "@/components/clientes/CadastroCliente";

export const metadata: Metadata = { title: "Cadastro de clientes" };

// Tela 5: cadastro de clientes.
export default function PaginaCadastroCliente() {
  return <CadastroCliente />;
}
