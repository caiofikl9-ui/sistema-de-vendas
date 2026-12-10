using Loja.Api.Models;

namespace Loja.Api.DTOs;

/// <summary>Conversão de modelo para DTO de resposta. Feita à mão: são poucos campos.</summary>
public static class Mapeamentos
{
    public static ClienteResponse ParaResponse(this Cliente cliente)
        => new(cliente.CodCliente, cliente.Cnpj, cliente.Nome, cliente.Email, cliente.DataCadastro);

    public static ProdutoResponse ParaResponse(this Produto produto)
        => new(produto.CodProduto, produto.Nome, produto.Preco, produto.Estoque);

    public static PedidoResumoResponse ParaResponse(this PedidoResumo pedido)
        => new(
            pedido.CodPedido,
            pedido.DataPedido,
            pedido.ValorTotal,
            pedido.CodCliente,
            pedido.NomeCliente,
            pedido.CnpjCliente,
            pedido.QuantidadeItens);

    public static ItemPedidoResponse ParaResponse(this ItemPedido item)
        => new(item.CodProduto, item.NomeProduto, item.Quantidade, item.PrecoUnitario, item.Subtotal);

    public static PedidoDetalheResponse ParaDetalheResponse(this Pedido pedido)
        => new(
            pedido.CodPedido,
            pedido.DataPedido,
            pedido.ValorTotal,
            pedido.Cliente!.ParaResponse(),
            pedido.Itens.Select(item => item.ParaResponse()).ToList());
}
