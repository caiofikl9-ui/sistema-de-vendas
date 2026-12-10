namespace Loja.Api.Models;

public sealed class Pedido
{
    public int CodPedido { get; set; }

    public int CodCliente { get; set; }

    public DateTime DataPedido { get; set; }

    public decimal ValorTotal { get; set; }

    /// <summary>Preenchido só na consulta de detalhe.</summary>
    public Cliente? Cliente { get; set; }

    /// <summary>Preenchido só na consulta de detalhe.</summary>
    public IReadOnlyList<ItemPedido> Itens { get; set; } = [];
}
