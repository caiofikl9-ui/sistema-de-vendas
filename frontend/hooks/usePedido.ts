"use client";

import { useCallback, useRef, useState } from "react";
import { mensagemDeErro } from "@/lib/api/http";
import { pedidosApi, produtosApi } from "@/lib/api/recursos";
import type { PedidoDetalhe } from "@/lib/api/tipos";
import { useConsulta } from "./useConsulta";

export type ResultadoDaOperacao = { ok: true; pedido: PedidoDetalhe } | { ok: false; mensagem: string };

/**
 * Estado da tela de pedido: o pedido, os produtos da loja e as operações de item.
 *
 * Cada operação devolve o pedido atualizado pelo servidor, que substitui o estado local.
 * A tela nunca calcula estoque por conta própria: quem decide é a API.
 */
export function usePedido(codPedido: number) {
  const pedido = useConsulta(`pedido:${codPedido}`, (signal) => pedidosApi.obter(codPedido, signal));
  const produtos = useConsulta("produtos", (signal) => produtosApi.listar(signal));

  /** Quantas operações estão em andamento. */
  const [pendentes, setPendentes] = useState(0);

  // Fila: as alterações vão ao servidor uma de cada vez, na ordem em que foram feitas.
  // Sem ela, duas respostas fora de ordem deixariam a tela com o estado mais antigo.
  const fila = useRef<Promise<ResultadoDaOperacao | undefined>>(Promise.resolve(undefined));
  // Contagem síncrona (o estado `pendentes` só muda no próximo render).
  const emAndamento = useRef(0);

  const { definir: definirPedido } = pedido;
  const { recarregar: recarregarProdutos } = produtos;

  const enfileirar = useCallback(
    (operacao: () => Promise<PedidoDetalhe>): Promise<ResultadoDaOperacao> => {
      setPendentes((n) => n + 1);
      emAndamento.current += 1;

      const execucao = fila.current.then(async (): Promise<ResultadoDaOperacao> => {
        try {
          const atualizado = await operacao();
          definirPedido(atualizado);
          return { ok: true, pedido: atualizado };
        } catch (erro) {
          return { ok: false, mensagem: mensagemDeErro(erro) };
        } finally {
          setPendentes((n) => n - 1);
          emAndamento.current -= 1;
          // Deu certo ou não, o estoque pode ter mudado. A lista de produtos é relida.
          recarregarProdutos();
        }
      });

      fila.current = execucao;
      return execucao;
    },
    [definirPedido, recarregarProdutos],
  );

  const adicionarItem = useCallback(
    (codProduto: number, quantidade: number) =>
      enfileirar(() => pedidosApi.adicionarItem(codPedido, codProduto, quantidade)),
    [codPedido, enfileirar],
  );

  const atualizarItem = useCallback(
    (codProduto: number, quantidade: number, precoUnitario: number) =>
      enfileirar(() => pedidosApi.atualizarItem(codPedido, codProduto, quantidade, precoUnitario)),
    [codPedido, enfileirar],
  );

  const removerItem = useCallback(
    (codProduto: number) => enfileirar(() => pedidosApi.removerItem(codPedido, codProduto)),
    [codPedido, enfileirar],
  );

  /**
   * Espera as operações em andamento terminarem. Devolve false se a última delas foi
   * recusada (ex.: estoque), para quem chamou não sair da tela escondendo o erro.
   */
  const aguardar = useCallback(async (): Promise<boolean> => {
    if (emAndamento.current === 0) {
      return true;
    }

    const ultima = await fila.current;
    return ultima?.ok ?? true;
  }, []);

  return {
    pedido: pedido.dados,
    produtos: produtos.dados,
    carregando: (pedido.carregando && !pedido.dados) || (produtos.carregando && !produtos.dados),
    erro: pedido.erro ?? produtos.erro,
    salvando: pendentes > 0,
    recarregar: () => {
      pedido.recarregar();
      produtos.recarregar();
    },
    adicionarItem,
    atualizarItem,
    removerItem,
    aguardar,
  };
}
