"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Badge, Vazio } from "@/components/ui/Feedback";
import { IntegerInput } from "@/components/ui/Input";
import { Card, estiloLink } from "@/components/ui/Layout";
import type { Produto } from "@/lib/api/tipos";
import { formatarInteiro, formatarMoeda } from "@/lib/format/moeda";

type Props = {
  produtos: Produto[];
  /** Quantidade de cada produto que já está no pedido. */
  quantidadeNoPedido: Record<number, number>;
  /** Última recusa da API para cada produto (ex.: estoque insuficiente). */
  erroPorProduto: Record<number, string>;
  /** Devolve true se o produto entrou no pedido. */
  aoAdicionar: (produto: Produto, quantidade: number) => Promise<boolean>;
};

export function ProdutosDisponiveis({ produtos, quantidadeNoPedido, erroPorProduto, aoAdicionar }: Props) {
  return (
    <Card titulo="Produtos" resumo={produtos.length === 1 ? "1 cadastrado" : `${produtos.length} cadastrados`}>
      {produtos.length === 0 ? (
        <div className="p-4">
          <Vazio
            titulo="Nenhum produto cadastrado."
            acao={
              <Link href="/produtos/novo" className={estiloLink()}>
                Cadastrar produto
              </Link>
            }
          />
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {produtos.map((produto) => (
            <LinhaDeProduto
              key={produto.codProduto}
              produto={produto}
              noPedido={quantidadeNoPedido[produto.codProduto] ?? 0}
              erro={erroPorProduto[produto.codProduto]}
              aoAdicionar={aoAdicionar}
            />
          ))}
        </ul>
      )}
    </Card>
  );
}

type PropsLinha = {
  produto: Produto;
  /** Quantas unidades já estão no pedido (0 se nenhuma). */
  noPedido: number;
  erro?: string;
  aoAdicionar: Props["aoAdicionar"];
};

function LinhaDeProduto({ produto, noPedido, erro, aoAdicionar }: PropsLinha) {
  const [quantidade, setQuantidade] = useState("1");
  const [enviando, setEnviando] = useState(false);

  const quantidadeValida = Number(quantidade) >= 1;

  async function adicionar(evento: FormEvent) {
    evento.preventDefault();
    if (!quantidadeValida || enviando) {
      return;
    }

    setEnviando(true);
    const entrou = await aoAdicionar(produto, Number(quantidade));
    setEnviando(false);

    if (entrou) {
      setQuantidade("1");
    }
  }

  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <p className="font-medium">{produto.nome}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-muted tabular-nums">
            {formatarMoeda(produto.preco)}
            <SeloDeEstoque estoque={produto.estoque} />
            {/* Adicionar de novo soma à quantidade que já está no pedido. */}
            {noPedido > 0 && <Badge>{formatarInteiro(noPedido)} no pedido</Badge>}
          </p>
        </div>

        {/*
          O botão não trava com estoque zero de propósito: quem decide é a API, que responde
          com a quantidade disponível naquele instante. A tela só mostra o que ela disse.
        */}
        <form onSubmit={adicionar} className="flex items-end gap-2">
          <IntegerInput
            rotulo={`Quantidade de ${produto.nome} a adicionar`}
            rotuloOculto
            valor={quantidade}
            aoMudar={setQuantidade}
            className="w-20"
            aria-invalid={erro ? true : undefined}
          />
          <Button type="submit" variante="secondary" carregando={enviando} disabled={!quantidadeValida}>
            Adicionar
            <span className="sr-only"> {produto.nome}</span>
          </Button>
        </form>
      </div>

      {erro && (
        <p role="alert" className="text-sm text-danger">
          {erro}
        </p>
      )}
    </li>
  );
}

function SeloDeEstoque({ estoque }: { estoque: number }) {
  if (estoque === 0) {
    return <Badge tom="perigo">Sem estoque</Badge>;
  }

  return (
    <Badge tom={estoque <= 3 ? "alerta" : "sucesso"}>
      {estoque === 1 ? "1 em estoque" : `${formatarInteiro(estoque)} em estoque`}
    </Badge>
  );
}
