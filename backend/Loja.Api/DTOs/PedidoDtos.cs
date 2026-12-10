using System.ComponentModel.DataAnnotations;
using Loja.Api.Validation;

namespace Loja.Api.DTOs;

public sealed class CriarPedidoRequest
{
    /// <summary>CNPJ de um cliente já cadastrado, com ou sem máscara.</summary>
    [Required(ErrorMessage = "Informe o CNPJ do cliente.")]
    [StringLength(18, ErrorMessage = "O CNPJ tem 14 caracteres (18 com a máscara).")]
    public string Cnpj { get; set; } = string.Empty;
}

public sealed class FiltroPedidosRequest
{
    /// <summary>Primeiro dia do período (aaaa-mm-dd), inclusive.</summary>
    public DateOnly? DataInicio { get; set; }

    /// <summary>Último dia do período (aaaa-mm-dd), inclusive.</summary>
    public DateOnly? DataFim { get; set; }

    /// <summary>Trecho do nome ou começo do CNPJ do cliente.</summary>
    [StringLength(150, ErrorMessage = "O filtro de cliente deve ter no máximo 150 caracteres.")]
    public string? Cliente { get; set; }
}

public sealed class AdicionarItemRequest
{
    [Range(1, int.MaxValue, ErrorMessage = "Informe o produto.")]
    public int CodProduto { get; set; }

    [Range(1, Limites.QuantidadeMaxima, ErrorMessage = "A quantidade deve ficar entre 1 e 1.000.000.")]
    public int Quantidade { get; set; }
}

public sealed class AtualizarItemRequest
{
    [Range(1, Limites.QuantidadeMaxima, ErrorMessage = "A quantidade deve ficar entre 1 e 1.000.000.")]
    public int Quantidade { get; set; }

    [Required(ErrorMessage = "Informe o preço unitário.")]
    [Range(0, Limites.PrecoMaximo, ErrorMessage = "O preço unitário deve ficar entre 0 e 9.999.999,99.")]
    [Centavos]
    public decimal? PrecoUnitario { get; set; }
}

public sealed record PedidoResumoResponse(
    int CodPedido,
    DateTime DataPedido,
    decimal ValorTotal,
    int CodCliente,
    string NomeCliente,
    string CnpjCliente,
    int QuantidadeItens);

public sealed record ItemPedidoResponse(
    int CodProduto,
    string NomeProduto,
    int Quantidade,
    decimal PrecoUnitario,
    decimal Subtotal);

public sealed record PedidoDetalheResponse(
    int CodPedido,
    DateTime DataPedido,
    decimal ValorTotal,
    ClienteResponse Cliente,
    IReadOnlyList<ItemPedidoResponse> Itens);
