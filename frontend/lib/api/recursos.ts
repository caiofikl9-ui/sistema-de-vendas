import { http } from "./http";
import type {
  Cliente,
  FiltroPedidos,
  NovoCliente,
  NovoProduto,
  PedidoDetalhe,
  PedidoResumo,
  Produto,
} from "./tipos";

// Uma função por operação da API. As telas e os hooks chamam estas funções,
// nunca o fetch nem a URL direto.

export const clientesApi = {
  listar: (signal?: AbortSignal) => http.get<Cliente[]>("/api/clientes", { signal }),
  criar: (cliente: NovoCliente) => http.post<Cliente>("/api/clientes", cliente),
};

export const produtosApi = {
  listar: (signal?: AbortSignal) => http.get<Produto[]>("/api/produtos", { signal }),
  criar: (produto: NovoProduto) => http.post<Produto>("/api/produtos", produto),
};

export const pedidosApi = {
  listar: (filtros: FiltroPedidos, signal?: AbortSignal) =>
    http.get<PedidoResumo[]>("/api/pedidos", { filtros, signal }),

  obter: (codPedido: number, signal?: AbortSignal) =>
    http.get<PedidoDetalhe>(`/api/pedidos/${codPedido}`, { signal }),

  criar: (cnpj: string) => http.post<PedidoDetalhe>("/api/pedidos", { cnpj }),

  // As três operações de item devolvem o pedido já atualizado.

  adicionarItem: (codPedido: number, codProduto: number, quantidade: number) =>
    http.post<PedidoDetalhe>(`/api/pedidos/${codPedido}/itens`, { codProduto, quantidade }),

  atualizarItem: (codPedido: number, codProduto: number, quantidade: number, precoUnitario: number) =>
    http.put<PedidoDetalhe>(`/api/pedidos/${codPedido}/itens/${codProduto}`, { quantidade, precoUnitario }),

  removerItem: (codPedido: number, codProduto: number) =>
    http.delete<PedidoDetalhe>(`/api/pedidos/${codPedido}/itens/${codProduto}`),
};
