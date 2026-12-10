"use client";

import Link from "next/link";
import { estiloDeBotao } from "@/components/ui/Button";
import { DataTable, type Coluna } from "@/components/ui/DataTable";
import { Carregando, ErroDeCarga } from "@/components/ui/Feedback";
import { Card, PageHeader, estiloLink } from "@/components/ui/Layout";
import { useConsulta } from "@/hooks/useConsulta";
import { pedidosApi } from "@/lib/api/recursos";
import type { ItemPedido } from "@/lib/api/tipos";
import { formatarCnpj } from "@/lib/format/cnpj";
import { formatarCodigoPedido, formatarData, formatarDataHora } from "@/lib/format/data";
import { formatarInteiro, formatarMoeda } from "@/lib/format/moeda";

const colunas: Coluna<ItemPedido>[] = [
  { chave: "produto", titulo: "Produto", principal: true, celula: (item) => item.nomeProduto },
  { chave: "quantidade", titulo: "Quantidade", alinhar: "direita", celula: (item) => formatarInteiro(item.quantidade) },
  { chave: "preco", titulo: "Preço unitário", alinhar: "direita", celula: (item) => formatarMoeda(item.precoUnitario) },
  {
    chave: "subtotal",
    titulo: "Subtotal",
    alinhar: "direita",
    celula: (item) => <span className="font-medium">{formatarMoeda(item.subtotal)}</span>,
  },
];

export function DetalhePedido({ codPedido }: { codPedido: number }) {
  const { dados: pedido, erro, recarregar } = useConsulta(`pedido:${codPedido}`, (signal) =>
    pedidosApi.obter(codPedido, signal),
  );

  const voltar = (
    <Link href="/" className={estiloLink("inline-flex min-h-11 items-center sm:min-h-0")}>
      ← Pedidos
    </Link>
  );

  if (erro) {
    return (
      <>
        <PageHeader titulo={`Pedido ${formatarCodigoPedido(codPedido)}`} voltar={voltar} />
        <ErroDeCarga mensagem={erro} aoTentarDeNovo={recarregar} />
      </>
    );
  }

  if (!pedido) {
    return (
      <>
        <PageHeader titulo={`Pedido ${formatarCodigoPedido(codPedido)}`} voltar={voltar} />
        <Carregando rotulo="Carregando pedido" linhas={5} />
      </>
    );
  }

  const { cliente } = pedido;

  return (
    <>
      <PageHeader
        titulo={`Pedido ${formatarCodigoPedido(pedido.codPedido)}`}
        voltar={voltar}
        descricao={`Aberto em ${formatarDataHora(pedido.dataPedido)}`}
        acoes={
          <Link href={`/pedidos/${pedido.codPedido}/editar`} className={estiloDeBotao("secondary")}>
            Editar pedido
          </Link>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="flex flex-col gap-3">
          <h2 className="font-semibold">Itens</h2>

          {pedido.itens.length === 0 ? (
            <p className="rounded-lg border border-dashed border-line bg-surface px-4 py-8 text-center text-sm text-muted">
              Este pedido ainda não tem produtos.
            </p>
          ) : (
            <DataTable
              legenda={`Itens do pedido ${pedido.codPedido}`}
              colunas={colunas}
              linhas={pedido.itens}
              chaveDaLinha={(item) => item.codProduto}
            />
          )}
        </div>

        <div className="flex flex-col gap-4">
          <Card className="p-4">
            <p className="text-xs font-medium tracking-wide text-muted uppercase">Valor total</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums">{formatarMoeda(pedido.valorTotal)}</p>
            <p className="mt-1 text-sm text-muted">
              {pedido.itens.length === 1 ? "1 produto" : `${pedido.itens.length} produtos`}
            </p>
          </Card>

          <Card titulo="Cliente">
            <dl className="flex flex-col gap-3 p-4 text-sm">
              <Dado rotulo="Nome" valor={cliente.nome} />
              <Dado rotulo="CNPJ" valor={formatarCnpj(cliente.cnpj)} />
              <Dado rotulo="E-mail" valor={cliente.email} />
              <Dado rotulo="Cliente desde" valor={formatarData(cliente.dataCadastro)} />
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}

function Dado({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div>
      <dt className="text-muted">{rotulo}</dt>
      <dd className="font-medium break-words tabular-nums">{valor}</dd>
    </div>
  );
}
