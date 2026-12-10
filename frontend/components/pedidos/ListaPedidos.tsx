"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, estiloDeBotao } from "@/components/ui/Button";
import { DataTable, type Coluna } from "@/components/ui/DataTable";
import { Carregando, ErroDeCarga, Vazio } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Input";
import { PageHeader, estiloLink } from "@/components/ui/Layout";
import { useConsulta } from "@/hooks/useConsulta";
import { useValorComAtraso } from "@/hooks/useValorComAtraso";
import { pedidosApi } from "@/lib/api/recursos";
import type { PedidoResumo } from "@/lib/api/tipos";
import { formatarCnpj } from "@/lib/format/cnpj";
import { formatarCodigoPedido, formatarDataHora } from "@/lib/format/data";
import { formatarMoeda } from "@/lib/format/moeda";
import { NovoPedidoModal } from "./NovoPedidoModal";

const colunas: Coluna<PedidoResumo>[] = [
  {
    chave: "pedido",
    titulo: "Pedido",
    principal: true,
    celula: (pedido) => (
      <Link href={`/pedidos/${pedido.codPedido}`} className={estiloLink()}>
        {formatarCodigoPedido(pedido.codPedido)}
      </Link>
    ),
  },
  { chave: "data", titulo: "Data", celula: (pedido) => formatarDataHora(pedido.dataPedido) },
  { chave: "cliente", titulo: "Cliente", celula: (pedido) => pedido.nomeCliente },
  { chave: "cnpj", titulo: "CNPJ", celula: (pedido) => formatarCnpj(pedido.cnpjCliente) },
  { chave: "itens", titulo: "Itens", alinhar: "direita", celula: (pedido) => pedido.quantidadeItens },
  {
    chave: "total",
    titulo: "Total",
    alinhar: "direita",
    celula: (pedido) => <span className="font-medium">{formatarMoeda(pedido.valorTotal)}</span>,
  },
];

export function ListaPedidos() {
  const [cliente, setCliente] = useState("");
  const [dataInicio, setDataInicio] = useState("");
  const [dataFim, setDataFim] = useState("");
  const [modalAberto, setModalAberto] = useState(false);

  // O texto só vira filtro quando o usuário para de digitar.
  const clienteFiltrado = useValorComAtraso(cliente.trim());

  // Datas em aaaa-mm-dd comparam certo como texto.
  const periodoInvalido = dataInicio !== "" && dataFim !== "" && dataInicio > dataFim;
  const temFiltro = cliente !== "" || dataInicio !== "" || dataFim !== "";

  const filtros = { cliente: clienteFiltrado, dataInicio, dataFim };

  const { dados: pedidos, carregando, erro, recarregar } = useConsulta(
    `pedidos:${JSON.stringify(filtros)}`,
    (signal) => pedidosApi.listar(filtros, signal),
    { ativa: !periodoInvalido },
  );

  function limparFiltros() {
    setCliente("");
    setDataInicio("");
    setDataFim("");
  }

  return (
    <>
      <PageHeader
        titulo="Pedidos"
        descricao="Todos os pedidos da loja, do mais recente para o mais antigo."
        acoes={<Button onClick={() => setModalAberto(true)}>Novo pedido</Button>}
      />

      <form
        role="search"
        aria-label="Filtrar pedidos"
        onSubmit={(evento) => evento.preventDefault()}
        className="mb-4 grid grid-cols-2 gap-3 rounded-lg border border-line bg-surface p-4 lg:grid-cols-[1fr_11rem_11rem_auto] lg:items-start"
      >
        <Input
          rotulo="Cliente"
          placeholder="Nome ou CNPJ"
          value={cliente}
          onChange={(evento) => setCliente(evento.target.value)}
          maxLength={150}
          className="col-span-2 lg:col-span-1"
        />
        <Input
          rotulo="De"
          type="date"
          value={dataInicio}
          max={dataFim || undefined}
          onChange={(evento) => setDataInicio(evento.target.value)}
        />
        <Input
          rotulo="Até"
          type="date"
          value={dataFim}
          min={dataInicio || undefined}
          onChange={(evento) => setDataFim(evento.target.value)}
          erro={periodoInvalido ? "A data final vem antes da inicial." : undefined}
        />
        {/* O rótulo invisível alinha o botão com os campos, que têm rótulo em cima. */}
        <div className="col-span-2 flex flex-col gap-1.5 lg:col-span-1">
          <span aria-hidden="true" className="hidden text-sm lg:block">
            &nbsp;
          </span>
          <Button variante="secondary" onClick={limparFiltros} disabled={!temFiltro}>
            Limpar filtros
          </Button>
        </div>
      </form>

      {erro ? (
        <ErroDeCarga mensagem={erro} aoTentarDeNovo={recarregar} />
      ) : !pedidos ? (
        <Carregando rotulo="Carregando pedidos" />
      ) : pedidos.length === 0 ? (
        temFiltro ? (
          <Vazio
            titulo="Nenhum pedido com esses filtros."
            descricao="Tente outro nome, outro CNPJ ou um período maior."
            acao={
              <Button variante="secondary" onClick={limparFiltros}>
                Limpar filtros
              </Button>
            }
          />
        ) : (
          <Vazio
            titulo="Nenhum pedido ainda."
            descricao="Abra o primeiro pedido informando o CNPJ de um cliente cadastrado."
            acao={<Button onClick={() => setModalAberto(true)}>Novo pedido</Button>}
          />
        )
      ) : (
        <>
          <p aria-live="polite" className="mb-2 text-sm text-muted">
            {pedidos.length === 1 ? "1 pedido" : `${pedidos.length} pedidos`}
          </p>
          <DataTable
            legenda="Pedidos"
            colunas={colunas}
            linhas={pedidos}
            chaveDaLinha={(pedido) => pedido.codPedido}
            atualizando={carregando}
            acoes={(pedido) => (
              <>
                <Link href={`/pedidos/${pedido.codPedido}`} className={estiloDeBotao("ghost", "sm")}>
                  Detalhes
                  <span className="sr-only"> do pedido {pedido.codPedido}</span>
                </Link>
                <Link href={`/pedidos/${pedido.codPedido}/editar`} className={estiloDeBotao("ghost", "sm")}>
                  Editar
                  <span className="sr-only"> pedido {pedido.codPedido}</span>
                </Link>
              </>
            )}
          />
        </>
      )}

      <NovoPedidoModal aberto={modalAberto} aoFechar={() => setModalAberto(false)} />
    </>
  );
}
