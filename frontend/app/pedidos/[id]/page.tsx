import type { Metadata } from "next";
import { Suspense } from "react";
import { DetalhePedido } from "@/components/pedidos/DetalhePedido";
import { CodigoInvalido, lerCodigoPedido } from "@/components/pedidos/codigo";
import { Carregando } from "@/components/ui/Feedback";

export const metadata: Metadata = { title: "Detalhe do pedido" };

// Tela 3: detalhamento de um pedido já criado.
// O código vem da URL, que só existe na hora da requisição: por isso o Suspense.
export default function PaginaDetalhePedido({ params }: PageProps<"/pedidos/[id]">) {
  return (
    <Suspense fallback={<Carregando rotulo="Carregando pedido" />}>
      {params.then(({ id }) => {
        const codPedido = lerCodigoPedido(id);
        return codPedido === null ? <CodigoInvalido /> : <DetalhePedido codPedido={codPedido} />;
      })}
    </Suspense>
  );
}
