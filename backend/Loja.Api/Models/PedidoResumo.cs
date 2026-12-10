namespace Loja.Api.Models;

/// <summary>Linha da listagem de pedidos: o pedido com os dados do cliente já juntos.</summary>
public sealed class PedidoResumo
{
    public int CodPedido { get; set; }

    public DateTime DataPedido { get; set; }

    public decimal ValorTotal { get; set; }

    public int CodCliente { get; set; }

    public string NomeCliente { get; set; } = string.Empty;

    public string CnpjCliente { get; set; } = string.Empty;

    public int QuantidadeItens { get; set; }
}
