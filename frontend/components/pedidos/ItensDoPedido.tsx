"use client";

import type { FocusEvent, KeyboardEvent, MouseEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Feedback";
import { IntegerInput, MoneyInput } from "@/components/ui/Input";
import { Card } from "@/components/ui/Layout";
import type { ItemPedido } from "@/lib/api/tipos";
import { deCentavos, formatarMoeda, paraCentavos } from "@/lib/format/moeda";

/** Valores em edição de um item, ainda não salvos. */
export type Rascunho = { quantidade: string; precoUnitario: number };

type Props = {
  itens: ItemPedido[];
  rascunhos: Record<number, Rascunho>;
  /** Itens cuja alteração já foi enviada e espera resposta. */
  emEnvio: Record<number, boolean>;
  aoMudarRascunho: (codProduto: number, rascunho: Rascunho) => void;
  /** Chamado quando o usuário termina de editar a linha (sai dela, aperta Enter ou clica em Salvar). */
  aoSalvar: (item: ItemPedido) => void;
  /** Volta a linha ao valor gravado. */
  aoDesfazer: (codProduto: number) => void;
  aoPedirRemocao: (item: ItemPedido) => void;
};

/** O rascunho difere do que está gravado? */
export function rascunhoAlterado(item: ItemPedido, rascunho: Rascunho | undefined): boolean {
  return (
    rascunho !== undefined &&
    (rascunho.quantidade !== String(item.quantidade) || rascunho.precoUnitario !== item.precoUnitario)
  );
}

// Os botões da linha não tiram o foco do campo ao serem clicados. Assim, clicar em Salvar,
// Desfazer ou Remover não dispara antes o "saiu da linha, salva" (em nenhum navegador,
// inclusive no Safari, que não foca botão no clique). Pelo teclado, nada muda.
function manterFoco(evento: MouseEvent) {
  evento.preventDefault();
}

export function ItensDoPedido({ itens, rascunhos, emEnvio, aoMudarRascunho, aoSalvar, aoDesfazer, aoPedirRemocao }: Props) {
  return (
    <Card titulo="Itens do pedido" resumo={itens.length === 0 ? undefined : "Edite quantidade e preço na própria linha"}>
      {itens.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted">
          Nenhum produto no pedido. Adicione pela lista de produtos.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {itens.map((item) => {
            const rascunho = rascunhos[item.codProduto] ?? {
              quantidade: String(item.quantidade),
              precoUnitario: item.precoUnitario,
            };

            const alterado = rascunhoAlterado(item, rascunhos[item.codProduto]);
            const enviando = emEnvio[item.codProduto] === true;
            const subtotal = deCentavos((Number(rascunho.quantidade) || 0) * paraCentavos(rascunho.precoUnitario));

            // Salva quando o foco sai da linha inteira, não a cada campo:
            // ir da quantidade para o preço com Tab é uma edição só.
            function aoSairDaLinha(evento: FocusEvent<HTMLLIElement>) {
              const destino = evento.relatedTarget;

              if (evento.currentTarget.contains(destino)) {
                return;
              }

              // O foco foi para um diálogo (ex.: confirmar a remoção desta linha). A edição
              // fica pendente: Cancelar devolve o foco à linha, Remover descarta o rascunho.
              if (destino instanceof Element && destino.closest("dialog")) {
                return;
              }

              aoSalvar(item);
            }

            function aoTeclar(evento: KeyboardEvent<HTMLInputElement>) {
              if (evento.key === "Enter") {
                evento.preventDefault();
                aoSalvar(item);
              } else if (evento.key === "Escape" && alterado && !enviando) {
                evento.preventDefault();
                aoDesfazer(item.codProduto);
              }
            }

            return (
              <li
                key={item.codProduto}
                onBlur={aoSairDaLinha}
                className={`flex flex-col gap-3 px-4 py-3 transition-colors ${alterado ? "bg-warning-soft/40" : ""}`}
              >
                <div className="flex items-baseline justify-between gap-4">
                  <p className="font-medium">{item.nomeProduto}</p>
                  <p className="font-medium tabular-nums">
                    <span className="sr-only">Subtotal: </span>
                    {formatarMoeda(subtotal)}
                  </p>
                </div>

                <div className="flex flex-wrap items-end gap-2">
                  <IntegerInput
                    rotulo="Quantidade"
                    aria-label={`Quantidade de ${item.nomeProduto} no pedido`}
                    valor={rascunho.quantidade}
                    aoMudar={(quantidade) => aoMudarRascunho(item.codProduto, { ...rascunho, quantidade })}
                    onKeyDown={aoTeclar}
                    className="w-24"
                  />
                  <MoneyInput
                    rotulo="Preço unitário"
                    aria-label={`Preço unitário de ${item.nomeProduto}`}
                    valor={rascunho.precoUnitario}
                    aoMudar={(precoUnitario) => aoMudarRascunho(item.codProduto, { ...rascunho, precoUnitario })}
                    onKeyDown={aoTeclar}
                    className="w-36"
                  />
                  <Button
                    variante="ghost"
                    className="ml-auto text-danger hover:bg-danger/10"
                    onMouseDown={manterFoco}
                    onClick={() => aoPedirRemocao(item)}
                  >
                    Remover
                    <span className="sr-only"> {item.nomeProduto}</span>
                  </Button>
                </div>

                {(alterado || enviando) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {enviando ? (
                      <span role="status" className="text-sm text-muted">
                        Salvando…
                      </span>
                    ) : (
                      <>
                        <Badge tom="alerta">Não salvo</Badge>
                        <span className="text-sm text-muted">Enter salva, Esc desfaz.</span>
                      </>
                    )}
                    <div className="ml-auto flex gap-2">
                      <Button
                        variante="secondary"
                        tamanho="sm"
                        onMouseDown={manterFoco}
                        onClick={() => aoDesfazer(item.codProduto)}
                        disabled={enviando}
                      >
                        Desfazer
                        <span className="sr-only"> alteração de {item.nomeProduto}</span>
                      </Button>
                      <Button tamanho="sm" onMouseDown={manterFoco} onClick={() => aoSalvar(item)} carregando={enviando}>
                        Salvar
                        <span className="sr-only"> {item.nomeProduto}</span>
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
