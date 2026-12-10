"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Carregando, ErroDeCarga } from "@/components/ui/Feedback";
import { PageHeader, estiloLink } from "@/components/ui/Layout";
import { ConfirmDialog } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { usePedido } from "@/hooks/usePedido";
import type { ItemPedido, Produto } from "@/lib/api/tipos";
import { formatarCnpj } from "@/lib/format/cnpj";
import { formatarCodigoPedido } from "@/lib/format/data";
import { deCentavos, formatarMoeda, paraCentavos } from "@/lib/format/moeda";
import { ItensDoPedido, rascunhoAlterado, type Rascunho } from "./ItensDoPedido";
import { ProdutosDisponiveis } from "./ProdutosDisponiveis";

export function EditorPedido({ codPedido }: { codPedido: number }) {
  const toast = useToast();
  const router = useRouter();
  const { pedido, produtos, carregando, erro, salvando, recarregar, adicionarItem, atualizarItem, removerItem, aguardar } =
    usePedido(codPedido);

  // O que o usuário está digitando em cada item e ainda não foi salvo.
  const [rascunhos, setRascunhos] = useState<Record<number, Rascunho>>({});
  const [itemParaRemover, setItemParaRemover] = useState<ItemPedido | null>(null);
  const [removendo, setRemovendo] = useState(false);
  const [erroPorProduto, setErroPorProduto] = useState<Record<number, string>>({});
  // O rascunho de cada item que já foi enviado e ainda espera resposta.
  const enviosEmAndamento = useRef<Record<number, Rascunho>>({});
  // O mesmo, como estado, para a linha mostrar "Salvando…".
  const [emEnvio, setEmEnvio] = useState<Record<number, boolean>>({});
  const [concluindo, setConcluindo] = useState(false);

  // Total sempre visível e atualizado a cada tecla: usa o rascunho quando existe
  // e o valor salvo quando não. Depois de salvar, bate com o ValorTotal do servidor.
  const totalEmCentavos = useMemo(
    () =>
      (pedido?.itens ?? []).reduce((soma, item) => {
        const rascunho = rascunhos[item.codProduto];
        const quantidade = rascunho ? Number(rascunho.quantidade) || 0 : item.quantidade;
        const preco = rascunho ? rascunho.precoUnitario : item.precoUnitario;
        return soma + quantidade * paraCentavos(preco);
      }, 0),
    [pedido, rascunhos],
  );

  function descartarRascunho(codProduto: number, enviado?: Rascunho) {
    setRascunhos((atuais) => {
      const atual = atuais[codProduto];

      // Se o usuário continuou digitando depois do envio, o rascunho novo fica.
      if (!atual || (enviado && !mesmoRascunho(atual, enviado))) {
        return atuais;
      }

      return semChave(atuais, codProduto);
    });
  }

  async function aoAdicionar(produto: Produto, quantidade: number) {
    setErroPorProduto((atuais) => semChave(atuais, produto.codProduto));

    const resultado = await adicionarItem(produto.codProduto, quantidade);

    if (resultado.ok) {
      toast.sucesso(`${quantidade} × ${produto.nome} no pedido.`);
    } else {
      toast.erro(resultado.mensagem);
      setErroPorProduto((atuais) => ({ ...atuais, [produto.codProduto]: resultado.mensagem }));
    }

    return resultado.ok;
  }

  /** Devolve false se a alteração não foi gravada (quantidade inválida ou recusa da API). */
  async function aoSalvarItem(item: ItemPedido): Promise<boolean> {
    const rascunho = rascunhos[item.codProduto];
    if (!rascunho) {
      return true;
    }

    const quantidade = Number(rascunho.quantidade);

    if (!Number.isInteger(quantidade) || quantidade < 1) {
      toast.erro("A quantidade mínima é 1. Para tirar o produto do pedido, use Remover.");
      descartarRascunho(item.codProduto);
      return false;
    }

    const mudou = quantidade !== item.quantidade || rascunho.precoUnitario !== item.precoUnitario;
    if (!mudou) {
      descartarRascunho(item.codProduto);
      return true;
    }

    // Enter e depois sair da linha, antes da resposta, pediriam o mesmo envio duas vezes.
    // O envio que já está na fila decide; quem precisar do resultado usa aguardar().
    const emAndamento = enviosEmAndamento.current[item.codProduto];
    if (emAndamento && mesmoRascunho(emAndamento, rascunho)) {
      return true;
    }

    enviosEmAndamento.current[item.codProduto] = rascunho;
    setEmEnvio((atuais) => ({ ...atuais, [item.codProduto]: true }));
    const resultado = await atualizarItem(item.codProduto, quantidade, rascunho.precoUnitario);

    if (enviosEmAndamento.current[item.codProduto] === rascunho) {
      delete enviosEmAndamento.current[item.codProduto];
      setEmEnvio((atuais) => semChave(atuais, item.codProduto));
    }

    if (resultado.ok) {
      toast.sucesso(`${item.nomeProduto} atualizado. Total: ${formatarMoeda(resultado.pedido.valorTotal)}.`);
      descartarRascunho(item.codProduto, rascunho);
    } else {
      // A API recusou (ex.: estoque). O campo volta ao valor que está gravado.
      toast.erro(resultado.mensagem);
      descartarRascunho(item.codProduto);
    }

    return resultado.ok;
  }

  // Grava o que ainda está em edição (no Safari, clicar no botão não tira o foco da linha)
  // e espera a fila terminar antes de ir ao resumo. Se algo foi recusado, fica na tela,
  // onde estão o aviso e o campo de volta ao valor gravado.
  async function concluir() {
    setConcluindo(true);

    const emEdicao = (pedido?.itens ?? []).filter((item) => rascunhoAlterado(item, rascunhos[item.codProduto]));
    const salvos = await Promise.all(emEdicao.map(aoSalvarItem));
    const tudoCerto = salvos.every(Boolean) && (await aguardar());

    if (tudoCerto) {
      router.push(`/pedidos/${codPedido}`);
    } else {
      setConcluindo(false);
    }
  }

  async function confirmarRemocao() {
    if (!itemParaRemover) {
      return;
    }

    setRemovendo(true);
    const resultado = await removerItem(itemParaRemover.codProduto);
    setRemovendo(false);
    setItemParaRemover(null);

    if (resultado.ok) {
      descartarRascunho(itemParaRemover.codProduto);
      toast.sucesso(`${itemParaRemover.nomeProduto} removido. O estoque foi devolvido.`);
    } else {
      toast.erro(resultado.mensagem);
    }
  }

  const voltar = (
    <Link href="/" className={estiloLink("inline-flex min-h-11 items-center sm:min-h-0")}>
      ← Pedidos
    </Link>
  );

  if (erro && !pedido) {
    return (
      <>
        <PageHeader titulo={`Pedido ${formatarCodigoPedido(codPedido)}`} voltar={voltar} />
        <ErroDeCarga mensagem={erro} aoTentarDeNovo={recarregar} />
      </>
    );
  }

  if (carregando || !pedido || !produtos) {
    return (
      <>
        <PageHeader titulo={`Pedido ${formatarCodigoPedido(codPedido)}`} voltar={voltar} />
        <Carregando rotulo="Carregando pedido" linhas={6} />
      </>
    );
  }

  const quantidadeDeItens = pedido.itens.length;

  const quantidadeNoPedido = Object.fromEntries(pedido.itens.map((item) => [item.codProduto, item.quantidade]));
  const naoSalvos = pedido.itens.filter(
    (item) => rascunhoAlterado(item, rascunhos[item.codProduto]) && !emEnvio[item.codProduto],
  ).length;

  const situacao = salvando
    ? { texto: "Salvando…", classe: "text-muted" }
    : naoSalvos > 0
      ? { texto: naoSalvos === 1 ? "1 alteração não salva" : `${naoSalvos} alterações não salvas`, classe: "text-warning" }
      : { texto: "Tudo salvo", classe: "text-success" };

  return (
    <>
      <PageHeader
        titulo={`Pedido ${formatarCodigoPedido(pedido.codPedido)}`}
        voltar={voltar}
        descricao={
          <>
            {pedido.cliente.nome} · CNPJ {formatarCnpj(pedido.cliente.cnpj)}
          </>
        }
      />

      {/*
        pb: espaço para a barra do total, que fica fixa no rodapé.
        No celular, os itens vêm primeiro: quem adiciona um produto vê o item entrar sem
        rolar a lista inteira. No computador, os produtos voltam para a coluna da esquerda.
      */}
      <div className="grid items-start gap-6 pb-28 lg:grid-cols-2">
        <ItensDoPedido
          itens={pedido.itens}
          rascunhos={rascunhos}
          emEnvio={emEnvio}
          aoMudarRascunho={(codProduto, rascunho) => setRascunhos((atuais) => ({ ...atuais, [codProduto]: rascunho }))}
          aoSalvar={aoSalvarItem}
          aoDesfazer={(codProduto) => descartarRascunho(codProduto)}
          aoPedirRemocao={setItemParaRemover}
        />

        <div className="min-w-0 lg:order-first">
          <ProdutosDisponiveis
            produtos={produtos}
            quantidadeNoPedido={quantidadeNoPedido}
            erroPorProduto={erroPorProduto}
            aoAdicionar={aoAdicionar}
          />
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs font-medium tracking-wide text-muted uppercase">
              Total do pedido
              <span className="font-normal normal-case tracking-normal">
                {" · "}
                {quantidadeDeItens === 1 ? "1 produto" : `${quantidadeDeItens} produtos`}
                {" · "}
                <span role="status" className={`font-medium ${situacao.classe}`}>
                  {situacao.texto}
                </span>
              </span>
            </p>
            {/* aria-live: o leitor de tela anuncia o novo total quando ele muda. */}
            <p aria-live="polite" className="text-2xl font-semibold tabular-nums sm:text-3xl">
              {formatarMoeda(deCentavos(totalEmCentavos))}
            </p>
          </div>

          {/* Não há "salvar pedido": cada alteração é gravada na hora. Concluir só leva ao resumo. */}
          <Button onClick={concluir} carregando={concluindo}>
            Concluir
          </Button>
        </div>
      </div>

      <ConfirmDialog
        aberto={itemParaRemover !== null}
        titulo="Remover produto do pedido?"
        mensagem={
          itemParaRemover
            ? `${itemParaRemover.nomeProduto} sai do pedido e ${
                itemParaRemover.quantidade === 1 ? "1 unidade volta" : `${itemParaRemover.quantidade} unidades voltam`
              } ao estoque.`
            : ""
        }
        rotuloConfirmar="Remover"
        carregando={removendo}
        aoConfirmar={confirmarRemocao}
        aoCancelar={() => setItemParaRemover(null)}
      />
    </>
  );
}

function mesmoRascunho(a: Rascunho, b: Rascunho): boolean {
  return a.quantidade === b.quantidade && a.precoUnitario === b.precoUnitario;
}

/** Cópia do objeto sem uma das chaves. */
function semChave<T>(objeto: Record<number, T>, chave: number): Record<number, T> {
  const copia = { ...objeto };
  delete copia[chave];
  return copia;
}
