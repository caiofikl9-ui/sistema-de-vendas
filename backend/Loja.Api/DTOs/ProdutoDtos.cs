using System.ComponentModel.DataAnnotations;
using Loja.Api.Validation;

namespace Loja.Api.DTOs;

public sealed class CriarProdutoRequest
{
    [Required(ErrorMessage = "Informe o nome do produto.")]
    [Texto(2, 150)]
    public string Nome { get; set; } = string.Empty;

    // Anulável de propósito: sem isso, um JSON sem o campo viraria preço 0 e passaria.
    [Required(ErrorMessage = "Informe o preço.")]
    [Range(0, Limites.PrecoMaximo, ErrorMessage = "O preço deve ficar entre 0 e 9.999.999,99.")]
    [Centavos]
    public decimal? Preco { get; set; }

    [Required(ErrorMessage = "Informe o estoque.")]
    [Range(0, Limites.QuantidadeMaxima, ErrorMessage = "O estoque deve ficar entre 0 e 1.000.000.")]
    public int? Estoque { get; set; }
}

public sealed record ProdutoResponse(int CodProduto, string Nome, decimal Preco, int Estoque);
