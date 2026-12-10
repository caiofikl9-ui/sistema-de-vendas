// Formatos que a API devolve e recebe. Espelham os DTOs do backend.

export type Cliente = {
  codCliente: number;
  /** 14 caracteres, sem máscara. */
  cnpj: string;
  nome: string;
  email: string;
  dataCadastro: string;
};

export type NovoCliente = Pick<Cliente, "cnpj" | "nome" | "email">;

export type Produto = {
  codProduto: number;
  nome: string;
  preco: number;
  estoque: number;
};

export type NovoProduto = Omit<Produto, "codProduto">;

export type PedidoResumo = {
  codPedido: number;
  dataPedido: string;
  valorTotal: number;
  codCliente: number;
  nomeCliente: string;
  cnpjCliente: string;
  quantidadeItens: number;
};

export type ItemPedido = {
  codProduto: number;
  nomeProduto: string;
  quantidade: number;
  precoUnitario: number;
  subtotal: number;
};

export type PedidoDetalhe = {
  codPedido: number;
  dataPedido: string;
  valorTotal: number;
  cliente: Cliente;
  itens: ItemPedido[];
};

export type FiltroPedidos = {
  /** Trecho do nome ou começo do CNPJ. */
  cliente?: string;
  /** aaaa-mm-dd */
  dataInicio?: string;
  /** aaaa-mm-dd */
  dataFim?: string;
};
