import type { Metadata } from "next";
import { Suspense } from "react";
import { EditorPedido } from "@/components/pedidos/EditorPedido";
import { CodigoInvalido, lerCodigoPedido } from "@/components/pedidos/codigo";
import { Carregando } from "@/components/ui/Feedback";

export const metadata: Metadata = { title: "Pedido" };

// Tela 2: produtos disponíveis, itens do pedido e total sempre visível.
export default function PaginaPedido({ params }: PageProps<"/pedidos/[id]/editar">) {
  return (
    <Suspense fallback={<Carregando rotulo="Carregando pedido" />}>
      {params.then(({ id }) => {
        const codPedido = lerCodigoPedido(id);
        return codPedido === null ? <CodigoInvalido /> : <EditorPedido codPedido={codPedido} />;
      })}
    </Suspense>
  );
}
