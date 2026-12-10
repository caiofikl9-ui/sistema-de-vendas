namespace Loja.Api.Models;

public sealed class ItemPedido
{
    public int CodPedido { get; set; }

    public int CodProduto { get; set; }

    public int Quantidade { get; set; }

    /// <summary>Preço praticado neste pedido. Pode diferir do preço atual do produto.</summary>
    public decimal PrecoUnitario { get; set; }

    /// <summary>Vem do JOIN com Produto na consulta de detalhe.</summary>
    public string NomeProduto { get; set; } = string.Empty;

    public decimal Subtotal => Quantidade * PrecoUnitario;
}
